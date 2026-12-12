const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {onSchedule} = require("firebase-functions/v2/scheduler");
const {initializeApp} = require("firebase-admin/app");
const {getAuth} = require("firebase-admin/auth");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
const crypto = require("node:crypto");

initializeApp();
const auth = getAuth();
const db = getFirestore();
const ADMIN_UID = "NgCYxYpuhYhsuu9Nb7rz4GpMRwr1";
const REGION = "asia-south1";
const classes = ["NC","LKG","UKG","Class 1","Class 2","Class 3","Class 4","Class 5","Class 6","Class 7","Class 8"];

function requireAdmin(request) {
  if (!request.auth || request.auth.uid !== ADMIN_UID) {
    throw new HttpsError("permission-denied", "Only the school administrator can perform this action.");
  }
}
function normalizePhone(value) {
  const phone = String(value || "").replace(/\D/g, "");
  if (!/^\d{10}$/.test(phone)) throw new HttpsError("invalid-argument", "Enter a valid 10-digit Indian mobile number.");
  return phone;
}
function parentEmail(phone) { return phone + "@parents.stpc.invalid"; }
function temporaryPassword() {
  return crypto.randomBytes(12).toString("base64url") + "A9!";
}
function academicYear(date) {
  const year = date.getFullYear();
  return date.getMonth() >= 3 ? year + "-" + (year + 1) : (year - 1) + "-" + year;
}
function monthKey(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

exports.createParentAccount = onCall({region: REGION}, async (request) => {
  requireAdmin(request);
  const phone = normalizePhone(request.data.phone);
  const studentIds = [...new Set((request.data.studentIds || []).map(String).filter(Boolean))];
  const parentName = String(request.data.parentName || "").trim().slice(0, 100);
  const password = String(request.data.password || "");
  if (password.length < 8 || password.length > 128) throw new HttpsError("invalid-argument", "Parent password must be between 8 and 128 characters.");
  if (!parentName || !studentIds.length) throw new HttpsError("invalid-argument", "Parent name and at least one linked student are required.");
  if (studentIds.length > 10) throw new HttpsError("invalid-argument", "A maximum of 10 students can be linked to one parent account.");

  const studentRefs = studentIds.map(id => db.collection("students").doc(id));
  const studentSnaps = await db.getAll(...studentRefs);
  if (studentSnaps.some(s => !s.exists || s.data().isDropped === true)) {
    throw new HttpsError("failed-precondition", "One or more selected students are missing or inactive.");
  }
  const existing = await db.collection("parents").where("phone", "==", phone).limit(1).get();
  if (!existing.empty) throw new HttpsError("already-exists", "A parent account already exists for this mobile number. Edit its linked students instead.");

  let user;
  try {
    user = await auth.createUser({email: parentEmail(phone), password, displayName: parentName, disabled: false});
    await db.collection("parents").doc(user.uid).set({
      parentName, phone, studentIds, active: true, mustChangePassword: false,
      createdAt: FieldValue.serverTimestamp(), createdBy: request.auth.uid,
      updatedAt: FieldValue.serverTimestamp()
    });
  } catch (error) {
    if (user) await auth.deleteUser(user.uid).catch(() => {});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", error.message || "Could not create parent account.");
  }
  return {uid: user.uid, phone, temporaryPassword: password};
});

exports.updateParentAccount = onCall({region: REGION}, async (request) => {
  requireAdmin(request);
  const uid = String(request.data.uid || "");
  const action = String(request.data.action || "");
  if (!uid || !["block","activate","resetPassword","updateLinks"].includes(action)) {
    throw new HttpsError("invalid-argument", "Invalid parent account action.");
  }
  const ref = db.collection("parents").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Parent account not found.");
  if (action === "block" || action === "activate") {
    const active = action === "activate";
    await auth.updateUser(uid, {disabled: !active});
    await ref.update({active, updatedAt: FieldValue.serverTimestamp(), updatedBy: request.auth.uid});
    await auth.revokeRefreshTokens(uid);
    return {active};
  }
  if (action === "resetPassword") {
    const password = temporaryPassword();
    await auth.updateUser(uid, {password});
    await auth.revokeRefreshTokens(uid);
    await ref.update({mustChangePassword: true, updatedAt: FieldValue.serverTimestamp(), updatedBy: request.auth.uid});
    return {temporaryPassword: password};
  }
  const studentIds = [...new Set((request.data.studentIds || []).map(String).filter(Boolean))];
  if (!studentIds.length || studentIds.length > 10) throw new HttpsError("invalid-argument", "Select between 1 and 10 students.");
  const snaps = await db.getAll(...studentIds.map(id => db.collection("students").doc(id)));
  if (snaps.some(s => !s.exists || s.data().isDropped === true)) throw new HttpsError("failed-precondition", "A selected student is missing or inactive.");
  await ref.update({studentIds, updatedAt: FieldValue.serverTimestamp(), updatedBy: request.auth.uid});
  return {studentIds};
});

exports.getParentDashboard = onCall({region: REGION}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Please sign in.");
  const parentSnap = await db.collection("parents").doc(request.auth.uid).get();
  if (!parentSnap.exists || parentSnap.data().active !== true) throw new HttpsError("permission-denied", "Parent access is disabled.");
  const parent = parentSnap.data();
  const ids = Array.isArray(parent.studentIds) ? parent.studentIds : [];
  const students = [];
  const attendance = [];
  const results = [];
  const fees = [];
  for (const id of ids) {
    const studentSnap = await db.collection("students").doc(id).get();
    if (!studentSnap.exists || studentSnap.data().isDropped === true) continue;
    const student = studentSnap.data();
    students.push({id, studentName: student.studentName || "", admissionNo: student.admissionNo || "", className: student.className || "", section: student.section || "", dob: student.dob || "", fatherName: student.fatherName || "", motherName: student.motherName || ""});
    const marksSnap = await db.collection("examMarks").doc(id).get();
    if (marksSnap.exists) results.push({id, ...marksSnap.data()});
    const feeSnap = await db.collection("feeLedger").where("studentId", "==", id).orderBy("createdAt", "desc").limit(100).get();
    feeSnap.forEach(d => fees.push({id: d.id, ...d.data()}));
  }
  const classNames = [...new Set(students.map(s => s.className).filter(Boolean))];
  for (const className of classNames) {
    const attendanceSnap = await db.collection("attendance").where("className", "==", className).get();
    attendanceSnap.forEach(d => {
      const rows = (d.data().records || []).filter(row => ids.includes(row.studentId));
      rows.forEach(row => attendance.push({date: d.data().date, className: d.data().className, ...row}));
    });
  }
  attendance.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return {
    parentName: parent.parentName || "",
    mustChangePassword: parent.mustChangePassword === true,
    students, attendance, results, fees
  };
});

exports.markParentPasswordChanged = onCall({region: REGION}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Please sign in.");
  const ref = db.collection("parents").doc(request.auth.uid);
  const snap = await ref.get();
  if (!snap.exists || snap.data().active !== true) throw new HttpsError("permission-denied", "Parent access is disabled.");
  await ref.update({mustChangePassword: false, updatedAt: FieldValue.serverTimestamp()});
  return {success: true};
});

exports.generateMonthlyFees = onSchedule({
  schedule: "0 0 1 * *",
  timeZone: "Asia/Kolkata",
  region: REGION
}, async () => {
  const now = new Date();
  const month = monthKey(now);
  const year = academicYear(now);
  // All 12 months are included in the April–March academic session.
  const settings = await db.collection("feeSettings").where("active", "==", true).get();
  let count = 0;
  for (const settingDoc of settings.docs) {
    const setting = settingDoc.data();
    const studentId = setting.studentId || settingDoc.id;
    const studentSnap = await db.collection("students").doc(studentId).get();
    if (!studentSnap.exists || studentSnap.data().isDropped === true) continue;
    const tuition = Math.max(0, Number(setting.monthlyTuition || 0));
    const recurring = Array.isArray(setting.recurringCharges) ? setting.recurringCharges : [];
    const charges = [{type: "monthly_tuition", label: "Monthly tuition", amount: tuition}, ...recurring.map(x => ({
      type: String(x.type || "other").slice(0, 40),
      label: String(x.label || "Other recurring fee").slice(0, 100),
      amount: Math.max(0, Number(x.amount || 0))
    }))].filter(x => x.amount > 0);
    const monthlyConcession = Math.min(tuition, Math.max(0, Number(setting.monthlyConcession || 0)));
    if (monthlyConcession > 0) charges.push({type: "discount", label: "Monthly concession", amount: -monthlyConcession});
    if (!charges.some(x => x.amount > 0)) continue;
    const id = studentId + "_" + year + "_" + month;
    const ref = db.collection("feeLedger").doc(id);
    const created = await db.runTransaction(async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists) return false;
      const prior = await tx.get(db.collection("feeLedger").where("studentId", "==", studentId));
      let carryForward = 0;
      prior.forEach(oldDoc => {
        const old = oldDoc.data();
        if (Number(old.balance || 0) > 0 && String(old.month || "") < month) {
          carryForward += Number(old.balance || 0);
          tx.update(oldDoc.ref, {
            originalOutstanding: Number(old.balance || 0),
            balance: 0, status: "carried_forward", carriedInto: id,
            updatedAt: FieldValue.serverTimestamp()
          });
        }
      });
      const monthlyTotal = charges.reduce((sum, x) => sum + x.amount, 0);
      if (carryForward > 0) charges.push({type: "carry_forward", label: "Previous outstanding balance", amount: carryForward});
      const total = monthlyTotal + carryForward;
      tx.create(ref, {
        studentId, className: studentSnap.data().className || "",
        studentName: studentSnap.data().studentName || "",
        academicYear: year, month, feeType: "monthly",
        charges, amount: total, monthlyFeeAmount: monthlyTotal,
        carriedForward: carryForward, paidAmount: 0, balance: total,
        status: "pending", createdAt: FieldValue.serverTimestamp(),
        generatedBy: "monthly-scheduler"
      });
      return true;
    });
    if (created) count++;
  }
  console.log("Monthly fee generation completed", {month, year, created: count});
});
