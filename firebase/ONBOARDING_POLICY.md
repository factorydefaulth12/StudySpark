# StudySpark onboarding policy module

**Status:** offline-tested policy logic; not connected to Firebase or deployed.

`onboarding-policy.mjs` is a deliberately small, pure decision module. It does not
verify identity, establish age, send guardian invitations, create Firestore
profiles, or activate accounts.

## Safety boundaries

- The product's intended age range is 13–19. Under-13 and over-19 ages are rejected.
- Age must be established by a separate trusted, privacy-reviewed process. A
  browser-supplied age or date of birth is not proof.
- Country-specific rules are fail-closed. Without a reviewed policy for the
  user's jurisdiction, a student remains in `pending_review`.
- Guardian consent is required only when the reviewed jurisdiction policy
  explicitly says it is required. An email address is not proof of consent or
  of a guardian relationship.
- Parent and school accounts always enter review.
- This module never returns `active`. Activation must be a separate,
  server-controlled, audited action after all applicable checks.
- The module is not legal advice and does not determine whether StudySpark may
  operate in any particular country.

## Run tests

```sh
node --test firebase/onboarding-policy.test.mjs
```

The module is not yet imported by the website or Cloud Functions. Keep
Firestore rules deny-all until the complete trusted workflow and security tests
are implemented.
