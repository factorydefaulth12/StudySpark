import test from "node:test";
import assert from "node:assert/strict";
import { approvePendingAccount } from "./account-lifecycle.mjs";

const base = {
  profile: { uid: "student-1", accountType: "student", accountStatus: "pending_review", ageBand: "15-17" },
  actor: { uid: "reviewer-1", platformReviewer: true },
  review: { decision: "approve", evidenceVerified: true, jurisdictionApproved: true },
  now: "2026-12-12T20:00:00.000Z"
};

test("approves a pending student only with verified review evidence", () => {
  const result = approvePendingAccount(base);
  assert.equal(result.profilePatch.accountStatus, "active");
  assert.equal(result.profilePatch.approvedBy, "reviewer-1");
  assert.equal(result.auditEvent.targetUid, "student-1");
  assert.equal(result.auditEvent.newStatus, "active");
});

test("rejects self-approval", () => {
  assert.throws(() => approvePendingAccount({
    ...base, actor: { uid: "student-1", platformReviewer: true }
  }), /own accounts/);
});

test("rejects an actor without trusted reviewer authority", () => {
  assert.throws(() => approvePendingAccount({
    ...base, actor: { uid: "reviewer-1", platformReviewer: false }
  }), /trusted platform reviewer/);
});

test("rejects profiles that are not pending review", () => {
  assert.throws(() => approvePendingAccount({
    ...base, profile: { ...base.profile, accountStatus: "active" }
  }), /pending review/);
});

test("rejects missing or unverified evidence", () => {
  assert.throws(() => approvePendingAccount({
    ...base, review: { decision: "approve", evidenceVerified: false, jurisdictionApproved: true }
  }), /verified review evidence/);
});

test("requires an approved jurisdiction for students", () => {
  assert.throws(() => approvePendingAccount({
    ...base, review: { ...base.review, jurisdictionApproved: false }
  }), /jurisdiction/);
});

test("requires independently verified guardian consent when policy says so", () => {
  assert.throws(() => approvePendingAccount({
    ...base, review: { ...base.review, guardianConsentRequired: true }
  }), /guardian consent/);
  const result = approvePendingAccount({
    ...base,
    review: { ...base.review, guardianConsentRequired: true, guardianConsentVerified: true }
  });
  assert.equal(result.profilePatch.accountStatus, "active");
});

test("requires a valid age band for student accounts", () => {
  assert.throws(() => approvePendingAccount({
    ...base, profile: { ...base.profile, ageBand: "13-20" }
  }), /age band/);
});

test("requires separate authority verification for parent and school accounts", () => {
  for (const accountType of ["parent", "school"]) {
    const profile = { uid: accountType+"-1", accountType, accountStatus: "pending_review" };
    assert.throws(() => approvePendingAccount({
      ...base, profile, review: { decision: "approve", evidenceVerified: true }
    }), /authority/);
    const result = approvePendingAccount({
      ...base, profile,
      review: { decision: "approve", evidenceVerified: true, accountHolderAuthorityVerified: true }
    });
    assert.equal(result.profilePatch.accountStatus, "active");
  }
});

test("writes a minimal audit event without personal evidence details", () => {
  const result = approvePendingAccount(base);
  assert.deepEqual(Object.keys(result.auditEvent).sort(), [
    "accountType", "actorUid", "createdAt", "eventType", "newStatus",
    "previousStatus", "targetUid"
  ]);
});

test("rejects malformed timestamps", () => {
  assert.throws(() => approvePendingAccount({ ...base, now: "not-a-date" }), /timestamp/);
});
