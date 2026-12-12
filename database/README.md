# StudySpark database blueprints

This folder contains two distinct database design tracks. They are not interchangeable.

## Firebase / Cloud Firestore (current backend)

- `FIRESTORE_MODEL.md`: proposed Firestore collections, data boundaries, role model and security test requirements.
- The dedicated Firebase project `studyspark-factory` now has an active Standard Native Firestore database on the Spark plan.
- The Firestore model is documentation only. It has not created collections, deployed rules, connected the website or enabled user data access.
- The repository's `firestore.rules` remains deny-all. Keep it that way until collection-specific rules have been implemented and tested.
- Cloud Functions deployment requires Blaze billing. Do not upgrade or deploy paid services without adult review and explicit approval.

## Legacy relational curriculum / assessment blueprints

- `schema.sql`: curriculum catalogue tables, indexes and Row Level Security for PostgreSQL/Supabase.
- `assessment-schema.sql`: additive assessment tables for that PostgreSQL schema.
- `verification.sql`: read-only checks for the PostgreSQL schema.

These SQL files are planning assets from the earlier Supabase direction. They are not Firestore migrations and must not be pasted into Firebase. They have not been applied to a StudySpark Supabase project. Do not use the Acoulys/MUSICALI Supabase project for StudySpark.

## Security principles

- Public curriculum content and private learner records have different access requirements.
- Authentication alone does not prove a user's role, guardian relationship, school membership or authority over a classroom.
- Never let a client assign its own privileged role, verified age, guardian link, school membership or mastery score.
- Keep answer keys, AI usage counters, moderation case details and private staff notes server-only.
- Firebase Admin SDK operations bypass Firestore Security Rules, so trusted server code must independently validate every privileged action.
- Never commit OpenAI API keys, Firebase Admin credentials, service-account files or other private credentials.

See `FIRESTORE_MODEL.md` for the current Firestore design and its required security tests.
