import { db } from "./firebase.js";

import {
collection,
getDocs,
doc,
getDoc,
setDoc,
updateDoc,
serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* =====================================================
CURRENT EXAM SETTINGS
Firestore: settings/currentExam
===================================================== */

const currentExamSelect =
document.getElementById("currentExam");

const currentSessionSelect =
document.getElementById("currentSession");

const saveCurrentExamBtn =
document.getElementById("saveCurrentExam");

const currentExamInfo =
document.getElementById("currentExamInfo");

const examSettingsMessage =
document.getElementById("examSettingsMessage");

async function loadCurrentExamSettings(){

try{

const snap = await getDoc(
doc(db,"settings","currentExam")
);

if(snap.exists()){

const data = snap.data();

if(data.examType){
currentExamSelect.value = data.examType;
}

if(data.session){
currentSessionSelect.value = data.session;
}

}else{

// Default selection only.
// It will be saved when Admin presses Save.
currentExamSelect.value =
"Half Yearly Examination";

currentSessionSelect.value =
"2026-27";

}

updateCurrentExamInfo();

}
catch(error){

console.error("Current Exam Load Error:",error);

currentExamInfo.innerText =
"Unable to load Current Exam Settings";

}

}

function updateCurrentExamInfo(){

currentExamInfo.innerText =
"Current Examination: " +
currentExamSelect.value +
" | Session: " +
currentSessionSelect.value;

}

currentExamSelect.addEventListener(
"change",
updateCurrentExamInfo
);

currentSessionSelect.addEventListener(
"change",
updateCurrentExamInfo
);

saveCurrentExamBtn.addEventListener(
"click",
async function(){

const examType =
currentExamSelect.value;

const session =
currentSessionSelect.value;

if(!examType || !session){

alert("Please select Examination and Session.");

return;

}

saveCurrentExamBtn.disabled = true;

saveCurrentExamBtn.innerText = "Saving...";

examSettingsMessage.innerText = "";

try{

await setDoc(
doc(db,"settings","currentExam"),
{
examType:examType,
session:session,
updatedAt:serverTimestamp()
},
{merge:true}
);

examSettingsMessage.style.color = "green";

examSettingsMessage.innerText =
"✅ Current Exam Settings Saved Successfully";

updateCurrentExamInfo();

}
catch(error){

console.error("Current Exam Save Error:",error);

examSettingsMessage.style.color = "red";

examSettingsMessage.innerText =
"❌ Save Error: " + error.message;

}
finally{

saveCurrentExamBtn.disabled = false;

saveCurrentExamBtn.innerText =
"💾 Save Current Exam Settings";

}

}
);

/* =====================================================
ADMIT CARD RELEASE
===================================================== */

const releaseBtn =
document.getElementById("releaseAdmitCard");

const releaseText =
document.getElementById("releaseAdmitText");

async function loadAdmitCardStatus(){

try{

const portalRef =
doc(db,"settings","portal");

const portalSnap =
await getDoc(portalRef);

const portalData =
portalSnap.exists()
? portalSnap.data()
: {};

const released =
portalData.admitCardRelease === true;

releaseText.innerText =
released
? "🔒 Close Admit Card"
: "🎫 Release Admit Card";

releaseBtn.onclick = async function(){

releaseBtn.style.pointerEvents = "none";

try{

await setDoc(
portalRef,
{
admitCardRelease:!released
},
{merge:true}
);

alert(
!released
? "🎫 Admit Card Released Successfully"
: "🔒 Admit Card Closed Successfully"
);

await loadAdmitCardStatus();

}
catch(error){

console.error("Admit Card Error:",error);

alert("Admit Card Error: " + error.message);

}
finally{

releaseBtn.style.pointerEvents = "auto";

}

};

}
catch(error){

console.error("Admit Card Status Error:",error);

}

}

/* =====================================================
MAINTENANCE MODE
===================================================== */

const maintenanceOn =
document.getElementById("maintenanceOn");

const maintenanceOff =
document.getElementById("maintenanceOff");

maintenanceOn.onclick = async function(){

try{

await setDoc(
doc(db,"portal_settings","system"),
{
maintenance:true
},
{merge:true}
);

alert("🔴 Maintenance Mode ON");

}
catch(error){

console.error(error);

alert("Maintenance Error: " + error.message);

}

};

maintenanceOff.onclick = async function(){

try{

await setDoc(
doc(db,"portal_settings","system"),
{
maintenance:false
},
{merge:true}
);

alert("🟢 Maintenance Mode OFF");

}
catch(error){

console.error(error);

alert("Maintenance Error: " + error.message);

}

};

/* =====================================================
OPTIONAL DASHBOARD COUNTS
===================================================== */

async function loadDashboardCounts(){

try{

const students =
await getDocs(collection(db,"students_v2"));

const totalStudents =
document.getElementById("totalStudents");

if(totalStudents){
totalStudents.innerText = students.size;
}

}catch(error){

console.error("Student Count Error:",error);

}

try{

const staff =
await getDocs(collection(db,"staff"));

const totalStaff =
document.getElementById("totalStaff");

if(totalStaff){
totalStaff.innerText = staff.size;
}

}catch(error){

console.error("Staff Count Error:",error);

}

}

/* =====================================================
INITIAL LOAD
===================================================== */

await loadCurrentExamSettings();

await loadAdmitCardStatus();

await loadDashboardCounts();
