/**
 * Pure, fail-closed account approval transition.
 *
 * This module is policy logic only. The production caller must load the profile
 * and reviewer authority from trusted server-side sources, verify evidence
 * independently, and write the profile patch + audit event atomically with the
 * Firebase Admin SDK. Never pass browser-supplied review flags as evidence.
 */

const AGE_BANDS = new Set(["13-14", "15-17", "18-19"]);
const ACCOUNT_TYPES = new Set(["student", "parent", "school"]);

export function approvePendingAccount({ profile, actor, review, now }) {
  if (!profile || typeof profile.uid !== "string" || !profile.uid.trim()) {
    throw new TypeError("An existing account profile is required.");
  }
  if (profile.accountStatus !== "pending_review") {
    throw new Error("Only accounts pending review can be approved.");
  }
  if (!actor || typeof actor.uid !== "string" || !actor.uid.trim() ||
      actor.platformReviewer !== true) {
    throw new Error("A trusted platform reviewer is required.");
  }
  if (actor.uid === profile.uid) {
    throw new Error("Reviewers cannot approve their own accounts.");
  }
  if (!review || review.decision !== "approve" || review.evidenceVerified !== true) {
    throw new Error("Approval requires independently verified review evidence.");
  }
  if (typeof now !== "string" || Number.isNaN(Date.parse(now))) {
    throw new TypeError("A valid server timestamp is required.");
  }
  if (!ACCOUNT_TYPES.has(profile.accountType)) {
    throw new Error("The account type is not recognised.");
  }

  if (profile.accountType === "student") {
    if (!AGE_BANDS.has(profile.ageBand)) {
      throw new Error("A server-verified student age band is required.");
    }
    if (review.jurisdictionApproved !== true) {
      throw new Error("The student's jurisdiction must be approved.");
    }
    if (review.guardianConsentRequired === true &&
        review.guardianConsentVerified !== true) {
      throw new Error("Required guardian consent must be independently verified.");
    }
  } else if (review.accountHolderAuthorityVerified !== true) {
    throw new Error("Parent or school authority must be independently verified.");
  }

  return Object.freeze({
    profilePatch: Object.freeze({
      accountStatus: "active",
      approvedAt: now,
      approvedBy: actor.uid,
      updatedAt: now
    }),
    auditEvent: Object.freeze({
      eventType: "account_approved",
      targetUid: profile.uid,
      actorUid: actor.uid,
      accountType: profile.accountType,
      previousStatus: "pending_review",
      newStatus: "active",
      createdAt: now
    })
  });
}
