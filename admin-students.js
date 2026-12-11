import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFirestore,collection,addDoc,getDocs,updateDoc,deleteDoc,doc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
const ADMIN_UID="NgCYxYpuhYhsuu9Nb7rz4GpMRwr1";
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=id=>document.getElementById(id),status=m=>{$("status").textContent=m;};
const fields=["studentName","admissionNo","dob","gender","className","section","admissionDate","guardianMobile","aadharNumber","fatherName","motherName","previousSchool","address","notes"];
let records=[];
$("loginBtn").onclick=async()=>{const email=$("email").value.trim(),password=$("password").value;if(!email||!password)return status("Email aur password bhariye.");$("loginBtn").disabled=true;status("Signing in…");try{const c=await signInWithEmailAndPassword(auth,email,password);if(c.user.uid!==ADMIN_UID){await signOut(auth);status("This account is not authorized.");}}catch(e){status("Login failed: "+(e.code==="auth/invalid-credential"?"Email ya password galat hai.":e.message));}finally{$("loginBtn").disabled=false;}};
$("password").addEventListener("keydown",e=>{if(e.key==="Enter")$("loginBtn").click();});
$("logout").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async user=>{if(!user){$("app").classList.add("hidden");$("login").classList.remove("hidden");return;}if(user.uid!==ADMIN_UID){await signOut(auth);status("Unauthorized account.");return;}$("login").classList.add("hidden");$("app").classList.remove("hidden");$("who").textContent=user.email||"Admin";await load();});
function values(){const x={};for(const f of fields)x[f]=$(f).value.trim();if(!/^[0-9]{10}$/.test(x.guardianMobile))throw Error("Parent mobile must be exactly 10 digits.");if(x.aadharNumber&&!/^[0-9]{12}$/.test(x.aadharNumber))throw Error("Aadhaar number must be exactly 12 digits.");return x;}
let recordView=new URLSearchParams(location.search).get("view")==="dropped"?"dropped":"active";
function showForm(){ $("directoryCard").classList.add("hidden");$("studentFormCard").classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"}); }
function showDirectory(){ $("studentFormCard").classList.add("hidden");$("directoryCard").classList.remove("hidden");reset();render(); }
$("showAddBtn").onclick=()=>{reset();showForm();};
$("backDirectoryBtn").onclick=showDirectory;
function reset(){ $("studentForm").reset();$("recordId").value="";$("formTitle").textContent="Add Student";$("saveBtn").textContent="Save student";}
$("clearBtn").onclick=reset;
$("activeTab").onclick=()=>{recordView="active";$("directoryTitle").textContent="Student Directory";$("activeTab").className="";$("dropTab").className="secondary";render();};
$("dropTab").onclick=()=>{recordView="dropped";$("directoryTitle").textContent="Student Drop Box";$("dropTab").className="";$("activeTab").className="secondary";render();};
$("studentForm").onsubmit=async e=>{e.preventDefault();if(auth.currentUser?.uid!==ADMIN_UID)return status("Not authorized.");try{const x=values();if(!x.studentName||!x.admissionNo||!x.className)throw Error("Student name, admission number and class are required.");const id=$("recordId").value;if(id){await updateDoc(doc(db,"students",id),{...x,updatedAt:serverTimestamp()});status("Student record updated.");}else{await addDoc(collection(db,"students"),{...x,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});status("Student added successfully.");}reset();showDirectory();await load();}catch(err){status("Save failed: "+err.message);}};
async function load(){try{const snap=await getDocs(collection(db,"students"));records=snap.docs.map(d=>({id:d.id,...d.data()}));$("directoryTitle").textContent=recordView==="dropped"?"Student Drop Box":"Student Directory";$("activeTab").className=recordView==="active"?"":"secondary";$("dropTab").className=recordView==="dropped"?"":"secondary";render();status("Student records loaded.");}catch(e){status("Could not load records: "+e.message);$("studentRows").innerHTML="<tr><td colspan='5'>Access denied or Firestore rules need publishing.</td></tr>";}}
function render(){
 const q=$("search").value.toLowerCase();
 const list=records.filter(x=>(x.isDropped===true)===(recordView==="dropped")&&[x.studentName,x.admissionNo,x.className,x.guardianMobile,x.aadharNumber,x.address,x.fatherName,x.motherName].join(" ").toLowerCase().includes(q));
 $("count").textContent=list.length;$("studentRows").replaceChildren();
 if(!list.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=8;td.textContent=recordView==="dropped"?"Drop Box is empty.":"No active student records found.";tr.append(td);$("studentRows").append(tr);return;}
 for(const x of list){
  const tr=document.createElement("tr");for(const v of [x.admissionNo,x.studentName,x.className,x.dob,x.guardianMobile,x.aadharNumber,x.address]){const td=document.createElement("td");td.textContent=v||"";if(v===x.address)td.className="address-cell";tr.append(td);}
  const td=document.createElement("td");td.className="actions";
  if(recordView==="active"){const edit=document.createElement("button");edit.textContent="Edit";edit.onclick=()=>{for(const f of fields)$(f).value=x[f]||"";$("recordId").value=x.id;$("formTitle").textContent="Edit Student";$("saveBtn").textContent="Update student";showForm();};td.append(edit);}
  const action=document.createElement("button");action.textContent=recordView==="active"?"Move to Drop Box":"Restore";action.className=recordView==="active"?"danger":"";
  action.onclick=async()=>{const dropping=recordView==="active";if(!confirm((dropping?"Move ":"Restore ")+x.studentName+(dropping?" to Drop Box? Details will be retained and can be restored.":" to active Student Records?")))return;try{await updateDoc(doc(db,"students",x.id),dropping?{isDropped:true,droppedAt:serverTimestamp(),droppedBy:auth.currentUser.uid,updatedAt:serverTimestamp()}:{isDropped:false,droppedAt:null,droppedBy:null,updatedAt:serverTimestamp()});status(x.studentName+(dropping?" moved to Drop Box.":" restored to active Student Records."));await load();}catch(e){status("Action failed: "+e.message);}};
  td.append(action);tr.append(td);$("studentRows").append(tr);
 }
}
$("search").oninput=render;$("refreshBtn").onclick=load;
function csvCell(v){return '"'+String(v??"").replace(/"/g,'""')+'"';}
function downloadCSV(rows,name){const csv=rows.map(r=>r.map(csvCell).join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));a.download=name;a.click();URL.revokeObjectURL(a.href);}
$("exportBtn").onclick=()=>downloadCSV([fields,...records.map(x=>fields.map(f=>x[f]||""))],"school-students.csv");
$("templateBtn").onclick=()=>downloadCSV([fields,["Aarav Kumar","SP-001","2016-05-12","Male","Class 5","A","2026-04-01","9876543210","","Ramesh Kumar","Sunita Kumar","","Dhanaura",""]],"student-import-template.csv");
function parseCSV(text){const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===","){row.push(cell);cell="";}else if(c==="\n"){row.push(cell.replace(/\r$/,""));rows.push(row);row=[];cell="";}else cell+=c;}if(cell.length||row.length){row.push(cell.replace(/\r$/,""));rows.push(row);}return rows;}
$("importBtn").onclick=async()=>{if(auth.currentUser?.uid!==ADMIN_UID)return status("Not authorized.");const file=$("csvFile").files[0];if(!file)return status("Select a CSV file first.");try{const rows=parseCSV(await file.text());if(rows.length<2)throw Error("CSV has no student rows.");const headers=rows[0].map(x=>x.trim());let done=0;for(const row of rows.slice(1)){if(row.every(v=>!v.trim()))continue;const x={};headers.forEach((h,i)=>{if(fields.includes(h))x[h]=(row[i]||"").trim();});if(!x.studentName||!x.admissionNo||!x.className||!/^[0-9]{10}$/.test(x.guardianMobile||""))throw Error("Row "+(done+2)+": check required fields and 10-digit parent mobile.");await addDoc(collection(db,"students"),{...Object.fromEntries(fields.map(f=>[f,x[f]||""])),createdAt:serverTimestamp(),updatedAt:serverTimestamp()});done++;}status(done+" student records imported.");$("csvFile").value="";await load();}catch(e){status("Import stopped: "+e.message+" Earlier rows may already have been imported; check records before retrying.");}};
