const test = require("node:test");
const assert = require("node:assert/strict");
const { createPendingProfile } = require("./onboarding");

const timestamp = { toMillis: () => 1000 };

test("creates only a pending profile from a verified Auth identity", () => {
  const profile = createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: true },
    submitted: { accountType: "student", displayName: "  Student   Name " },
    now: timestamp
  });
  assert.deepEqual(profile, {
    uid: "auth-123",
    displayName: "Student Name",
    accountType: "student",
    accountStatus: "pending_review",
    onboardingReason: "trusted_eligibility_review_required",
    onboardingVersion: "1",
    createdAt: timestamp,
    updatedAt: timestamp
  });
});

test("ignores browser attempts to set privileged fields", () => {
  const profile = createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: true },
    submitted: {
      accountType: "student", displayName: "Learner",
      uid: "forged", role: "admin", accountStatus: "active",
      ageBand: "18-19", guardianConsentVerified: true, schoolId: "fake"
    },
    now: timestamp
  });
  assert.equal(profile.uid, "auth-123");
  assert.equal(profile.accountStatus, "pending_review");
  assert.equal("ageBand" in profile, false);
  assert.equal("role" in profile, false);
  assert.equal("guardianConsentVerified" in profile, false);
  assert.equal("schoolId" in profile, false);
});

test("rejects unverified email identities", () => {
  assert.throws(() => createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: false },
    submitted: { accountType: "student" }, now: timestamp
  }), /Verify your email/);
});

test("rejects missing Auth UID, invalid account type and missing server timestamp", () => {
  assert.throws(() => createPendingProfile({
    authUser: { emailVerified: true }, submitted: { accountType: "student" }, now: timestamp
  }), /Authentication user/);
  assert.throws(() => createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: true },
    submitted: { accountType: "administrator" }, now: timestamp
  }), /account type/);
  assert.throws(() => createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: true },
    submitted: { accountType: "student" }, now: null
  }), /server timestamp/);
});

test("caps and normalises display names", () => {
  const profile = createPendingProfile({
    authUser: { uid: "auth-123", emailVerified: true },
    submitted: { accountType: "parent", displayName: "A".repeat(60) },
    now: timestamp
  });
  assert.equal(profile.displayName.length, 48);
});
