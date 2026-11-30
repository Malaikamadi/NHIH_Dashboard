# NHIH Connect — internal messaging

Confirmed requirement: individual staff accounts can communicate privately with colleagues across functional groups.

## Proposed first release
- One-to-one conversations between active authenticated staff accounts, with a searchable authorized staff directory, unread counts and message history.
- Server-side conversation membership checks on every read, write and realtime subscription. Derive sender identity from the authenticated session, never request data.
- PostgreSQL persistence; HTTPS transport; session revocation and staff suspension enforced on all messaging endpoints and subscriptions. Rate and size limits, safe text rendering and pagination.
- Operations Manager / Super Admin manages account eligibility and service health, but ordinary administrative interfaces do not expose private message content. Any exceptional content access requires a separately approved institutional policy and auditable authorization. Database administrators may technically access stored content; do not claim end-to-end encryption.
- No private messages, unread counts or presence details on public dashboard. No external messaging or email delivery of message content by default.
- Test cross-account and cross-conversation isolation, spoofed sender IDs, suspended accounts, reconnect and duplicate sends before deployment.

## Proposed subsequent releases
Functional group channels, selected-member group chats, read receipts, task references, controlled attachments, search and optional push notifications. Define retention, deletion, reporting and attachment policies before production. No clinical/patient information in messaging unless separately approved and secured.

Dependency: completed RBAC authentication and authorization, stable workforce profiles, isolated PostgreSQL integration tests. No production deployment authorized by this document.
