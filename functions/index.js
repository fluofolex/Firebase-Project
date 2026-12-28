const { initializeApp } = require("firebase-admin/app");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { HttpsError, onCall } = require("firebase-functions/v2/https");

initializeApp();

const db = getFirestore();
const STATUSES = new Set(["Submitted", "In review", "Resolved", "Rejected"]);
const REF_PATTERN = /^CMP-\d{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
// Same cutoff as firestore.rules: expiry date 2027, 2, 3 at end of day Lagos time.
// Date.UTC uses zero-based months, so subtract 1 from the month number.
const ACCESS_END = Date.UTC(2027, 2 - 1, 3, 23, 0, 0);

exports.updateComplaintStatus = onCall(async request => {
  if (Date.now() >= ACCESS_END) {
    throw new HttpsError("failed-precondition", "Firestore access period has ended.");
  }
  const uid = request.auth && request.auth.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "Sign in to update a complaint.");
  }

  const data = request.data;
  const allowedFields = ["complaintId", "status", "note"];
  if (!data || typeof data !== "object" || Array.isArray(data)
    || Object.keys(data).some(key => !allowedFields.includes(key))) {
    throw new HttpsError("invalid-argument", "Invalid status update.");
  }

  const { complaintId, status } = data;
  const rawNote = data.note === undefined ? "" : data.note;
  if (typeof complaintId !== "string" || !REF_PATTERN.test(complaintId)
    || typeof status !== "string" || !STATUSES.has(status)
    || typeof rawNote !== "string" || rawNote.length > 300) {
    throw new HttpsError("invalid-argument", "Invalid status update.");
  }

  const admin = await db.collection("admins").doc(uid).get();
  if (!admin.exists) {
    throw new HttpsError("permission-denied", "Only administrators can update complaint status.");
  }

  const complaintRef = db.collection("complaints").doc(complaintId);
  const note = rawNote.trim();
  const historyAt = Date.now();
  await db.runTransaction(async transaction => {
    const complaint = await transaction.get(complaintRef);
    if (!complaint.exists) {
      throw new HttpsError("not-found", "Complaint not found.");
    }

    transaction.update(complaintRef, {
      status,
      adminNote: note,
      updatedAt: FieldValue.serverTimestamp(),
      history: FieldValue.arrayUnion({ status, note, at: historyAt })
    });
  });

  return { success: true };
});
