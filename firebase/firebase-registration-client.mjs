import { createAuthService } from "./auth-service.mjs";
import { createRegistrationFlow } from "./registration-flow.mjs";

/**
 * Compose Firebase's modular browser SDK with the tested StudySpark flow.
 * The caller supplies already-initialised Auth and Functions instances.
 */
export function createFirebaseRegistrationClient({
  auth, functions, authSdk, httpsCallable, region = "europe-west1"
}) {
  if (!auth || !functions || !authSdk || typeof httpsCallable !== "function") {
    throw new TypeError("Initialised Firebase Auth, Functions and SDK methods are required.");
  }
  if (typeof authSdk.reload !== "function") {
    throw new TypeError("Firebase Auth reload() must be provided.");
  }

  const authService = createAuthService({ auth, sdk: authSdk });
  const callable = httpsCallable(functions, "provisionPendingProfile", { limitedUseAppCheckTokens: true });
  const registration = createRegistrationFlow({
    authService,
    refreshUser: user => authSdk.reload(user),
    provisionPendingProfile: async payload => {
      const response = await callable(payload);
      return response.data;
    }
  });

  return Object.freeze({
    ...registration,
    authService,
    region
  });
}
