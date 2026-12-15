/**
 * Phase 0 security hardening regression tests.
 * Runs fully offline without requiring a live PostgreSQL database.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import type { Context } from 'hono'
import { app, loginRateLimiter } from '../server/app'
import { BoundedWindowLimiter, extractClientIp, LoginRateLimiter } from '../server/rate-limit'
import { assertSafeTestDatabase } from './db-test-guard'

function fakeContext(headers: Record<string, string>, remoteAddress?: string): Context {
  const lower = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
  return {
    req: {
      header: (name: string) => lower.get(name.toLowerCase()),
    },
    env: remoteAddress ? { incoming: { socket: { remoteAddress } } } : undefined,
  } as unknown as Context
}

function testLoginRateLimiterNoGlobalDoS(): void {
  console.log('1. Testing LoginRateLimiter global DoS protection, IP/account isolation, and NAT fairness…')

  const t0 = 1_700_000_000_000
  const limiter = new LoginRateLimiter({
    windowMs: 600_000,
    maxPerIpAccount: 5,
    maxPerIp: 25,
    maxPerAccount: 20,
    maxEntries: 100, // Small cap to exercise LRU eviction directly
  })

  // Scenario A: Single attacker IP spraying 1,500 random usernames must be blocked locally,
  // while a legitimate user from a different IP is completely unaffected.
  let blockedAttackerCount = 0
  for (let i = 0; i < 1500; i++) {
    const res = limiter.beginAttempt('203.0.113.99', `fake-user-${i}`, t0)
    if (!res.allowed) blockedAttackerCount += 1
  }
  assert.equal(blockedAttackerCount, 1500 - 25, 'Attacker IP must be blocked after 25 failed attempts')
  const legitFromOtherIp = limiter.beginAttempt('198.51.100.10', 'legit.staff', t0)
  assert.equal(legitFromOtherIp.allowed, true, 'Legitimate user on another IP must NOT be blocked by attacker flood')
  limiter.recordSuccess('198.51.100.10', 'legit.staff', t0)

  // Scenario B: Distributed flood exceeding maxEntries (100) from distinct IPs & usernames
  // must evict oldest entries via LRU instead of causing global 429 lockout.
  for (let i = 0; i < 300; i++) {
    const ip = `192.0.2.${i % 250}`
    limiter.beginAttempt(`${ip}-${i}`, `random-bot-${i}`, t0 + 1)
  }
  const sizes = limiter.sizes()
  assert.ok(sizes.perIpAccount <= 100, 'perIpAccount map must stay bounded')
  assert.ok(sizes.perIp <= 100, 'perIp map must stay bounded')
  assert.ok(sizes.perAccount <= 100, 'perAccount map must stay bounded')
  const legitAfterFlood = limiter.beginAttempt('198.51.100.20', 'director.nhih', t0 + 2)
  assert.equal(legitAfterFlood.allowed, true, 'Legitimate login must succeed even when limiter maps are at capacity')
  limiter.recordSuccess('198.51.100.20', 'director.nhih', t0 + 2)

  // Scenario C: Per-(IP, account) 5-attempt lockout blocks the attacker IP for that user
  // without locking out the legitimate user from their office IP.
  limiter.clear()
  for (let i = 0; i < 5; i++) {
    assert.equal(limiter.beginAttempt('203.0.113.5', 'Alice.Staff', t0).allowed, true)
  }
  const sixthSameIp = limiter.beginAttempt('203.0.113.5', 'alice.staff', t0)
  assert.equal(sixthSameIp.allowed, false, '6th failed attempt from same IP+account must be blocked')
  assert.ok(sixthSameIp.retryAfterSeconds > 0, 'retryAfterSeconds must be positive when blocked')

  const legitAliceOtherIp = limiter.beginAttempt('198.51.100.7', 'alice.staff', t0)
  assert.equal(legitAliceOtherIp.allowed, true, 'Legitimate user on different IP must not be locked out by single-IP guesses')
  limiter.recordSuccess('198.51.100.7', 'alice.staff', t0)

  // Scenario D: Distributed multi-IP brute force on a single account trips the per-account guardrail (20).
  limiter.clear()
  for (let i = 0; i < 20; i++) {
    assert.equal(limiter.beginAttempt(`198.51.100.${i + 1}`, 'target.user', t0).allowed, true)
  }
  const distributed21 = limiter.beginAttempt('203.0.113.200', 'target.user', t0)
  assert.equal(distributed21.allowed, false, 'Distributed brute force against one account must trip per-account limit')

  // Scenario E: 50 legitimate staff sharing one office NAT IP must NOT trip the per-IP limit (25).
  limiter.clear()
  for (let i = 0; i < 50; i++) {
    const res = limiter.beginAttempt('198.51.100.50', `office.staff.${i}`, t0)
    assert.equal(res.allowed, true, `Legitimate login #${i + 1} from shared office NAT IP must be allowed`)
    limiter.recordSuccess('198.51.100.50', `office.staff.${i}`, t0)
  }

  // Scenario F: Window expiration unblocks cleanly.
  limiter.clear()
  for (let i = 0; i < 5; i++) limiter.beginAttempt('203.0.113.8', 'bob', t0)
  assert.equal(limiter.beginAttempt('203.0.113.8', 'bob', t0 + 599_999).allowed, false)
  assert.equal(limiter.beginAttempt('203.0.113.8', 'bob', t0 + 600_001).allowed, true)

  // Scenario G: Rollback on transient 503 does not accumulate attempts.
  limiter.clear()
  for (let i = 0; i < 10; i++) {
    assert.equal(limiter.beginAttempt('203.0.113.9', 'carol', t0).allowed, true)
    limiter.rollbackAttempt('203.0.113.9', 'carol', t0)
  }
  assert.equal(limiter.beginAttempt('203.0.113.9', 'carol', t0).allowed, true)

  console.log('   ✓ LoginRateLimiter unit checks passed')
}

function testExtractClientIpProxyHardening(): void {
  console.log('2. Testing extractClientIp anti-spoofing behavior…')
  const prevHops = process.env.NHIH_TRUST_PROXY_HOPS
  try {
    delete process.env.NHIH_TRUST_PROXY_HOPS
    // Behind 1 trusted reverse proxy (loopback socket): rightmost XFF entry is the real peer IP;
    // client-spoofed leftmost entry must be ignored.
    const behindAlb = fakeContext({ 'x-forwarded-for': '1.2.3.4, 203.0.113.42' }, '127.0.0.1')
    assert.equal(extractClientIp(behindAlb), '203.0.113.42')

    // Behind 2 trusted proxies (CloudFront + ALB): pick second-from-right.
    process.env.NHIH_TRUST_PROXY_HOPS = '2'
    const behindCfAlb = fakeContext({ 'x-forwarded-for': '9.9.9.9, 198.51.100.88, 10.0.1.5' }, '10.0.1.5')
    assert.equal(extractClientIp(behindCfAlb), '198.51.100.88')

    // Direct connection from a public IP (no proxy): ignore spoofed X-Forwarded-For completely.
    delete process.env.NHIH_TRUST_PROXY_HOPS
    const directPublic = fakeContext({ 'x-forwarded-for': '1.1.1.1' }, '198.51.100.77')
    assert.equal(extractClientIp(directPublic), '198.51.100.77')

    for (const invalid of ['-1', '2junk', '1.5', '11']) {
      process.env.NHIH_TRUST_PROXY_HOPS = invalid
      assert.equal(extractClientIp(behindAlb), '127.0.0.1')
    }
    delete process.env.NHIH_TRUST_PROXY_HOPS

    // IPv4-mapped IPv6 normalization.
    const ipv6Mapped = fakeContext({}, '::ffff:198.51.100.77')
    assert.equal(extractClientIp(ipv6Mapped), '198.51.100.77')
  } finally {
    if (prevHops === undefined) delete process.env.NHIH_TRUST_PROXY_HOPS
    else process.env.NHIH_TRUST_PROXY_HOPS = prevHops
  }
  console.log('   ✓ extractClientIp anti-spoofing checks passed')
}

async function testLoginEndpointHttpBehavior(): Promise<void> {
  console.log('3. Testing POST /api/account/login HTTP rate-limit & rollback behavior…')
  const prevPreview = process.env.NHIH_ACCOUNTS_PREVIEW
  const prevOrigin = process.env.NHIH_ACCOUNT_ORIGIN
  const prevPersistence = process.env.PERSISTENCE
  const prevDb = process.env.DATABASE_URL
  const prevHops = process.env.NHIH_TRUST_PROXY_HOPS
  try {
    delete process.env.NHIH_TRUST_PROXY_HOPS
    process.env.NHIH_ACCOUNTS_PREVIEW = '1'
    process.env.NHIH_ACCOUNT_ORIGIN = 'https://ops.nhih.test'
    delete process.env.PERSISTENCE
    delete process.env.DATABASE_URL
    loginRateLimiter.clear()

    // 1. Simulate 5 failed attempts from attacker IP on alice -> 6th HTTP call returns 429 + Retry-After.
    for (let i = 0; i < 5; i++) {
      loginRateLimiter.beginAttempt('203.0.113.55', 'alice.staff')
    }
    const blockedRes = await app.request('/api/account/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://ops.nhih.test',
        'X-Forwarded-For': '1.1.1.1, 203.0.113.55',
      },
      body: JSON.stringify({ username: 'alice.staff', password: 'wrong-password-123' }),
    })
    assert.equal(blockedRes.status, 429)
    assert.deepEqual(await blockedRes.json(), { error: 'Try again later' })
    assert.ok(Number(blockedRes.headers.get('retry-after')) > 0, '429 response must include Retry-After header')

    // 2. Legitimate request from a different IP is NOT rate-limited (reaches accounts.login -> 503 offline, NOT 429)
    //    and 503 rolls back so repeated retries while DB is offline do not trigger 429.
    for (let i = 0; i < 6; i++) {
      const otherIpRes = await app.request('/api/account/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://ops.nhih.test',
          'X-Forwarded-For': '198.51.100.12',
        },
        body: JSON.stringify({ username: 'alice.staff', password: 'some-password-123' }),
      })
      assert.equal(otherIpRes.status, 503, 'Non-blocked IP must bypass rate limit and roll back on 503')
    }
  } finally {
    loginRateLimiter.clear()
    if (prevPreview === undefined) delete process.env.NHIH_ACCOUNTS_PREVIEW
    else process.env.NHIH_ACCOUNTS_PREVIEW = prevPreview
    if (prevOrigin === undefined) delete process.env.NHIH_ACCOUNT_ORIGIN
    else process.env.NHIH_ACCOUNT_ORIGIN = prevOrigin
    if (prevPersistence === undefined) delete process.env.PERSISTENCE
    else process.env.PERSISTENCE = prevPersistence
    if (prevDb === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = prevDb
    if (prevHops === undefined) delete process.env.NHIH_TRUST_PROXY_HOPS
    else process.env.NHIH_TRUST_PROXY_HOPS = prevHops
  }
  console.log('   ✓ POST /api/account/login HTTP checks passed')
}

function testDatabaseSafetyGuard(): void {
  console.log('4. Testing assertSafeTestDatabase production/staging/remote rejection & opt-in enforcement…')

  const validVisitorEnv = {
    PERSISTENCE: 'postgres',
    DATABASE_URL: 'postgresql://testuser:s3cr3tPass@127.0.0.1:55432/nhih_visitors_test',
    NHIH_ALLOW_DESTRUCTIVE_DB_TESTS: '1',
  }
  const verified = assertSafeTestDatabase({
    suite: 'test-visitors',
    allowedDatabases: ['nhih_visitors_test', 'nhih_test', 'nhih_staff_preview'],
    requireExplicitOptIn: true,
    env: validVisitorEnv,
  })
  assert.deepEqual(verified, {
    hostname: '127.0.0.1',
    port: '55432',
    database: 'nhih_visitors_test',
  })

  // Missing explicit opt-in must fail closed even on localhost allowlisted DB
  assert.throws(
    () =>
      assertSafeTestDatabase({
        suite: 'test-visitors',
        allowedDatabases: ['nhih_visitors_test'],
        requireExplicitOptIn: true,
        env: {
          PERSISTENCE: 'postgres',
          DATABASE_URL: 'postgresql://test:pass@127.0.0.1:5432/nhih_visitors_test',
        },
      }),
    /NHIH_ALLOW_DESTRUCTIVE_DB_TESTS=1/,
  )

  // Reject NODE_ENV=production and staging/APP_ENV/cloud markers
  for (const [k, v] of [
    ['NODE_ENV', 'production'],
    ['NODE_ENV', 'staging'],
    ['APP_ENV', 'prod'],
    ['DEPLOY_ENV', 'stage-eu'],
    ['VERCEL', '1'],
    ['ECS_CONTAINER_METADATA_URI_V4', 'http://169.254.170.2/v4/meta'],
    ['AWS_EXECUTION_ENV', 'AWS_ECS_FARGATE'],
  ]) {
    assert.throws(
      () =>
        assertSafeTestDatabase({
          suite: 'test-visitors',
          allowedDatabases: ['nhih_visitors_test'],
          requireExplicitOptIn: true,
          env: { ...validVisitorEnv, [k]: v },
        }),
      /Refusing to run destructive database tests/,
      `Expected ${k}=${v} to be rejected`,
    )
  }

  // Reject remote RDS / Tailscale / staging hosts and ensure password is NOT leaked in error message
  const rdsUrl = 'postgresql://nhih_admin:UltraSecretProdPass99@nhih-prod.abc123.eu-west-1.rds.amazonaws.com:5432/nhih_visitors_test'
  assert.throws(
    () =>
      assertSafeTestDatabase({
        suite: 'test-visitors',
        allowedDatabases: ['nhih_visitors_test'],
        requireExplicitOptIn: true,
        env: { ...validVisitorEnv, DATABASE_URL: rdsUrl },
      }),
    (err: unknown) => {
      assert(err instanceof Error)
      assert.match(err.message, /remote host/i)
      assert.ok(!err.message.includes('UltraSecretProdPass99'), 'Error message must never leak DB password')
      return true
    },
  )

  // Reject libpq query param host override bypass
  assert.throws(
    () =>
      assertSafeTestDatabase({
        suite: 'test-visitors',
        allowedDatabases: ['nhih_visitors_test'],
        requireExplicitOptIn: true,
        env: {
          ...validVisitorEnv,
          DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/nhih_visitors_test?host=prod.rds.amazonaws.com',
        },
      }),
    /host\/hostaddr overrides are forbidden/i,
  )

  // Reject protected production/default database names even on localhost
  for (const dbName of ['nhih', 'nhih_ops', 'postgres', 'nhih_staging', 'nhih_prod', 'random_db']) {
    assert.throws(
      () =>
        assertSafeTestDatabase({
          suite: 'test-visitors',
          allowedDatabases: ['nhih_visitors_test', 'nhih_test', 'nhih_staff_preview'],
          requireExplicitOptIn: true,
          env: { ...validVisitorEnv, DATABASE_URL: `postgresql://u:p@127.0.0.1:5432/${dbName}` },
        }),
      /Refusing to run destructive database tests/,
      `Expected localhost database "${dbName}" to be rejected`,
    )
  }

  // Verify RBAC preview guard preserves staff-preview-ci.yml contract while rejecting production
  assert.deepEqual(
    assertSafeTestDatabase({
      suite: 'test-rbac-preview',
      allowedDatabases: ['nhih_staff_preview'],
      requireAccountsPreview: true,
      env: {
        PERSISTENCE: 'postgres',
        DATABASE_URL: 'postgresql://preview:disposable_ci_only@127.0.0.1:5432/nhih_staff_preview',
        NHIH_ACCOUNTS_PREVIEW: '1',
      },
    }),
    { hostname: '127.0.0.1', port: '5432', database: 'nhih_staff_preview' },
  )

  console.log('   ✓ assertSafeTestDatabase unit checks passed')
}

function testVisitorsScriptRejectsUnsafeDatabaseCli(): void {
  console.log('5. Testing scripts/test-visitors.ts CLI fails fast before connecting to unsafe DB…')
  const unsafeCases: Array<{ label: string; env: Record<string, string> }> = [
    {
      label: 'production RDS host',
      env: {
        PERSISTENCE: 'postgres',
        DATABASE_URL: 'postgresql://nhih:secret@nhih-prod.rds.amazonaws.com:5432/nhih',
        NHIH_ALLOW_DESTRUCTIVE_DB_TESTS: '1',
      },
    },
    {
      label: 'localhost nhih_ops default database',
      env: {
        PERSISTENCE: 'postgres',
        DATABASE_URL: 'postgresql://nhih:nhih_ops_change_me@127.0.0.1:5432/nhih_ops',
        NHIH_ALLOW_DESTRUCTIVE_DB_TESTS: '1',
      },
    },
    {
      label: 'isolated localhost test DB without explicit opt-in',
      env: {
        PERSISTENCE: 'postgres',
        DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/nhih_visitors_test',
      },
    },
  ]

  for (const tc of unsafeCases) {
    const cleanEnv = { ...process.env }
    delete cleanEnv.DATABASE_URL
    delete cleanEnv.PERSISTENCE
    delete cleanEnv.NHIH_ALLOW_DESTRUCTIVE_DB_TESTS
    delete cleanEnv.NODE_ENV
    const res = spawnSync(process.execPath, ['./node_modules/.bin/tsx', 'scripts/test-visitors.ts'], {
      cwd: process.cwd(),
      env: { ...cleanEnv, ...tc.env },
      encoding: 'utf8',
    })
    assert.notEqual(res.status, 0, `Expected test-visitors.ts to fail for ${tc.label}`)
    assert.match(
      `${res.stdout}\n${res.stderr}`,
      /\[test-visitors\] Refusing to run destructive database tests/,
      `Expected safety guard error for ${tc.label}`,
    )
  }
  console.log('   ✓ scripts/test-visitors.ts CLI guard checks passed')
}

function testBoundedSweep(): void {
  const limiter = new BoundedWindowLimiter({ windowMs: 600_000, maxAttempts: 5, maxEntries: 10 })
  const original = limiter.prune.bind(limiter)
  let sweeps = 0
  limiter.prune = (now) => { sweeps++; original(now) }
  for (let i = 0; i < 1000; i++) limiter.increment(String(i), 100_000)
  assert.equal(limiter.size, 10)
  assert.equal(sweeps, 1)
  limiter.increment('later', 130_000)
  assert.equal(sweeps, 2)
}

testBoundedSweep()
testLoginRateLimiterNoGlobalDoS()
testExtractClientIpProxyHardening()
await testLoginEndpointHttpBehavior()
testDatabaseSafetyGuard()
testVisitorsScriptRejectsUnsafeDatabaseCli()
console.log('All Phase 0 security tests passed.')
