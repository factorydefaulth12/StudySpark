/**
 * Firebase Authentication adapter for the StudySpark browser client.
 *
 * The Firebase SDK is injected so this module can be tested without network
 * access. It deliberately does not write Firestore profiles or grant roles.
 */
export function createAuthService({ auth, sdk }) {
  if (!auth || !sdk) throw new TypeError("Firebase auth and SDK methods are required.");

  const {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut,
    onAuthStateChanged
  } = sdk;

  async function registerWithEmail(email, password) {
    const cleanEmail = normaliseEmail(email);
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Enter a valid email address.");
    }
    if (typeof password !== "string" || password.length < 10) {
      throw new Error("Use a password with at least 10 characters.");
    }

    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await sendEmailVerification(credential.user);
    return {
      user: credential.user,
      emailVerificationSent: true,
      onboardingStatus: "pending"
    };
  }

  async function loginWithEmail(email, password) {
    const credential = await signInWithEmailAndPassword(
      auth,
      normaliseEmail(email),
      password
    );

    if (!credential.user.emailVerified) {
      await signOut(auth);
      const error = new Error("Verify your email before continuing. Check your inbox for the verification message.");
      error.code = "auth/email-not-verified";
      throw error;
    }

    return { user: credential.user, onboardingStatus: "pending" };
  }

  async function loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(auth, provider);
    return {
      user: credential.user,
      onboardingStatus: "pending"
    };
  }

  async function sendPasswordReset(email) {
    const cleanEmail = normaliseEmail(email);
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Enter a valid email address.");
    }
    await sendPasswordResetEmail(auth, cleanEmail);
  }

  function logout() {
    return signOut(auth);
  }

  function observe(callback, onError) {
    if (typeof callback !== "function") {
      throw new TypeError("An auth-state callback is required.");
    }
    return onAuthStateChanged(auth, callback, onError);
  }

  return Object.freeze({
    registerWithEmail,
    loginWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    logout,
    observe
  });
}

function normaliseEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}
