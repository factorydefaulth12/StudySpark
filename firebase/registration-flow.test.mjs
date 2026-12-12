import test from "node:test";
import assert from "node:assert/strict";
import { createRegistrationFlow } from "./registration-flow.mjs";

function harness({ verified = false, provisionResult } = {}) {
  const calls = [];
  const user = { uid: "auth-user", emailVerified: verified };
  const authService = {
    registerWithEmail: async (...args) => {
      calls.push(["register", ...args]);
      return { user, emailVerificationSent: true };
    },
    loginWithEmail: async (...args) => {
      calls.push(["login", ...args]);
      return { user, onboardingStatus: "pending" };
    },
    loginWithGoogle: async () => {
      calls.push(["google"]);
      return { user, onboardingStatus: "pending" };
    }
  };
  const flow = createRegistrationFlow({
    authService,
    refreshUser: async target => calls.push(["refresh", target]),
    provisionPendingProfile: async input => {
      calls.push(["provision", input]);
      return provisionResult || { status: "pending_review", message: "Submitted." };
    }
  });
  return { flow, calls, user };
}

test("registration creates an Auth identity and tells the user to verify email", async () => {
  const h = harness();
  const result = await h.flow.register({
    email: "learner@example.com", password: "long-test-password",
    accountType: "student", displayName: "Learner"
  });
  assert.equal(result.nextStep, "verify_email");
  assert.equal(h.calls[0][0], "register");
  assert.equal(h.calls.some(call => call[0] === "provision"), false);
});

test("profile provisioning waits until email verification is refreshed", async () => {
  const h = harness();
  await assert.rejects(h.flow.finishRegistration({
    user: h.user, accountType: "student", displayName: "Learner"
  }), error => error.code === "auth/email-not-verified");
  assert.equal(h.calls.some(call => call[0] === "provision"), false);
});

test("verified user is sent only account type and display name", async () => {
  const h = harness({ verified: true });
  const result = await h.flow.finishRegistration({
    user: h.user, accountType: "student", displayName: "Learner",
    ageBand: "18-19", role: "admin", guardianConsentVerified: true
  });
  assert.equal(result.status, "pending_review");
  const call = h.calls.find(entry => entry[0] === "provision");
  assert.deepEqual(call[1], { accountType: "student", displayName: "Learner" });
});

test("rejects unsupported account types before calling Auth", async () => {
  const h = harness();
  await assert.rejects(h.flow.register({
    email: "learner@example.com", password: "long-test-password",
    accountType: "admin"
  }), /Student, Parent or School/);
  assert.equal(h.calls.length, 0);
});

test("login and Google login delegate to the Auth adapter without self-approval", async () => {
  const h = harness();
  await h.flow.login("learner@example.com", "password");
  await h.flow.loginWithGoogle();
  assert.equal(h.calls.filter(call => call[0] === "provision").length, 0);
});
