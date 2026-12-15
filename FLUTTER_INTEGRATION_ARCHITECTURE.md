# NHIH_Dashboard — Flutter Mobile Integration Readiness Audit & Architecture Blueprint

**Audit Date:** 2026-12-15  
**Target Repository:** `NHIH_Dashboard` (`nhih-ops-command`, Node.js / TypeScript / Hono v4 / PostgreSQL 16 / React 19 SPA / SSR Staff Portal)  
**Scope:** Read-only architectural readiness audit for building a native **Flutter (Android & iOS)** application consuming the existing Hono backend, PostgreSQL database, staff authentication system, and business modules **without introducing a separate mobile backend or database**, while preparing for multi-task **AWS ECS Fargate** deployment and preserving both the existing **React SPA (`/` and `/desk`)** and **SSR Staff Portal (`/staff/workspace`)**.

> **Convention used throughout this document:**  
> - **[EXISTING]** denotes implemented functionality verified directly in the repository (always accompanied by `file:line` references).  
> - **[PROPOSED]** denotes recommended changes, new endpoints, schemas, or AWS infrastructure required for production Flutter and multi-task ECS Fargate readiness.

---

## Executive Summary

The `NHIH_Dashboard` backend already implements rich domain logic across operations management, visitor tracking, power telemetry, staff workforce/presence, RBAC accounts, team workspaces, direct messaging, personal/team file sharing, document previews, live presentation rooms, direct voice calls, hub feed, announcements, onboarding, and email notification controls—**141 HTTP API routes** in total plus **10 static SPA/PWA routes**.

However, the repository is **not yet directly consumable by a native Flutter app nor safe for multi-task ECS Fargate deployment** due to six structural blockers:

1. **Browser-Coupled Mobile Auth Blockers `[EXISTING]`:** All Staff/Connect routes enforce `Origin === process.env.NHIH_ACCOUNT_ORIGIN` on non-`GET`/`HEAD` (`server/app.ts:87-90`), rely exclusively on an 8-hour `HttpOnly; Secure; SameSite=Strict` cookie (`server/app.ts:526`), have no Bearer/refresh token support, and are feature-gated behind `NHIH_ACCOUNTS_PREVIEW=1` (`server/app.ts:86`). Operations/Visitors/Staff/Power/Notifications use a separate shared secret header (`X-Operator-Code`, `server/operator.ts:13-47`), preventing an authenticated staff member from fetching colleague avatars or updating their own Ops tasks/presence without the shared operator passcode.
2. **Split-Brain & Data-Loss Under Multi-Task Fargate `[EXISTING]`:** `server/db.ts:11` caches `OpsState` forever in process memory, and `server/postgres.ts:122-308` performs full-table `DELETE` + N+1 re-insert snapshot writes on every mutation. At `N >= 2` ECS tasks, stale tasks will silently overwrite newer writes from sibling tasks.
3. **In-Memory Real-Time & Signaling State `[EXISTING]`:** SSE fanout (`server/hub.ts:5`), Live Room WebRTC SDP signaling (`server/live-room.ts:61`), login rate limiting (`server/app.ts:506`—which also has a global 1,000-key DoS flaw), and LibreOffice PDF preview caches (`server/document-preview.ts:19-21`) are process-local.
4. **Fragmented Database Migrations & Dead DDL `[EXISTING]`:** 24 distinct DDL units (18 `db/*.sql` files + 5 inline server DDLs + 1 unexecuted Python `DDL` constant in `scripts/task-reminders.py:25-33`) lack a unified migration runner; `migratePostgres()` (`server/postgres.ts:47-59`) runs only `db/schema.sql` on every read/write.
5. **Local Disk Dependencies & PostgreSQL `bytea` Bloat `[EXISTING]`:** Every Postgres snapshot write synchronously writes `data/ops-state.json` (`server/persist.ts:203`); Gmail OAuth tokens and task-reminder locks are hardcoded to `/var/lib/nhih-monitor/*`; and 4 binary tables (`personal_files.content`, `direct_message_uploads.content`, `live_pages.bytes`, `staff_account_details.avatar`) store multi-MB blobs directly in PostgreSQL `bytea`.
6. **API Contract Inconsistencies for Mobile Clients `[EXISTING]`:** No `/api/v1` versioning, mixed `?id=` vs `/:id` CRUD routes, unpaginated list endpoints with hardcoded row caps, missing JSON equivalents for HTML deep-link flows (`/account/activation`, `/notification-ack`, `/staff/workspace` `googleConfig`), and zero push notification (FCM/APNs) infrastructure.

---

## 1. Complete Existing API Route Inventory `[EXISTING]`

### 1.1 Routing Architecture & Global Middleware `[EXISTING]`

- **Dual Mounting (`server/app.ts:699-701`):** A single Hono instance `api` is mounted at **both** `/api` (`app.route('/api', api)`) and `/` (`app.route('/', api)`). Every API path listed below is reachable at both `/api<path>` and `<path>`. Static SPA/PWA routes in `server/index.ts:12-23` are mounted on `app` **after** `api` and are NOT under `/api`.
- **Global Middleware Stack (`server/app.ts:52-116`):**
  1. `logger()` (`server/app.ts:52`)
  2. `cors({ origin: '*', allowMethods: ['GET','POST','PATCH','DELETE','HEAD','OPTIONS'], allowHeaders: ['Content-Type','X-Operator-Code'] })` (`server/app.ts:53-60`)
  3. No-cache headers on every response (`server/app.ts:62-67`): `Cache-Control: no-store, no-cache, must-revalidate, private`, `CDN-Cache-Control: no-store`, `Vercel-CDN-Cache-Control: no-store`.
  4. Global Auth Gatekeeper (`server/app.ts:82-116`):
     - `OPTIONS` → bypass.
     - `/^(?:\/api)?\/(?:account|connect)\//` or `/^(?:\/api)?\/staff\/workspace$/` (`server/app.ts:85-92`) → **`PREVIEW`** (`NHIH_ACCOUNTS_PREVIEW === '1'`, else `404`), plus **`ORIGIN`** (`Origin === NHIH_ACCOUNT_ORIGIN`, else `403`) on all non-`GET`/`HEAD` requests.
     - `/visitors` & `/visitors/*` (`server/app.ts:69-80,93-100`) → `GET|HEAD /visitors/summary` is **Public**; all other visitor routes require **`STRICT_OP`**.
     - All other `GET|HEAD` (`server/app.ts:101`) → pass global gate (individual handlers may still enforce `STRICT_OP` or `SESSION`).
     - `POST /notification-ack` (`server/app.ts:102`) & `POST */unlock` (`server/app.ts:103-110`) → pass global gate (validate token/code in JSON body).
     - All other `POST|PATCH|DELETE` (`server/app.ts:111-115`) → require **`STD_OP`**.
- **Global Error Format (`server/app.ts:138-144`):** `application/json` `{ error: string }` with `HttpError.status` (`server/errors.ts:1-9`) or `500`.

**Auth Legend used in tables below:**
- **`Public`**: Unauthenticated.
- **`STD_OP`**: `X-Operator-Code` matching `OPERATOR_CODE` env var (falls back to `'nhih-ops'` when `!process.env.VERCEL`, `server/operator.ts:13-23`).
- **`STRICT_OP`**: `X-Operator-Code` matching explicitly set `OPERATOR_CODE !== 'nhih-ops'` (`503` if unset/default, `401` if wrong, `server/operator.ts:29-47`).
- **`PREVIEW`**: `process.env.NHIH_ACCOUNTS_PREVIEW === '1'` (`404` otherwise).
- **`ORIGIN`**: HTTP header `Origin === process.env.NHIH_ACCOUNT_ORIGIN` (`403` otherwise).
- **`SESSION`**: Cookie `nhih_session` (43-char base64url token → SHA-256 lookup in `auth_sessions`, active account & staff profile, `server/account-auth.ts:28-37`).
- **`RBAC(<role>)`**: Requires role in `auth_account_roles` (`403` otherwise).
- **`GROUP`**: Requires membership in `auth_group_members` (`403`/`404` otherwise).

---

### 1.2 Health, Operator Unlock, Power, Staff Workforce & Legacy Members (`server/app.ts:146-222`)

| # | Method & Path | File:Line | Auth | Request Payload / Params | Response Structure |
|---:|---|---|---|---|---|
| 1 | `GET /health` | `server/app.ts:146-155` | `Public` | None | `200 JSON`: `{ ok, service, storage, storageStatus, clients, at }` |
| 2 | `POST /unlock` | `server/app.ts:157-161` | `Public` (code in body) | `JSON`: `{ code: string (min 1) }` | `200 JSON`: `{ ok: true }` / `401` |
| 3 | `POST /operator/unlock` | `server/app.ts:163-167` | `Public` (code in body) | `JSON`: `{ code: string (min 1) }` | `200 JSON`: `{ ok: true }` / `401` |
| 4 | `GET /power/status` | `server/app.ts:169`, `power.ts:11-15` | `Public` (PG req) | None | `200 JSON`: `{ source: 'grid'\|'generator'\|null, changedAt }` |
| 5 | `GET /power/history` | `server/app.ts:170`, `power.ts:16-19` | `STRICT_OP` | None | `200 JSON`: `Array<{ id, source, changedAt, reason }>` (max 100) |
| 6 | `POST /power/status` | `server/app.ts:171`, `power.ts:20-31` | `STD_OP` + `STRICT_OP` | `JSON`: `{ source: 'grid'\|'generator', reason?: max 500 }` | `200 JSON`: `{ source, changedAt }` |
| 7 | `GET /staff/:id/avatar` | `server/app.ts:175-178`, `staff.ts:57-66` | `STRICT_OP` | Path `:id` (`member_id`) | `200 image/jpeg` (raw bytes, `nosniff`, `no-store`) / `404` |
| 8 | `GET /staff` | `server/app.ts:179`, `staff.ts:16-31` | `STRICT_OP` | None | `200 JSON`: `{ staff: [...], history: [...] (max 200), tasks: [{ id, title }] }` |
| 9 | `POST /staff` | `server/app.ts:180`, `staff.ts:8,32-56` | `STD_OP` + `STRICT_OP` | `JSON`: `{ full_name, job_title, username, staff_number, department, phone, joined_on, active, email, notifications_enabled }` | `201 JSON`: `{ ok: true, member_id }` / `409` |
| 10 | `PATCH /staff/:id` | `server/app.ts:181-186`, `staff.ts:8,32-56` | `STD_OP` + `STRICT_OP` | Path `:id`; same `staff.profile` JSON | `200 JSON`: `{ ok: true, member_id }` (+ SSE roster broadcast) |
| 11 | `POST /staff/:id/presence` | `server/app.ts:187`, `staff.ts:9,67-78` | `STD_OP` + `STRICT_OP` | Path `:id`; `JSON`: `{ status, destination, purpose, task_id, expected_return_at }` | `200 JSON`: `{ ok: true }` / `400` / `409` |
| 12 | `POST /members` | `server/app.ts:189-196`, `db.ts:243-261` | `STD_OP` | `JSON` (strict): `{ name: 1..150, role: 1..150 }` | `201 JSON`: full `OpsState` (`409` if PG `staff_profiles` exists) |
| 13 | `PATCH /members/:id` | `server/app.ts:197-200`, `db.ts:243-261` | `STD_OP` | Path `:id`; `JSON` (strict): `{ name, role }` | `200 JSON`: full `OpsState` (`409` if PG `staff_profiles` exists) |
| 14 | `GET /state` | `server/app.ts:202` | `Public` | None | `200 JSON`: full `OpsState` (`members, tasks, meetings, activities, actionItems, hubLog, events`) |
| 15 | `GET /report` | `server/app.ts:204-212` | `Public` | Query: `?period=Daily\|Weekly\|Monthly\|Yearly`, `?format=html` | `200 JSON` (`WeeklyReport`) OR `200 text/html` |
| 16 | `GET /reports/weekly` | `server/app.ts:214-222` | `Public` | Query: `?period=...`, `?format=html` | `200 JSON` (`WeeklyReport`) OR `200 text/html` |
| 17 | `GET /stream` | `server/app.ts:224-242` | `Public` | None | `200 text/event-stream` (`data: <OpsState JSON>` on connect, broadcast, and every 4s) |

---

### 1.3 Core Operations CRUD (`server/app.ts:244-421`, Schemas in `server/validate.ts`)

All 22 routes below require **`STD_OP`** and return `200 application/json` with the **entire updated `OpsState`** (and broadcast to local SSE clients).

| # | Method & Path | File:Line | Request Payload / Query / Path Params |
|---:|---|---|---|
| 18 | `POST /tasks` | `app.ts:244-255`, `validate.ts:47-78` | `JSON` `taskCreate`: `{ id?, title, description?, assignedTo (str\|str[]), assignedBy, priority, dueDate, status?, progress? (0..100), createdAt?, completedAt?, fromActionItemId?, workKind?, workKindOther?, district? (id\|id[]), facility?, emrPhase? }` |
| 19 | `PATCH /task` | `app.ts:257-262`, `validate.ts:80-103` | Query `?id=<taskId>`; `JSON` `taskPatch` (partial, ≥1 field) |
| 20 | `PATCH /tasks/:id` | `app.ts:264-267`, `validate.ts:80-103` | Path `:id`; `JSON` `taskPatch` |
| 21 | `POST /meetings` | `app.ts:269-279`, `validate.ts:105-114` | `JSON` `meetingCreate`: `{ id?, title, startTime, endTime, participantIds?, notes?, agenda?, rolling? }` |
| 22 | `PATCH /meeting` | `app.ts:281-286`, `validate.ts:116-126` | Query `?id=<meetingId>`; `JSON` `meetingPatch` |
| 23 | `PATCH /meetings/:id` | `app.ts:288-291`, `validate.ts:116-126` | Path `:id`; `JSON` `meetingPatch` |
| 24 | `POST /activities` | `app.ts:293-305`, `validate.ts:182-198` | `JSON` `activityCreate`: `{ id?, title, kind?, kindOther?, startTime, endTime, participantIds?, district?, facility?, notes? }` |
| 25 | `PATCH /activity` | `app.ts:307-312`, `validate.ts:200-212` | Query `?id=<activityId>`; `JSON` `activityPatch` |
| 26 | `POST /actions` | `app.ts:314-328`, `validate.ts:128-155` | `JSON` `actionCreate`: `{ id?, meetingId, meetingTitle, title, assignedTo, deadline, status?, assignedBy?, workKind?, workKindOther?, district?, facility? }` (auto-converts into a Task, `ops.ts:168`) |
| 27 | `POST /convert` | `app.ts:330-339` | `JSON`: `{ actionId: min 1, assignedBy?: default 'm1' }` |
| 28 | `POST /actions/:id/convert` | `app.ts:341-344`, `validate.ts:178-180` | Path `:id`; optional `JSON`: `{ assignedBy?: default 'm1' }` |
| 29 | `PATCH /action` | `app.ts:346-351`, `validate.ts:157-176` | Query `?id=<actionId>`; `JSON` `actionPatch` |
| 30 | `PATCH /actions/:id` | `app.ts:353-356`, `validate.ts:157-176` | Path `:id`; `JSON` `actionPatch` |
| 31 | `POST /hub-log` | `app.ts:358-377`, `validate.ts:214-224` | `JSON` `hubLogCreate`: `{ id?, at?, kind, status?, title, detail?, district?, facility?, authorId }` |
| 32 | `PATCH /log` | `app.ts:379-384`, `validate.ts:226-236` | Query `?id=<logId>`; `JSON` `hubLogPatch` |
| 33 | `DELETE /task` | `app.ts:386-390` | Query `?id=<taskId>` |
| 34 | `DELETE /meeting` | `app.ts:392-396` | Query `?id=<meetingId>` |
| 35 | `DELETE /activity` | `app.ts:398-402` | Query `?id=<activityId>` |
| 36 | `DELETE /action` | `app.ts:404-408` | Query `?id=<actionId>` |
| 37 | `DELETE /log` | `app.ts:410-414` | Query `?id=<logId>` |
| 38 | `POST /restore` | `app.ts:416-419`, `validate.ts:238-245` | `JSON` `restoreBody`: `{ tasks?, meetings?, activities?, actionItems?, hubLog?, events? }` (`z.array(z.any())`) |
| 39 | `POST /reset` | `app.ts:421` | None (resets state to `buildSeed()`) |

---

### 1.4 Visitor Register & Team Notifications (`server/app.ts:423-472`)

| # | Method & Path | File:Line | Auth | Request Payload / Params | Response Structure |
|---:|---|---|---|---|---|
| 40 | `GET /visitors/summary` | `app.ts:423`, `visitors.ts:96-123` | `Public` | None | `200 JSON`: `{ totalVisits, checkedInCount, activePurposes, updatedAt }` |
| 41 | `GET /visitors` | `app.ts:425`, `visitors.ts:125-161` | `STRICT_OP` | None | `200 JSON`: `{ checkedInCount, registeredCount, checkedOutCount, visits[], lastSync, sheetsConfigured }` |
| 42 | `POST /visitors/sync` | `app.ts:427`, `visitors.ts:241-244` | `STRICT_OP` | None | `200 JSON`: `{ syncedAt, spreadsheetId, tabName, imported, unchanged, skippedCount, skipped, columnMapping, checkedInCount }` |
| 43 | `POST /visitors/walk-in` | `app.ts:429-432`, `visitors.ts:246-298` | `STRICT_OP` | `JSON` `visitorWalkInCreate`: `{ fullName, organization?, purpose, checkInNow? (true) }` | `201 JSON`: `{ visit, checkedInCount }` |
| 44 | `POST /visitors/:id/check-in` | `app.ts:434-436`, `visitors.ts:300-368` | `STRICT_OP` | Path `:id` | `200 JSON`: `{ visit, alreadyCheckedIn, checkedInCount }` / `404` / `409` |
| 45 | `POST /visitors/:id/check-out` | `app.ts:438-440`, `visitors.ts:370-438` | `STRICT_OP` | Path `:id` | `200 JSON`: `{ visit, alreadyCheckedOut, checkedInCount }` / `404` / `409` |
| 46 | `GET /team-notifications` | `app.ts:442-445`, `team-notifications.ts:9-38` | `STRICT_OP` | None | `200 JSON`: `{ members[], history[] (max 100), cycles[] (max 500), taskHistory[] (max 500), counts }` |
| 47 | `PATCH /team-notifications/:id` | `app.ts:446-453`, `team-notifications.ts:39-55` | `STD_OP` + `STRICT_OP` | Path `:id`; `JSON`: `{ email: email\|'', enabled: bool }` | `200 JSON`: full `listNotifications()` payload |
| 48 | `POST /team-notifications/cycles/:generation/control` | `app.ts:455-461`, `team-notifications.ts:67-85` | `STD_OP` + `STRICT_OP` | Path `:generation` (bigint str); `JSON`: `{ action: 'pause'\|'resume'\|'send_now' }` | `200 JSON`: `{ ok: true }` / `409` |
| 49 | `GET /notification-ack` | `app.ts:463-467` | `Public` | Browser `#<token>` fragment | `200 text/html` (inline receipt confirmation UI) |
| 50 | `POST /notification-ack` | `app.ts:468-472`, `team-notifications.ts:57-65` | `Public` (token in body) | `JSON`: `{ token: /^[A-Za-z0-9_-]{43}$/ }` | `200 JSON`: `{ ok: true }` / `404` |

---

### 1.5 Staff Accounts, Auth, Invitations & Direct Messaging (`server/app.ts:484-697`)

All routes below require **`PREVIEW`** (`NHIH_ACCOUNTS_PREVIEW=1`); all `POST` routes also require **`ORIGIN`** (`Origin === NHIH_ACCOUNT_ORIGIN`).

| # | Method & Path | File:Line | Additional Auth | Request Payload / Params | Response Structure |
|---:|---|---|---|---|---|
| 51 | `GET /account/activation` | `app.ts:484-489` | None | Browser `#<token>` | `200 text/html` (`accountPage(true)`) |
| 52 | `GET /account/sign-in` | `app.ts:484-489` | None | None | `200 text/html` (`accountPage(false)`) |
| 53 | `GET /staff/workspace` | `app.ts:490-505` | `SESSION` (else `302`) | None | `200 text/html` (`accountPage(false, true, googleConfig)`) OR `302 -> /api/account/sign-in` |
| 54 | `POST /account/activate` | `app.ts:507-514`, `staff-activation.ts:7-42` | `ORIGIN` + token | `JSON` (strict): `{ token (43-char), username (3..100), password (12..1024) }` | `200 JSON`: `{ ok: true }` / `404` / `409` |
| 55 | `POST /account/login` | `app.ts:515-528`, `account-auth.ts:6-27` | `ORIGIN` + rate limit | `JSON` (strict): `{ username (3..254), password (1..1024) }` | `200 JSON`: `{ id, member_id, username, full_name, job_title, roles[], groups[] }` + `Set-Cookie: nhih_session` |
| 56 | `GET /account/me` | `app.ts:529`, `account-auth.ts:28-37` | `SESSION` | None | `200 JSON`: `{ id, member_id, username, full_name, job_title, roles[], groups[] }` |
| 57 | `GET /account/invitations` | `app.ts:541-550` | `SESSION` + `RBAC(super_admin)` | None | `200 JSON`: `Array<{ member_id, full_name, job_title }>` |
| 58 | `POST /account/invitations` | `app.ts:552-603` | `ORIGIN` + `SESSION` + `RBAC(super_admin)` | `JSON` (strict): `{ memberId, email, group, emailInvitation? }` | `201 JSON`: `{ path, expiresAt, emailSubmitted }` |
| 59 | `POST /account/logout` | `app.ts:605-609`, `account-auth.ts:38-40` | `ORIGIN` | None | `200 JSON`: `{ ok: true }` + deletes `nhih_session` cookie |
| 60 | `GET /connect/overview` | `app.ts:614`, `direct-messages.ts:52-71` | `SESSION` | None | `200 JSON`: `{ unread, recent[] (max 4) }` |
| 61 | `GET /connect/directory` | `app.ts:615`, `direct-messages.ts:38-51` | `SESSION` | None | `200 JSON`: `Array<{ id, full_name, job_title, unread, excerpt, last_message_at }>` |
| 62 | `POST /connect/message-actions/delete` | `app.ts:618-622`, `direct-messages.ts:144-150` | `ORIGIN` + `SESSION` | `JSON` (strict): `{ ids: bigint-str[1..50] }` | `200 JSON`: `{ ok: true }` |
| 63 | `POST /connect/message-actions/forward` | `app.ts:623-627`, `direct-messages.ts:152-166` | `ORIGIN` + `SESSION` | `JSON` (strict): `{ peer: uuid, ids: bigint-str[1..50] }` | `200 JSON`: `{ ok: true }` |
| 64 | `POST /connect/message-actions/react` | `app.ts:628-632`, `direct-messages.ts:168-180` | `ORIGIN` + `SESSION` | `JSON` (strict): `{ id: bigint-str, emoji: '👍'\|'❤️'\|'😂'\|'😮'\|'😢'\|'🙏'\|null }` | `200 JSON`: `{ ok: true }` |
| 65 | `GET /connect/messages/:peer` | `app.ts:633`, `direct-messages.ts:72-90` | `SESSION` | Path `:peer` (uuid); Query `?before=<bigint-str>` | `200 JSON`: `Array<{ id, sender_id, recipient_id, body, created_at, read_at, forwarded, attachments[], reply_excerpt, reactions[] }>` (limit 50 DESC) |
| 66 | `POST /connect/messages/:peer` | `app.ts:634-637`, `direct-messages.ts:112-135` | `ORIGIN` + `SESSION` | Path `:peer`; `JSON` (strict): `{ body: 1..4000, replyTo?: bigint-str }` | `201 JSON`: `{ id, sender_id, recipient_id, body, created_at, read_at }` |
| 67 | `POST /connect/messages/:peer/attachments` | `app.ts:638-651`, `direct-messages.ts:96-135` | `ORIGIN` + `SESSION` | `multipart/form-data` (≤15 MB + 64 KB): `file` (1..5), `body?`, `replyTo?` | `201 JSON`: `{ id, sender_id, recipient_id, body, created_at, read_at }` |
| 68 | `GET /connect/attachments/:peer` | `app.ts:653-654`, `direct-messages.ts:193-201` | `SESSION` | Path `:peer` (uuid) | `200 JSON`: `Array<{ message_id, id, name, size }>` (max 50) |
| 69 | `GET /connect/attachments/:message/:upload` | `app.ts:656-691`, `direct-messages.ts:182-191,203-226` | `SESSION` | Path `:message`, `:upload`; Query `?view=inline`; Header `Range` | `200` (`application/octet-stream` or detected media) OR `206 Partial Content` / `416` (`CSP: default-src 'none'; sandbox`) |
| 70 | `POST /connect/read/:peer` | `app.ts:693-697`, `direct-messages.ts:136-142` | `ORIGIN` + `SESSION` | Path `:peer`; `JSON` (strict): `{ through: bigint-str }` | `200 JSON`: `{ ok: true }` |

---

### 1.6 Team Workspace, Personal/Team Files, Live Rooms, Direct Calls, Announcements, Onboarding, Hub Feed & Profile

All routes #71–141 require **`PREVIEW` + `SESSION`** (and **`ORIGIN`** on every `POST`).

| # | Method & Path | File:Line | Extra Auth / Flags | Request Payload / Params | Response Structure |
|---:|---|---|---|---|---|
| 71 | `POST /account/group-memberships/import-staff` | `team-workspace.ts:45-67` | `RBAC(operations_manager)` | None | `200 JSON`: `{ id: uuid, added: number }` |
| 72 | `GET /account/group-memberships` | `team-workspace.ts:69-100` | `RBAC(operations_manager)` | None | `200 JSON`: `{ groups[], staff[], memberships[] }` |
| 73 | `POST /account/group-memberships` | `team-workspace.ts:102-138` | `RBAC(operations_manager)` | `JSON`: `{ group: uuid\|known-dept, account: uuid }` | `200 JSON`: `{ added: bool, groupId: uuid }` |
| 74 | `GET /account/workspace/operations-tasks` | `team-workspace.ts:140-155` | — | None | `200 JSON`: `Array<{ id, title, description, dueDate, recordedAt, status, priority, progress }>` |
| 75 | `GET /account/workspace` | `team-workspace.ts:157-168` | — | None | `200 JSON`: `{ groups[], tasks[], canAssign: bool }` |
| 76 | `GET /account/workspace/:group` | `team-workspace.ts:170-197` | `GROUP` | Path `:group` (uuid) | `200 JSON`: `{ tasks[], documents[], members[] }` |
| 77 | `POST /account/workspace/:group/tasks` | `team-workspace.ts:199-212` | `RBAC(super_admin)` + `GROUP` | `JSON`: `{ title: 1..200, owner: uuid, due: YYYY-MM-DD }` | `201 JSON`: `{ id: uuid }` |
| 78 | `POST /account/workspace/tasks/:task/update` | `team-workspace.ts:214-236` | `GROUP` | `JSON`: `{ status: 'To do'\|'In progress'\|'Blocked'\|'Done', note: 1..2000 }` | `200 JSON`: `{ ok: true }` (posts Hub Feed shoutout on `Done`) |
| 79 | `POST /account/workspace/:group/documents` | `team-workspace.ts:238-248` | `GROUP` | `JSON`: `{ title: 1..200, url: https max 2048, task: uuid\|null }` | `201 JSON`: `{ id: uuid }` |
| 80 | `GET /account/personal-files/list` | `personal-files.ts:140-152` | `GROUP` (if `?group=`) | Query `?group=<uuid>` | `200 JSON`: `{ folders[], files[], shared[], sharedFolders[] }` |
| 81 | `POST /account/personal-files/folders` | `personal-files.ts:154-163` | `GROUP` (if group) | `JSON`: `{ name: 1..100, group?, folder? }` | `201 JSON`: `{ id: uuid }` / `409` |
| 82 | `POST /account/personal-files/upload` | `personal-files.ts:165-181` | `GROUP` (if group) | `multipart/form-data` (≤15 MB): `file`, `folder?`, `group?` | `201 JSON`: `{ id: uuid }` |
| 83 | `GET /connect/shared-files/:peer` | `personal-files.ts:183-193` | — | Path `:peer` (uuid) | `200 JSON`: `Array<{ id, name }>` (max 40) |
| 84 | `GET /account/personal-files/staff` | `personal-files.ts:195-201` | — | None | `200 JSON`: `Array<{ id, full_name, department }>` |
| 85 | `GET /account/personal-files/:file/preview` | `personal-files.ts:215-218` | Owner/Group/Share | Path `:file` (uuid) | `200 JSON`: `{ kind:'txt'\|'csv', text }` OR `{ kind:'document', pageCount, sheetNames? }` OR `{ kind:'images', pages: dataURI[] }` |
| 86 | `GET /account/personal-files/:file/preview/page/:page` | `personal-files.ts:220-231` | Owner/Group/Share | Path `:file`, `:page` (int ≥1) | `200 image/png` |
| 87 | `GET /account/personal-files/:file/download` | `personal-files.ts:233-242` | Owner/Group/Share | Path `:file` (uuid) | `200 application/octet-stream` (`attachment`) |
| 88–95 | `GET /account/personal-files/:item/shares` & `POST .../{share,revoke,rename,move,copy,trash,restore}` | `personal-files.ts:244-314` | Owner or `GROUP` | `JSON` per action (`recipient`, `name`, `folder`, `group?`) | `200 JSON`: `{ everyone, people[] }` or `{ ok: true }` |
| 96–102 | `GET /account/personal-files/folders/:item/shares` & `POST .../{share,revoke,rename,move,trash,restore}` | `personal-files.ts:244-314` | Owner or `GROUP` | `JSON` per action (folders omit `copy`) | `200 JSON`: `{ everyone, people[] }` or `{ ok: true }` |
| 103 | `GET /account/live/sessions` | `live-room.ts:146-162` | — | None | `200 JSON`: `Array<{ id, session_name, scheduled_for, started_at, host, code, host_name, invited, joined, participants }>` |
| 104 | `GET /account/live/history` | `live-room.ts:164-179` | — | None | `200 JSON`: `{ total, recent[] (max 30) }` |
| 105 | `POST /account/live/sessions` | `live-room.ts:181-197` | — | `JSON`: `{ name: 1..100, listed: bool, scheduledFor: ISO\|null }` | `201 JSON`: `{ id, session_name, code, started_at }` |
| 106 | `POST /account/live/code` | `live-room.ts:199-208` | — | `JSON`: `{ code: 12-hex }` | `200 JSON`: `{ id }` / `404` / `409` |
| 107–108 | `POST /account/live/session/:session/{start,end}` | `live-room.ts:210-224` | Host | Path `:session` | `200 JSON`: `{ id }` |
| 109 | `POST /account/live/session/:session/join` | `live-room.ts:226-242` | Listed/Host/Invite/Code | `JSON`: `{ code?: 12-hex }` | `200 JSON`: `{ ok: true }` |
| 110–111 | `GET\|POST /account/live/session/:session/invitees` | `live-room.ts:244-272` | Active presenter | `POST JSON`: `{ account: uuid }` | `200 JSON`: `Array<{ id, full_name, department }>` or `{ ok: true }` |
| 112 | `POST /account/live/session/:session/leave` | `live-room.ts:274-282` | — | Path `:session` | `200 JSON`: `{ ok: true }` |
| 113 | `POST /account/live/session/:session/state` | `live-room.ts:284-314` | Joined attendee | None (heartbeat + poll) | `200 JSON`: `{ id, session_name, host, code, document, page, reviewing, presenter, controls, screen_sharing, pages, name, people[], comments[] (max 250), signals[] }` |
| 114 | `POST /account/live/session/:session/screen-share` | `live-room.ts:316-326` | Presenter | `JSON`: `{ sharing: bool }` | `200 JSON`: `{ ok: true }` |
| 115 | `GET /account/live/session/:session/audio-config` | `live-room.ts:328-334` | Attendee | Path `:session` | `200 JSON`: `{ iceServers[] }` |
| 116 | `POST /account/live/session/:session/audio-signal` | `live-room.ts:336-361` | Active attendee | `JSON` (≤32 KB): `{ peer, connection, type: 'offer'\|'answer', sdp }` | `200 JSON`: `{ ok: true }` / `409` |
| 117 | `POST /account/live/session/:session/present` | `live-room.ts:363-395` | Presenter | `multipart/form-data` (≤10 MB): `file` (PDF ≤40p / PNG / JPEG / WebP) | `201 JSON`: `{ ok: true }` |
| 118 | `GET /account/live/session/:session/page/:document/:page` | `live-room.ts:397-407` | Active attendee (<30s) | Path `:document`, `:page` | `200 image/jpeg\|png\|webp` |
| 119–122 | `POST /account/live/session/:session/{stage,reclaim,handoff,comment}` | `live-room.ts:409-455` | Presenter / Host / Attendee | `stage`: `{ document, page, reviewing }`; `handoff`: `{ account }`; `comment`: `{ document, page, body }` | `200`/`201 JSON`: `{ ok: true }` |
| 123 | `GET /account/direct-calls/config` | `direct-calls.ts:44-49` | — | None | `200 JSON`: `{ enabled: bool, iceServers[] }` |
| 124 | `GET /account/direct-calls/inbox` | `direct-calls.ts:56-67` | `NHIH_DIRECT_CALLS=1` | None | `200 JSON`: `Array<{ id, caller, recipient, state, created_at, expires_at, peer_name }>` (max 12) |
| 125 | `POST /account/direct-calls/start` | `direct-calls.ts:68-89` | `NHIH_DIRECT_CALLS=1` | `JSON`: `{ peer: uuid, offer: 1..48000 }` | `201 JSON`: `{ id: uuid }` / `409` |
| 126 | `GET /account/direct-calls/session/:id` | `direct-calls.ts:90-101` | `NHIH_DIRECT_CALLS=1` + Participant | Path `:id` | `200 JSON`: `{ id, caller, recipient, state, offer, answer }` |
| 127 | `POST /account/direct-calls/session/:id` | `direct-calls.ts:102-117` | `NHIH_DIRECT_CALLS=1` + Participant | `JSON`: `{ action: 'accept', answer } \| { action: 'decline'\|'end' }` | `200 JSON`: `{ ok: true }` / `409` |
| 128 | `GET /account/announcements` | `staff-announcements.ts:24-31` | — | None | `200 JSON`: `Array<{ id, title, body, published_at, author }>` (max 10) |
| 129 | `POST /account/announcements` | `staff-announcements.ts:32-44` | `RBAC(operations_manager\|super_admin)` | `JSON`: `{ title: 1..120, body: 1..2000 }` | `201 JSON`: `{ id }` |
| 130 | `GET /account/onboarding` | `staff-onboarding.ts:53-58` | — | None | `200 JSON`: `staff_onboarding` row or `null` |
| 131 | `POST /account/onboarding/read` | `staff-onboarding.ts:60-70` | — | `JSON`: `{ version: int ≥1 }` | `200 JSON`: updated row / `409` |
| 132 | `GET /account/onboarding/manage` | `staff-onboarding.ts:72-84` | `RBAC(operations_manager\|super_admin)` | None | `200 JSON`: `Array<staff_profiles + onboarding>` |
| 133 | `POST /account/onboarding/manage` | `staff-onboarding.ts:86-107` | `RBAC(operations_manager\|super_admin)` | `JSON`: `{ memberId, supervisor, buddy, orientation (ISO), venue, assignment, access }` | `200 JSON`: `{ saved: true }` |
| 134 | `POST /account/onboarding/manage/access` | `staff-onboarding.ts:109-119` | `RBAC(operations_manager\|super_admin)` | `JSON`: `{ memberId, access }` | `200 JSON`: `{ saved: true }` / `409` |
| 135 | `GET /account/hub-feed` | `hub-feed.ts:29-55` | — | None | `200 JSON`: `{ posts[] (max 30, 20 comments/post), groups[], introductionPending: bool }` |
| 136 | `POST /account/hub-feed` | `hub-feed.ts:56-73` | `GROUP` (if `audience`) | `JSON`: `{ kind:'poll', title, options[2..6], closes, audience } \| { kind:'shoutout', title, body, audience } \| { kind:'intro', body, audience }` | `201 JSON`: `{ id }` |
| 137 | `POST /account/hub-feed/:id/action` | `hub-feed.ts:74-97` | Audience check | `JSON`: `{ kind:'vote', choice:1..6 } \| { kind:'react', active } \| { kind:'comment', body }` | `200 JSON`: `{ ok: true }` / `409` |
| 138 | `GET /account/profile` | `staff-account-profile.ts:39-51` | — | None | `200 JSON`: `{ fullName, designation, phone, email, about, updatedAt, hasAvatar, username, groups[] }` |
| 139 | `POST /account/profile` | `staff-account-profile.ts:53-101` | — | `multipart/form-data` (≤512 KB): `fullName, email, phone, designation, about, photo ('keep'\|'remove'\|'replace'), avatar? (JPEG)` | `200 JSON`: updated profile (+ SSE roster refresh) |
| 140 | `GET /account/profile/avatar` | `staff-account-profile.ts:103-109` | — | None | `200 image/jpeg` / `404` |
| 141 | `POST /account/profile/password` | `staff-account-profile.ts:111-137` | — | `JSON`: `{ current, password (12..1024, ≠ current) }` | `200 JSON`: `{ ok: true }` (revokes other sessions) |

### 1.7 Static SPA & PWA Routes (`server/index.ts:12-23`, NOT under `/api`) `[EXISTING]`

Registered only when `dist/index.html` exists: `USE /assets/*` (`L13`), `GET /desk-install-check.html` (`L14`), `GET /desk-manifest.webmanifest` (`L15`), `GET /desk-logo.jpg` (`L16`), `GET /desk-icon.svg` (`L17`), `GET /desk-icon-192.png` (`L18`), `GET /desk-icon-512.png` (`L19`), `GET /desk-sw.js` (`L20`), `GET /desk/sw.js` (`L21`), `GET *` → `./dist/index.html` (`L22`).

---

## 2. HTML-Returning & Redirect Routes Audit `[EXISTING]` vs Mobile API Needs `[PROPOSED]`

| Route | File:Line | Current Behavior `[EXISTING]` | Mobile Compatibility & Required New API `[PROPOSED]` |
|---|---|---|---|
| `GET /report?format=html`<br>`GET /reports/weekly?format=html` | `server/app.ts:204-222` | Returns `text/html` printable report (`reportToHtml`). | **Already has JSON equivalent** (omit `format=html`). Keep HTML option for WebView print/PDF export in Flutter. |
| `GET /notification-ack` | `server/app.ts:463-467` | Returns inline HTML page reading `#<token>` from URL hash and POSTing `{ token }` to `/api/notification-ack`. | **Requires new JSON endpoint:** `GET /api/v1/notifications/acknowledgements/inspect?token=...` (or `POST .../inspect` to keep token out of URL logs) so a Flutter Universal Link / App Link handler can show briefing metadata (week, staff name, task count, expiry) before calling `POST /api/v1/notifications/acknowledgements`. |
| `GET /account/activation` | `server/app.ts:484-489` | Returns full 5.4k-line SSR HTML (`accountPage(true)`) reading `#<token>` from fragment. | **Requires new JSON endpoint:** `POST /api/v1/auth/invitations/verify` (`{ token }`) returning `{ valid, fullName, jobTitle, emailMasked, groupName, expiresAt }` so Flutter onboarding deep links can validate & display invite details before submitting `POST /api/v1/auth/activate`. |
| `GET /account/sign-in` | `server/app.ts:484-489` | Returns full SSR HTML (`accountPage(false)`). | **Covered by proposed** `POST /api/v1/auth/login` + `POST /api/v1/auth/refresh` (no HTML needed). |
| `GET /staff/workspace` | `server/app.ts:490-505` | Returns `302` to `/api/account/sign-in` when unauthenticated; otherwise renders SSR HTML embedding `googleConfig` (`NHIH_GOOGLE_CLIENT_ID`, `NHIH_GOOGLE_PICKER_KEY`, `NHIH_GOOGLE_PROJECT_NUMBER`). | **Requires new JSON endpoint:** `GET /api/v1/bootstrap` returning `{ user, roles, groups, featureFlags: { directCalls, liveRooms, googleWorkspace }, googleConfig: { clientId, projectNumber }, unreadCounts: { messages, tasksOverdue, announcements } }`. Note: `server/google-workspace-ui.ts` is 100% browser-side JS (GIS + Picker) with zero backend endpoints; Flutter should either use native `google_sign_in` + Google APIs directly using `/api/v1/bootstrap` config or defer Gmail/Drive to Phase 5. |
| `GET /desk-install-check.html`<br>`GET *` | `server/index.ts:14,22` | Serves React SPA (`dist/index.html`) and PWA install diagnostic page. | **No mobile API needed** — preserved unchanged for web/TV wallboard and Command Desk PWA. |

---

## 3. Existing Authentication, Session Management, Cryptography & RBAC Audit `[EXISTING]`

### 3.1 Two Disconnected Auth Planes

1. **Shared Operator Code (`server/operator.ts:4-47`, `server/app.ts:93-116`):**
   - Header: `X-Operator-Code` (or JSON `{ code }` to `/unlock` and `/operator/unlock`), verified via `crypto.timingSafeEqual` (`server/operator.ts:6-11`).
   - **Standard Tier (`isValidOperatorCode`, `operator.ts:20-23`):** Falls back to hardcoded `DEFAULT_OPERATOR_CODE = 'nhih-ops'` whenever `OPERATOR_CODE` is unset and `!process.env.VERCEL`. `docker-compose.yml:40` also defaults `OPERATOR_CODE: ${OPERATOR_CODE:-nhih-ops}`.
   - **Strict Tier (`assertVisitorOperatorAccess`, `operator.ts:35-47`):** Rejects missing or default `'nhih-ops'` with `503`. Protects Visitors, Power history/mutation, Staff Workforce/Presence, and Team Notifications.
   - **Limitation:** Zero individual user identity, zero audit trail of *who* performed an action, and no rate limiting on `/unlock` or `X-Operator-Code`.

2. **Staff Account Cookie Sessions (`server/account-auth.ts`, `server/auth-crypto.ts`, `server/staff-activation.ts`, `server/app.ts:506-609`):**
   - **Password Hashing (`server/auth-crypto.ts:3-23`):** Strong `crypto.scrypt` (`N=32768, r=8, p=3, keylen=64, maxmem=64MB`), 32-byte random salt, versioned format `scrypt-v1:<64-hex-salt>:<128-hex-key>`, constant-time verification, 12–1024 byte password policy. Unknown usernames run against a cached dummy scrypt hash (`server/account-auth.ts:5,18`) to mitigate timing enumeration.
   - **Session & Invitation Tokens (`server/auth-crypto.ts:24-29`):** 32 random bytes base64url (43 chars), persisted strictly as SHA-256 hex digest (`auth_sessions.token_hash`, `auth_invitations.token_hash`).
   - **Session Lifecycle (`server/account-auth.ts:19-40`, `server/app.ts:526`):**
     - 8-hour hard expiry (`expires_at = now() + interval '8 hours'`), no sliding renewal, no refresh token.
     - Cookie: `nhih_session=<token>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`.
     - Validated on every request via SQL join across `auth_sessions → auth_accounts → staff_profiles` requiring `revoked_at IS NULL AND expires_at > now() AND a.enabled AND p.active`.
     - Duplicated session lookup in `server/direct-messages.ts:22-33` (`requireAccount`) instead of reusing `account-auth.ts:28-37`.
     - Password change (`server/staff-account-profile.ts:111-137`) verifies current password, atomically updates hash with CAS, revokes all *other* active sessions, and audits `password_changed`.
   - **Login Lookup Defect (`server/account-auth.ts:10-14`):** Email sign-in joins only `auth_invitations.email` (latest consumed invite), ignoring email changes saved in `staff_account_details.email` (`server/staff-account-profile.ts:87`) or `member_notifications.email` (`server/staff.ts:48`).
   - **Invitation & Activation (`server/app.ts:552-603`, `server/staff-activation.ts:7-42`):** 48-hour expiry, prior pending invites revoked on resend, atomic `FOR UPDATE` consumption, hardcoded `ARRAY['staff']` role (`app.ts:576`). **Missing:** password reset flow (promised in `docs/staff-invitations.md:5`).

### 3.2 Staff Identity & RBAC Matrix `[EXISTING]`

Schema (`db/rbac.sql:13`) defines **5 roles**, linked 1:1 from `auth_accounts.member_id` → `staff_profiles.member_id`, plus team scoping via `auth_group_members`:

| Role (`db/rbac.sql:13`) | Actual Backend Enforcement `[EXISTING]` | Gaps / Defects |
|---|---|---|
| `super_admin` | `GET\|POST /account/invitations` (`app.ts:537`), `POST /account/workspace/:group/tasks` (`team-workspace.ts:201`), `POST /account/announcements` (`staff-announcements.ts:34`), `GET\|POST /account/onboarding/manage*` (`staff-onboarding.ts:48`). | **Cannot** access `/account/group-memberships*` unless also assigned `operations_manager` (`team-workspace.ts:47,71,104`). |
| `operations_manager` | `GET\|POST /account/group-memberships*`, `POST /account/announcements`, `GET\|POST /account/onboarding/manage*`. | Cannot mutate Ops Dashboard tasks/visitors/staff/power without also possessing the separate shared `X-Operator-Code`. |
| `staff` | Default role for all activated accounts; scoped to own profile, DMs, personal files, and joined `auth_groups` workspaces/live rooms. | Cannot read colleague avatars (`GET /staff/:id/avatar` requires `STRICT_OP`), cannot update own assigned Ops tasks, cannot log own presence. |
| `program_lead` | **NOT CHECKED ANYWHERE** in `server/*.ts`. | Treated identically to `staff`. |
| `executive_viewer` | **NOT CHECKED ANYWHERE** in `server/*.ts`. | **Security gap:** Can post to Hub Feed, send DMs, upload 15 MB files, host Live Rooms, and start Direct Calls despite "viewer" role name. |

---

## 4. Recommended Mobile Authentication Strategy (Preserving Accounts + Future Cognito) `[PROPOSED]`

### 4.1 Design Goals
- Preserve all existing `staff_profiles`, `auth_accounts`, `auth_account_roles`, `auth_groups`, and `scrypt-v1` password hashes with **zero password resets**.
- Keep the existing SSR Staff Portal (`/staff/workspace`) working identically via `nhih_session` cookies + `Origin` CSRF check.
- Eliminate browser `Origin` spoofing and cookie-jar fragility for native Flutter (Android/iOS).
- Support zero-downtime migration to **AWS Cognito User Pools** later.

### 4.2 Dual-Transport Auth Middleware Architecture `[PROPOSED]`

```mermaid
flowchart LR
    Client["Client Request"] --> Detect{"Auth Header or Cookie?"}
    Detect -->|"Authorization: Bearer <token> on /api/v1/*"| Bearer["Verify Access Token (Local JWT or Cognito JWKS) -> Bypass Origin CSRF"]
    Detect -->|"Cookie: nhih_session on /api/account/* or /staff/workspace"| Cookie["Verify Origin Header + SHA-256 auth_sessions lookup (Existing SSR Portal)"]
    Detect -->|"X-Operator-Code on legacy /api/*"| OpCode["Existing Command Desk Operator Code (Deprecated for Mobile)"]
    Bearer --> Identity["Unified ActorContext: { accountId, memberId, roles[], groups[], authSource }"]
    Cookie --> Identity
    Identity --> Policy["Unified RBAC + Group Policy Guard"]
```

### 4.3 Phase 1: Native Mobile Bearer + Rotating Refresh Tokens (Immediate, Postgres-Backed) `[PROPOSED]`

1. **Short-lived Access Token (15 min):** Signed JWT (`EdDSA` or `RS256` with `kid`, private key in AWS Secrets Manager) containing `{ sub: account_id, mid: member_id, roles, ver: token_version, iat, exp, iss: 'nhih-api', aud: 'nhih-mobile' }`. Still allow fast revocation via `token_version` (cached in Redis or checked on sensitive mutations) when `password_changed`, `enabled = false`, or `staff_profiles.active = false`.
2. **Rotating Opaque Refresh Token (30 days):** 32 random bytes base64url, stored strictly as SHA-256 hash in a new `auth_refresh_tokens` table (`token_hash PK`, `family_id uuid`, `account_id FK`, `device_id`, `platform`, `expires_at`, `rotated_at`, `revoked_at`, `last_used_at`).
   - Every `POST /api/v1/auth/refresh` issues a new access+refresh pair and marks the prior token `rotated_at = now()`.
   - **Reuse detection:** If an already-rotated token is presented again, revoke the entire `family_id` and log `refresh_token_reuse` to `auth_audit`.
   - Password change (`POST /api/v1/profile/password`) revokes all `auth_sessions` AND all `auth_refresh_tokens` (except current device if requested).
3. **Flutter Client Storage:** Store access + refresh tokens exclusively in `flutter_secure_storage` (iOS Keychain `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` + Android EncryptedSharedPreferences / Keystore). Attach via a single `Dio` `QueuedInterceptor` that serializes 401 refresh retries.
4. **Bypass `Origin` CSRF for Bearer-Authenticated `/api/v1/*`:** Because browsers never attach `Authorization: Bearer` automatically across origins, CSRF does not apply to Bearer tokens. Keep `Origin === NHIH_ACCOUNT_ORIGIN` strictly on cookie-authenticated routes (`server/app.ts:87-90`).
5. **Unify Operator Desk Capabilities into RBAC:** On `/api/v1/*`, grant `operations_manager` and `super_admin` Bearer tokens direct access to Ops Tasks, Visitors, Staff Presence, Power, and Team Notifications (audited with `actor.accountId`), removing any need to embed a shared `OPERATOR_CODE` inside the Flutter binary.
6. **Add Password Reset & Email Login Fix:** Fix login email lookup (`server/account-auth.ts:10-14`) to check `staff_account_details.email` and `member_notifications.email` in addition to `auth_invitations.email`; add `POST /api/v1/auth/password-reset/{request,confirm}` using single-use 1-hour SHA-256 tokens.

### 4.4 Phase 2: Future AWS Cognito User Pool Integration Path `[PROPOSED]`

1. **Identity Abstraction Table:** Add `auth_identities(id uuid PK, account_id uuid FK -> auth_accounts, provider text CHECK (provider IN ('local','cognito')), external_sub text, email text, created_at timestamptz, UNIQUE (provider, external_sub))`.
2. **Zero-Reset Migration via Cognito `UserMigration_Authentication` Lambda Trigger:**
   - When a staff member signs into Cognito for the first time, Cognito invokes the migration Lambda, which calls an internal VPC-only Hono verification endpoint (`POST /internal/auth/verify-legacy`) checking `auth-crypto.ts:verifyPassword` against existing `scrypt-v1` hashes in RDS.
   - On match, Cognito automatically creates the Cognito user with their existing password and writes the `(account_id, 'cognito', sub)` row into `auth_identities`.
3. **Token Verification Swap:** Update the Hono `BearerAuthMiddleware` to verify `iss` against either the local signing key or the Cognito User Pool JWKS endpoint (`https://cognito-idp.<region>.amazonaws.com/<poolId>/.well-known/jwks.json`), then resolve `ActorContext` via `auth_identities.external_sub -> auth_accounts` so **PostgreSQL remains the authoritative store for `member_id`, `roles`, and `auth_groups`**.
4. **Flutter Impact:** Zero changes to business API calls—only the login/refresh client swaps from `/api/v1/auth/login` to Cognito Hosted UI (PKCE via `flutter_appauth`) or `amplify_auth_cognito`.

---

## 5. Reusable Backend Services & Refactoring Boundaries `[EXISTING]` → `[PROPOSED]`

All domain logic already lives inside the Hono TypeScript codebase. No duplicate Flutter backend is needed; however, modules fall into two categories:

### 5.1 Directly Reusable Service Modules `[EXISTING]`

| Domain | Existing Module & Reusable Exports (`file:line`) | Reuse Strategy for `/api/v1/*` `[PROPOSED]` |
|---|---|---|
| **Dashboard Statistics & Reports** | `src/utils/metrics.ts`: `teamMetrics` (`L278`), `memberWorkloads` (`L317`), `priorityTasks` (`L337`), `dueTodayTasks` (`L358`), `overdueTasks` (`L368`), `periodSeries` (`L390`), `periodCompletionRate` (`L452`), `statusBreakdown` (`L460`), `districtWorkload` (`L517`), `pipeStatus` (`L562`), `currentOrNextMeeting` (`L200`), `startingSoon` (`L212`).<br>`src/utils/report.ts`: `parseReportPeriod` (`L93`), `buildOpsReport` (`L98`), `reportToHtml` (`L195`). | Build a thin `GET /api/v1/dashboard/summary` endpoint that computes KPIs, overdue counts, visitor summary (`visitors.ts:96`), power status (`power.ts:11`), and district load server-side so Flutter does **not** have to download the entire `OpsState` snapshot just to render home stats. |
| **Core Ops Domain Logic** | `server/ops.ts`: `viewState` (`L35`), `tickOverdue` (`L44`), `addTask` (`L61`), `updateTask` (`L74`), `addMeeting` (`L107`), `updateMeeting` (`L115`), `addActivity` (`L135`), `addActionItem` (`L159`), `convertAction` (`L206`), `addHubLog` (`L243`), `remove*` (`L270-310`).<br>`server/db.ts`: `getAssignedTasks` (`L118`). | Preserve validation/state rules from `ops.ts`, but **replace `server/db.ts` snapshot storage with row-level SQL repositories** (Section 6 & 8) so `GET /api/v1/tasks` returns paginated rows instead of whole snapshots. |
| **Staff Directory & Presence** | `server/staff.ts`: `listStaff` (`L16`), `saveStaff` (`L32`), `staffAvatar` (`L57`), `recordPresence` (`L67`), `profile` & `presence` Zod schemas (`L8-9`).<br>`server/account-auth.ts`: `login` (`L6`), `identity` (`L28`), `logout` (`L38`).<br>`server/staff-activation.ts`: `activate` (`L7`).<br>`server/auth-crypto.ts`: `hashPassword`, `verifyPassword`, `newSessionToken`, `sessionTokenHash` (`L9-29`). | Reuse directly! Add a staff-authenticated avatar route (`GET /api/v1/staff/:memberId/avatar` checking `SESSION`/Bearer instead of `STRICT_OP`) and self-presence route (`POST /api/v1/profile/presence` scoping `member_id = actor.memberId`). |
| **Direct Messaging** | `server/direct-messages.ts`: `directory` (`L38`), `overview` (`L52`), `history` (`L72`), `readAttachments` (`L96`), `send` (`L112`), `markRead` (`L136`), `deleteForSelf` (`L144`), `forward` (`L152`), `react` (`L168`), `downloadAttachment` (`L182`), `conversationAttachments` (`L193`), `attachmentMediaType` (`L203`). | Best-structured service module in the repo—reuse directly behind `/api/v1/messages/*` after removing duplicated `requireAccount` (`L22`) in favor of shared `ActorContext` and swapping `bytea` storage for S3. |
| **Visitors & Power** | `server/visitors.ts`: `getVisitorSummary` (`L96`), `listVisitorRegister` (`L125`), `syncVisitorsFromGoogleSheets` (`L241`), `registerWalkIn` (`L246`), `checkInVisit` (`L300`), `checkOutVisit` (`L370`).<br>`server/power.ts`: `powerStatus` (`L11`), `powerHistory` (`L16`), `changePower` (`L20`). | Reuse directly behind `/api/v1/visitors/*` and `/api/v1/power/*` with pagination added to `listVisitorRegister`. |
| **Notifications** | `server/team-notifications.ts`: `listNotifications` (`L9`), `saveNotification` (`L39`), `acknowledgeNotification` (`L57`), `controlReminder` (`L67`). | Reuse directly for operator controls + ack confirmation; extend with a new `device_push_tokens` service for FCM/APNs push delivery. |
| **Document Previews** | `server/file-preview.ts`: `filePreview` (`L29`).<br>`server/document-preview.ts`: `getPreviewDocument` (`L75`), `renderPreviewPage` (`L112`). | Reuse conversion logic, but back cached PDFs/rendered PNG pages with S3 instead of local 120 MB RAM Map (`document-preview.ts:19`). |

### 5.2 Route-Coupled Modules Requiring Thin Service Extraction `[EXISTING]` → `[PROPOSED]`

These modules currently embed SQL directly inside Hono route handlers and read `getCookie(c, 'nhih_session')` directly; extract their SQL into pure `services/*` functions taking `(pool, actor, input)` so both legacy SSR routes and `/api/v1/*` call the exact same service layer:
- **Team Workspace & Groups:** `server/team-workspace.ts:44-249`
- **Personal & Team Files:** `server/personal-files.ts:134-315` (contains clean internal helpers `teamMember`, `mutate`, `checkFolder`, `sharedItems`, `readableFile` at `L80-213` that only need to be exported)
- **Announcements:** `server/staff-announcements.ts:23-45`
- **Staff Onboarding:** `server/staff-onboarding.ts:44-120`
- **Staff Account Profile:** `server/staff-account-profile.ts:38-138`
- **Hub Feed:** `server/hub-feed.ts:28-98`
- **Live Presentation Rooms:** `server/live-room.ts:127-456`
- **Direct Calls:** `server/direct-calls.ts:43-118`

---

## 6. Multi-Task ECS Fargate Compatibility Audit `[EXISTING]` → `[PROPOSED]`

### 6.1 Exhaustive Audit of In-Memory State, Caches, Singletons & Locks `[EXISTING]`

| # | Location (`file:line`) | Symbol | Failure Mode at `N >= 2` ECS Fargate Tasks | Required Remediation `[PROPOSED]` |
|---:|---|---|---|---|
| 1 | `server/db.ts:11` | `let memory: Snapshot \| null` | **CRITICAL DATA LOSS / SPLIT-BRAIN:** Task A mutates Postgres + Task A `memory`. Task B retains stale `memory` forever (`snapshot()` never re-reads core tables) and wipes Task A's changes on its next write or 15s `tickOverdue`. | **Eliminate `memory` snapshot cache**; migrate ops CRUD (`server/ops.ts`/`postgres.ts`) to row-level SQL queries against RDS. |
| 2 | `server/db.ts:12` | `let loading: Promise<Snapshot> \| null` | Concurrent cold boots race to seed empty DB. | Remove seeding from app boot; seed via one-off ECS migration job. |
| 3 | `server/hub.ts:5` | `const clients = new Set<Send>()` | **BROKEN SSE FANOUT:** `broadcast()` only reaches SSE clients on the mutating task. | Back `hub.ts` with **ElastiCache Redis Pub/Sub** (or PostgreSQL `LISTEN/NOTIFY`) so every task forwards events to its local SSE/WS clients. |
| 4 | `server/live-room.ts:61` | `const audioSignals = new Map<...>()` | **100% BROKEN WEBRTC SIGNALING:** Offer posted to Task A is invisible to viewer polling Task B; answer fails with HTTP `409`. | Move `audioSignals` to **Redis** (`HSET`/`EXPIRE 45s`) or a `live_room_signals` PostgreSQL table (matching `staff_direct_calls`). |
| 5 | `server/app.ts:506` | `const loginAttempts = new Map<...>()` | Multiplies brute-force allowance by `N`; unlock on Task A doesn't clear Task B; **global 1,000-key cap causes trivial global login DoS**. | Replace with **Redis sliding-window rate limiter** keyed by `(ip, identifier)` + separate per-account backoff (no global map ceiling). |
| 6 | `server/document-preview.ts:19-21` | `documents` Map (≤120 MB RAM), `conversions` Map, `activePageRenders` | **CACHE THRASHING & OOM RISK:** `/preview` converts on Task A, `/preview/page/1` misses on Task B and re-runs LibreOffice `soffice` on every task. | Cache converted PDF & rendered PNGs in **S3** keyed by `sha256(file)` + coordinate single-flight conversion lock in Redis. |
| 7 | `server/live-room.ts:92`<br>`server/file-preview.ts:27` | `renderingPdf`, `renderingHeic` | Per-task boolean locks only; inconsistent 429/503 across tasks. | Acceptable per-task CPU guard if sized per task, or offload conversion to async SQS + dedicated preview worker. |
| 8 | `server/postgres.ts:21,38` | `let pool: pg.Pool \| null` | Default `max: 10`, no TLS/timeouts, **missing `pool.on('error')` crashes Node on RDS Multi-AZ failover**; `N × 10` risks exhausting RDS `max_connections`. | Add `pool.on('error', ...)`, set `connectionTimeoutMillis`/`idleTimeoutMillis`/`statement_timeout`, enable TLS, and route via **Amazon RDS Proxy**. |
| 9 | `server/closing-checkout.ts:16-17` | `completed`, `running` | Safe via PG advisory lock + PK table, but all `N` tasks redundantly poll every 15s. | Remove from app `setInterval`; run as **EventBridge Scheduler → ECS Scheduled Task**. |
| 10 | `server/power.ts:3`, `direct-messages.ts:8`, `staff-announcements.ts:10`, `staff-onboarding.ts:8`, `staff-account-profile.ts:14`, `personal-files.ts:25`, `hub-feed-storage.ts:3`, `direct-calls.ts:9`, `live-room.ts:19`, `visitors.ts:19` | Per-module lazy DDL flags | Cold-start DDL race across `N` tasks (`power.ts:7` and `migratePostgres()` lack advisory locks; `migratePostgres()` runs `ALTER TABLE` taking `ACCESS EXCLUSIVE` locks on **every** snapshot read/write!). | Remove **all** runtime DDL from request paths; run ordered migrations exclusively via CI/CD ECS migration task. |
| 11 | `server/google-sheets.ts:36`<br>`server/account-auth.ts:5` | `cachedToken`, `dummy` scrypt hash | Benign per-task caches (no correctness impact). | Keep as-is (optional: share Google token in Redis). |
| 12 | `server/persist.ts:28` | `let blobBroken = false` | Sticky circuit breaker for Vercel Blob (irrelevant on AWS Postgres). | Retire Vercel Blob / KV paths in AWS deployment profile. |

### 6.2 SSE, Real-Time Messaging & Graceful Shutdown Audit `[EXISTING]` → `[PROPOSED]`

- **SSE 4-Second DB Storm (`server/app.ts:224-242`):** Every `/api/stream` client loops `stream.sleep(4000)` calling `repo.getState()` (2 Postgres queries + full `OpsState` serialization per client every 4s). **Fix `[PROPOSED]`:** Switch to event-driven Redis Pub/Sub notifications with lightweight `: keepalive\n\n` SSE comments every 25s (keeping ALB 60s idle timeout alive without touching RDS).
- **Missing Graceful Shutdown (`server/index.ts:37-47`):** No `SIGTERM`/`SIGINT` listener. During ECS rolling deploys, active SSE streams block drain until ECS sends `SIGKILL` after 30s. **Fix `[PROPOSED]`:** Catch `SIGTERM`, immediately close SSE streams, call `server.close()`, await in-flight requests, and `await pool.end()`.
- **Real-Time Messaging & Calls for Flutter:** Currently, DMs poll every 3s (`messages-ui.ts:817`), Direct Calls poll every 3.5s (`direct-calls-ui.ts:232`), and Live Rooms poll every 1.5s (`live-room-ui.ts:262`). Mobile OSes throttle background polling and drain battery. **Fix `[PROPOSED]`:**
  - Foreground real-time: Add an authenticated WebSocket (or SSE) gateway (`/api/v1/realtime`) backed by Redis Pub/Sub pushing compact events (`dm.received`, `call.ringing`, `task.updated`, `announcement.published`, `live.state`).
  - Background wake-up: Send **FCM (Android)** and **APNs / PushKit VoIP (iOS)** via **Amazon SNS** on DM receipt, incoming Direct Call, task assignment/overdue, and announcements.

### 6.3 Scheduled Jobs Audit `[EXISTING]` → `[PROPOSED]`

| Job (`file:line`) | Current Implementation `[EXISTING]` | Multi-Task / Cloud Defect | AWS Replacement `[PROPOSED]` |
|---|---|---|---|
| **Overdue Task Ticker** (`server/index.ts:25-29`, `db.ts:228-233`) | `setInterval(..., 15000)` inside every Node process. | Uncoordinated across `N` tasks; rewrites entire snapshot from stale `memory`; duplicates `activity_events`. | EventBridge Scheduler (every 1–5 min) → ECS Task/Lambda executing atomic `UPDATE tasks SET status='overdue' WHERE ... RETURNING id` + publishing Redis event. |
| **16:30 Closing Auto-Checkout** (`server/index.ts:31-35`, `closing-checkout.ts:8-67`) | `setInterval(..., 15000)` inside every Node process; matches only `16:30–16:34` Freetown (`L10-11`). | **Missed-window hazard:** Any 5-min outage or cold-start delay past `16:34` skips checkout for the entire day. | **EventBridge Scheduler** (`cron(30 16 ? * MON-FRI *)`, `Africa/Freetown`) → ECS RunTask; widen cutoff check to `>= 16:30` for current date (idempotency already guaranteed by `command_desk_closing_runs(cutoff PK)`). |
| **6-Hour Task Reminders** (`scripts/task-reminders.py:1-155`) | Host Python cron; `fcntl.flock` on `/var/lib/nhih-monitor/task-reminders.lock` (`L95`); shells out to `psql -d nhih`; Gmail token at `/var/lib/nhih-monitor/oauth/token.json`; dead `DDL` string (`L25-33`); hardcoded Tailscale URL (`L49`). | Local `flock`, local `psql`, and `/var/lib/*` do not exist in Fargate; race condition without distributed lock. | **ECS Scheduled Task** (EventBridge every 15 min) using `psycopg` + `DATABASE_URL` + `pg_try_advisory_lock(hashtext('nhih-task-reminders'))` + Secrets Manager / **Amazon SES** + `APP_ORIGIN` env var. |
| **Weekly & Overdue Briefings** (`scripts/team-notifications.py:1-161`) | Host Python cron; local `psql -d nhih` (`L20`); `/var/lib/nhih-monitor/oauth/token.json` (`L17`); hardcoded Tailscale URLs (`L49,118,130`). | Cannot connect to RDS or run inside Fargate as written. | **ECS Scheduled Task** (EventBridge weekly Mon 08:00 Freetown) using `psycopg` + `DATABASE_URL` + **Amazon SES** (or Secrets Manager) + `APP_ORIGIN` env var. |

---

## 7. Filesystem & Binary Storage Dependencies Audit (EFS vs S3) `[EXISTING]` → `[PROPOSED]`

**Conclusion on Amazon EFS:** **EFS is NOT required.** Once local JSON mirrors, disk secrets, and disk lockfiles are removed, every runtime write is short-lived per-request temp scratch that runs cleanly on **Fargate ephemeral storage** (20 GiB default, configurable up to 200 GiB), while durable binaries belong in **Amazon S3**.

| Category | Exact Locations (`file:line`) | Current Behavior `[EXISTING]` | AWS Storage Target `[PROPOSED]` |
|---|---|---|---|
| **A. Read-Only Bundled Assets** | `server/index.ts:12-23` (`dist/`), `server/postgres.ts:48` (`db/schema.sql`), `direct-messages.ts:14,17`, `live-room.ts:30-47`, `personal-files.ts:33`, `staff-account-profile.ts:21`, `staff-announcements.ts:16`, `server/env.ts:6-9` | Baked into Docker image (`Dockerfile:30-35`). `postgres.ts:48` re-reads `db/schema.sql` synchronously on every ops read/write. | Keep `dist/` baked into container (and optionally publish `dist/assets/*` to S3 + CloudFront). Remove all runtime `db/*.sql` reads once migrations move to CI/CD. |
| **B. Ephemeral Subprocess Scratch** | `server/document-preview.ts:24,52-66,117-126` (`soffice`, `pdfinfo`, `pdftoppm`), `server/file-preview.ts:41-55` (`heif-convert`), `server/live-room.ts:105-123` (`pdftoppm`) | Uses `mkdtemp(join(tmpdir(), ...))` with `finally { rm(...) }` cleanup; ~50–100 MB peak disk/request. Native binaries installed in `Dockerfile:21-25`. | Keep on **Fargate `/tmp` ephemeral storage** (writable tmpfs/ephemeral volume even with `readonlyRootFilesystem: true`). Cache generated PDFs & PNG pages in **S3**. |
| **C. Durable Local State (BLOCKER)** | `server/persist.ts:20-22,160-176,200-204` (`data/ops-state.json` written synchronously on **every** Postgres write!), `scripts/docker-entrypoint.ts:43-113` (`data/` & `backups/`) | Synchronous `writeFileSync` blocks event loop and fails on read-only FS or diverges across Fargate tasks. | **Disable local file mirror when `PERSISTENCE=postgres`.** Use **RDS automated snapshots** + optional nightly `pg_dump` to versioned **S3 backup bucket**. |
| **D. Disk Secrets & Lockfiles (BLOCKER)** | `server/invitation-email.ts:11-12`, `scripts/team-notifications.py:17`, `scripts/task-reminders.py:39,95-96` (`/var/lib/nhih-monitor/oauth/token.json`, `/var/lib/nhih-monitor/task-reminders.lock`), `server/google-sheets.ts:47-59` (`GOOGLE_SERVICE_ACCOUNT_KEY_FILE`) | Hardcoded host paths unavailable in Fargate. (`google-sheets.ts:61-79` already supports `GOOGLE_SERVICE_ACCOUNT_JSON` env var!) | Inject `GOOGLE_SERVICE_ACCOUNT_JSON` and Gmail OAuth JSON via **AWS Secrets Manager** (or migrate email to **Amazon SES**); replace `flock` with PostgreSQL `pg_try_advisory_lock`. |
| **E. PostgreSQL `bytea` Binaries (S3 Migration Priority)** | 1. `personal_files.content` (`db/personal-files.sql:13`, `server/personal-files.ts:177,206,284`, ≤15 MB)<br>2. `direct_message_uploads.content` (`db/direct-message-attachments.sql:4`, `app.ts:638-691`, ≤15 MB; **full 15 MB fetched from PG on every HTTP Range chunk!**)<br>3. `live_pages.bytes` (`db/live-room.sql:16`, `live-room.ts:384,401`, ≤15 MB, never purged)<br>4. `staff_account_details.avatar` (`db/staff-account-profile.sql:5`, ≤512 KB) | Buffered completely in Node RAM and PostgreSQL TOAST/WAL; no storage quotas; trashed/soft-deleted records never reclaimed. | Migrate to **private Amazon S3 bucket** (SSE-KMS, Block Public Access):<br>• Keys: `personal-files/{org}/{id}`, `dm-attachments/{id}`, `live-pages/{roomId}/{docId}/{page}.jpg`, `avatars/{accountId}.jpg`, `previews/{sha256}/page-{n}.png`.<br>• Store `s3_key`, `size_bytes`, `sha256`, `mime_type` in PG.<br>• Use **presigned PUT/GET URLs** (5–15 min TTL) for mobile uploads & Range video/audio playback, offloading memory & bandwidth from Fargate.<br>• Add S3 lifecycle rules (e.g., expire `previews/` after 7 days, `live-pages/` 30 days after `ended_at`). |

---

## 8. Database Schema Review & Ordered Migration Strategy `[EXISTING]` → `[PROPOSED]`

### 8.1 Critical Schema Hazards Found `[EXISTING]`

1. **Dead Base DDL for Task Reminders (Crashes Fresh DBs):** `db/task-reminder-controls.sql:2-3` runs `ALTER TABLE task_reminder_cycles`, but `task_reminder_cycles`, `task_reminder_history`, and `task_reminder_config` exist **only** as an unexecuted string constant `DDL` in `scripts/task-reminders.py:25-33`.
2. **Missing PK on `live_rooms` + Hidden Runtime Trap:** `db/live-sessions.sql:9` drops `live_rooms_pkey`, leaving `live_rooms` with no primary key (breaks AWS DMS / logical replication). **Critical warning:** `server/live-room.ts:24-32` (`ensureSessions()`) checks `NOT EXISTS (... contype='p')` to decide whether to re-run `live-sessions.sql`! Adding `PRIMARY KEY (id)` before removing `ensureSessions()` will cause runtime re-execution of `live-sessions.sql` and crash on `ALTER COLUMN group_id SET NOT NULL`.
3. **Strict `live-sessions.sql` → `live-staff-access.sql` Ordering:** `live-sessions.sql:10` sets `group_id NOT NULL`; `live-staff-access.sql:1` sets `group_id DROP NOT NULL`. Reversing them breaks staff-only live sessions.
4. **Destructive `members` Wipe Prevents FKs:** `server/postgres.ts:134-156` deletes all rows from 9 ops tables (including `members`) on every write—forcing `staff_profiles`, `member_notifications`, `notification_history`, and `task_reminder_cycles` to omit FKs to `members`, and risking FK crashes if `tasks.assigned_by` or `hub_log.author_id` references an ID absent from `staff_profiles`.
5. **Unindexable JSON-Encoded Text Columns (`db/schema.sql:21,33,78,85`):** `tasks.assigned_to`, `tasks.district`, `action_items.assigned_to`, and `action_items.district` store JSON arrays in `TEXT` columns, cast on the fly via `::jsonb ?` (`server/staff.ts:24`, `team-notifications.ts:75`). The B-tree index `tasks_assigned_to_idx` (`schema.sql:138`) cannot accelerate `::jsonb ?` queries.
6. **Missing Indexes & Constraints:**
   - Missing `updated_at` on `tasks`, `meetings`, `activities`, `action_items`, `hub_log`, `auth_accounts`, `workspace_tasks`, `staff_onboarding`, `live_rooms`.
   - Missing indexes on `auth_sessions(expires_at)`, `workspace_task_updates(task_id, id DESC)`, `hub_feed_posts(audience, id DESC)`, `hub_feed_comments(post_id, id DESC)`, `hub_feed_votes(post_id)`, `hub_feed_reactions(post_id)`, `live_attendance(room, seen)`, `live_comments(room, id DESC)`, `direct_messages(reply_to)`, and `tasks(due_date)`.
   - `personal_folders` unique partial indexes (`db/personal-files.sql:44-49`) omit `WHERE deleted_at IS NULL`, so trashed folders block reusing the same folder name.
   - `auth_groups` is unexpectedly defined inside `db/internal-messaging.sql` even though 5 other modules depend on it.

### 8.2 Exact Valid Topological Migration Order for Fresh RDS PostgreSQL 16 `[PROPOSED]`

Consolidate all 24 existing DDL units into numbered SQL migrations tracked by a `schema_migrations(version text PK, checksum text, applied_at timestamptz)` table, executed once per deploy by a dedicated migration runner (`node-pg-migrate`, `golang-migrate`, or a lightweight TypeScript runner using `pg_advisory_lock`):

| Order | Migration File / Extracted Source | Direct Prerequisites | Objects Created / Altered |
|---:|---|---|---|
| `0001` | `db/schema.sql` | *(none)* | `meta`, `members`, `tasks`, `meetings`, `meeting_participants`, `activities`, `activity_participants`, `action_items`, `hub_log`, `activity_events`, `visitor_visits`, `visitor_events` |
| `0002` | `db/staff-workforce.sql` | `0001` (`members`) | `staff_profiles`, `staff_presence_events`, `staff_profile_audit` |
| `0003` | `db/rbac.sql` | `0002` (`staff_profiles`) | `auth_accounts`, `auth_account_roles`, `auth_sessions`, `auth_audit` |
| `0004` | `db/internal-messaging.sql` | `0003` (`auth_accounts`) | `auth_groups`, `auth_group_members`, `direct_messages` |
| `0005` | `db/direct-message-actions.sql` | `0003`, `0004` | Alters `direct_messages`; creates `direct_message_reactions` |
| `0006` | `db/direct-message-attachments.sql` | `0004` | `direct_message_uploads`; alters `direct_messages` (`attachment_ids`, content check) |
| `0007` | `db/staff-invitations.sql` | `0002`, `0003`, `0004` | `auth_invitations` + partial unique index |
| `0008` | `db/staff-account-profile.sql` | `0003` | `staff_account_details` |
| `0009` | `db/staff-announcements.sql` | `0003` | `staff_announcements` |
| `0010` | `db/team-workspace.sql` | `0003`, `0004` | `workspace_tasks`, `workspace_task_updates`, `workspace_documents` |
| `0011` | `db/personal-files.sql` | `0003`, `0004` | `personal_folders`, `personal_files`, `personal_file_shares`, `personal_folder_shares` |
| `0012` | `db/live-room.sql` | `0003`, `0004` | `live_rooms`, `live_attendance`, `live_pages`, `live_comments` |
| `0013` | `db/live-sessions.sql` | `0003`, `0012` | Alters `live_rooms` (drops `live_rooms_pkey`, sets `group_id NOT NULL`) |
| `0014` | `db/live-staff-access.sql` | `0003`, **`0013` (strict!)** | Alters `live_rooms` (`group_id DROP NOT NULL`); creates `live_invitations` |
| `0015` | `db/live-session-visits.sql` | `0003`, `0012` | `live_session_visits` + backfill from `live_attendance` |
| `0016` | `db/live-screen-share.sql` | `0012` | Alters `live_rooms` (`screen_sharing`) |
| `0017` | `db/team-notifications.sql` | *(none)* | `member_notifications`, `notification_history` |
| `0018` | **Extract from `scripts/task-reminders.py:25-33`** | *(none — strict before `0019`!)* | `task_reminder_cycles`, `task_reminder_history`, `task_reminder_config` |
| `0019` | `db/task-reminder-controls.sql` | **`0018` (strict!)** | Alters `task_reminder_cycles`; creates `task_reminder_control_history` |
| `0020` | **Extract from `server/power.ts:7`** | *(none)* | `hub_power_events` |
| `0021` | **Extract from `server/closing-checkout.ts:28-31`** | *(none)* | `command_desk_closing_runs` |
| `0022` | **Extract from `server/staff-onboarding.ts:14-26`** | `0002` | `staff_onboarding` |
| `0023` | **Extract from `server/direct-calls.ts:14-25`** | `0003` | `staff_direct_calls` |
| `0024` | **Extract from `server/hub-feed-storage.ts:7-46`** | `0003`, `0004` | `hub_feed_posts`, `hub_feed_votes`, `hub_feed_reactions`, `hub_feed_comments` |
| `0025` | **NEW: Schema Hardening** *(only after removing runtime `ensureSessions()` in `live-room.ts:24-32`!)* | `0001`–`0024` | `ALTER TABLE live_rooms ADD PRIMARY KEY (id)`; convert `assigned_to`/`district` to `jsonb` + GIN indexes; add missing FK/query indexes & `updated_at`; add `WHERE deleted_at IS NULL` to `personal_folders` unique indexes. |
| `0026` | **NEW: Mobile Auth, Push & S3 Columns** | `0003`, `0006`, `0008`, `0011`, `0012` | Create `auth_refresh_tokens`, `auth_identities`, `auth_password_resets`, `device_push_tokens`; add nullable `s3_key`, `size_bytes`, `sha256`, `mime_type` columns (and drop `NOT NULL` on `bytea` columns) for zero-downtime dual-read S3 backfill. |

---

## 9. Security Vulnerabilities & Production Blockers `[EXISTING]`

### P0 — Critical Security & Data-Loss Blockers

1. **Global Unauthenticated Login DoS (`server/app.ts:506,517-525`):** `loginAttempts.size >= 1000` rejects **every** login globally with `429` for 10 minutes. Submitting 1,000 random usernames locks out the entire organization.
2. **Multi-Task Split-Brain & Snapshot Data Loss (`server/db.ts:11`, `server/postgres.ts:122-308`):** Stale in-memory snapshots + full-table `DELETE` writes cause silent data loss under `N >= 2` ECS tasks or concurrent edits.
3. **Production Backups & Live Sheet ID Tracked in Git (`backups/nhih-ops-state-*.json`, `.env.example:12`, `docs/DOCKER.md:75`, `api/[[...path]].js`):** 4 operational backup files (16 staff, tasks, meetings, events) remain tracked despite `.gitignore:11`; `api/[[...path]].js` is a stale 2.5 MB build artifact.
4. **Unauthenticated Exposure of Internal Operational Data + Wildcard CORS (`server/app.ts:53-60,101,202-242`):** `GET /state`, `/report`, `/reports/weekly`, and `/stream` expose all internal tasks, meeting minutes, hub incidents, and staff rosters with `Access-Control-Allow-Origin: *` and zero auth.
5. **Weak Default Operator Secret & Unthrottled Brute Force (`server/operator.ts:4,17`, `docker-compose.yml:40`, `server/app.ts:111-115,157-167`):** `OPERATOR_CODE` defaults to `'nhih-ops'` off-Vercel, and `/unlock` / `X-Operator-Code` have zero rate limiting.
6. **Unhandled `pg.Pool` Error Event (`server/postgres.ts:38`):** Crashes Node process on RDS Multi-AZ failover or idle socket reset.
7. **Destructive Visitor Test Script Without DB Guard (`scripts/test-visitors.ts:145-147,368-370`):** Executes `DELETE FROM visitor_events; DELETE FROM visitor_visits;` against any configured `DATABASE_URL` with no database-name guard.
8. **Internal Error & Stack Trace Leakage (`server/app.ts:143`, `server/vercel-handler.ts:71`):** Raw PostgreSQL errors (and full stack traces on Vercel) are returned directly to HTTP clients.

### P1 — High-Priority Security & Operational Blockers

9. **RBAC Role Bypass (`db/rbac.sql:13`):** `executive_viewer` and `program_lead` have zero backend write restrictions.
10. **Auto-Restore Browser Cache Resurrection (`src/store/OpsContext.tsx:384-406`, `src/store/cache.ts:18-27`):** Clients persist full `OpsState` in `localStorage` indefinitely and automatically `POST /api/restore` if the server ever returns an empty state.
11. **Zod Validation Holes (`server/validate.ts:3,84-99,160-173,238-245`):** `isoDate` only checks `min(1)` (not ISO syntax); `restoreBody` accepts `z.array(z.any())`; patch schemas allow `assignedTo: []` / `district: []`; core ops endpoints have no string length caps or `bodyLimit`.
12. **Unbounded `bytea` Storage & Missing Quotas (`personal-files.ts`, `direct-messages.ts`, `live-room.ts`):** Any authenticated staff member can exhaust RDS storage; soft-deleted DMs and trashed files never free `bytea` space.
13. **CSP `'unsafe-inline'` & Unauthenticated SSR Source Exposure (`server/app.ts:465,482,484-489`):** `/account/sign-in` serves the full 5.4k-line Connect HTML/JS bundle before login with `script-src 'unsafe-inline'`.
14. **Docker Container Runs as `root` With `devDependencies` (`Dockerfile:28,39-44`):** No `USER` directive; `npm ci` omits `--omit=dev`.
15. **`.env` Precedence Inversion (`server/env.ts:6,22`):** `.env` overrides `.env.local` instead of `.env.local` overriding `.env`.
16. **Stale Email Login (`server/account-auth.ts:10-14`):** Profile email changes are ignored on email sign-in.
17. **Missing `refreshStaffRoster()` on `POST /staff` (`server/app.ts:180`)** and **Inconsistent Personal File Download CSP** (`personal-files.ts:236-241` lacks `Content-Security-Policy: default-src 'none'; sandbox` present on DM attachments at `app.ts:668`).

### P2 — Medium / CI & Governance Gaps

18. **CI Never Triggers on `push` to `main`** (`.github/workflows/staff-preview-ci.yml:3-7`, `mobile-command-desk-check.yml:3-6`); `test-visitors.ts`, `test-staff.ts`, Python scripts, Docker boot, Live Rooms, Hub Feed, and Document Previews have no CI coverage; `scripts/` is excluded from `tsconfig*.json`.
19. **Header Injection Hygiene (`server/invitation-email.ts:34`):** Strip `\r`/`\n` explicitly before interpolating `recipient` into raw MIME headers.
20. **Missed Closing Checkout Window (`server/closing-checkout.ts:10-11`):** 5-minute window (`16:30–16:34`) is fragile to brief downtime.

---

## 10. Proposed Versioned REST API (`/api/v1`) & OpenAPI 3.1 Specification `[PROPOSED]`

### 10.1 Coexistence & Contract Conventions `[PROPOSED]`

- **Non-breaking coexistence:** Mount a new Hono sub-app `app.route('/api/v1', v1)` in `server/app.ts` while leaving existing `/api/*` (React SPA) and `/staff/workspace` + `/api/account/*` + `/api/connect/*` (SSR Staff Portal) untouched during migration.
- **Auth:** `Authorization: Bearer <accessToken>` on all protected `/api/v1/*` routes (no `Origin` CSRF check, no cookie requirement).
- **Pagination:** Standardized cursor pagination (`?cursor=<opaque>&limit=25`, max `100`) returning `{ data: T[], page: { nextCursor: string | null, hasMore: boolean } }`.
- **Errors:** Consistent RFC 9457-inspired envelope `{ error: { code: string, message: string, fields?: Record<string, string>, requestId: string } }`.
- **Direct-to-S3 Binary Uploads:** `POST /api/v1/files/upload-intents` → returns presigned S3 `PUT` URL + `fileId` → Flutter uploads directly to S3 → `POST /api/v1/files/:fileId/complete` verifies size/SHA-256/magic bytes and commits metadata.
- **Uniform Resource Semantics:** Clean RESTful `GET/POST/PATCH/DELETE` with path IDs (`DELETE /api/v1/tasks/:id`), returning only the mutated resource (not the full `OpsState` snapshot), plus `ETag` / `If-Match` optimistic concurrency on tasks and onboarding plans.

### 10.2 OpenAPI 3.1.0 Specification (Core Mobile Surface) `[PROPOSED]`

```yaml
openapi: 3.1.0
info:
  title: NHIH Operations & Staff Connect Mobile API
  version: 1.0.0
  description: >
    Versioned REST API served by the existing Hono backend for the native Flutter
    (Android/iOS) application. Coexists alongside legacy /api/* and SSR /staff/workspace.
servers:
  - url: https://ops.nhih.gov.sl/api/v1
    description: Production (AWS ALB / CloudFront)
  - url: https://staging.ops.nhih.gov.sl/api/v1
    description: Staging

security:
  - bearerAuth: []

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: Short-lived (15m) local EdDSA/RS256 JWT or AWS Cognito Access Token.

  schemas:
    ErrorResponse:
      type: object
      required: [error]
      properties:
        error:
          type: object
          required: [code, message, requestId]
          properties:
            code: { type: string, example: VALIDATION_ERROR }
            message: { type: string }
            fields:
              type: object
              additionalProperties: { type: string }
            requestId: { type: string, format: uuid }

    PageMeta:
      type: object
      required: [nextCursor, hasMore]
      properties:
        nextCursor: { type: [string, "null"] }
        hasMore: { type: boolean }

    AuthTokens:
      type: object
      required: [accessToken, refreshToken, expiresIn, tokenType, user]
      properties:
        accessToken: { type: string }
        refreshToken: { type: string }
        expiresIn: { type: integer, example: 900 }
        tokenType: { type: string, const: Bearer }
        user: { $ref: "#/components/schemas/StaffIdentity" }

    StaffIdentity:
      type: object
      required: [id, memberId, username, fullName, jobTitle, roles, groups]
      properties:
        id: { type: string, format: uuid }
        memberId: { type: string }
        username: { type: string }
        fullName: { type: string }
        jobTitle: { type: string }
        department: { type: string }
        email: { type: [string, "null"], format: email }
        phone: { type: [string, "null"] }
        about: { type: [string, "null"] }
        avatarUrl: { type: [string, "null"], format: uri }
        roles:
          type: array
          items:
            type: string
            enum: [super_admin, operations_manager, program_lead, staff, executive_viewer]
        groups:
          type: array
          items:
            type: object
            required: [id, name]
            properties:
              id: { type: string, format: uuid }
              name: { type: string }

    DashboardSummary:
      type: object
      required: [generatedAt, tasks, visitors, power, meetings, hubLog]
      properties:
        generatedAt: { type: string, format: date-time }
        tasks:
          type: object
          properties:
            total: { type: integer }
            completed: { type: integer }
            inProgress: { type: integer }
            overdue: { type: integer }
            dueToday: { type: integer }
            completionRate: { type: number }
        visitors:
          type: object
          properties:
            checkedInCount: { type: integer }
            totalVisits: { type: integer }
            activePurposes: { type: array, items: { type: string } }
        power:
          type: object
          properties:
            source: { type: [string, "null"], enum: [grid, generator, null] }
            changedAt: { type: [string, "null"], format: date-time }
        meetings:
          type: object
          properties:
            todayCount: { type: integer }
            nextMeeting: { type: [object, "null"] }
        hubLog:
          type: object
          properties:
            pipeStatus: { type: string, enum: [healthy, warning, critical] }
            openIncidents: { type: integer }

    Task:
      type: object
      required: [id, title, assignedTo, assignedBy, priority, status, progress, dueDate, workKind, district]
      properties:
        id: { type: string }
        title: { type: string, maxLength: 200 }
        description: { type: string, maxLength: 4000 }
        assignedTo: { type: array, items: { type: string }, minItems: 1 }
        assignedBy: { type: string }
        priority: { type: string, enum: [critical, high, medium, low] }
        status: { type: string, enum: [not_started, in_progress, under_review, completed, overdue] }
        progress: { type: integer, minimum: 0, maximum: 100 }
        dueDate: { type: string, format: date-time }
        workKind: { type: string }
        district: { type: array, items: { type: string }, minItems: 1 }
        facility: { type: string }
        emrPhase: { type: [string, "null"], enum: [align, prepare, build, integrate, train, launch, null] }
        updatedAt: { type: string, format: date-time }

    Announcement:
      type: object
      required: [id, title, body, publishedAt, author]
      properties:
        id: { type: string }
        title: { type: string, maxLength: 120 }
        body: { type: string, maxLength: 2000 }
        publishedAt: { type: string, format: date-time }
        author: { type: string }

    DirectMessage:
      type: object
      required: [id, senderId, recipientId, body, createdAt]
      properties:
        id: { type: string }
        senderId: { type: string, format: uuid }
        recipientId: { type: string, format: uuid }
        body: { type: string, maxLength: 4000 }
        createdAt: { type: string, format: date-time }
        readAt: { type: [string, "null"], format: date-time }
        forwarded: { type: boolean }
        replyExcerpt: { type: [string, "null"] }
        attachments:
          type: array
          items:
            type: object
            properties:
              id: { type: string, format: uuid }
              name: { type: string }
              size: { type: integer }
              mimeType: { type: string }
              downloadUrl: { type: string, format: uri }
        reactions:
          type: array
          items:
            type: object
            properties:
              accountId: { type: string, format: uuid }
              emoji: { type: string }

    UploadIntentResponse:
      type: object
      required: [fileId, uploadUrl, method, headers, expiresAt]
      properties:
        fileId: { type: string, format: uuid }
        uploadUrl: { type: string, format: uri }
        method: { type: string, const: PUT }
        headers: { type: object, additionalProperties: { type: string } }
        expiresAt: { type: string, format: date-time }

paths:
  /auth/login:
    post:
      summary: Sign in with existing staff username or email
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [identifier, password, deviceId, platform]
              properties:
                identifier: { type: string, minLength: 3, maxLength: 254 }
                password: { type: string, minLength: 1, maxLength: 1024 }
                deviceId: { type: string, maxLength: 128 }
                platform: { type: string, enum: [ios, android, web] }
      responses:
        "200":
          description: Authenticated
          content: { application/json: { schema: { $ref: "#/components/schemas/AuthTokens" } } }
        "401": { description: Invalid credentials, content: { application/json: { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
        "429": { description: Rate limited }

  /auth/refresh:
    post:
      summary: Rotate refresh token and obtain fresh access token
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [refreshToken, deviceId]
              properties:
                refreshToken: { type: string }
                deviceId: { type: string }
      responses:
        "200": { description: Rotated tokens, content: { application/json: { schema: { $ref: "#/components/schemas/AuthTokens" } } } }
        "401": { description: Invalid, expired, or reused refresh token }

  /auth/logout:
    post:
      summary: Revoke current refresh token family and unregister push token
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                refreshToken: { type: string }
                deviceId: { type: string }
      responses:
        "204": { description: Signed out }

  /auth/invitations/verify:
    post:
      summary: Inspect invitation token from mobile deep link before activation
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [token], properties: { token: { type: string } } }
      responses:
        "200": { description: Invitation metadata }
        "404": { description: Invalid or expired invitation }

  /auth/activate:
    post:
      summary: Activate invited staff account
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [token, username, password]
              properties:
                token: { type: string }
                username: { type: string, pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$" }
                password: { type: string, minLength: 12, maxLength: 1024 }
      responses:
        "200": { description: Activated (optionally returns AuthTokens) }

  /bootstrap:
    get:
      summary: Initial mobile session payload (identity, feature flags, unread counts)
      responses:
        "200": { description: Bootstrap payload }

  /dashboard/summary:
    get:
      summary: Precomputed dashboard KPIs (replaces downloading full OpsState)
      parameters:
        - { name: period, in: query, schema: { type: string, enum: [Daily, Weekly, Monthly, Yearly], default: Weekly } }
      responses:
        "200": { description: KPI summary, content: { application/json: { schema: { $ref: "#/components/schemas/DashboardSummary" } } } }

  /profile:
    get:
      summary: Get authenticated staff profile
      responses:
        "200": { description: Staff profile, content: { application/json: { schema: { $ref: "#/components/schemas/StaffIdentity" } } } }
    patch:
      summary: Update authenticated staff profile (JSON; avatar via presigned S3 upload)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                fullName: { type: string, maxLength: 200 }
                designation: { type: string, maxLength: 150 }
                phone: { type: string, maxLength: 40 }
                email: { type: string, format: email }
                about: { type: string, maxLength: 1200 }
      responses:
        "200": { description: Updated profile }

  /profile/presence:
    post:
      summary: Record authenticated staff member's own presence/movement status
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [status]
              properties:
                status: { type: string, enum: [at_hub, field_assignment, external_meeting, remote, leave, checked_out, unavailable] }
                destination: { type: string, maxLength: 200 }
                purpose: { type: string, maxLength: 1000 }
                taskId: { type: string }
                expectedReturnAt: { type: string, format: date-time }
      responses:
        "200": { description: Presence updated }

  /staff:
    get:
      summary: Paginated staff directory with current presence and avatar URLs
      parameters:
        - { name: search, in: query, schema: { type: string } }
        - { name: cursor, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, default: 50, maximum: 100 } }
      responses:
        "200": { description: Staff list }

  /tasks:
    get:
      summary: Paginated operations tasks (filterable by assignee=me, status, district, emrOnly)
      parameters:
        - { name: assignee, in: query, schema: { type: string } }
        - { name: status, in: query, schema: { type: string } }
        - { name: cursor, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, default: 25, maximum: 100 } }
      responses:
        "200": { description: Task list }
    post:
      summary: Create operations task (RBAC operations_manager or super_admin)
      responses:
        "201": { description: Created task, content: { application/json: { schema: { $ref: "#/components/schemas/Task" } } } }

  /tasks/{taskId}:
    patch:
      summary: Update task (assignees may update status/progress; managers may edit all fields)
      parameters:
        - { name: taskId, in: path, required: true, schema: { type: string } }
      responses:
        "200": { description: Updated task, content: { application/json: { schema: { $ref: "#/components/schemas/Task" } } } }
    delete:
      summary: Delete task (RBAC operations_manager or super_admin)
      parameters:
        - { name: taskId, in: path, required: true, schema: { type: string } }
      responses:
        "204": { description: Deleted }

  /workspaces/{groupId}/tasks:
    get:
      summary: Paginated team workspace tasks and external document links
      parameters:
        - { name: groupId, in: path, required: true, schema: { type: string, format: uuid } }
      responses:
        "200": { description: Workspace tasks }

  /announcements:
    get:
      summary: Paginated staff announcements
      parameters:
        - { name: cursor, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, default: 20, maximum: 50 } }
      responses:
        "200": { description: Announcements list }
    post:
      summary: Publish announcement (RBAC operations_manager or super_admin)
      responses:
        "201": { description: Published, content: { application/json: { schema: { $ref: "#/components/schemas/Announcement" } } } }

  /hub-feed:
    get:
      summary: Paginated hub feed (polls, shoutouts, intros)
      parameters:
        - { name: cursor, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, default: 20, maximum: 50 } }
      responses:
        "200": { description: Hub feed posts }

  /messages/conversations:
    get:
      summary: Direct message directory with unread counts and latest excerpts
      responses:
        "200": { description: Conversations list }

  /messages/conversations/{peerId}:
    get:
      summary: Cursor-paginated direct messages with peer
      parameters:
        - { name: peerId, in: path, required: true, schema: { type: string, format: uuid } }
        - { name: before, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, default: 50, maximum: 100 } }
      responses:
        "200": { description: Message page }
    post:
      summary: Send text message or commit pre-uploaded S3 attachment IDs
      parameters:
        - { name: peerId, in: path, required: true, schema: { type: string, format: uuid } }
      responses:
        "201": { description: Sent message, content: { application/json: { schema: { $ref: "#/components/schemas/DirectMessage" } } } }

  /files:
    get:
      summary: Paginated personal/team folders and files
      parameters:
        - { name: groupId, in: query, schema: { type: string, format: uuid } }
        - { name: folderId, in: query, schema: { type: string, format: uuid } }
        - { name: cursor, in: query, schema: { type: string } }
      responses:
        "200": { description: File & folder listing }

  /files/upload-intents:
    post:
      summary: Request presigned S3 PUT URL for file, DM attachment, or avatar upload
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [scope, fileName, mimeType, sizeBytes]
              properties:
                scope: { type: string, enum: [personal_file, team_file, dm_attachment, avatar, live_slide] }
                groupId: { type: [string, "null"], format: uuid }
                folderId: { type: [string, "null"], format: uuid }
                fileName: { type: string, maxLength: 255 }
                mimeType: { type: string }
                sizeBytes: { type: integer, minimum: 1, maximum: 15728640 }
      responses:
        "201": { description: Presigned upload intent, content: { application/json: { schema: { $ref: "#/components/schemas/UploadIntentResponse" } } } }

  /files/{fileId}/download-url:
    get:
      summary: Obtain short-lived presigned S3 GET URL (supports native HTTP Range streaming)
      parameters:
        - { name: fileId, in: path, required: true, schema: { type: string, format: uuid } }
      responses:
        "200": { description: Presigned URL }

  /devices:
    post:
      summary: Register or refresh Flutter FCM / APNs push notification token
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [deviceId, platform, pushToken]
              properties:
                deviceId: { type: string }
                platform: { type: string, enum: [android, ios] }
                pushToken: { type: string }
                voipToken: { type: [string, "null"] }
      responses:
        "204": { description: Registered }

  /notifications/acknowledgements/inspect:
    post:
      summary: Inspect weekly briefing acknowledgement token from deep link
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [token], properties: { token: { type: string } } }
      responses:
        "200": { description: Briefing details }

  /notifications/acknowledgements:
    post:
      summary: Confirm weekly briefing acknowledgement
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [token], properties: { token: { type: string } } }
      responses:
        "200": { description: Acknowledged }
```

---

## 11. Recommended AWS Deployment Architecture (Preserving SSR Portal + React SPA) `[PROPOSED]`

### 11.1 Target Architecture Diagram

```mermaid
flowchart TD
    subgraph Edge["DNS, Edge and Mobile Clients"]
        Flutter["Flutter App (Android / iOS)"]
        Web["Browsers and TV Wallboards (React SPA + SSR Staff Portal)"]
        R53["Route 53 + ACM TLS"]
        WAF["AWS WAF (Rate Limit + Managed Rules)"]
        CF["Amazon CloudFront"]
    end

    subgraph VPC["AWS VPC (2+ Availability Zones)"]
        ALB["Application Load Balancer (Path Routing)"]

        subgraph AppSubnet["Private App Subnets (ECS Fargate)"]
            WebAPI["ECS Service: nhih-api (N >= 2 Tasks, Non-Root, Hono v4)"]
            PreviewWorker["ECS Service / Worker: nhih-preview (LibreOffice + Poppler + heif-convert)"]
            CronTasks["ECS Scheduled Tasks (EventBridge: Closing Checkout, Task Reminders, Weekly Briefings)"]
            MigTask["One-Off ECS Deploy Task (Ordered SQL Migrations)"]
        end

        subgraph DataSubnet["Private Data Subnets"]
            Proxy["Amazon RDS Proxy"]
            RDS[("Amazon RDS PostgreSQL 16 (Multi-AZ)")]
            Redis[("Amazon ElastiCache Valkey/Redis (Pub/Sub, Rate Limit, WebRTC Signals)")]
        end
    end

    subgraph AWSManaged["AWS Managed Services"]
        S3Static["S3 Bucket (Optional SPA Static Assets)"]
        S3Files["S3 Private Bucket (Files, DM Attachments, Slides, Avatars, Preview Cache, KMS)"]
        Secrets["AWS Secrets Manager (DB, JWT Keys, Google SA, TURN)"]
        SES["Amazon SES (Invitations, Reminders, Briefings)"]
        SNS["Amazon SNS -> FCM / APNs Push"]
        Cognito["Amazon Cognito User Pool (Phase 2 Auth)"]
        CW["CloudWatch Logs, Metrics and Alarms"]
    end

    Flutter --> R53
    Web --> R53
    R53 --> WAF --> CF
    CF -->|"/assets/* (immutable cache)"| S3Static
    CF -->|"/* (/desk, /staff/workspace, /api/*, /api/v1/*)"| ALB
    ALB --> WebAPI
    WebAPI --> Proxy --> RDS
    WebAPI --> Redis
    WebAPI --> S3Files
    WebAPI --> Secrets
    WebAPI --> SES
    WebAPI --> SNS
    WebAPI -.->|"Async SQS / Internal RPC"| PreviewWorker
    PreviewWorker --> S3Files
    CronTasks --> Proxy
    CronTasks --> SES
    MigTask --> RDS
    Flutter -.->|"Direct Presigned PUT/GET"| S3Files
    Flutter -.->|"Phase 2 PKCE Login"| Cognito
    WebAPI --> CW
```

### 11.2 How Existing Web Surfaces Are Preserved Zero-Breakage

| Path Pattern | CloudFront / ALB Handling | Origin Served | Preserved Behavior |
|---|---|---|---|
| `/assets/*`, `/desk-icon-*.png`, `/desk-logo.jpg`, `/desk-manifest.webmanifest` | Cacheable (`max-age=31536000, immutable` for hashed `/assets/*`; short TTL for manifest/SW) | S3 Static Bucket or ECS `nhih-api` | React SPA & Android `/desk` PWA load globally with low latency; `/desk/sw.js` preserved with `Cache-Control: no-cache`. |
| `/`, `/desk` | No-cache forward to ALB | ECS `nhih-api` (`dist/index.html`) | Public TV Wallboard and Operator Command Desk SPA continue working identically. |
| `/staff/workspace`, `/api/account/*`, `/api/connect/*` | Forward all headers & `nhih_session` cookie (`CachingDisabled`, `AllViewerExceptHostHeader`) | ECS `nhih-api` | Existing SSR Staff Portal works unchanged with `NHIH_ACCOUNT_ORIGIN=https://<primary-domain>`, `NHIH_ACCOUNTS_PREVIEW=1`. |
| `/api/stream` | Forward to ALB (`idle_timeout >= 120s`, 25s SSE heartbeat) | ECS `nhih-api` (backed by Redis Pub/Sub) | Real-time wallboard updates work reliably across `N >= 2` tasks. |
| `/api/v1/*` | Forward `Authorization`, `If-Match`, `X-Request-Id` (`CachingDisabled`) | ECS `nhih-api` | Clean, versioned JSON API for Flutter Android & iOS without browser `Origin` or cookie coupling. |

### 11.3 Key AWS Sizing & Operational Decisions
- **Separate Preview Worker (`nhih-preview`):** LibreOffice (`soffice`) + Poppler (`pdftoppm`) consume heavy CPU/RAM spikes. Isolating document conversion into a small SQS-driven worker (or dedicated ECS service behind internal ALB/Service Connect) writing rendered pages to S3 protects `/api/v1/*` and `/staff/workspace` p99 latency and prevents OOM kills on API tasks.
- **No EFS, No Vercel Serverless, No Cloudflare Tailscale Proxy:** Once hosted on CloudFront + ALB on a custom domain (`https://ops.<domain>`), Android/Samsung `/desk` PWA installs cleanly directly from the canonical origin—retiring the hardcoded Tailscale Funnel proxy (`cloudflare-command/src/index.js:4`) and the incompatible Vercel serverless bundle (`api/[[...path]].js`).
- **TURN Relay for Mobile WebRTC:** Direct Calls (`server/direct-calls.ts`) and Live Room Audio (`server/live-room.ts:74`) currently default to Google STUN only, which fails behind carrier-grade NAT (4G/5G mobile networks). Provision a managed TURN service (or coturn on EC2/NLB) and inject credentials via `NHIH_LIVE_ROOM_ICE_SERVERS` from Secrets Manager.

---

## 12. Phased Implementation Roadmap `[PROPOSED]`

| Phase | Priority | Workstream & Exact File References | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **Phase 0: P0 Security & Stability Hardening** *(Week 1)* | **P0** | 1. Replace `loginAttempts` global cap DoS (`server/app.ts:506-525`) with bounded per-(IP, user) buckets + add rate limiting to `/unlock`.<br>2. Add `pool.on('error')` + timeouts (`server/postgres.ts:38`).<br>3. Strip SQL/stack leaks (`server/app.ts:143`, `server/vercel-handler.ts:71`).<br>4. Enforce `executive_viewer` read-only RBAC across write handlers & allow `super_admin` on `/account/group-memberships` (`server/team-workspace.ts:47,71,104`).<br>5. Fix email login lookup (`server/account-auth.ts:10-14`), `.env.local` precedence (`server/env.ts:6,22`), `POST /staff` roster refresh (`server/app.ts:180`), and `test-visitors.ts` DB guard (`scripts/test-visitors.ts:145`).<br>6. Remove tracked `backups/` and stale `api/[[...path]].js` from Git; tighten `validate.ts` (`isoDate`, `restoreBody`, patch `.min(1)`, length caps); add non-root `USER` & `--omit=dev` in `Dockerfile`.<br>7. Add `push: main` trigger + all test scripts to `.github/workflows/`. | None | • 1,500 random-username login attempts do not block valid logins.<br>• `executive_viewer` receives `403` on all mutating Connect/Feed/File/DM/Live endpoints.<br>• `git ls-files backups api/[[...path]].js` is empty.<br>• CI passes on `main` including `test-visitors.ts`, `test-staff.ts`, `test-rbac-preview.ts`, `test-workspace-files.ts`. |
| **Phase 1: Unified Migrations & Row-Level Ops Persistence** *(Weeks 2–3)* | **P0** | 1. Create numbered migrations `0001`–`0025` (Section 8.2), extracting inline DDL from `scripts/task-reminders.py:25-33`, `server/power.ts:7`, `closing-checkout.ts:28`, `staff-onboarding.ts:14`, `direct-calls.ts:14`, `hub-feed-storage.ts:7`.<br>2. Remove all runtime DDL (`migratePostgres()` hot-path call in `postgres.ts:63,123`, `ensureSessions()` PK trap in `live-room.ts:24-32`, and all per-module `readFile('db/*.sql')` bootstraps).<br>3. Refactor `server/db.ts` & `server/postgres.ts` from `memory` snapshot + full-table `DELETE` into row-level SQL CRUD with `updated_at` and `ETag` checks; stop mirroring to `data/ops-state.json` (`server/persist.ts:203`) in Postgres mode.<br>4. Remove `OpsContext.tsx:384-406` auto-`POST /api/restore` resurrection from `localStorage`. | Phase 0 | • Fresh PostgreSQL 16 DB boots cleanly from `0001`–`0025` with zero manual `psql` steps.<br>• Two concurrent API processes mutating different tasks never lose updates (`0` full-table deletes in SQL logs).<br>• `live_rooms` has `PRIMARY KEY (id)` and `tasks.assigned_to` uses `jsonb` + GIN index. |
| **Phase 2: Multi-Task ECS Fargate, Redis & S3 Storage Readiness** *(Weeks 3–4)* | **P0 / P1** | 1. Add Redis client (`ioredis`) for: SSE/realtime pub/sub (`server/hub.ts`), distributed rate limiter (`server/app.ts:506`), and Live Room WebRTC `audioSignals` (`server/live-room.ts:61`).<br>2. Add `SIGTERM`/`SIGINT` graceful shutdown (`server/index.ts`) and 25s SSE heartbeat (removing 4s DB polling loop in `server/app.ts:237-240`).<br>3. Add migration `0026` (`s3_key` columns) and implement S3 storage adapter + presigned URLs for `personal_files`, `direct_message_uploads`, `live_pages`, `staff_account_details.avatar`, and `document-preview.ts` rendered cache; run backfill script.<br>4. Port `scripts/task-reminders.py` & `scripts/team-notifications.py` to `psycopg` + `DATABASE_URL` + PG advisory lock + Secrets Manager / Amazon SES; widen `closing-checkout.ts:10-11` cutoff window and extract to standalone CLI for EventBridge Scheduler. | Phase 1 | • Running `N = 3` app containers behind local NGINX/ALB passes concurrent SSE broadcast, Live Room WebRTC audio signaling, DM Range video playback, and Document Preview page rendering with zero cache thrashing or `409` errors.<br>• Container boots cleanly with `readonlyRootFilesystem: true` (writable `/tmp` only).<br>• All 3 scheduled jobs run idempotently as standalone one-off containers. |
| **Phase 3: Mobile Auth, Service Extraction & `/api/v1` REST API** *(Weeks 5–7)* | **P1** | 1. Extract SQL from route-coupled modules (`team-workspace.ts`, `personal-files.ts`, `staff-announcements.ts`, `staff-onboarding.ts`, `staff-account-profile.ts`, `hub-feed.ts`, `live-room.ts`, `direct-calls.ts`) into `server/services/*` taking `(pool, actor, input)`.<br>2. Implement `BearerAuthMiddleware` (15m JWT + 30d rotating `auth_refresh_tokens` with family reuse detection) alongside existing cookie auth.<br>3. Implement `/api/v1/*` routes per Section 10 OpenAPI 3.1 spec (auth, invitation/ack inspect, bootstrap, precomputed `/dashboard/summary`, paginated tasks/staff/announcements/hub-feed/DMs/files, self-presence, colleague avatars, presigned S3 upload intents, password reset).<br>4. Publish machine-validated OpenAPI spec (`openapi/v1.yaml`) and generate typed Dart/Dio client models for Flutter. | Phase 1, Phase 2 | • Existing React SPA (`/`, `/desk`) and SSR Staff Portal (`/staff/workspace`) pass 100% regression tests unchanged.<br>• Flutter client authenticates, refreshes tokens, uploads/previews files via S3, reads dashboard KPIs, updates tasks/presence, and exchanges DMs using **only** `/api/v1/*` with `Authorization: Bearer` (no `Origin` header, no cookies, no `X-Operator-Code`). |
| **Phase 4: Real-Time Mobile Events, Push Notifications & Preview Scaling** *(Weeks 7–8)* | **P1 / P2** | 1. Implement `POST/DELETE /api/v1/devices` (`device_push_tokens`) + Amazon SNS → FCM/APNs dispatcher for DMs, Direct Calls (VoIP PushKit / high-priority FCM), task assignments, overdue alerts, and announcements.<br>2. Add `/api/v1/realtime` WebSocket/SSE delta stream backed by Redis Pub/Sub.<br>3. Split LibreOffice/Poppler/HEIF preview rendering (`server/document-preview.ts`, `file-preview.ts`) into async SQS worker writing to S3.<br>4. Configure TURN servers in `NHIH_LIVE_ROOM_ICE_SERVERS` for 4G/5G Flutter WebRTC calls/live rooms. | Phase 2, Phase 3 | • Backgrounded Android & iOS Flutter builds receive push notifications within <3s for DMs and incoming calls.<br>• Concurrent Office/PDF conversions do not elevate `/api/v1/*` p99 latency above 250 ms.<br>• WebRTC audio succeeds across symmetric mobile carrier NATs. |
| **Phase 5: AWS Production Deployment, Flutter Rollout & Cognito Readiness** *(Weeks 9–10)* | **P1 / P2** | 1. Provision AWS IaC (Terraform/CDK): VPC, RDS PostgreSQL 16 Multi-AZ + RDS Proxy, ElastiCache Valkey, S3 + KMS, ECS Fargate (`nhih-api`, `nhih-preview`, scheduled tasks), ALB + CloudFront + WAF, Secrets Manager, SES, SNS, CloudWatch alarms.<br>2. Cut over DNS (`ops.<domain>`) preserving `/`, `/desk`, `/staff/workspace`, `/api/*`, `/api/v1/*`; configure iOS `apple-app-site-association` & Android `assetlinks.json` for `/account/activation` & `/notification-ack` deep links.<br>3. *(Optional Phase 5b)* Enable AWS Cognito User Pool + `UserMigration_Authentication` Lambda trigger writing to `auth_identities` for seamless zero-reset SSO migration. | Phase 3, Phase 4 | • Blue/green ECS deploy completes with zero dropped requests and zero SSE/DB errors.<br>• Universal Links / App Links open invitation activation and briefing acknowledgement directly in Flutter (with browser fallback).<br>• End-to-end Flutter Android & iOS UAT passes across all RBAC roles (`staff`, `operations_manager`, `super_admin`, `executive_viewer`). |
