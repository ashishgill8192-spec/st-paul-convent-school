import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,signOut,updatePassword} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFunctions,httpsCallable} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js";
import {firebaseConfig} from "../firebase-config.js";
const app=initializeApp(firebaseConfig,"stpc-parent-portal"),auth=getAuth(app),functions=getFunctions(app,"asia-south1");
const $=id=>document.getElementById(id);
const status=m=>{if($("parentStatus"))$("parentStatus").textContent=m;};
const money=n=>"₹"+Number(n||0).toLocaleString("en-IN");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const getDashboard=httpsCallable(functions,"getParentDashboard");
const markChanged=httpsCallable(functions,"markParentPasswordChanged");
function emailFor(phone){return phone+"@parents.stpc.invalid";}
function showLogin(){ $("parentLogin").hidden=false;$("parentDashboard").hidden=true; }
function showDashboard(){ $("parentLogin").hidden=true;$("parentDashboard").hidden=false; }
$("parentLoginBtn")?.addEventListener("click",async()=>{
 const phone=$("parentPhone").value.replace(/\D/g,""),password=$("parentPassword").value;
 if(!/^\d{10}$/.test(phone)||!password)return status("10-digit mobile number aur password enter karein.");
 const btn=$("parentLoginBtn");btn.disabled=true;status("Signing in…");
 try{await signInWithEmailAndPassword(auth,emailFor(phone),password);await loadDashboard();}
 catch(e){status(e.code==="auth/invalid-credential"?"Mobile number ya password galat hai.":e.message);}
 finally{btn.disabled=false;}
});
$("parentPassword")?.addEventListener("keydown",e=>{if(e.key==="Enter")$("parentLoginBtn").click();});
$("parentLogout")?.addEventListener("click",async()=>{await signOut(auth);showLogin();status("You have logged out.");});
$("parentChangePasswordBtn")?.addEventListener("click",async()=>{
 const p=$("parentNewPassword").value;
 if(p.length<8)return status("Password kam se kam 8 characters ka hona chahiye.");
 try{await updatePassword(auth.currentUser,p);await markChanged();$("parentPasswordChange").hidden=true;status("Password updated successfully.");}
 catch(e){status("Password update failed: "+e.message);}
});
async function loadDashboard(){
 status("Loading your children's records…");
 try{
  const result=await getDashboard(),data=result.data;
  showDashboard();$("parentWelcome").textContent="Welcome, "+(data.parentName||"Parent");
  $("parentPasswordChange").hidden=!data.mustChangePassword;
  $("parentChildren").innerHTML=(data.students||[]).map(s=>'<article class="parent-child"><h3>'+esc(s.studentName||"Student")+'</h3><p>Admission No.: '+esc(s.admissionNo||"—")+' · Class: '+esc(s.className||"—")+'</p></article>').join("")||"<p>No linked student records. Please contact the school.</p>";
  $("parentAttendance").innerHTML=(data.attendance||[]).slice(0,150).map(a=>'<div class="parent-row"><b>'+esc(a.studentName||"Student")+'</b><span>'+esc(a.date||"")+' · '+esc(a.status||"")+'</span></div>').join("")||"<p>No attendance records available.</p>";
  $("parentResults").innerHTML=(data.results||[]).map(r=>'<article class="parent-child"><h3>'+esc(r.studentName||"Student")+' · '+esc(r.className||"")+'</h3><p>Admission No.: '+esc(r.admissionNo||"")+'</p><p>'+esc(JSON.stringify(r.calculation||r.exams||{}))+'</p></article>').join("")||"<p>No results have been published yet.</p>";
  $("parentFees").innerHTML=(data.fees||[]).map(f=>'<div class="parent-row"><div><b>'+esc(f.studentName||"Student")+'</b><small>'+esc(f.month||f.description||f.feeType||"Fee")+'</small>'+(f.payments||[]).map(p=>'<small>Payment: '+money(p.amount)+' on '+esc(p.date||"")+' '+esc(p.remark||"")+'</small>').join("")+'</div><span>'+money(f.amount)+' · Paid '+money(f.paidAmount)+' · Due '+money(f.balance)+'</span></div>').join("")||"<p>No fee ledger records available.</p>";
  status("Records updated.");
 }catch(e){status("Could not load parent records: "+e.message);if(e.code==="functions/permission-denied")await signOut(auth);}
}
import {onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
onAuthStateChanged(auth,async user=>{if(user){try{await loadDashboard();}catch(e){status(e.message);}}else showLogin();});
