import type { Context } from 'hono'

export interface WindowLimiterOptions {
  windowMs: number
  maxAttempts: number
  maxEntries: number
}

interface WindowEntry {
  count: number
  until: number
}

/**
 * Bounded fixed-window rate limiter with LRU eviction.
 * Never rejects unrelated keys globally when capacity is reached.
 */
export class BoundedWindowLimiter {
  private readonly entries = new Map<string, WindowEntry>()
  private nextSweepAt = 0
  private readonly windowMs: number
  private readonly maxAttempts: number
  private readonly maxEntries: number

  constructor(options: WindowLimiterOptions) {
    this.windowMs = options.windowMs
    this.maxAttempts = options.maxAttempts
    this.maxEntries = options.maxEntries
  }

  get size(): number {
    return this.entries.size
  }

  private getActive(key: string, now: number): WindowEntry | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (entry.until <= now) {
      this.entries.delete(key)
      return undefined
    }
    return entry
  }

  prune(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.until <= now) this.entries.delete(key)
    }
  }

  retryAfterSeconds(key: string, now: number): number {
    const entry = this.getActive(key, now)
    if (!entry || entry.count < this.maxAttempts) return 0
    return Math.max(1, Math.ceil((entry.until - now) / 1000))
  }

  isBlocked(key: string, now: number): boolean {
    const entry = this.getActive(key, now)
    return Boolean(entry && entry.count >= this.maxAttempts)
  }

  increment(key: string, now: number): void {
    const existing = this.getActive(key, now)
    if (existing) {
      existing.count += 1
      // Refresh insertion order for LRU eviction.
      this.entries.delete(key)
      this.entries.set(key, existing)
      return
    }
    if (this.entries.size >= this.maxEntries) {
      if (now >= this.nextSweepAt) {
        this.prune(now)
        this.nextSweepAt = now + Math.min(this.windowMs, 30_000)
      }
      while (this.entries.size >= this.maxEntries) {
        const oldestKey = this.entries.keys().next().value
        if (oldestKey === undefined) break
        this.entries.delete(oldestKey)
      }
    }
    this.entries.set(key, { count: 1, until: now + this.windowMs })
  }

  decrement(key: string, now: number): void {
    const existing = this.getActive(key, now)
    if (!existing) return
    existing.count -= 1
    if (existing.count <= 0) this.entries.delete(key)
  }

  reset(key: string): void {
    this.entries.delete(key)
  }

  clear(): void {
    this.entries.clear()
    this.nextSweepAt = 0
  }
}

export interface LoginRateLimiterOptions {
  windowMs?: number
  maxPerIpAccount?: number
  maxPerIp?: number
  maxPerAccount?: number
  maxEntries?: number
}

export interface AttemptCheck {
  allowed: boolean
  retryAfterSeconds: number
}

/**
 * Account- and IP-aware login rate limiter:
 * - Per-(IP, account) limit (default 5 / 10m): blocks single-IP brute force on an account
 *   without locking out the legitimate user from a different IP.
 * - Per-IP limit (default 25 / 10m): blocks credential stuffing / username-spray floods
 *   from one IP without affecting users on other IPs.
 * - Per-account limit (default 20 / 10m): secondary guardrail against distributed attacks
 *   targeting one account across many IPs.
 * - All maps use bounded LRU eviction so random-username floods can never cause global DoS.
 */
export class LoginRateLimiter {
  private readonly perIpAccount: BoundedWindowLimiter
  private readonly perIp: BoundedWindowLimiter
  private readonly perAccount: BoundedWindowLimiter

  constructor(options: LoginRateLimiterOptions = {}) {
    const windowMs = options.windowMs ?? 600_000
    const maxEntries = options.maxEntries ?? 10_000
    this.perIpAccount = new BoundedWindowLimiter({
      windowMs,
      maxAttempts: options.maxPerIpAccount ?? 5,
      maxEntries,
    })
    this.perIp = new BoundedWindowLimiter({
      windowMs,
      maxAttempts: options.maxPerIp ?? 25,
      maxEntries,
    })
    this.perAccount = new BoundedWindowLimiter({
      windowMs,
      maxAttempts: options.maxPerAccount ?? 20,
      maxEntries,
    })
  }

  private keys(clientIp: string, identifier: string) {
    const ip = clientIp.trim().toLowerCase().slice(0, 128) || 'unknown'
    const account = identifier.trim().toLowerCase().slice(0, 254)
    return { ip, account, pair: `${ip}\0${account}` }
  }

  beginAttempt(clientIp: string, identifier: string, now = Date.now()): AttemptCheck {
    const { ip, account, pair } = this.keys(clientIp, identifier)
    const retryAfter = Math.max(
      this.perIpAccount.retryAfterSeconds(pair, now),
      this.perIp.retryAfterSeconds(ip, now),
      this.perAccount.retryAfterSeconds(account, now),
    )
    if (retryAfter > 0) {
      return { allowed: false, retryAfterSeconds: retryAfter }
    }
    this.perIpAccount.increment(pair, now)
    this.perIp.increment(ip, now)
    this.perAccount.increment(account, now)
    return { allowed: true, retryAfterSeconds: 0 }
  }

  recordSuccess(clientIp: string, identifier: string, now = Date.now()): void {
    const { ip, account, pair } = this.keys(clientIp, identifier)
    this.perIpAccount.reset(pair)
    this.perAccount.reset(account)
    // Do not penalize legitimate logins sharing an office NAT IP.
    this.perIp.decrement(ip, now)
  }

  rollbackAttempt(clientIp: string, identifier: string, now = Date.now()): void {
    const { ip, account, pair } = this.keys(clientIp, identifier)
    this.perIpAccount.decrement(pair, now)
    this.perIp.decrement(ip, now)
    this.perAccount.decrement(account, now)
  }

  clear(): void {
    this.perIpAccount.clear()
    this.perIp.clear()
    this.perAccount.clear()
  }

  sizes(): { perIpAccount: number; perIp: number; perAccount: number } {
    return {
      perIpAccount: this.perIpAccount.size,
      perIp: this.perIp.size,
      perAccount: this.perAccount.size,
    }
  }
}

function normalizeIp(raw: string): string {
  const trimmed = raw.trim().slice(0, 128)
  if (trimmed.startsWith('::ffff:')) return trimmed.slice(7)
  return trimmed
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  if (!ip) return true
  if (ip === '::1' || ip === '127.0.0.1' || ip.startsWith('127.')) return true
  if (ip.startsWith('10.') || ip.startsWith('192.168.')) return true
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true
  return false
}

function configuredProxyHops(socketIp: string): number {
  const raw = process.env.NHIH_TRUST_PROXY_HOPS?.trim()
  if (raw !== undefined && raw !== '') {
    if (/^(?:[0-9]|10)$/.test(raw)) return Number(raw)
    console.warn('Invalid NHIH_TRUST_PROXY_HOPS; ignoring forwarded headers (expected integer 0–10)')
    return 0
  }
  // Trust 1 proxy hop by default when behind a local/private reverse proxy or test harness;
  // ignore X-Forwarded-For when connected directly from a public socket IP.
  return !socketIp || isPrivateOrLoopbackIp(socketIp) ? 1 : 0
}

/**
 * Extracts client IP safely, selecting the rightmost untrusted hop from X-Forwarded-For
 * when behind trusted reverse proxies so attackers cannot spoof leftmost XFF values.
 */
export function extractClientIp(c: Context): string {
  const incoming = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming
  const socketIp = normalizeIp(incoming?.socket?.remoteAddress ?? '')
  const trustedHops = configuredProxyHops(socketIp)

  if (trustedHops > 0) {
    const xff = c.req.header('x-forwarded-for')
    if (xff) {
      const hops = xff
        .split(',')
        .map((part) => normalizeIp(part))
        .filter(Boolean)
      if (hops.length > 0) {
        return hops[Math.max(0, hops.length - trustedHops)]
      }
    }
    const realIp = normalizeIp(c.req.header('x-real-ip') ?? '')
    if (realIp) return realIp
    const cfIp = normalizeIp(c.req.header('cf-connecting-ip') ?? '')
    if (cfIp) return cfIp
  }

  return socketIp || 'unknown'
}
