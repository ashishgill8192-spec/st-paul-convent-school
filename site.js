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
let authInitialized = false;

window.schoolUser = null;
window.schoolAuthReady = false;

function showLoginMessage(message) {
  if (loginStatus) loginStatus.textContent = message;
}

function friendlyAuthError(error) {
  switch (error?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Username ya password galat hai. School se diye gaye login details check karein.";
    case "auth/too-many-requests":
      return "Bahut baar galat login hua hai. Thodi der baad dobara try karein.";
    case "auth/network-request-failed":
      return "Internet connection check karke dobara try karein.";
    case "auth/operation-not-allowed":
      return "Login abhi Firebase mein enable nahi hai. School administrator ko Email/Password sign-in enable karna hoga.";
    case "auth/invalid-api-key":
      return "Website ki Firebase configuration mein problem hai. Administrator ko config check karna hoga.";
    default:
      return "Login abhi nahi ho paya. Username/password check karein; problem rahe to school administrator se contact karein.";
  }
}

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const usernameInput = document.getElementById("parentUsername");
  const passwordInput = document.getElementById("parentPassword");
  const username = usernameInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    showLoginMessage("Username 3–40 characters ka ho; letters, numbers, dot, underscore ya hyphen use karein.");
    usernameInput.focus();
    return;
  }
  if (!password) {
    showLoginMessage("Password enter karein.");
    passwordInput.focus();
    return;
  }
  const button = loginForm.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  showLoginMessage("Login check ho raha hai…");
  try {
    await signInWithEmailAndPassword(auth, username + USERNAME_DOMAIN, password);
    passwordInput.value = "";
    showLoginMessage("Login successful. Aapka account verify ho gaya hai.");
    window.showSchoolSection("home-dashboard");
  } catch (error) {
    showLoginMessage(friendlyAuthError(error));
  } finally {
    if (button) button.disabled = false;
  }
});

logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showLoginMessage("Aap safely logout ho gaye hain.");
    window.showSchoolSection("home-dashboard");
  } catch {
    showLoginMessage("Logout nahi ho paya. Dobara try karein.");
  }
});

onAuthStateChanged(auth, async user => {
  window.schoolUser = user || null;
  window.schoolAuthReady = true;
  authInitialized = true;
  if (logoutButton) logoutButton.hidden = !user;

  if (user) {
    if (notices) await loadNotices();
    if (gallery) await loadGallery();
  } else {
    if (notices) notices.textContent = "Notices dekhne ke liye parent/student login karein.";
    if (gallery) gallery.textContent = "School photos dekhne ke liye parent/student login karein.";
  }

  const pendingSection = window.pendingSchoolSection;
  if (pendingSection) {
    window.pendingSchoolSection = null;
    window.showSchoolSection(pendingSection);
  }
});

async function loadNotices() {
  try {
    const snap = await getDocs(query(collection(db, "notices"), orderBy("createdAt", "desc")));
    notices.replaceChildren();
    if (snap.empty) {
      notices.textContent = "Abhi koi notice publish nahi hua hai.";
      return;
    }
    snap.forEach(d => {
      const n = d.data();
      const el = document.createElement("article");
      el.className = "notice";
      const h = document.createElement("h3");
      h.textContent = n.title || "Notice";
      const p = document.createElement("p");
      p.textContent = n.body || "";
      const s = document.createElement("small");
      s.textContent = n.date || "";
      el.append(h, p, s);
      notices.append(el);
    });
  } catch (error) {
    notices.textContent = error?.code === "permission-denied"
      ? "Access denied. Firebase Firestore rules administrator ko publish karni hongi."
      : "Notices load nahi ho paaye. Internet check karke dobara kholein.";
  }
}

async function loadGallery() {
  try {
    const snap = await getDocs(query(collection(db, "gallery"), orderBy("createdAt", "desc")));
    gallery.replaceChildren();
    if (snap.empty) {
      gallery.textContent = "Abhi koi photo publish nahi hui hai.";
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
      ? "Access denied. Firebase Firestore rules administrator ko publish karni hongi."
      : "Gallery load nahi ho paayi. Internet check karke dobara kholein.";
  }
}
