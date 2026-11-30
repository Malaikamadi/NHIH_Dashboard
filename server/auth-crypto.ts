import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => error ? reject(error) : resolve(key))
  })
}
export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 1024) {
    throw new Error('Password must have at least 12 characters and at most 1024 bytes')
  }
  const salt = randomBytes(32)
  const key = await derive(password, salt)
  return 'scrypt-v1:' + salt.toString('hex') + ':' + key.toString('hex')
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (Buffer.byteLength(password, 'utf8') > 1024) return false
  const match = /^scrypt-v1:([a-f0-9]{64}):([a-f0-9]{128})$/.exec(stored)
  if (!match) return false
  const key = await derive(password, Buffer.from(match[1], 'hex'))
  return timingSafeEqual(key, Buffer.from(match[2], 'hex'))
}
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url')
}
export function sessionTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
