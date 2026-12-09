import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const notices = document.querySelector("#noticeList");
const gallery = document.querySelector("#galleryList");
const loginForm = document.getElementById("parentLoginForm");
const loginStatus = document.getElementById("parentLoginStatus");
const logoutButton = document.getElementById("parentLogout");
const USERNAME_DOMAIN = "@stpaul.school";

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const username = document.getElementById("parentUsername").value.trim().toLowerCase();
  const password = document.getElementById("parentPassword").value;
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    loginStatus.textContent = "Username 3–40 characters ka ho; letters, numbers, dot, underscore ya hyphen use karein.";
    return;
  }
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  loginStatus.textContent = "Logging in…";
  try {
    await signInWithEmailAndPassword(auth, username + USERNAME_DOMAIN, password);
    loginStatus.textContent = "Login successful.";
    window.showSchoolSection("home-dashboard");
  } catch (error) {
    loginStatus.textContent = "Login failed. Username/password check karein ya school se contact karein.";
  } finally {
    button.disabled = false;
  }
});

logoutButton?.addEventListener("click", async () => {
  await signOut(auth);
  window.showSchoolSection("home-dashboard");
});

onAuthStateChanged(auth, async user => {
  window.schoolUser = user || null;
  if (logoutButton) logoutButton.hidden = !user;
  document.querySelectorAll('[data-section="notices"],[data-section="fees"],[data-section="fee-payment"],[data-section="gallery"]').forEach(link => {
    link.setAttribute("aria-label", user ? link.textContent.trim() : link.textContent.trim() + " (login required)");
  });
  if (user) {
    await loadNotices();
    await loadGallery();
  } else {
    if (notices) notices.textContent = "Login to view school notices.";
    if (gallery) gallery.textContent = "Login to view school photos.";
  }
});

async function loadNotices() {
  try {
    const snap = await getDocs(query(collection(db, "notices"), orderBy("createdAt", "desc")));
    notices.innerHTML = "";
    if (snap.empty) notices.innerHTML = "<p>No notices published yet.</p>";
    snap.forEach(d => {
      const n = d.data();
      if (/[\u0900-\u097F]/.test((n.title || "") + " " + (n.body || ""))) return;
      const el = document.createElement("article");
      el.className = "notice";
      const h = document.createElement("h3"); h.textContent = n.title || "Notice";
      const p = document.createElement("p"); p.textContent = n.body || "";
      const s = document.createElement("small"); s.textContent = n.date || "";
      el.append(h,p,s); notices.append(el);
    });
  } catch (e) { notices.textContent = "Notices unavailable. Please login again."; }
}

async function loadGallery() {
  try {
    const snap = await getDocs(query(collection(db, "gallery"), orderBy("createdAt", "desc")));
    gallery.innerHTML = "";
    if (snap.empty) gallery.innerHTML = "<p>No photos published yet.</p>";
    snap.forEach(d => {
      const x = d.data();
      if (x.url && !/[\u0900-\u097F]/.test(x.caption || "")) {
        const img = document.createElement("img"); img.src = x.url; img.alt = x.caption || "School photo"; gallery.append(img);
      }
    });
  } catch (e) { gallery.textContent = "Gallery unavailable. Please login again."; }
}
