/**
 * Pure onboarding decision policy for StudySpark.
 *
 * This module does not create accounts, verify identities, or activate users.
 * It only classifies the next review state from trusted, already-validated
 * inputs. Callers must obtain age/jurisdiction evidence through an approved
 * process and must never pass browser-supplied role or consent claims as facts.
 */

export const MINIMUM_AGE = 13;
export const MAXIMUM_AGE = 19;

const ACCOUNT_TYPES = new Set(["student", "parent", "school"]);
const AGE_BANDS = Object.freeze({
  "13-14": Object.freeze({ min: 13, max: 14 }),
  "15-17": Object.freeze({ min: 15, max: 17 }),
  "18-19": Object.freeze({ min: 18, max: 19 })
});

/**
 * Resolve a coarse age band. The exact age must come from a trusted,
 * privacy-reviewed eligibility process, not directly from an untrusted client.
 */
export function getAgeBand(ageYears) {
  if (!Number.isInteger(ageYears)) {
    return { eligible: false, reason: "age_not_verified" };
  }
  if (ageYears < MINIMUM_AGE) {
    return { eligible: false, reason: "below_minimum_age" };
  }
  if (ageYears > MAXIMUM_AGE) {
    return { eligible: false, reason: "outside_product_age_range" };
  }

  const entry = Object.entries(AGE_BANDS).find(([, range]) =>
    ageYears >= range.min && ageYears <= range.max
  );
  return { eligible: true, ageBand: entry[0] };
}

/**
 * Decide the next lifecycle state. This function intentionally never returns
 * "active": only a separate, audited trusted workflow may activate an account.
 *
 * policy must be supplied by server-side configuration for the user's
 * jurisdiction. Missing policy fails closed.
 */
export function evaluateOnboarding(input = {}, policy = null) {
  const { accountType, ageYears, countryCode, guardianConsentVerified = false } = input;

  if (!ACCOUNT_TYPES.has(accountType)) {
    return decision("rejected", "invalid_account_type");
  }

  if (accountType === "school" || accountType === "parent") {
    return decision("pending_review", "organisation_or_parent_review_required");
  }

  const age = getAgeBand(ageYears);
  if (!age.eligible) return decision("rejected", age.reason);

  const country = typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country)) {
    return decision("pending_review", "jurisdiction_not_established", { ageBand: age.ageBand });
  }

  if (!policy || policy.countryCode !== country || policy.reviewed !== true) {
    return decision("pending_review", "jurisdiction_policy_not_configured", { ageBand: age.ageBand });
  }

  if (policy.productAvailable !== true) {
    return decision("pending_review", "product_not_approved_for_jurisdiction", { ageBand: age.ageBand });
  }

  if (policy.guardianConsentRequired === true && guardianConsentVerified !== true) {
    return decision("pending_review", "guardian_consent_verification_required", { ageBand: age.ageBand });
  }

  return decision("pending_review", "trusted_account_approval_required", { ageBand: age.ageBand });
}

function decision(status, reason, extra = {}) {
  return Object.freeze({ status, reason, ...extra });
}
