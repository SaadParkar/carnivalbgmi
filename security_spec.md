# Security Specification — BGMI Tournament College Carnival 2026

## 1. Data Invariants
1. Public read (`get`, `list`) is allowed ONLY on non-PII broadcast collections: `/tournament/{docId}`, `/teams/{teamId}`, `/matches/{matchId}`, and `/standings/{teamId}`.
2. Public writes are strictly forbidden across the entire database.
3. Admin privileges require `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped owner email (`parkarsaad350@gmail.com`) or an existing `/admins/$(request.auth.token.email)` document.
4. PII Isolation: `/admins/{email}` and `/auditLogs/{logId}` contain admin email addresses and MUST NOT be publicly readable. Authenticated users may only `get` their own `/admins/$(request.auth.token.email)` document to verify access; full listing and writes require `isAdmin()`.
5. All document IDs (`docId`, `teamId`, `matchId`, `logId`) are validated against `^[a-zA-Z0-9_-]+$` (and `/admins/{email}` validated for safe email characters & max 120 chars).
6. All string lengths, array sizes (`players.size() <= 4`, `results.size() <= 20`), numeric bounds, and `request.time` server timestamps are enforced in standalone `isValid*` helpers on both `create` and `update`.
7. `createdAt` is immutable on update; `auditLogs` are append-only by admins (`actorEmail == request.auth.token.email`) and cannot be updated (`allow update: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated write to `/tournament/config` attempting to set `status: "Finished"` -> PERMISSION_DENIED.
2. Signed-in non-admin user attempting to create `/teams/hack` -> PERMISSION_DENIED.
3. Unverified email spoof (`email: "parkarsaad350@gmail.com"`, `email_verified: false`) writing `/standings/team_1` -> PERMISSION_DENIED.
4. Non-admin listing `/admins` to scrape admin emails -> PERMISSION_DENIED.
5. Non-admin reading `/auditLogs` -> PERMISSION_DENIED.
6. Admin shadow update adding ghost key `isSuperAdmin: true` on `/teams/team_1` -> PERMISSION_DENIED.
7. Admin creating `/teams/very_long_id...` (>128 chars) or invalid ID characters -> PERMISSION_DENIED.
8. Admin creating `/teams/team_1` with 5 players (`players.size() > 4`) -> PERMISSION_DENIED.
9. Admin creating `/teams/team_1` with client-forged `createdAt` not equal to `request.time` -> PERMISSION_DENIED.
10. Admin updating `/teams/team_1` and mutating `createdAt` -> PERMISSION_DENIED.
11. Admin creating `/auditLogs/log_1` with spoofed `actorEmail` != `request.auth.token.email` -> PERMISSION_DENIED.
12. Admin attempting to tamper with/update an existing `/auditLogs/log_1` -> PERMISSION_DENIED.
