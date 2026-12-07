import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* =====================================================
   COMMON SETTINGS
===================================================== */

const portalRef = doc(db, "settings", "portal");
const resultRef = doc(db, "settings", "result");

let currentExamTitle = "";
let currentSession = "";


/* =====================================================
   DASHBOARD STATISTICS
===================================================== */

async function loadDashboard() {

  try {

    const snapshot =
      await getDocs(collection(db, "students_v2"));

    let totalStudents = 0;
    let topper = "";
    let topperPercentage = 0;

    snapshot.forEach((studentDoc) => {

      totalStudents++;

      const s = studentDoc.data();

      let total = 0;
      let full = 0;

      if (Array.isArray(s.Subjects)) {

        s.Subjects.forEach(sub => {

          total += Number(sub.obtained || 0);
          full += Number(sub.full || 0);

        });

      }

      const percentage =
        full > 0 ? (total / full) * 100 : 0;

      if (percentage > topperPercentage) {

        topperPercentage = percentage;
        topper = s.Name || "";

      }

    });

    document.getElementById("totalStudents").innerHTML =
      totalStudents;

    document.getElementById("topper").innerHTML =
      topper
        ? topper + " (" + topperPercentage.toFixed(2) + "%)"
        : "No Result";

  }
  catch(error) {

    console.error("Dashboard Error:", error);

  }

}

loadDashboard();


/* =====================================================
   CURRENT EXAM / PORTAL SETTINGS
===================================================== */

async function loadPortalSettings() {

  try {

    const snap = await getDoc(portalRef);

    if (snap.exists()) {

      const data = snap.data();

      currentExamTitle = data.examTitle || "";
      currentSession = data.session || "";

      document.getElementById("examTitle").value =
        currentExamTitle;

      document.getElementById("sessionTitle").value =
        currentSession;

      document.getElementById("currentSession").innerText =
        currentSession || "Session Not Set";

    }
    else {

      document.getElementById("examTitle").value =
        "HALF YEARLY EXAMINATION";

      document.getElementById("sessionTitle").value =
        "2026-27";

      document.getElementById("currentSession").innerText =
        "2026-27";

    }

  }
  catch(error) {

    console.error("Portal Settings Load Error:", error);

    alert("Portal Settings Load Error: " + error.message);

  }

}


window.savePortalSettings = async function () {

  const examTitle =
    document.getElementById("examTitle").value.trim();

  const session =
    document.getElementById("sessionTitle").value.trim();

  if (!examTitle || !session) {

    alert("Please enter Examination Name and Session.");

    return;

  }

  try {

    await setDoc(
      portalRef,
      {
        examTitle: examTitle,
        session: session
      },
      { merge: true }
    );

    currentExamTitle = examTitle;
    currentSession = session;

    document.getElementById("currentSession").innerText =
      session;

    alert(
      "✅ Current Exam Settings Updated Successfully"
    );

  }
  catch(error) {

    console.error("Portal Settings Save Error:", error);

    alert("Settings Error: " + error.message);

  }

};


/* =====================================================
   RESULT PUBLISH SYSTEM
===================================================== */

async function loadPublishStatus() {

  try {

    const snap = await getDoc(resultRef);

    if (!snap.exists()) {

      await setDoc(
        resultRef,
        {
          published: false,
          publishDate: "Not Published"
        },
        { merge: true }
      );

      return loadPublishStatus();

    }

    const data = snap.data();

    const status =
      data.published
        ? "🟢 Published"
        : "🔴 Hidden";

    document.getElementById("publishStatus").innerHTML =
      status;

    const statusText =
      document.getElementById("publishStatusText");

    if (statusText) {

      statusText.innerHTML = status;

    }

  }
  catch(error) {

    console.error("Publish Status Error:", error);

  }

}


window.publishResult = async function () {

  try {

    const portalSnap = await getDoc(portalRef);

    if (!portalSnap.exists()) {

      alert("पहले Portal Settings में Exam और Session सेव करें।");

      return;

    }

    const portalData = portalSnap.data();

    if (!portalData.examTitle || !portalData.session) {

      alert("पहले Current Exam और Session सेट करें।");

      return;

    }

    await setDoc(
      resultRef,
      {
        published: true,
        publishDate: new Date().toLocaleString("en-IN"),
        examTitle: portalData.examTitle,
        session: portalData.session
      },
      { merge: true }
    );

    alert(
      "✅ " + portalData.examTitle +
      " Result Published Successfully"
    );

    loadPublishStatus();

  }
  catch(error) {

    alert("Publish Error: " + error.message);

  }

};


window.hideResult = async function () {

  try {

    await setDoc(
      resultRef,
      {
        published: false,
        publishDate: "Not Published"
      },
      { merge: true }
    );

    alert("🔴 Result Hidden Successfully");

    loadPublishStatus();

  }
  catch(error) {

    alert("Error: " + error.message);

  }

};

loadPublishStatus();


/* =====================================================
   NOTICE BOARD
===================================================== */

const noticeRef = doc(db, "settings", "notice");


async function loadNotice() {

  try {

    const snap = await getDoc(noticeRef);

    if (snap.exists()) {

      document.getElementById("noticeText").value =
        snap.data().text || "";

    }

  }
  catch(error) {

    console.error("Notice Load Error:", error);

  }

}


window.saveNotice = async function () {

  try {

    await setDoc(
      noticeRef,
      {
        text: document.getElementById("noticeText").value
      },
      { merge: true }
    );

    alert("📢 Notice Saved Successfully");

  }
  catch(error) {

    alert("Notice Error: " + error.message);

  }

};

loadNotice();


/* =====================================================
   RESULT COUNTDOWN
===================================================== */

const countdownRef = doc(db, "settings", "countdown");


window.saveCountdown = async function () {

  const date =
    document.getElementById("countdownDate").value;

  const time =
    document.getElementById("countdownTime").value;

  if (!date || !time) {

    alert("Select Date & Time");

    return;

  }

  try {

    await setDoc(
      countdownRef,
      {
        date: date,
        time: time
      },
      { merge: true }
    );

    alert("⏳ Countdown Saved Successfully");

  }
  catch(error) {

    alert("Countdown Error: " + error.message);

  }

};


window.enableCountdown = async function () {

  try {

    await setDoc(
      countdownRef,
      { enabled: true },
      { merge: true }
    );

    alert("🟢 Countdown Enabled");

  }
  catch(error) {

    alert(error.message);

  }

};


window.disableCountdown = async function () {

  try {

    await setDoc(
      countdownRef,
      { enabled: false },
      { merge: true }
    );

    alert("🔴 Countdown Disabled");

  }
  catch(error) {

    alert(error.message);

  }

};


/* =====================================================
   ADMIT CARD RELEASE
===================================================== */

window.toggleAdmitCard = async function () {

  try {

    const snap = await getDoc(portalRef);

    const data =
      snap.exists() ? snap.data() : {};

    const status =
      data.admitCardRelease === true;

    await setDoc(
      portalRef,
      {
        admitCardRelease: !status
      },
      { merge: true }
    );

    document.getElementById("admitStatus").innerHTML =
      !status ? "🟢 Released" : "🔴 Hidden";

    alert(
      !status
        ? "✅ Admit Card Released Successfully"
        : "🔴 Admit Card Hidden Successfully"
    );

  }
  catch(error) {

    alert("Admit Card Error: " + error.message);

  }

};


async function loadAdmitStatus() {

  try {

    const snap = await getDoc(portalRef);

    if (snap.exists()) {

      document.getElementById("admitStatus").innerHTML =
        snap.data().admitCardRelease
          ? "🟢 Released"
          : "🔴 Hidden";

    }
    else {

      document.getElementById("admitStatus").innerHTML =
        "🔴 Hidden";

    }

  }
  catch(error) {

    console.error("Admit Status Error:", error);

  }

}

loadAdmitStatus();


/* =====================================================
   MAINTENANCE MODE
===================================================== */

const maintenanceOn =
  document.getElementById("maintenanceOn");

const maintenanceOff =
  document.getElementById("maintenanceOff");


if (maintenanceOn) {

  maintenanceOn.onclick = async function () {

    try {

      await setDoc(
        doc(db, "portal_settings", "system"),
        {
          maintenance: true
        },
        { merge: true }
      );

      alert("🚧 Maintenance ON");

    }
    catch(error) {

      alert(error.message);

    }

  };

}


if (maintenanceOff) {

  maintenanceOff.onclick = async function () {

    try {

      await setDoc(
        doc(db, "portal_settings", "system"),
        {
          maintenance: false
        },
        { merge: true }
      );

      alert("✅ Maintenance OFF");

    }
    catch(error) {

      alert(error.message);

    }

  };

}


/* =====================================================
   INITIAL LOAD
===================================================== */

await loadPortalSettings();


/* =====================================================
   CLASS WISE RESULT PDF DOWNLOAD
   Firebase Collection: exam_results
===================================================== */

let pdfResultData = [];


/* TEXT NORMALIZATION */

function cleanPDF(value){

  return String(value ?? "")
    .trim()
    .toLowerCase();

}


/* LOAD AVAILABLE CLASSES */

window.loadResultPDFClasses = async function(){

  const exam =
    document.getElementById("pdfExam").value;

  const session =
    document.getElementById("pdfSession").value;

  const status =
    document.getElementById("pdfStatus");

  const buttons =
    document.getElementById("pdfClassButtons");

  buttons.innerHTML = "";

  if(!exam){

    alert("Please Select Examination");

    return;

  }

  status.innerText = "Searching Results...";

  try{

    const snap = await getDocs(
      collection(db,"exam_results")
    );

    pdfResultData = [];

    const classes = new Set();

    snap.forEach(d=>{

      const data = d.data();

      if(
        cleanPDF(data.examType) === cleanPDF(exam) &&
        cleanPDF(data.session) === cleanPDF(session)
      ){

        pdfResultData.push(data);

        classes.add(String(data.class));

      }

    });


    if(pdfResultData.length === 0){

      status.innerText =
        "No Results Found For This Examination.";

      return;

    }


    const sortedClasses = [...classes].sort((a,b)=>
      Number(a)-Number(b)
    );


    status.innerText =
      pdfResultData.length +
      " Results Found | " +
      sortedClasses.length +
      " Classes Available.";


    sortedClasses.forEach(classNo=>{

      const count = pdfResultData.filter(
        r=>String(r.class)===classNo
      ).length;

      const btn = document.createElement("button");

      btn.className = "pdfClassBtn";

      btn.innerText =
        "📥 CLASS " + classNo +
        " (" + count + " Students)";

      btn.onclick = function(){

        downloadClassResultPDF(classNo,btn);

      };

      buttons.appendChild(btn);

    });

  }
  catch(error){

    console.error("PDF Result Search Error:",error);

    status.innerText =
      "Error: " + error.message;

    alert("Result Search Error: "+error.message);

  }

};


/* =====================================================
   DOWNLOAD CLASS PDF
===================================================== */

window.downloadClassResultPDF = function(classNo,button){

  try{

    const exam =
      document.getElementById("pdfExam").value;

    const session =
      document.getElementById("pdfSession").value;


    const records = pdfResultData.filter(r=>
      String(r.class) === String(classNo)
    );


    if(records.length === 0){

      alert("No Results Found.");

      return;

    }


    if(!window.jspdf || !window.jspdf.jsPDF){

      alert("PDF Library Not Loaded. Please Refresh Page.");

      return;

    }


    if(button){

      button.disabled = true;

      button.innerText = "Preparing PDF...";

    }


    /* SUBJECT LIST */

    const subjectMap = new Map();

    records.forEach(student=>{

      (student.subjects || []).forEach(sub=>{

        const name = sub.subject || "";

        if(name && !subjectMap.has(cleanPDF(name))){

          subjectMap.set(cleanPDF(name),name);

        }

      });

    });

    const subjects = [...subjectMap.values()];


    /* SORT STUDENTS BY PERCENTAGE */

    records.sort((a,b)=>{

      const percentageB = Number(b.percentage || 0);

      const percentageA = Number(a.percentage || 0);

      if(percentageB !== percentageA){

        return percentageB-percentageA;

      }

      return String(a.roll || "").localeCompare(
        String(b.roll || ""),
        undefined,
        {numeric:true}
      );

    });


    /* RANK CALCULATION */

    let previousPercentage = null;

    let currentRank = 0;

    records.forEach((student,index)=>{

      const percentage = Number(student.percentage || 0);

      if(percentage !== previousPercentage){

        currentRank = index+1;

        previousPercentage = percentage;

      }

      student.pdfRank = currentRank;

    });


    /* TABLE HEADER */

    const headers = [

      "Rank",
      "Roll No.",
      "Student Name"

    ];


    subjects.forEach(subject=>{

      headers.push(subject);

    });


    headers.push(
      "Total",
      "Full Marks",
      "Percentage",
      "Grade",
      "Result"
    );


    /* TABLE BODY */

    const rows = records.map(student=>{

      const row = [

        student.pdfRank,
        student.roll || "",
        student.name || ""

      ];


      subjects.forEach(subject=>{

        const found = (student.subjects || []).find(s=>
          cleanPDF(s.subject) === cleanPDF(subject)
        );

        row.push(
          found ? found.obtained : "-"
        );

      });


      row.push(
        student.total ?? "",
        student.fullTotal ?? "",
        Number(student.percentage || 0).toFixed(2)+"%",
        student.grade || "",
        student.result || ""
      );

      return row;

    });


    /* CREATE PDF */

    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({

      orientation:"landscape",
      unit:"mm",
      format:"a4"

    });


    /* SCHOOL HEADING */

    pdf.setFont("helvetica","bold");

    pdf.setFontSize(16);

    pdf.text(
      "IPS PUBLIC SCHOOL AHIRORI HARDOI",
      148,
      12,
      {align:"center"}
    );


    pdf.setFontSize(12);

    pdf.text(
      exam,
      148,
      19,
      {align:"center"}
    );


    pdf.setFontSize(10);

    pdf.text(
      "CLASS: "+classNo+"     SESSION: "+session,
      148,
      25,
      {align:"center"}
    );


    /* TABLE */

    pdf.autoTable({

      head:[headers],

      body:rows,

      startY:30,

      theme:"grid",

      margin:{
        left:5,
        right:5,
        bottom:12
      },

      styles:{

        font:"helvetica",
        fontSize:7,
        cellPadding:1.5,
        overflow:"linebreak",
        halign:"center",
        valign:"middle"

      },

      headStyles:{

        fillColor:[11,61,145],
        textColor:255,
        fontStyle:"bold",
        fontSize:7

      },

      columnStyles:{

        2:{
          halign:"left",
          cellWidth:35
        }

      },

      didDrawPage:function(data){

        pdf.setFontSize(8);

        pdf.text(
          "THE STUDY POINT",
          148,
          205,
          {align:"center"}
        );

        pdf.text(
          "Page "+data.pageNumber,
          285,
          205,
          {align:"right"}
        );

      }

    });


    /* SAVE PDF */

    const fileName =
      "IPS_CLASS_"+classNo+"_"+
      exam.replace(/\s+/g,"_")+"_"+
      session+".pdf";


    pdf.save(fileName);


  }
  catch(error){

    console.error("PDF Error:",error);

    alert("PDF Download Error: "+error.message);

  }
  finally{

    if(button){

      button.disabled = false;

      button.innerText =
        "📥 CLASS "+classNo+
        " ("+
        pdfResultData.filter(r=>
          String(r.class)===String(classNo)
        ).length+
        " Students)";

    }

  }

};
