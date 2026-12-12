/**
 * Minimal pending-profile builder for trusted Cloud Function callers.
 * Submitted data is deliberately limited to account type and display name.
 */
const ACCOUNT_TYPES = new Set(["student", "parent", "school"]);
const MAX_DISPLAY_NAME = 48;

function cleanDisplayName(value) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, MAX_DISPLAY_NAME)
    : "";
}

function createPendingProfile({ authUser, submitted = {}, now }) {
  if (!authUser || typeof authUser.uid !== "string" || !authUser.uid.trim()) {
    throw new TypeError("A Firebase Authentication user is required.");
  }
  if (authUser.emailVerified !== true) {
    throw new Error("Verify your email before profile creation.");
  }
  if (!ACCOUNT_TYPES.has(submitted.accountType)) {
    throw new TypeError("Choose a supported account type.");
  }
  if (!now || typeof now !== "object" || typeof now.toMillis !== "function") {
    throw new TypeError("A trusted server timestamp is required.");
  }

  return Object.freeze({
    uid: authUser.uid,
    displayName: cleanDisplayName(submitted.displayName),
    accountType: submitted.accountType,
    accountStatus: "pending_review",
    onboardingReason: "trusted_eligibility_review_required",
    onboardingVersion: "1",
    createdAt: now,
    updatedAt: now
  });
}

module.exports = { createPendingProfile };
