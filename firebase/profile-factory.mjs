/**
 * Build the least-privileged initial Firestore profile after trusted checks.
 *
 * This factory does not verify Firebase identity, age, consent, or school status.
 * Its caller must use Firebase Admin SDK identity data and server-computed
 * eligibility. It never creates an active account or accepts privileged fields
 * from the submitted browser payload.
 */

const ACCOUNT_TYPES = new Set(["student", "parent", "school"]);
const AGE_BANDS = new Set(["13-14", "15-17", "18-19"]);
const MAX_DISPLAY_NAME = 48;

export function createPendingProfile({ authUser, submitted = {}, eligibility, now }) {
  if (!authUser || typeof authUser.uid !== "string" || !authUser.uid.trim()) {
    throw new TypeError("A verified Firebase Authentication user is required.");
  }
  if (authUser.emailVerified !== true) {
    throw new Error("The account email must be verified before profile provisioning.");
  }
  if (!eligibility || eligibility.status !== "pending_review") {
    throw new Error("A server-computed pending onboarding decision is required.");
  }
  if (!ACCOUNT_TYPES.has(submitted.accountType)) {
    throw new TypeError("Choose a supported account type.");
  }
  if (eligibility.ageBand && !AGE_BANDS.has(eligibility.ageBand)) {
    throw new TypeError("The server-computed age band is invalid.");
  }
  if (typeof now !== "string" || Number.isNaN(Date.parse(now))) {
    throw new TypeError("A valid server timestamp is required.");
  }

  const displayName = typeof submitted.displayName === "string"
    ? submitted.displayName.trim().replace(/\s+/g, " ").slice(0, MAX_DISPLAY_NAME)
    : "";

  return Object.freeze({
    uid: authUser.uid,
    displayName,
    accountType: submitted.accountType,
    accountStatus: "pending_review",
    ...(eligibility.ageBand ? { ageBand: eligibility.ageBand } : {}),
    onboardingReason: eligibility.reason,
    onboardingVersion: "1",
    createdAt: now,
    updatedAt: now
  });
}
