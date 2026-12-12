import test from "node:test";
import assert from "node:assert/strict";
import { createFirebaseRegistrationClient } from "./firebase-registration-client.mjs";

function setup({ verified = true } = {}) {
  const calls = [];
  const auth = {};
  const functions = {};
  const user = { uid: "u-1", email: "test@example.com", emailVerified: verified };
  class GoogleAuthProvider {}
  const authSdk = {
    createUserWithEmailAndPassword: async () => ({ user }),
    signInWithEmailAndPassword: async () => ({ user }),
    GoogleAuthProvider,
    signInWithPopup: async () => ({ user }),
    sendEmailVerification: async () => calls.push("verifyEmail"),
    sendPasswordResetEmail: async () => {},
    signOut: async () => {},
    onAuthStateChanged: () => () => {},
    reload: async target => calls.push(["reload", target])
  };
  const httpsCallable = (functionsArg, name, options) => {
    calls.push(["bindCallable", functionsArg, name, options]);
    return async payload => {
      calls.push(["callable", payload]);
      return { data: { status: "pending_review", message: "Submitted." } };
    };
  };
  const client = createFirebaseRegistrationClient({ auth, functions, authSdk, httpsCallable });
  return { client, calls, user, auth, functions };
}

test("binds the pending profile callable in the intended region", async () => {
  const h = setup();
  assert.equal(h.client.region, "europe-west1");
  assert.equal(h.calls[0][2], "provisionPendingProfile");
});

test("verified registration refreshes Auth user and invokes callable with limited fields", async () => {
  const h = setup();
  const result = await h.client.finishRegistration({
    user: h.user, accountType: "student", displayName: "Learner",
    role: "admin", ageBand: "18-19"
  });
  assert.equal(result.status, "pending_review");
  assert.equal(h.calls.some(call => Array.isArray(call) && call[0] === "reload"), true);
  const call = h.calls.find(item => Array.isArray(item) && item[0] === "callable");
  assert.deepEqual(call[1], { accountType: "student", displayName: "Learner" });
});

test("refuses to call provisioning before refreshed email verification", async () => {
  const h = setup({ verified: false });
  await assert.rejects(h.client.finishRegistration({
    user: h.user, accountType: "student", displayName: "Learner"
  }), /Verify your email/);
  assert.equal(h.calls.some(call => Array.isArray(call) && call[0] === "callable"), false);
});
