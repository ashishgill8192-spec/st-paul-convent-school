importScripts("https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging-compat.js");

const CACHE_NAME = "st-paul-school-v53";

firebase.initializeApp({apiKey:"AIzaSyCKGgwPGZVqITwin23eijvq57hucT7xPN4",authDomain:"st-paul-convent-school-1.firebaseapp.com",projectId:"st-paul-convent-school-1",storageBucket:"st-paul-convent-school-1.firebasestorage.app",messagingSenderId:"573074866235",appId:"1:573074866235:web:9dce65daa7021fadef5c1e"});
const messaging = firebase.messaging();
const APP_SHELL = ["./","./index.html","./style.css?v=41","./site.js?v=52","./parent-portal.js?v=1","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL))); self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))); self.clients.claim(); });
self.addEventListener("fetch", event => { const request=event.request; const url=new URL(request.url); if(request.method!=="GET" || url.origin!==self.location.origin) return; if(request.mode==="navigate"){ event.respondWith(fetch(request).then(response=>{const copy=response.clone(); caches.open(CACHE_NAME).then(cache=>cache.put("./index.html",copy)); return response;}).catch(()=>caches.match("./index.html"))); return; } event.respondWith(caches.match(request).then(cached=>cached || fetch(request).then(response=>{if(response.ok){const copy=response.clone(); caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));} return response;}))); });