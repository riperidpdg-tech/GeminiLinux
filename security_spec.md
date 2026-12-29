# Security Specification — Gemini Desk Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{uid}/...` belongs strictly to `uid`. Only an authenticated, email-verified user with `request.auth.uid == uid` can read, list, create, update, or delete their own records.
2. **PII Isolation**: User `email`, `displayName`, and `photoURL` live strictly under `/users/{uid}/private/profile` and are never readable by other signed-in users.
3. **Master Gate**: A message in `/users/{uid}/conversations/{conversationId}/messages/{messageId}` can only be created or read if its parent conversation exists and is owned by `uid`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, `conversationId`, and `createdAt` cannot be modified after creation. All `createdAt`/`updatedAt` fields must equal `request.time`.
5. **No Shadow Fields or Base64 Blobs**: All writes enforce `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, strict `maxLength` bounds on strings, and bounded arrays (`attachmentNames.size() <= 10`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B (`uid_b`) attempts `get` on `/users/uid_a/private/profile`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant List**: User B attempts `list` on `/users/uid_a/conversations`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/users/uid_a/conversations/conv_1`. Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing**: User A creates `/users/uid_a/conversations/conv_1` with `ownerId: "uid_b"`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A creates `/users/uid_a/private/profile` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning**: User A creates `/users/uid_a/conversations/bad id!@#` with invalid chars. Expected: `PERMISSION_DENIED`.
7. **Model Enum Bypass**: User A creates a conversation with `model: "unauthorized-model"`. Expected: `PERMISSION_DENIED`.
8. **Value Poisoning on Update**: User A updates `title` to a 500-character string or integer. Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A creates a message with `createdAt` set to a past client date instead of `request.time`. Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates a conversation and tries to change `createdAt` or `ownerId`. Expected: `PERMISSION_DENIED`.
11. **Orphaned Message Write**: User A writes a message under a non-existent `conversationId`. Expected: `PERMISSION_DENIED`.
12. **Unbounded Array Injection**: User A creates a message with 25 items in `attachmentNames`. Expected: `PERMISSION_DENIED`.
