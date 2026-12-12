import test from "node:test";
import assert from "node:assert/strict";
import { createPendingProfile } from "./profile-factory.mjs";

const authUser = { uid: "firebase-uid-123", emailVerified: true };
const eligibility = {
  status: "pending_review",
  reason: "trusted_account_approval_required",
  ageBand: "15-17"
};
const now = "2026-12-12T12:00:00.000Z";

test("creates a least-privileged pending profile from trusted identity", () => {
  const profile = createPendingProfile({
    authUser,
    submitted: { accountType: "student", displayName: "  Ada   Learner " },
    eligibility,
    now
  });
  assert.deepEqual(profile, {
    uid: "firebase-uid-123",
    displayName: "Ada Learner",
    accountType: "student",
    accountStatus: "pending_review",
    ageBand: "15-17",
    onboardingReason: "trusted_account_approval_required",
    onboardingVersion: "1",
    createdAt: now,
    updatedAt: now
  });
});

test("never copies browser-supplied privileged fields", () => {
  const profile = createPendingProfile({
    authUser,
    submitted: {
      accountType: "student",
      displayName: "Learner",
      role: "admin",
      accountStatus: "active",
      ageBand: "18-19",
      guardianConsentVerified: true,
      schoolId: "forged-school",
      moderationStatus: "cleared"
    },
    eligibility,
    now
  });
  assert.equal(profile.accountStatus, "pending_review");
  assert.equal("role" in profile, false);
  assert.equal("guardianConsentVerified" in profile, false);
  assert.equal("schoolId" in profile, false);
  assert.equal(profile.ageBand, "15-17");
});

test("rejects unverified identity", () => {
  assert.throws(
    () => createPendingProfile({
      authUser: { uid: "uid", emailVerified: false },
      submitted: { accountType: "student" },
      eligibility,
      now
    }),
    /email must be verified/
  );
});

test("rejects a missing Firebase UID", () => {
  assert.throws(
    () => createPendingProfile({
      authUser: { emailVerified: true },
      submitted: { accountType: "student" },
      eligibility,
      now
    }),
    /verified Firebase Authentication user/
  );
});

test("rejects invalid account type and non-pending eligibility", () => {
  assert.throws(
    () => createPendingProfile({
      authUser,
      submitted: { accountType: "administrator" },
      eligibility,
      now
    }),
    /supported account type/
  );
  assert.throws(
    () => createPendingProfile({
      authUser,
      submitted: { accountType: "student" },
      eligibility: { status: "active", reason: "anything" },
      now
    }),
    /pending onboarding decision/
  );
});

test("rejects malformed server timestamps and age bands", () => {
  assert.throws(
    () => createPendingProfile({
      authUser,
      submitted: { accountType: "student" },
      eligibility: { ...eligibility, ageBand: "under-13" },
      now
    }),
    /age band is invalid/
  );
  assert.throws(
    () => createPendingProfile({
      authUser,
      submitted: { accountType: "student" },
      eligibility,
      now: "not-a-date"
    }),
    /valid server timestamp/
  );
});

test("normalises and caps the display name", () => {
  const profile = createPendingProfile({
    authUser,
    submitted: { accountType: "parent", displayName: "A".repeat(80) },
    eligibility: { status: "pending_review", reason: "organisation_or_parent_review_required" },
    now
  });
  assert.equal(profile.displayName.length, 48);
});
