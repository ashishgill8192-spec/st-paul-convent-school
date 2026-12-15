const CACHE="school-admin-pwa-v39";
const SHELL=["./","./index.html","./manifest.webmanifest","./install.js","../admin-students.html","../admin-students.js","../attendance.html","../attendance.js","../firebase-config.js","../fees-admin.html","../fees-admin.js?v=3","../exams-admin.html","../settings-admin.html","../reports-admin.html","../admission-enquiries.html"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request)));});
