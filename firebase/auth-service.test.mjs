import test from "node:test";
import assert from "node:assert/strict";
import { createAuthService } from "./auth-service.mjs";

function makeHarness({ verified = true } = {}) {
  const calls = [];
  const user = { uid: "test-user", email: "student@example.com", emailVerified: verified };
  const auth = {};
  class GoogleAuthProvider {}
  const sdk = {
    createUserWithEmailAndPassword: async (...args) => {
      calls.push(["create", ...args]);
      return { user };
    },
    signInWithEmailAndPassword: async (...args) => {
      calls.push(["emailSignIn", ...args]);
      return { user };
    },
    GoogleAuthProvider,
    signInWithPopup: async (...args) => {
      calls.push(["googleSignIn", ...args]);
      return { user };
    },
    sendEmailVerification: async (...args) => calls.push(["verify", ...args]),
    sendPasswordResetEmail: async (...args) => calls.push(["reset", ...args]),
    signOut: async (...args) => calls.push(["signOut", ...args]),
    onAuthStateChanged: (...args) => {
      calls.push(["observe", ...args]);
      return () => {};
    }
  };
  return { service: createAuthService({ auth, sdk }), calls, user, auth };
}

test("registration normalises email and sends verification", async () => {
  const h = makeHarness();
  const result = await h.service.registerWithEmail(" Student@Example.com ", "a-long-test-password");
  assert.equal(result.user, h.user);
  assert.equal(result.emailVerificationSent, true);
  assert.equal(result.onboardingStatus, "pending");
  assert.equal(h.calls[0][0], "create");
  assert.equal(h.calls[0][2], "student@example.com");
  assert.equal(h.calls[1][0], "verify");
});

test("registration rejects short passwords before calling Firebase", async () => {
  const h = makeHarness();
  await assert.rejects(h.service.registerWithEmail("student@example.com", "short"), /10 characters/);
  assert.equal(h.calls.length, 0);
});

test("email login signs out an unverified account", async () => {
  const h = makeHarness({ verified: false });
  await assert.rejects(
    h.service.loginWithEmail("student@example.com", "password"),
    error => error.code === "auth/email-not-verified"
  );
  assert.equal(h.calls.at(-1)[0], "signOut");
});

test("Google login reports onboarding as pending, not approved", async () => {
  const h = makeHarness();
  const result = await h.service.loginWithGoogle();
  assert.equal(result.onboardingStatus, "pending");
  assert.equal(h.calls[0][0], "googleSignIn");
});

test("password reset normalises email", async () => {
  const h = makeHarness();
  await h.service.sendPasswordReset(" Student@Example.com ");
  assert.equal(h.calls[0][2], "student@example.com");
});

test("auth observer delegates to Firebase and returns unsubscribe", () => {
  const h = makeHarness();
  const callback = () => {};
  const unsubscribe = h.service.observe(callback);
  assert.equal(typeof unsubscribe, "function");
  assert.equal(h.calls[0][0], "observe");
});

test("service does not expose profile-writing or role-granting methods", () => {
  const h = makeHarness();
  assert.deepEqual(Object.keys(h.service).sort(), [
    "loginWithEmail", "loginWithGoogle", "logout", "observe",
    "registerWithEmail", "sendPasswordReset"
  ]);
});
