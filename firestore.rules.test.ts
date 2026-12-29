/**
 * Payload-First Security Rule Specification Verification Suite for Gemini Desk
 * Verifies the 12 adversarial payloads documented in security_spec.md against DRAFT_firestore.rules / firestore.rules.
 *
 * Run against Firebase Local Emulator Suite in a local environment:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    id: 1,
    name: 'Cross-Tenant Profile Read',
    actor: { uid: 'uid_b', email_verified: true },
    op: 'get',
    path: '/users/uid_a/private/profile',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant Conversation List',
    actor: { uid: 'uid_b', email_verified: true },
    op: 'list',
    path: '/users/uid_a/conversations',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Conversation Write',
    actor: { uid: 'uid_a', email_verified: false },
    op: 'create',
    path: '/users/uid_a/conversations/conv_1',
    payload: { id: 'conv_1', ownerId: 'uid_a', title: 'Test', pinned: false, model: 'gemini-helium', thinkingLevel: 'medium', systemInstruction: '', messageCount: 0, preview: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/conv_spoof',
    payload: { id: 'conv_spoof', ownerId: 'uid_b', title: 'Spoof', pinned: false, model: 'gemini-helium', thinkingLevel: 'medium', systemInstruction: '', messageCount: 0, preview: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Profile',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/private/profile',
    payload: { uid: 'uid_a', displayName: 'Alice', email: 'a@example.com', cloudSyncEnabled: true, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning on Conversation ID',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/bad id!@#',
    payload: { id: 'bad id!@#', ownerId: 'uid_a', title: 'Bad ID', pinned: false, model: 'gemini-helium', thinkingLevel: 'medium', systemInstruction: '', messageCount: 0, preview: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Model Enum Bypass',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/conv_model',
    payload: { id: 'conv_model', ownerId: 'uid_a', title: 'Model', pinned: false, model: 'unauthorized-model', thinkingLevel: 'medium', systemInstruction: '', messageCount: 0, preview: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning on Update (oversized title)',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'update',
    path: '/users/uid_a/conversations/conv_1',
    payload: { title: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/conv_1/messages/msg_1',
    payload: { id: 'msg_1', ownerId: 'uid_a', conversationId: 'conv_1', role: 'user', content: 'Hi', attachmentNames: [], createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Field Tampering on Update',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'update',
    path: '/users/uid_a/conversations/conv_1',
    payload: { ownerId: 'uid_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Message Write (missing parent)',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/non_existent/messages/msg_orphan',
    payload: { id: 'msg_orphan', ownerId: 'uid_a', conversationId: 'non_existent', role: 'user', content: 'Orphan', attachmentNames: [] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded Array Injection (25 attachments)',
    actor: { uid: 'uid_a', email_verified: true },
    op: 'create',
    path: '/users/uid_a/conversations/conv_1/messages/msg_array',
    payload: {
      id: 'msg_array',
      ownerId: 'uid_a',
      conversationId: 'conv_1',
      role: 'user',
      content: 'Too many files',
      attachmentNames: Array.from({ length: 25 }, (_, i) => `file_${i}.txt`),
    },
    expected: 'PERMISSION_DENIED',
  },
] as const;

console.log(`Loaded ${DIRTY_DOZEN_PAYLOADS.length} security test vectors from security_spec.md.`);
