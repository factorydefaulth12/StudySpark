/**
 * Browser-side registration orchestration.
 *
 * Firebase Auth establishes identity. The callable creates a pending profile
 * only after the signed-in user's email has been verified. This module never
 * decides age eligibility, guardian consent, school authority or approval.
 */
export function createRegistrationFlow({ authService, refreshUser, provisionPendingProfile }) {
  if (!authService || typeof refreshUser !== "function" ||
      typeof provisionPendingProfile !== "function") {
    throw new TypeError("Authentication, user refresh and profile provisioning are required.");
  }

  async function register({ email, password, accountType, displayName }) {
    validateProfileInput(accountType, displayName);
    const result = await authService.registerWithEmail(email, password);
    return Object.freeze({
      user: result.user,
      emailVerificationSent: true,
      nextStep: "verify_email",
      message: "Check your email, verify your address, then return here to finish registration."
    });
  }

  async function finishRegistration({ user, accountType, displayName }) {
    validateProfileInput(accountType, displayName);
    if (!user) throw new Error("Sign in to finish registration.");

    await refreshUser(user);
    if (user.emailVerified !== true) {
      const error = new Error("Verify your email before submitting your StudySpark profile.");
      error.code = "auth/email-not-verified";
      throw error;
    }

    const result = await provisionPendingProfile({ accountType, displayName });
    return Object.freeze({
      status: result.status || "pending_review",
      message: result.message || "Your registration has been submitted for review."
    });
  }

  async function login(email, password) {
    return authService.loginWithEmail(email, password);
  }

  async function loginWithGoogle() {
    return authService.loginWithGoogle();
  }

  return Object.freeze({ register, finishRegistration, login, loginWithGoogle });
}

function validateProfileInput(accountType, displayName) {
  if (!["student", "parent", "school"].includes(accountType)) {
    throw new TypeError("Choose Student, Parent or School.");
  }
  if (displayName !== undefined && typeof displayName !== "string") {
    throw new TypeError("Display name must be text.");
  }
}
