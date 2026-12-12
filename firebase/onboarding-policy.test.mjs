import test from "node:test";
import assert from "node:assert/strict";
import { evaluateOnboarding, getAgeBand } from "./onboarding-policy.mjs";

test("age bands cover the intended 13–19 product range", () => {
  assert.deepEqual(getAgeBand(13), { eligible: true, ageBand: "13-14" });
  assert.deepEqual(getAgeBand(14), { eligible: true, ageBand: "13-14" });
  assert.deepEqual(getAgeBand(15), { eligible: true, ageBand: "15-17" });
  assert.deepEqual(getAgeBand(17), { eligible: true, ageBand: "15-17" });
  assert.deepEqual(getAgeBand(18), { eligible: true, ageBand: "18-19" });
  assert.deepEqual(getAgeBand(19), { eligible: true, ageBand: "18-19" });
});

test("under-13 and over-19 ages are rejected", () => {
  assert.equal(getAgeBand(12).reason, "below_minimum_age");
  assert.equal(getAgeBand(20).reason, "outside_product_age_range");
});

test("unverified or malformed age is rejected", () => {
  assert.equal(getAgeBand("15").reason, "age_not_verified");
  assert.equal(getAgeBand(15.5).reason, "age_not_verified");
});

test("invalid account types are rejected", () => {
  assert.deepEqual(evaluateOnboarding({ accountType: "admin" }), {
    status: "rejected",
    reason: "invalid_account_type"
  });
});

test("parent and school accounts always enter review", () => {
  for (const accountType of ["parent", "school"]) {
    assert.equal(
      evaluateOnboarding({ accountType }).reason,
      "organisation_or_parent_review_required"
    );
  }
});

test("missing jurisdiction policy fails closed", () => {
  const result = evaluateOnboarding({
    accountType: "student",
    ageYears: 16,
    countryCode: "NG"
  });
  assert.equal(result.status, "pending_review");
  assert.equal(result.reason, "jurisdiction_policy_not_configured");
});

test("guardian consent is required only when reviewed jurisdiction policy says so", () => {
  const policy = {
    countryCode: "NG",
    reviewed: true,
    productAvailable: true,
    guardianConsentRequired: true
  };
  const base = { accountType: "student", ageYears: 14, countryCode: "ng" };

  assert.equal(evaluateOnboarding(base, policy).reason, "guardian_consent_verification_required");
  assert.equal(
    evaluateOnboarding({ ...base, guardianConsentVerified: true }, policy).reason,
    "trusted_account_approval_required"
  );
});

test("no input or policy can directly activate an account", () => {
  const result = evaluateOnboarding(
    {
      accountType: "student",
      ageYears: 18,
      countryCode: "NG",
      guardianConsentVerified: true,
      accountStatus: "active",
      role: "administrator"
    },
    {
      countryCode: "NG",
      reviewed: true,
      productAvailable: true,
      guardianConsentRequired: false
    }
  );
  assert.equal(result.status, "pending_review");
  assert.equal(result.reason, "trusted_account_approval_required");
});

test("policy for a different country is not accepted", () => {
  const result = evaluateOnboarding(
    { accountType: "student", ageYears: 16, countryCode: "NG" },
    {
      countryCode: "US",
      reviewed: true,
      productAvailable: true,
      guardianConsentRequired: false
    }
  );
  assert.equal(result.reason, "jurisdiction_policy_not_configured");
});
