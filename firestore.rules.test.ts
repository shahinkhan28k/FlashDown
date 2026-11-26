import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('Firestore Security Rules Verification (Dirty Dozen Invariants)', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesText = fs.readFileSync(rulesPath, 'utf-8');

  it('enforces default-deny global safety net and rules_version 2', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**} {\n      allow read, write: if false;\n    }');
  });

  it('enforces email_verified check and owner-only PII isolation on users collection', () => {
    expect(rulesText).toContain('request.auth != null && request.auth.token.email_verified == true');
    expect(rulesText).toContain('allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());');
    expect(rulesText).not.toContain('allow read: if isSignedIn()');
  });

  it('prevents self-assigned admin privilege escalation and enforces strict field allowlists', () => {
    expect(rulesText).toContain('match /admins/{userId}');
    expect(rulesText).toContain('allow write: if false;');
    expect(rulesText).toContain('data.keys().hasOnly(');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
  });

  it('enforces server timestamps and secure list queries without client trust', () => {
    expect(rulesText).toContain('incoming().createdAt == request.time');
    expect(rulesText).toContain('incoming().updatedAt == request.time');
    expect(rulesText).toContain('existing().userId == request.auth.uid');
  });
});
