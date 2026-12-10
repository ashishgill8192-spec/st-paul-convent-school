import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getFirestore, collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const notices = document.querySelector("#noticeList");
const gallery = document.querySelector("#galleryList");

if (notices) loadNotices();
if (gallery) loadGallery();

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
      ? "Notices abhi available nahi hain. Administrator ko Firebase read access publish karna hoga."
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
      ? "Gallery abhi available nahi hai. Administrator ko Firebase read access publish karna hoga."
      : "Gallery load nahi ho paayi. Internet check karke dobara kholein.";
  }
}
