import { db } from "./firebase.js";

import {
    collection,
    getDocs,
    doc,
    getDoc,
    setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* =====================================================
   COMMON SETTINGS
===================================================== */

const portalRef = doc(db, "settings", "portal");
const resultRef = doc(db, "settings", "result");
const noticeRef = doc(db, "settings", "notice");
const countdownRef = doc(db, "settings", "countdown");
const maintenanceRef = doc(db, "portal_settings", "system");

let currentExamTitle = "";
let currentSession = "";

let pdfResultData = [];


/* =====================================================
   EXAMINATION LIST
===================================================== */

const examinationList = {

    quarterly: "Quarterly Examination",

    half_yearly: "Half Yearly Examination",

    annual: "Annual Examination"

};


function getExamResultRef(examKey) {

    return doc(
        db,
        "settings",
        "result_" + examKey
    );

}


/* =====================================================
   COMMON HELPERS
===================================================== */

function clean(value) {
    return String(value ?? "").trim().toLowerCase();
}

function cleanPDF(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function pick(data, keys) {

    for (const key of keys) {

        if (
            data[key] !== undefined &&
            data[key] !== null &&
            data[key] !== ""
        ) {
            return data[key];
        }

    }

    return "";
}

function getClassNumber(value) {

    const match = String(value ?? "").match(/\d+/);

    return match ? match[0] : "";

}

function getPDFField(data, names) {
    return pick(data, names);
}

function getPDFClass(data) {

    return getPDFField(data, [
        "class",
        "Class",
        "className",
        "ClassName"
    ]);

}

function matchPDFExam(savedExam, selectedExam) {

    const saved = cleanPDF(savedExam);
    const selected = cleanPDF(selectedExam);

    if (!saved || !selected) return false;

    if (saved === selected) return true;

    if (
        saved.includes("quarterly") &&
        selected.includes("quarterly")
    ) return true;

    if (
        saved.includes("halfyearly") &&
        selected.includes("halfyearly")
    ) return true;

    if (
        saved.includes("annual") &&
        selected.includes("annual")
    ) return true;

    if (
        saved.includes("unittest") &&
        selected.includes("unittest")
    ) return true;

    return false;

}

function getSubjects(data) {

    const list = pick(data, [
        "subjects",
        "Subjects"
    ]);

    return Array.isArray(list) ? list : [];

}

function getSubjectName(subject) {

    if (typeof subject === "string") return subject;

    return pick(subject, [
        "subject",
        "Subject",
        "name",
        "Name"
    ]);

}

function getSubjectObtained(subject) {

    return Number(pick(subject, [
        "obtained",
        "Obtained",
        "ObtainedMarks",
        "marks",
        "Marks"
    ]) || 0);

}

function getSubjectFull(subject) {

    return Number(pick(subject, [
        "fullMarks",
        "full",
        "Full",
        "FullMarks",
        "totalMarks"
    ]) || 0);

}


/* =====================================================
   DASHBOARD STATISTICS
===================================================== */

async function loadDashboard() {

    try {

        const snapshot = await getDocs(
            collection(db, "students_v2")
        );

        let totalStudents = 0;
        let topper = "";
        let topperPercentage = 0;

        snapshot.forEach(studentDoc => {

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
                topper = s.Name || s.name || "";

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
   PORTAL SETTINGS
===================================================== */

async function loadPortalSettings() {

    try {

        const snap = await getDoc(portalRef);

        if (snap.exists()) {

            const data = snap.data();

            currentExamTitle =
                data.examTitle || data.currentExam || "";

            currentSession =
                data.session || data.currentSession || "";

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
                examTitle,
                session,

                // Older pages compatibility
                currentExam: examTitle,
                currentSession: session

            },
            { merge: true }
        );

        currentExamTitle = examTitle;
        currentSession = session;

        document.getElementById("currentSession").innerText =
            session;

        alert("✅ Current Exam Settings Updated Successfully");

    }
    catch(error) {

        console.error("Portal Settings Save Error:", error);

        alert("Settings Error: " + error.message);

    }

};


/* =====================================================
   SEPARATE EXAMINATION RESULT PUBLISH SYSTEM
===================================================== */

async function loadAllExamStatus() {

    try {

        const examKeys = [
            "quarterly",
            "half_yearly",
            "annual"
        ];

        let publishedCount = 0;

        for (const examKey of examKeys) {

            const ref = getExamResultRef(examKey);

            const snap = await getDoc(ref);

            const statusElement =
                document.getElementById(examKey + "Status");

            if (!statusElement) continue;

            const published =
                snap.exists() &&
                snap.data().published === true;

            if (published) {

                publishedCount++;

                statusElement.className =
                    "exam-status live";

                statusElement.innerText =
                    "🟢 RESULT PUBLISHED";

            }
            else {

                statusElement.className =
                    "exam-status hidden";

                statusElement.innerText =
                    "🔴 RESULT HIDDEN";

            }

        }

        const mainStatus =
            document.getElementById("publishStatus");

        const statusText =
            document.getElementById("publishStatusText");

        const overallStatus =
            publishedCount + " / 3 LIVE";

        if (mainStatus) {
            mainStatus.innerText = overallStatus;
        }

        if (statusText) {
            statusText.innerText = overallStatus;
        }

    }
    catch(error) {

        console.error(
            "Examination Status Error:",
            error
        );

    }

}


/* =====================================================
   PUBLISH EXAMINATION RESULT
===================================================== */

window.publishExamResult = async function (examKey) {

    if (!examinationList[examKey]) {

        alert("Invalid Examination");
        return;

    }

    try {

        const portalSnap = await getDoc(portalRef);

        if (!portalSnap.exists()) {

            alert(
                "पहले Portal Settings में Exam और Session सेव करें।"
            );

            return;

        }

        const portalData = portalSnap.data();

        const session =
            portalData.session ||
            portalData.currentSession ||
            "";

        if (!session) {

            alert("Please set Academic Session first.");
            return;

        }

        const examTitle = examinationList[examKey];

        const resultRef = getExamResultRef(examKey);

        await setDoc(
            resultRef,
            {
                published: true,
                examKey,
                examTitle,
                session,
                publishDate: new Date().toLocaleString("en-IN")
            },
            { merge: true }
        );

        alert(
            "✅ " + examTitle +
            " Published Successfully"
        );

        await loadAllExamStatus();

    }
    catch(error) {

        console.error("Publish Error:", error);

        alert("Publish Error: " + error.message);

    }

};


/* =====================================================
   HIDE EXAMINATION RESULT
===================================================== */

window.hideExamResult = async function (examKey) {

    if (!examinationList[examKey]) {

        alert("Invalid Examination");
        return;

    }

    try {

        const examTitle = examinationList[examKey];

        const resultRef = getExamResultRef(examKey);

        await setDoc(
            resultRef,
            {
                published: false,
                examKey,
                examTitle,
                hideDate: new Date().toLocaleString("en-IN")
            },
            { merge: true }
        );

        alert(
            "🔴 " + examTitle +
            " Hidden Successfully"
        );

        await loadAllExamStatus();

    }
    catch(error) {

        console.error("Hide Result Error:", error);

        alert("Hide Result Error: " + error.message);

    }

};


/* =====================================================
   OLD RESULT CONTROL COMPATIBILITY
===================================================== */

window.publishResult = async function () {

    const examTitle =
        document.getElementById("examTitle").value.trim();

    const key = Object.keys(examinationList).find(
        k => clean(examinationList[k]) === clean(examTitle)
    );

    if (!key) {

        alert(
            "Exam Title में Quarterly Examination, Half Yearly Examination या Annual Examination लिखें।"
        );

        return;

    }

    await publishExamResult(key);

};


window.hideResult = async function () {

    const examTitle =
        document.getElementById("examTitle").value.trim();

    const key = Object.keys(examinationList).find(
        k => clean(examinationList[k]) === clean(examTitle)
    );

    if (!key) {

        alert("Please select a valid examination.");
        return;

    }

    await hideExamResult(key);

};


/* =====================================================
   INITIAL PUBLISH STATUS
===================================================== */

loadAllExamStatus();


/* =====================================================
   NOTICE BOARD
===================================================== */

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

async function loadCountdown() {

    try {

        const snap = await getDoc(countdownRef);

        if (snap.exists()) {

            const data = snap.data();

            document.getElementById("countdownDate").value =
                data.date || "";

            document.getElementById("countdownTime").value =
                data.time || "";

            document.getElementById("countdownStatus").innerText =
                data.enabled
                    ? "🟢 Countdown Enabled"
                    : "🔴 Countdown Disabled";

        }

    }
    catch(error) {

        console.error("Countdown Load Error:", error);

    }

}

loadCountdown();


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
                date,
                time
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

        document.getElementById("countdownStatus").innerText =
            "🟢 Countdown Enabled";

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

        document.getElementById("countdownStatus").innerText =
            "🔴 Countdown Disabled";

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

        const data = snap.exists() ? snap.data() : {};

        const status = data.admitCardRelease === true;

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

        document.getElementById("admitStatus").innerHTML =
            snap.exists() && snap.data().admitCardRelease
                ? "🟢 Released"
                : "🔴 Hidden";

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
                maintenanceRef,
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
                maintenanceRef,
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
   CLASS WISE RESULT PDF
   NEW + OLD QUARTERLY RESULT SUPPORT
===================================================== */


/* CREATE OLD RESULT RECORD */

function makeLegacyResult(studentDoc, data, exam, session) {

    const savedExam = pick(data, [
        "ExamType",
        "examType",
        "Exam",
        "exam",
        "examTitle"
    ]);

    const savedSession = pick(data, [
        "Session",
        "session"
    ]);

    if (!matchPDFExam(savedExam, exam)) return null;

    if (cleanPDF(savedSession) !== cleanPDF(session)) return null;

    const rawSubjects = getSubjects(data);

    if (rawSubjects.length === 0) return null;

    const subjects = [];

    let total = 0;
    let fullTotal = 0;

    rawSubjects.forEach(item => {

        if (typeof item === "string") return;

        const subjectName = getSubjectName(item);

        if (!subjectName) return;

        const obtained = getSubjectObtained(item);
        const fullMarks = getSubjectFull(item);

        total += obtained;
        fullTotal += fullMarks;

        subjects.push({
            subject: subjectName,
            obtained,
            fullMarks
        });

    });

    if (subjects.length === 0) return null;

    const percentage = fullTotal > 0
        ? Number((total / fullTotal * 100).toFixed(2))
        : Number(data.percentage || data.Percentage || 0);

    let grade = data.grade || data.Grade || "F";

    if (!data.grade && !data.Grade) {

        if (percentage >= 90) grade = "A+";
        else if (percentage >= 80) grade = "A";
        else if (percentage >= 70) grade = "B";
        else if (percentage >= 60) grade = "C";
        else if (percentage >= 50) grade = "D";

    }

    return {

        studentId: studentDoc.id,

        admission: pick(data, [
            "Admission",
            "admission",
            "AdmissionNo",
            "admissionNo",
            "AdmissionNumber",
            "admissionNumber"
        ]),

        name: pick(data, [
            "Name",
            "name",
            "studentName",
            "StudentName"
        ]),

        father: pick(data, [
            "Father",
            "father",
            "FatherName",
            "fatherName"
        ]),

        class: pick(data, [
            "Class",
            "class",
            "className",
            "ClassName"
        ]),

        roll: pick(data, [
            "Roll",
            "roll",
            "rollNo",
            "RollNo",
            "RollNumber"
        ]),

        examType: savedExam,
        session: savedSession,

        subjects,

        total: Number(data.total ?? data.Total ?? total),

        fullTotal: Number(
            data.fullTotal ??
            data.FullTotal ??
            fullTotal
        ),

        percentage,

        grade,

        result: pick(data, [
            "result",
            "Result"
        ]) || "PASS",

        isLegacy: true

    };

}


/* STUDENT UNIQUE KEY */

function getResultKey(data) {

    const studentId = clean(data.studentId);

    if (studentId) {
        return getClassNumber(getPDFClass(data)) + "|" + studentId;
    }

    const admission = clean(data.admission);

    if (admission) {
        return getClassNumber(getPDFClass(data)) + "|A|" + admission;
    }

    return (
        getClassNumber(getPDFClass(data)) +
        "|N|" +
        clean(data.name) +
        "|" +
        clean(data.roll)
    );

}


/* SEARCH AVAILABLE RESULTS */

window.loadResultPDFClasses = async function () {

    const exam =
        document.getElementById("pdfExam").value;

    const session =
        document.getElementById("pdfSession").value;

    const status =
        document.getElementById("pdfStatus");

    const buttons =
        document.getElementById("pdfClassButtons");

    buttons.innerHTML = "";
    pdfResultData = [];

    if (!exam) {

        alert("Please Select Examination");
        return;

    }

    status.innerText = "Searching New and Old Results...";

    try {

        /* NEW RESULTS */

        const newSnap = await getDocs(
            collection(db, "exam_results")
        );

        const resultMap = new Map();

        let newCount = 0;

        newSnap.forEach(d => {

            const data = d.data();

            const savedExam = pick(data, [
                "examType",
                "ExamType",
                "exam",
                "Exam",
                "examTitle"
            ]);

            const savedSession = pick(data, [
                "session",
                "Session"
            ]);

            if (
                matchPDFExam(savedExam, exam) &&
                cleanPDF(savedSession) === cleanPDF(session)
            ) {

                const normalized = {
                    ...data,
                    studentId: data.studentId || d.id,
                    isLegacy: false
                };

                const key = getResultKey(normalized);

                resultMap.set(key, normalized);
                newCount++;

            }

        });


        /* OLD RESULTS FROM STUDENTS_V2 */

        const oldSnap = await getDocs(
            collection(db, "students_v2")
        );

        let oldCount = 0;

        oldSnap.forEach(d => {

            const data = d.data();

            const legacy = makeLegacyResult(
                d,
                data,
                exam,
                session
            );

            if (!legacy) return;

            const key = getResultKey(legacy);

            if (!resultMap.has(key)) {

                resultMap.set(key, legacy);
                oldCount++;

            }

        });


        pdfResultData = [...resultMap.values()].filter(record => {

            return (
                getPDFClass(record) !== "" &&
                getSubjects(record).length > 0
            );

        });


        if (pdfResultData.length === 0) {

            status.innerText =
                "No Results Found. New Records: " +
                newCount +
                " | Old Records: " +
                oldCount;

            alert(
                "इस परीक्षा के परिणाम नहीं मिले।\n\n" +
                "कुल नए रिकॉर्ड: " + newCount +
                "\nपुराने रिकॉर्ड: " + oldCount +
                "\n\nकृपया पुराने रिकॉर्ड में ExamType और Session की जाँच करें।"
            );

            return;

        }


        /* AVAILABLE CLASSES */

        const classes = new Set();

        pdfResultData.forEach(record => {

            classes.add(
                String(getClassNumber(getPDFClass(record)))
            );

        });

        const sortedClasses = [...classes].sort((a, b) =>
            Number(a) - Number(b)
        );


        status.innerText =
            pdfResultData.length +
            " Students Found | " +
            newCount +
            " New | " +
            oldCount +
            " Old Records | " +
            sortedClasses.length +
            " Classes";


        sortedClasses.forEach(classNo => {

            const count = pdfResultData.filter(r =>
                String(getClassNumber(getPDFClass(r))) === classNo
            ).length;

            const btn = document.createElement("button");

            btn.className = "pdfClassBtn";

            btn.innerText =
                "📥 CLASS " + classNo +
                " (" + count + " Students)";

            btn.onclick = function () {
                downloadClassResultPDF(classNo, btn);
            };

            buttons.appendChild(btn);

        });

    }
    catch(error) {

        console.error("PDF Result Search Error:", error);

        status.innerText = "Error: " + error.message;

        alert("Result Search Error: " + error.message);

    }

};


/* =====================================================
   DOWNLOAD CLASS RESULT PDF
===================================================== */

window.downloadClassResultPDF = function (classNo, button) {

    try {

        const exam =
            document.getElementById("pdfExam").value;

        const session =
            document.getElementById("pdfSession").value;


        const records = pdfResultData.filter(r =>
            String(getClassNumber(getPDFClass(r))) === String(classNo)
        );


        if (records.length === 0) {

            alert("No Results Found.");
            return;

        }


        if (!window.jspdf || !window.jspdf.jsPDF) {

            alert("PDF Library Not Loaded. Please Refresh Page.");
            return;

        }


        if (button) {

            button.disabled = true;
            button.innerText = "Preparing PDF...";

        }


        /* SUBJECT LIST */

        const subjectMap = new Map();

        records.forEach(student => {

            getSubjects(student).forEach(sub => {

                const name = getSubjectName(sub);

                if (name && !subjectMap.has(cleanPDF(name))) {
                    subjectMap.set(cleanPDF(name), name);
                }

            });

        });

        const subjects = [...subjectMap.values()];


        /* SORT STUDENTS */

        records.sort((a, b) => {

            const percentageA = Number(a.percentage || 0);
            const percentageB = Number(b.percentage || 0);

            if (percentageB !== percentageA) {
                return percentageB - percentageA;
            }

            return String(a.roll || "").localeCompare(
                String(b.roll || ""),
                undefined,
                { numeric: true }
            );

        });


        /* RANK */

        let previousPercentage = null;
        let currentRank = 0;

        records.forEach((student, index) => {

            const percentage = Number(student.percentage || 0);

            if (percentage !== previousPercentage) {
                currentRank = index + 1;
                previousPercentage = percentage;
            }

            student.pdfRank = currentRank;

        });


        /* EXAM FULL MARKS */

        const fullMarksValues = records
            .map(student => Number(student.fullTotal || 0))
            .filter(value => value > 0);

        let examFullMarks = 0;

        if (fullMarksValues.length) {

            const frequency = {};

            fullMarksValues.forEach(value => {
                frequency[value] = (frequency[value] || 0) + 1;
            });

            examFullMarks = Number(
                Object.keys(frequency).sort((a, b) =>
                    frequency[b] - frequency[a]
                )[0]
            );

        }
        else {

            subjects.forEach(subject => {

                const found = records[0].subjects.find(s =>
                    cleanPDF(getSubjectName(s)) === cleanPDF(subject)
                );

                if (found) {
                    examFullMarks += getSubjectFull(found);
                }

            });

        }


        /* TABLE HEADER */

        const headers = [
            "Rank",
            "Roll No.",
            "Student Name"
        ];

        subjects.forEach(subject => headers.push(subject));

        headers.push(
            "Obtained",
            "Full Marks",
            "Percentage",
            "Grade",
            "Result"
        );


        /* TABLE BODY */

        const rows = records.map(student => {

            const studentSubjects = getSubjects(student);

            const row = [
                student.pdfRank,
                student.roll || "",
                student.name || ""
            ];

            subjects.forEach(subject => {

                const found = studentSubjects.find(s =>
                    cleanPDF(getSubjectName(s)) === cleanPDF(subject)
                );

                if (found) {

                    row.push(
                        getSubjectObtained(found) +
                        " / " +
                        getSubjectFull(found)
                    );

                }
                else {

                    row.push("-");

                }

            });

            row.push(
                student.total ?? "",
                student.fullTotal || examFullMarks,
                Number(student.percentage || 0).toFixed(2) + "%",
                student.grade || "",
                student.result || ""
            );

            return row;

        });


        /* CREATE A4 PORTRAIT PDF */

        const { jsPDF } = window.jspdf;

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4"
        });

        const pageWidth =
            pdf.internal.pageSize.getWidth();

        const pageHeight =
            pdf.internal.pageSize.getHeight();

        const centerX = pageWidth / 2;


        /* SCHOOL HEADING */

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(15);

        pdf.text(
            "IPS PUBLIC SCHOOL AHIRORI HARDOI",
            centerX,
            13,
            { align: "center" }
        );

        pdf.setFontSize(12);

        pdf.text(
            exam,
            centerX,
            20,
            { align: "center" }
        );

        pdf.setFontSize(10);

        pdf.text(
            "CLASS: " + classNo + "     SESSION: " + session,
            centerX,
            27,
            { align: "center" }
        );

        pdf.text(
            "EXAMINATION FULL MARKS: " + examFullMarks,
            centerX,
            34,
            { align: "center" }
        );


        /* RESULT TABLE */

        pdf.autoTable({

            head: [headers],
            body: rows,

            startY: 40,

            theme: "grid",

            margin: {
                left: 5,
                right: 5,
                top: 10,
                bottom: 16
            },

            styles: {
                font: "helvetica",
                fontSize: 6,
                cellPadding: 1.2,
                overflow: "linebreak",
                halign: "center",
                valign: "middle"
            },

            headStyles: {
                fillColor: [11, 61, 145],
                textColor: 255,
                fontStyle: "bold",
                fontSize: 6
            },

            columnStyles: {
                0: { cellWidth: 10 },
                1: { cellWidth: 14 },
                2: {
                    cellWidth: 31,
                    halign: "left"
                }
            },

            didDrawPage: function (data) {

                pdf.setFontSize(8);
                pdf.setFont("helvetica", "bold");

                pdf.text(
                    "THE STUDY POINT",
                    centerX,
                    pageHeight - 7,
                    { align: "center" }
                );

                pdf.setFont("helvetica", "normal");

                pdf.text(
                    "Page " + data.pageNumber,
                    pageWidth - 7,
                    pageHeight - 7,
                    { align: "right" }
                );

            }

        });


        /* SAVE PDF */

        const fileName =
            "IPS_CLASS_" +
            classNo + "_" +
            exam.replace(/\s+/g, "_") + "_" +
            session + ".pdf";

        pdf.save(fileName);

    }
    catch(error) {

        console.error("PDF Error:", error);

        alert("PDF Download Error: " + error.message);

    }
    finally {

        if (button) {

            button.disabled = false;

            const count = pdfResultData.filter(r =>
                String(getClassNumber(getPDFClass(r))) === String(classNo)
            ).length;

            button.innerText =
                "📥 CLASS " + classNo +
                " (" + count + " Students)";

        }

    }

};
