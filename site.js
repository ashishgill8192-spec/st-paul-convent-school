import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getFirestore, collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
const app=initializeApp(firebaseConfig), db=getFirestore(app);
const notices=document.querySelector("#noticeList"), gallery=document.querySelector("#galleryList");
try{
 const snap=await getDocs(query(collection(db,"notices"),orderBy("createdAt","desc")));
 notices.innerHTML="";
 if(snap.empty) notices.innerHTML="<p>No notices published yet.</p>";
 snap.forEach(d=>{const n=d.data();if(/[\u0900-\u097F]/.test((n.title||"")+" "+(n.body||"")))return;const el=document.createElement("article");el.className="notice";const h=document.createElement("h3");h.textContent=n.title||"Notice";const p=document.createElement("p");p.textContent=n.body||"";const s=document.createElement("small");s.textContent=n.date||"";el.append(h,p,s);notices.append(el)});
}catch(e){notices.textContent="Notices are temporarily unavailable.";}
try{
 const snap=await getDocs(query(collection(db,"gallery"),orderBy("createdAt","desc")));
 gallery.innerHTML="";
 if(snap.empty) gallery.innerHTML="<p>No photos published yet.</p>";
 snap.forEach(d=>{const x=d.data();if(x.url&&!/[\u0900-\u097F]/.test(x.caption||"")){const img=document.createElement("img");img.src=x.url;img.alt=x.caption||"School photo";gallery.append(img)}});
}catch(e){gallery.textContent="Gallery is temporarily unavailable.";}

// Featured school campus photo added to the public gallery.
const featuredCampusPhoto = document.createElement("figure");
featuredCampusPhoto.className = "gallery-photo";
const campusImg = document.createElement("img");
campusImg.src = "data:image/jpeg;base64,DATA_PLACEHOLDER";
campusImg.alt = "School campus pathway surrounded by trees and greenery";
campusImg.loading = "lazy";
const campusCaption = document.createElement("figcaption");
campusCaption.textContent = "School Campus";
featuredCampusPhoto.append(campusImg, campusCaption);
gallery.prepend(featuredCampusPhoto);
