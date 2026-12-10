import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFirestore,collection,addDoc,getDocs,deleteDoc,doc,query,orderBy,serverTimestamp,setDoc} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const CLOUDINARY_CLOUD_NAME="lp8251sr";
const CLOUDINARY_UNSIGNED_PRESET="PASTE_UNSIGNED_PRESET_NAME_HERE";
const ADMIN_UID="NgCYxYpuhYhsuu9Nb7rz4GpMRwr1";
const $=id=>document.getElementById(id);
const status=m=>{const el=$("status");if(el)el.textContent=m;};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const hasHindi=text=>/[\u0900-\u097F]/.test(text||"");
function applyModuleView(){
  const view=new URLSearchParams(location.search).get("view");
  const groups={
    teachers:["teacherSection"],\n    enquiries:["enquirySection"],
    notices:["noticeSection","noticeListSection"],
    gallery:["gallerySection","galleryListSection"]
  };
  const all=["noticeSection","gallerySection","enquirySection","teacherSection","noticeListSection","galleryListSection"];
  if(!groups[view])return;
  all.forEach(id=>{const el=$(id);if(el)el.hidden=!groups[view].includes(id);});
  const labels={teachers:"Teacher Access Management",enquiries:"Admission Enquiries",notices:"Notices",gallery:"Gallery"};
  const heading=document.querySelector(".panel>h2");if(heading)heading.textContent=labels[view];
}


status("Admin panel ready. Enter your authorized email and password.");
$("loginBtn").addEventListener("click",async()=>{
  const email=$("email").value.trim(),password=$("password").value;
  if(!email||!password){status("Email aur password dono bhariye.");return;}
  const btn=$("loginBtn");btn.disabled=true;status("Signing in…");
  try{
    const credential=await signInWithEmailAndPassword(auth,email,password);
    if(credential.user.uid!==ADMIN_UID){
      await signOut(auth);
      status("This email is not the authorized school admin account. Contact the site administrator.");
      return;
    }
    status("Login successful. Loading admin data…");
  }catch(e){
    const messages={
      "auth/invalid-credential":"Email ya password galat hai.",
      "auth/user-not-found":"Is email ka Firebase account nahi mila.",
      "auth/wrong-password":"Password galat hai.",
      "auth/invalid-email":"Email address sahi nahi hai.",
      "auth/too-many-requests":"Bahut attempts hue. Kuch der baad dobara try karein.",
      "auth/network-request-failed":"Internet connection check karein.",
      "auth/operation-not-allowed":"Firebase Console mein Email/Password sign-in enable nahi hai."
    };
    status("Login failed: "+(messages[e.code]||e.message||e.code||"Unknown error"));
  }finally{btn.disabled=false;}
});
$("password").addEventListener("keydown",e=>{if(e.key==="Enter")$("loginBtn").click();});
$("logout").addEventListener("click",async()=>{try{await signOut(auth);status("Logged out.");}catch(e){status("Logout failed: "+e.message);}});

onAuthStateChanged(auth,async user=>{
  if(!user){$("dashboard").classList.add("hidden");$("login").classList.remove("hidden");return;}
  if(user.uid!==ADMIN_UID){
    await signOut(auth);
    $("dashboard").classList.add("hidden");$("login").classList.remove("hidden");
    status("This account is not authorized as school admin.");return;
  }
  $("login").classList.add("hidden");$("dashboard").classList.remove("hidden");
  $("who").textContent=user.email||"Admin";applyModuleView();status("Logged in. Loading records…");
  try{await refresh();status("Admin panel loaded successfully.");}
  catch(e){status("Login ho gaya, lekin records load nahi hue: "+e.message);}
},e=>status("Authentication error: "+e.message));

$("publish").addEventListener("click",async()=>{
  if(!auth.currentUser||auth.currentUser.uid!==ADMIN_UID)return status("Not authorized.");
  const title=$("title").value.trim(),body=$("body").value.trim();
  if(!title||!body)return status("Please enter the notice title and details.");
  try{await addDoc(collection(db,"notices"),{title,body,date:new Date().toLocaleDateString("en-IN"),createdAt:serverTimestamp()});$("title").value="";$("body").value="";status("Notice published.");await refresh();}
  catch(e){status("Could not publish: "+e.message);}
});
$("upload").addEventListener("click",async()=>{
  if(!auth.currentUser||auth.currentUser.uid!==ADMIN_UID)return status("Not authorized.");
  const file=$("photo").files[0];if(!file)return status("Choose a photo first.");
  if(hasHindi($("caption").value))return status("Please enter photo captions in English only.");
  if(CLOUDINARY_UNSIGNED_PRESET==="PASTE_UNSIGNED_PRESET_NAME_HERE")return status("Cloudinary upload preset is not configured yet.");
  try{
    status("Uploading photo…");const form=new FormData();form.append("file",file);form.append("upload_preset",CLOUDINARY_UNSIGNED_PRESET);
    const r=await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,{method:"POST",body:form});
    const data=await r.json();if(!r.ok)throw new Error(data.error?.message||"Upload failed");
    await addDoc(collection(db,"gallery"),{url:data.secure_url,caption:$("caption").value.trim(),createdAt:serverTimestamp()});
    $("photo").value="";$("caption").value="";status("Photo uploaded and published.");await refresh();
  }catch(e){status("Photo upload failed: "+e.message);}
});
async function refresh(){await Promise.all([loadInquiries(),loadList("notices","noticeAdmin"),loadList("gallery","galleryAdmin")]);}
async function loadInquiries(){
  const root=$("inquiryAdmin");root.replaceChildren();
  try{
    const snap=await getDocs(query(collection(db,"inquiries"),orderBy("createdAt","desc")));
    if(snap.empty){root.textContent="No admission enquiries received yet.";return;}
    snap.forEach(d=>{
      const x=d.data(),el=document.createElement("div");el.className="item";
      const title=document.createElement("b");title.textContent=(x.studentName||"Student")+" — "+(x.classApplying||"Class not selected");
      const details=document.createElement("p");details.style.whiteSpace="pre-wrap";
      details.textContent="Parent: "+(x.parentName||"")+"\nDOB: "+(x.dob||"")+"\nMobile: "+(x.mobile||"")+"\nPrevious school: "+(x.previousSchool||"Not provided")+"\nAddress: "+(x.address||"");
      const date=document.createElement("small");date.textContent=x.createdAt?.toDate?x.createdAt.toDate().toLocaleString("en-IN"):"";
      el.append(title,details,date);root.append(el);
    });
  }catch(e){root.textContent="Could not load enquiries: "+e.message;}
}
async function loadList(name,target){
  const root=$(target);root.replaceChildren();
  try{
    const snap=await getDocs(query(collection(db,name),orderBy("createdAt","desc")));
    if(snap.empty){root.textContent="Nothing published yet.";return;}
    snap.forEach(d=>{
      const x=d.data(),el=document.createElement("div");el.className="item";
      const t=document.createElement("b");t.textContent=name==="notices"?(x.titleEn||x.title||"Notice"):(x.caption||"Photo");el.append(t);if(name==="notices"&&(x.titleHi||x.bodyHi)){const hi=document.createElement("p");hi.textContent=(x.titleHi||"")+(x.bodyHi?" — "+x.bodyHi:"");el.append(hi);}
      if(name==="gallery"&&x.url){const a=document.createElement("a");a.href=x.url;a.textContent=" View photo";a.target="_blank";a.rel="noopener";el.append(a);}
      const b=document.createElement("button");b.className="danger";b.textContent="Remove from website";
      b.onclick=async()=>{if(confirm("Remove this item from the public website?")){try{await deleteDoc(doc(db,name,d.id));await refresh();status("Item removed.");}catch(e){status("Could not remove item: "+e.message);}}};
      el.append(b);root.append(el);
    });
  }catch(e){root.textContent="Could not load items: "+e.message;}
}

if($("saveTeacher")){
  $("saveTeacher").addEventListener("click",async()=>{
    if(auth.currentUser?.uid!==ADMIN_UID)return status("Not authorized.");
    const uid=$("teacherUid").value.trim(),teacherName=$("teacherName").value.trim();
    const assignedClasses=$("teacherClasses").value.split(",").map(x=>x.trim()).filter(Boolean);
    if(!uid||!teacherName||!assignedClasses.length)return status("Enter teacher UID, name and at least one assigned class.");
    try{
      await setDoc(doc(db,"teachers",uid),{teacherName,assignedClasses,active:$("teacherActive").checked,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
      $("teacherUid").value="";$("teacherName").value="";$("teacherClasses").value="";
      status("Teacher access profile saved. The teacher can now sign in if their Firebase Authentication account exists.");
      await loadTeachers();
    }catch(e){status("Could not save teacher access: "+e.message);}
  });
}
async function loadTeachers(){
  const root=$("teacherAdmin");if(!root)return;root.replaceChildren();
  try{
    const snap=await getDocs(collection(db,"teachers"));
    if(snap.empty){root.textContent="No teacher profiles added yet.";return;}
    snap.forEach(d=>{
      const x=d.data(),el=document.createElement("div");el.className="item";
      const title=document.createElement("b");title.textContent=x.teacherName||"Teacher";
      const details=document.createElement("p");details.textContent="UID: "+d.id+"\nClasses: "+(x.assignedClasses||[]).join(", ")+"\nAccess: "+(x.active?"Active":"Disabled");
      const toggle=document.createElement("button");toggle.textContent=x.active?"Disable access":"Enable access";toggle.className=x.active?"danger":"";
      toggle.onclick=async()=>{try{await setDoc(doc(db,"teachers",d.id),{active:!x.active,updatedAt:serverTimestamp()},{merge:true});await loadTeachers();status("Teacher access updated.");}catch(e){status("Could not update access: "+e.message);}};
      el.append(title,details,toggle);root.append(el);
    });
  }catch(e){root.textContent="Could not load teacher profiles: "+e.message;}
}
