import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFirestore,collection,addDoc,getDocs,deleteDoc,doc,query,orderBy,serverTimestamp,setDoc,updateDoc} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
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
    teachers:["teacherSection"],
    enquiries:["enquirySection"],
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
    status("Login failed ("+(e.code||"unknown")+"): "+(messages[e.code]||e.message||"Check Firebase Authentication email/password and authorized admin account."));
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
  try{await refresh();if(new URLSearchParams(location.search).get("view")==="teachers")await loadTeachers();status("Admin panel loaded successfully.");}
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
    const pending=[],done=[];
    snap.forEach(d=>{const item={id:d.id,...d.data()};(item.status==="done"?done:pending).push(item);});
    const tabs=document.createElement("div");tabs.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px";
    const pendingBtn=document.createElement("button"),doneBtn=document.createElement("button");
    pendingBtn.textContent="Pending ("+pending.length+")";doneBtn.textContent="Done ("+done.length+")";
    const pendingBox=document.createElement("div"),doneBox=document.createElement("div");
    pendingBtn.onclick=()=>{pendingBox.hidden=false;doneBox.hidden=true;pendingBtn.disabled=true;doneBtn.disabled=false;};
    doneBtn.onclick=()=>{pendingBox.hidden=true;doneBox.hidden=false;pendingBtn.disabled=false;doneBtn.disabled=true;};
    tabs.append(pendingBtn,doneBtn);root.append(tabs,pendingBox,doneBox);doneBox.hidden=true;doneBtn.disabled=false;pendingBtn.disabled=true;
    function render(items,box,isDone){
      if(!items.length){box.textContent=isDone?"No completed enquiries.":"No pending enquiries.";return;}
      items.forEach(x=>{
        const el=document.createElement("div");el.className="item";
        const title=document.createElement("b");title.textContent=(x.studentName||"Student")+" — "+(x.classApplying||"Class not selected");
        const details=document.createElement("p");details.style.whiteSpace="pre-wrap";
        details.textContent="Parent: "+(x.parentName||"")+"\nDOB: "+(x.dob||"")+"\nMobile: "+(x.mobile||"")+"\nPrevious school: "+(x.previousSchool||"Not provided")+"\nAddress: "+(x.address||"");
        const date=document.createElement("small");date.textContent=x.createdAt?.toDate?x.createdAt.toDate().toLocaleString("en-IN"):"";
        const actions=document.createElement("div");actions.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px";
        const doneBtn=document.createElement("button");doneBtn.textContent=isDone?"Move to Pending":"Mark as Done";doneBtn.onclick=async()=>{try{await updateDoc(doc(db,"inquiries",x.id),{status:isDone?"pending":"done",completedAt:isDone?null:serverTimestamp(),completedBy:isDone?null:auth.currentUser.uid});status(isDone?"Enquiry moved to Pending.":"Enquiry marked Done.");await loadInquiries();}catch(e){status("Could not update enquiry: "+e.message);}};
        const remove=document.createElement("button");remove.className="danger";remove.textContent="Remove Enquiry";remove.onclick=async()=>{if(confirm("Permanently remove this enquiry?")){try{await deleteDoc(doc(db,"inquiries",x.id));status("Enquiry removed.");await loadInquiries();}catch(e){status("Could not remove enquiry: "+e.message);}}};
        actions.append(doneBtn,remove);el.append(title,details,date,actions);box.append(el);
      });
    }
    render(pending,pendingBox,false);render(done,doneBox,true);
    status(pending.length+" pending · "+done.length+" done enquiries.");
  }catch(e){root.textContent="Could not load enquiries: "+e.message;status("Enquiry panel error: "+e.message);}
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

let editingTeacherUid=null;
function showTeacherList(){ $("teacherFormCard").classList.add("hidden"); $("teacherAdmin").classList.remove("hidden"); $("addTeacherBtn").classList.remove("hidden"); editingTeacherUid=null; }
function showTeacherForm(data=null,uid=""){
  editingTeacherUid=uid||null;
  $("teacherFormTitle").textContent=data?"Edit Teacher":"Add Teacher";
  $("teacherUid").value=uid;
  $("teacherUid").disabled=!!data;
  $("teacherName").value=data?.teacherName||"";
  $("teacherJoiningDate").value=data?.joiningDate||"";
  $("teacherAadhaar").value="";
  $("teacherAadhaar").placeholder=data?.aadhaarLast4?"Saved Aadhaar ending "+data.aadhaarLast4+" (leave blank to keep)":"12-digit Aadhaar number";
  $("teacherQualification").value=data?.qualification||"";
  $("teacherClasses").value=(data?.assignedClasses||[]).join(", ");
  $("teacherActive").checked=data?data.active===true:true;
  $("teacherAdmin").classList.add("hidden");$("addTeacherBtn").classList.add("hidden");$("teacherFormCard").classList.remove("hidden");
  window.scrollTo(0,0);
}
$("addTeacherBtn").onclick=()=>showTeacherForm();
$("cancelTeacherBtn").onclick=showTeacherList;
$("cancelTeacherBtn2").onclick=showTeacherList;
if($("saveTeacher")){
  $("saveTeacher").addEventListener("click",async()=>{
    if(auth.currentUser?.uid!==ADMIN_UID)return status("Not authorized.");
    const uid=$("teacherUid").value.trim(),teacherName=$("teacherName").value.trim();
    const joiningDate=$("teacherJoiningDate").value,qualification=$("teacherQualification").value.trim();
    const aadhaar=$("teacherAadhaar").value.trim();
    const assignedClasses=$("teacherClasses").value.split(",").map(x=>x.trim()).filter(Boolean);
    if(!uid||!teacherName||!joiningDate||!qualification||!assignedClasses.length)return status("UID, teacher name, joining date, qualification and assigned classes are required.");
    if(aadhaar&&(!/^\d{12}$/.test(aadhaar)))return status("Aadhaar number must contain exactly 12 digits.");
    try{
      $("saveTeacher").disabled=true;status("Saving teacher profile…");
      await setDoc(doc(db,"teachers",uid),{teacherName,joiningDate,qualification,assignedClasses,active:$("teacherActive").checked,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
      if(aadhaar)await setDoc(doc(db,"teacherPrivate",uid),{aadhaarNumber:aadhaar,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
      $("teacherUid").disabled=false;showTeacherList();
      status("Teacher profile saved. Aadhaar is kept in the admin-only private record.");
      await loadTeachers();
    }catch(e){status("Could not save teacher profile: "+e.message);}
    finally{$("saveTeacher").disabled=false;}
  });
}
async function loadTeachers(){
  const root=$("teacherAdmin");if(!root)return;root.replaceChildren();
  try{
    const [snap,privateSnap]=await Promise.all([getDocs(collection(db,"teachers")),getDocs(collection(db,"teacherPrivate"))]);
    const privateByUid=new Map();privateSnap.forEach(d=>privateByUid.set(d.id,d.data()));
    if(snap.empty){root.textContent="No teachers added yet. Tap + Add Teacher to create the first profile.";return;}
    snap.forEach(d=>{
      const x=d.data(),privateData=privateByUid.get(d.id)||{},el=document.createElement("article");el.className="teacher-card";
      const title=document.createElement("h3");title.textContent=x.teacherName||"Teacher";
      const details=document.createElement("p");
      details.textContent="Joining date: "+(x.joiningDate||"Not added")+"\nQualification: "+(x.qualification||"Not added")+"\nAssigned classes: "+(x.assignedClasses||[]).join(", ")+"\nAadhaar: "+(privateData.aadhaarNumber?"XXXX-XXXX-"+privateData.aadhaarNumber.slice(-4):"Not provided")+"\nUID: "+d.id+"\nAccess: "+(x.active?"Active":"Disabled");
      const edit=document.createElement("button");edit.className="secondary";edit.textContent="Edit";edit.onclick=()=>showTeacherForm({...x,aadhaarLast4:privateData.aadhaarNumber?.slice(-4)},d.id);
      const toggle=document.createElement("button");toggle.textContent=x.active?"Disable access":"Enable access";toggle.className=x.active?"danger":"";
      toggle.onclick=async()=>{try{await setDoc(doc(db,"teachers",d.id),{active:!x.active,updatedAt:serverTimestamp()},{merge:true});await loadTeachers();status("Teacher access updated.");}catch(e){status("Could not update access: "+e.message);}};
      el.append(title,details,edit,toggle);root.append(el);
    });
  }catch(e){root.textContent="Could not load teacher profiles: "+e.message;}
}
