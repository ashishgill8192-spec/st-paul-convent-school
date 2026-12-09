import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging.js";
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


// Optional school-notice push notifications. Permission is requested only after a user taps the button.
const SCHOOL_VAPID_KEY = "BM_OHyoZU4Eu426CIkSRqN5y46KNva3JrjASgavYBiWrGr69CoEKjLunnLgqp3XUwqQy8oj7pmTwa6xitNmm8TI";
const NOTIFICATION_WORKER_URL = "https://school-notifications.ashishgill8192.workers.dev";
const notificationButton = document.getElementById("enableNotifications");
const notificationStatus = document.getElementById("notificationStatus");
if (notificationButton) {
  notificationButton.addEventListener("click", async () => {
    notificationButton.disabled = true;
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        throw new Error("This browser does not support web notifications.");
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Notification permission was not granted.");
      const registration = await navigator.serviceWorker.ready;
      const messaging = getMessaging(app);
      const token = await getToken(messaging, {
        vapidKey: SCHOOL_VAPID_KEY,
        serviceWorkerRegistration: registration
      });
      if (!token) throw new Error("Could not create a notification subscription. Please try again.");
      const response = await fetch(NOTIFICATION_WORKER_URL + "/subscribe", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({token})
      });
      if (!response.ok) throw new Error("Could not save notification subscription.");
      notificationStatus.textContent = "Notifications enabled. You will receive new school notices on this device.";
      notificationButton.textContent = "Notifications Enabled";
    } catch (error) {
      notificationStatus.textContent = error.message || "Could not enable notifications.";
      notificationButton.disabled = false;
    }
  });
}
try {
  const messaging = getMessaging(app);
  onMessage(messaging, payload => {
    const title = payload.notification?.title || "St. Paul Convent School";
    const body = payload.notification?.body || "A new school notice is available.";
    if (Notification.permission === "granted") new Notification(title, {body});
  });
} catch (error) {
  console.warn("Foreground notifications unavailable:", error);
}
