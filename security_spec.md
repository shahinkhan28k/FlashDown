# FlashDown Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner Isolation (PII & History)**: `/users/{userId}` and all subcollections (`/downloads`, `/playlists`) may ONLY be read or modified by the verified owner (`request.auth.uid == userId` and `email_verified == true`), or an authenticated verified admin for administrative moderation where applicable.
2. **Identity Integrity**: Every document written under `/users/{userId}/downloads/{downloadId}` or `/users/{userId}/playlists/{playlistId}` MUST assert `incoming().userId == userId && incoming().userId == request.auth.uid` and verify parent user document or matching authenticated UID.
3. **Immutable Audit Fields**: `uid`, `userId`, `id`, and `createdAt` cannot be modified after creation. Server timestamps (`request.time`) are enforced on `createdAt` and `updatedAt`.
4. **No Self-Assigned Admin Roles**: `/admins/{userId}` is strictly read-only for the matching owner or verified admin; client-side writes are denied (`allow write: if false`).
5. **Bounded Strings & Arrays**: All strings have strict `size()` limits matching `firebase-blueprint.json`; `itemIds` on playlists is bounded to `<= 100` items with string type checks.
6. **Terminal/Status Integrity**: Download records in terminal state `completed` may only toggle `isFavorite` or `updatedAt`, never mutate `url`, `platform`, or `userId`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous request reads `/users/uidA`.
2. **Cross-User PII Read**: Authenticated `uidB` reads `/users/uidA`.
3. **Cross-User Download Write**: Authenticated `uidB` creates `/users/uidA/downloads/dl1` with `userId: "uidB"`.
4. **UID Spoofing on Create**: Authenticated `uidA` creates `/users/uidA/downloads/dl1` with `userId: "uidB"`.
5. **Ghost Field / Shadow Write**: Authenticated `uidA` creates `/users/uidA` with extra field `isAdmin: true`.
6. **Unverified Email Spoof**: User with `email: "shahinkhan28r@gmail.com"` and `email_verified: false` writes `/appConfig/global`.
7. **ID Poisoning**: Authenticated `uidA` creates `/users/uidA/downloads/${'x'.repeat(300)}` (invalid/oversized ID).
8. **Timestamp Forgery**: Authenticated `uidA` creates `/users/uidA/downloads/dl1` with backdated `createdAt`.
9. **Immutable Owner Tampering**: Authenticated `uidA` updates `/users/uidA/downloads/dl1` changing `userId` to `uidB`.
10. **Admin Escalation**: Authenticated `uidA` writes `/admins/uidA` to grant self admin privileges.
11. **Oversized String Exhaustion**: Authenticated `uidA` writes `/users/uidA/downloads/dl1` with 5KB `title`.
12. **Blanket Collection Listing**: Authenticated `uidB` attempts `list` on `/users` or `/users/uidA/downloads`.
