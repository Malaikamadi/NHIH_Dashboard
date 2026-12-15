/**
 * Fail-closed database safety guard for destructive integration tests.
 *
 * Must be invoked BEFORE creating any pg.Pool or executing migrations/DELETEs.
 * Rejects production, staging, cloud, remote, and non-allowlisted databases
 * without ever opening a network connection or printing database credentials.
 */

export interface TestDatabaseGuardOptions {
  /** Human-readable script or suite identifier for diagnostics. */
  suite: string
  /** Exact allowlisted isolated database names (without leading slash). */
  allowedDatabases: readonly string[]
  /** Require explicit opt-in flag NHIH_ALLOW_DESTRUCTIVE_DB_TESTS=1. */
  requireExplicitOptIn?: boolean
  /** Require preview flag NHIH_ACCOUNTS_PREVIEW=1 (used by RBAC/files preview suites). */
  requireAccountsPreview?: boolean
  /** Optional environment map override for deterministic unit testing. */
  env?: Record<string, string | undefined>
}

export interface VerifiedTestDatabase {
  hostname: string
  port: string
  database: string
}

const LOCAL_LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])

const PROTECTED_ENV_NAMES = /(?:^|[-_])(prod|production|staging|stage|live)(?:$|[-_])/i

const PROTECTED_DB_NAMES = new Set([
  'nhih',
  'nhih_ops',
  'postgres',
  'template0',
  'template1',
])

const BLOCKED_DB_PATTERNS = /(?:^|[-_])(prod|production|staging|stage|live)(?:$|[-_])/i

const ENV_STAGE_KEYS = [
  'NODE_ENV',
  'APP_ENV',
  'NHIH_ENV',
  'DEPLOY_ENV',
  'VERCEL_ENV',
] as const

const CLOUD_RUNTIME_KEYS = [
  'VERCEL',
  'ECS_CONTAINER_METADATA_URI',
  'ECS_CONTAINER_METADATA_URI_V4',
  'AWS_EXECUTION_ENV',
  'RENDER',
  'FLY_APP_NAME',
] as const

export function assertSafeTestDatabase(options: TestDatabaseGuardOptions): VerifiedTestDatabase {
  const env = options.env ?? process.env
  const prefix = `[${options.suite}] Refusing to run destructive database tests`

  // 1. Reject production / staging environment indicators before inspecting URL.
  for (const key of ENV_STAGE_KEYS) {
    const value = env[key]?.trim()
    if (value && PROTECTED_ENV_NAMES.test(value)) {
      throw new Error(`${prefix}: ${key}="${value}" indicates a protected production/staging environment.`)
    }
  }

  for (const key of CLOUD_RUNTIME_KEYS) {
    const value = env[key]?.trim()
    if (value) {
      throw new Error(`${prefix}: cloud runtime marker ${key} is set.`)
    }
  }

  // 2. Require explicit PostgreSQL mode and opt-in flags.
  if ((env.PERSISTENCE ?? '').trim().toLowerCase() !== 'postgres') {
    throw new Error(`${prefix}: PERSISTENCE=postgres is required.`)
  }

  if (options.requireAccountsPreview && env.NHIH_ACCOUNTS_PREVIEW !== '1') {
    throw new Error(`${prefix}: NHIH_ACCOUNTS_PREVIEW=1 is required for isolated preview tests.`)
  }

  if (options.requireExplicitOptIn && env.NHIH_ALLOW_DESTRUCTIVE_DB_TESTS !== '1') {
    throw new Error(
      `${prefix}: explicit opt-in NHIH_ALLOW_DESTRUCTIVE_DB_TESTS=1 is required before modifying or deleting test rows.`,
    )
  }

  // 3. Parse and validate DATABASE_URL without echoing credentials.
  const rawUrl = env.DATABASE_URL?.trim()
  if (!rawUrl) {
    throw new Error(`${prefix}: DATABASE_URL is not set.`)
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error(`${prefix}: DATABASE_URL is not a valid URL.`)
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error(`${prefix}: DATABASE_URL must use postgres:// or postgresql:// protocol.`)
  }

  const hostname = parsed.hostname.toLowerCase()
  if (!LOCAL_LOOPBACK_HOSTS.has(hostname)) {
    throw new Error(
      `${prefix}: remote host "${hostname}" is forbidden; only local loopback hosts (127.0.0.1, localhost, ::1) are allowed.`,
    )
  }

  // Reject multi-host libpq connection strings (e.g. host=prod.rds.amazonaws.com in query params).
  if (parsed.searchParams.has('host') || parsed.searchParams.has('hostaddr')) {
    throw new Error(`${prefix}: query parameter host/hostaddr overrides are forbidden in test DATABASE_URL.`)
  }

  const rawPath = parsed.pathname.replace(/^\/+/, '')
  let database: string
  try {
    database = decodeURIComponent(rawPath)
  } catch {
    throw new Error(`${prefix}: DATABASE_URL contains an invalid database pathname.`)
  }

  if (!database || database.includes('/')) {
    throw new Error(`${prefix}: DATABASE_URL must specify a single isolated database name.`)
  }

  const normalizedDb = database.toLowerCase()
  if (PROTECTED_DB_NAMES.has(normalizedDb) || BLOCKED_DB_PATTERNS.test(normalizedDb)) {
    throw new Error(`${prefix}: database "${database}" is a protected production/staging/system database name.`)
  }

  const allowlist = new Set(options.allowedDatabases.map((name) => name.toLowerCase()))
  if (!allowlist.has(normalizedDb)) {
    throw new Error(
      `${prefix}: database "${database}" is not in the authorized isolated test database allowlist (${options.allowedDatabases.join(', ')}).`,
    )
  }

  return {
    hostname,
    port: parsed.port || '5432',
    database,
  }
}
