import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getFirestore, collection, getDocs, query, orderBy, setDoc, doc, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const notices = document.querySelector("#noticeList");
const gallery = document.querySelector("#galleryList");
const examTimetable = document.querySelector("#examTimetableList");

if (notices) loadNotices();
if (gallery) loadGallery();
if (examTimetable) loadExamTimetable();

const admissionForm = document.querySelector("#admissionForm");
if (admissionForm) {
  admissionForm.addEventListener("submit", async event => {
    event.preventDefault();
    const status = document.querySelector("#admissionStatus");
    const button = document.querySelector("#admissionSubmit");
    const data = new FormData(admissionForm);
    const dob = String(data.get("dob") || "");
    const today = new Date();
    const localToday = [today.getFullYear(), String(today.getMonth()+1).padStart(2,"0"), String(today.getDate()).padStart(2,"0")].join("-");
    if (!dob || dob > localToday) {
      status.textContent = "Please select a valid date of birth.";
      return;
    }
    const mobile = String(data.get("mobile") || "").trim();
    if (!/^[0-9]{10}$/.test(mobile)) {
      status.textContent = "Please enter a valid 10-digit mobile number.";
      return;
    }
    const inquiry = {
      studentName: String(data.get("studentName") || "").trim(),
      dob,
      classApplying: String(data.get("classApplying") || "").trim(),
      parentName: String(data.get("parentName") || "").trim(),
      mobile,
      previousSchool: String(data.get("previousSchool") || "").trim(),
      address: String(data.get("address") || "").trim(),
      createdAt: serverTimestamp()
    };
    if (!inquiry.studentName || !inquiry.classApplying || !inquiry.parentName || !inquiry.address) {
      status.textContent = "Please fill in all required fields.";
      return;
    }
    button.disabled = true;
    button.textContent = "Submitting…";
    status.textContent = "Submitting your enquiry securely…";
    try {
      await setDoc(doc(db, "inquiries", mobile), inquiry);
      admissionForm.reset();
      admissionForm.hidden = true;
      status.textContent = "Submitted";
      status.classList.add("admission-submitted");
    } catch (error) {
      console.error("Admission enquiry submission failed:", error);
      status.textContent = error?.code === "permission-denied"
        ? "This mobile number has already submitted an enquiry, or submission is not enabled. Please contact the school."
        : error?.code === "already-exists"
          ? "This mobile number has already submitted an enquiry."
          : "Enquiry could not be submitted. Please check your internet connection and try again.";
    } finally {
      button.disabled = false;
      button.textContent = "Submit Admission Enquiry";
    }
  });
}


async function loadNotices() {
  try {
    const snap = await getDocs(query(collection(db, "notices"), orderBy("createdAt", "desc")));
    notices.replaceChildren();
    if (snap.empty) {
      notices.textContent = "No notices have been published yet.";
      return;
    }
    snap.forEach(d => {
      const n = d.data();
      const el = document.createElement("article");
      el.className = "notice";
      const h = document.createElement("h3");
      h.textContent = n.titleEn || n.title || "Notice";
      const p = document.createElement("p");
      p.textContent = n.bodyEn || n.body || "";
      el.append(h, p);
      if (n.titleHi || n.bodyHi) {
        const hiTitle = document.createElement("h3");
        hiTitle.lang = "hi";
        hiTitle.textContent = n.titleHi || "सूचना";
        const hiBody = document.createElement("p");
        hiBody.lang = "hi";
        hiBody.textContent = n.bodyHi || "";
        el.append(hiTitle, hiBody);
      }
      const s = document.createElement("small");
      s.textContent = n.date || "";
      el.append(s);
      notices.append(el);
    });
  } catch (error) {
    notices.textContent = error?.code === "permission-denied"
      ? "Notices are currently unavailable. The administrator must publish the Firebase read permissions."
      : "Notices could not be loaded. Check your internet connection and try again.";
  }
}

async function loadGallery() {
  try {
    const snap = await getDocs(query(collection(db, "gallery"), orderBy("createdAt", "desc")));
    gallery.replaceChildren();
    if (snap.empty) {
      gallery.textContent = "No photos have been published yet.";
      return;
    }
    snap.forEach(d => {
      const item = d.data();
      if (!item.url) return;
      const figure = document.createElement("figure");
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.caption || "School photo";
      img.loading = "lazy";
      figure.append(img);
      if (item.caption) {
        const caption = document.createElement("figcaption");
        caption.textContent = item.caption;
        figure.append(caption);
      }
      gallery.append(figure);
    });
  } catch (error) {
    gallery.textContent = error?.code === "permission-denied"
      ? "The gallery is currently unavailable. The administrator must publish the Firebase read permissions."
      : "The gallery could not be loaded. Check your internet connection and try again.";
  }
}


async function loadExamTimetable() {
  try {
    const snap = await getDocs(query(collection(db, "examTimetables"), where("published", "==", true), orderBy("startDate", "asc")));
    examTimetable.replaceChildren();
    const published = snap.docs.map(d => ({id:d.id,...d.data()})).filter(x => x.published === true);
    if (!published.length) { examTimetable.textContent = "No examination timetable has been published yet."; return; }
    published.forEach(x => {
      const card = document.createElement("article"); card.className = "notice";
      const h = document.createElement("h3"); h.textContent = x.examName || "Examination";
      const p = document.createElement("p"); p.textContent = (x.className || "All Classes") + (x.academicYear ? " · " + x.academicYear : "");
      const date = document.createElement("p"); date.textContent = "From " + (x.startDate || "—") + " to " + (x.endDate || "—");
      const table = document.createElement("div"); table.style.overflowX = "auto";
      const t = document.createElement("table"); t.style.width = "100%"; t.style.borderCollapse = "collapse";
      const head = document.createElement("tr"); ["Date","Day","Subject","Time"].forEach(v=>{const th=document.createElement("th");th.textContent=v;th.style.textAlign="left";th.style.padding="9px";head.append(th);});
      const thead=document.createElement("thead");thead.append(head);const body=document.createElement("tbody");
      (Array.isArray(x.entries)?x.entries:[]).forEach(r=>{const tr=document.createElement("tr");[r.date,r.day,r.subject,r.time].forEach(v=>{const td=document.createElement("td");td.textContent=v||"—";td.style.padding="9px";td.style.borderTop="1px solid #ddd";tr.append(td);});body.append(tr);});
      t.append(thead,body);table.append(t);card.append(h,p,date);if(x.instructions){const note=document.createElement("p");note.textContent=x.instructions;card.append(note);}card.append(table);examTimetable.append(card);
    });
  } catch (error) { examTimetable.textContent = error?.code === "permission-denied" ? "Exam timetable is not available. Please contact the school." : "Could not load the examination timetable."; }
}
