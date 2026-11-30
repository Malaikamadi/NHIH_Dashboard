import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const originalCwd = process.cwd()
const temp = mkdtempSync(path.join(tmpdir(), 'nhih-staff-'))
process.chdir(temp)
process.env.OPERATOR_CODE = 'staff-test-only'
for (const key of ['DATABASE_URL', 'POSTGRES_URL', 'KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID']) delete process.env[key]
const { app } = await import('../server/app')
const request = (url: string, method: string, body: unknown, authorized = true) => app.request(url, {
  method, headers: { 'Content-Type': 'application/json', ...(authorized ? { 'X-Operator-Code': 'staff-test-only' } : {}) }, body: JSON.stringify(body),
})
try {
  const before = await (await app.request('/api/state')).json()
  assert.equal((await request('/api/members', 'POST', { name: 'Test', role: 'Officer' }, false)).status, 401)
  assert.equal((await request('/api/members', 'POST', { name: ' ', role: 'Officer' })).status, 400)
  const createdResponse = await request('/api/members', 'POST', { name: 'Test Person', role: 'ICT Officer' })
  assert.equal(createdResponse.status, 201)
  const created = await createdResponse.json()
  const member = created.members.find((row: {name: string}) => row.name === 'Test Person')
  assert.ok(member)
  assert.equal(member.initials, 'TP')
  assert.equal(created.members.length, before.members.length + 1)
  assert.deepEqual(created.tasks, before.tasks)
  assert.equal((await request(`/api/members/${member.id}`, 'PATCH', { name: 'Test Updated', role: 'Operations Officer' }, false)).status, 401)
  const updated = await (await request(`/api/members/${member.id}`, 'PATCH', { name: 'Test Updated', role: 'Operations Officer' })).json()
  assert.equal(updated.members.find((row: {id: string}) => row.id === member.id).role, 'Operations Officer')
  assert.equal(updated.members.length, created.members.length)
  assert.equal((await request('/api/members/missing', 'PATCH', { name: 'Missing', role: 'Officer' })).status, 404)
  const result = spawnSync(process.execPath, ['--import', path.join(originalCwd, 'node_modules/tsx/dist/loader.mjs'), '--input-type=module', '-e', `const {getState}=await import(${JSON.stringify(path.join(originalCwd, 'server/db.ts'))}); console.log(JSON.stringify((await getState()).members))`], { cwd: temp, env: process.env, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const persisted = JSON.parse(result.stdout.trim())
  assert.equal(persisted.find((row: {id: string}) => row.id === member.id).name, 'Test Updated')
  assert.equal(persisted.length, created.members.length)
  console.log('Staff tests passed: auth, validation, add, edit, stable IDs, preserved tasks, restart persistence.')
} finally { process.chdir(originalCwd); rmSync(temp, { recursive: true, force: true }) }
