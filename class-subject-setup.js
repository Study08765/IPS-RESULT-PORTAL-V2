import { db } from "./firebase.js";

import {
    doc,
    getDoc,
    setDoc,
    getDocs,
    collection
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* =========================================
   HTML ELEMENTS
========================================= */

const examSelect = document.getElementById("examSelect");
const sessionSelect = document.getElementById("sessionSelect");
const addSessionBtn = document.getElementById("addSessionBtn");
const classSelect = document.getElementById("classSelect");

const subjectsDiv = document.getElementById("subjects");
const addSubjectBtn = document.getElementById("addSubject");
const saveBtn = document.getElementById("saveBtn");

const statusBox = document.getElementById("status");
const studentCount = document.getElementById("studentCount");


/* =========================================
   CLASS NORMALIZATION
========================================= */

function normalizeClass(value) {

    const match = String(value || "").match(/\d+/);

    return match
        ? "Class " + match[0]
        : String(value || "").trim();

}


/* =========================================
   SUBJECT NORMALIZATION
========================================= */

function normalizeSubject(value) {

    let subject = String(value || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

    if (subject === "math" || subject === "maths") {
        return "mathematics";
    }

    if (
        subject === "sst" ||
        subject === "social sciences"
    ) {
        return "social science";
    }

    if (subject === "gk") {
        return "general knowledge";
    }

    return subject;

}


/* =========================================
   ESCAPE HTML
========================================= */

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


/* =========================================
   STATUS MESSAGE
========================================= */

function showStatus(message, error = false) {

    statusBox.style.display = "block";

    statusBox.textContent = message;

    statusBox.style.background = error
        ? "#fff1f0"
        : "#edf5ff";

    statusBox.style.color = error
        ? "#b42318"
        : "#0b3d91";

}


/* =========================================
   EXAM DOCUMENT ID
========================================= */

function getExamDocumentId(session, exam, classNumber) {

    const examKey = String(exam)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    return `${session}__${examKey}__class-${classNumber}`;

}


/* =========================================
   ADD SUBJECT ROW
========================================= */

function addSubjectRow(subjectName = "", fullMarks = "") {

    const row = document.createElement("div");

    row.className = "subjectRow";

    row.innerHTML = `

        <input
            type="text"
            class="subjectName"
            placeholder="Subject Name"
            value="${escapeHTML(subjectName)}"
        >

        <input
            type="number"
            class="subjectFull"
            placeholder="Full Marks"
            min="1"
            step="1"
            value="${escapeHTML(fullMarks)}"
        >

        <button
            type="button"
            class="deleteBtn"
        >×</button>

    `;

    row.querySelector(".deleteBtn").onclick = () => {

        row.remove();

    };

    subjectsDiv.appendChild(row);

}


/* =========================================
   CLEAR SUBJECTS
========================================= */

function clearSubjects() {

    subjectsDiv.innerHTML = "";

}


/* =========================================
   CLASS MATCH
========================================= */

function isSameClass(studentClass, selectedClass) {

    return (
        normalizeClass(studentClass).toLowerCase() ===
        normalizeClass(selectedClass).toLowerCase()
    );

}


/* =========================================
   STUDENT COUNT
========================================= */

async function updateStudentCount() {

    const classNumber = classSelect.value;

    if (!classNumber) {

        studentCount.textContent = "Select a class";

        return;

    }

    studentCount.textContent = "Loading students...";

    try {

        const snapshot = await getDocs(
            collection(db, "students_v2")
        );

        let count = 0;

        snapshot.forEach(studentDoc => {

            const student = studentDoc.data();

            if (isSameClass(student.Class, classNumber)) {

                count++;

            }

        });

        studentCount.textContent =
            `Class ${classNumber} में ${count} students हैं`;

    }
    catch (error) {

        console.error("Student count error:", error);

        studentCount.textContent =
            "Student count लोड नहीं हो सका";

    }

}


/* =========================================
   LOAD OLD CLASS SUBJECTS
========================================= */

async function loadOldClassSubjects(classNumber) {

    const snap = await getDoc(
        doc(db, "class_subjects", String(classNumber))
    );

    if (!snap.exists()) {

        return [];

    }

    const data = snap.data();

    if (!Array.isArray(data.Subjects)) {

        return [];

    }

    return data.Subjects.map(subject => {

        if (typeof subject === "string") {

            return {
                name: subject,
                full: ""
            };

        }

        return {

            name:
                subject.name ||
                subject.Name ||
                subject.Subject ||
                "",

            full:
                subject.full ??
                subject.FullMarks ??
                ""

        };

    }).filter(subject => subject.name);

}


/* =========================================
   LOAD FULL MARKS MAP
========================================= */

async function loadFullMarksMap() {

    const snapshot = await getDocs(
        collection(db, "exam_full_marks")
    );

    const map = new Map();

    snapshot.forEach(item => {

        const data = item.data();

        if (
            !data.Exam ||
            !data.Class ||
            !data.Subject
        ) {

            return;

        }

        const key =
            String(data.Exam).trim().toLowerCase() +
            "||" +
            normalizeClass(data.Class).toLowerCase() +
            "||" +
            normalizeSubject(data.Subject);

        map.set(key, data.FullMarks ?? "");

    });

    return map;

}


/* =========================================
   GET FULL MARKS
========================================= */

function getFullMarks(map, exam, classNumber, subjectName) {

    const key =
        String(exam).trim().toLowerCase() +
        "||" +
        normalizeClass(classNumber).toLowerCase() +
        "||" +
        normalizeSubject(subjectName);

    return map.has(key)
        ? map.get(key)
        : "";

}


/* =========================================
   LOAD EXAM SUBJECTS
========================================= */

async function loadExamSubjects() {

    const exam = examSelect.value;
    const session = sessionSelect.value;
    const classNumber = classSelect.value;

    clearSubjects();

    if (!exam || !session || !classNumber) {

        return;

    }

    showStatus("Loading subjects...");

    try {

        let subjects = [];

        /* ---------------------------------
           STEP 1: CHECK EXAM SUBJECTS
        --------------------------------- */

        const id = getExamDocumentId(
            session,
            exam,
            classNumber
        );

        const examSnap = await getDoc(
            doc(db, "exam_subjects", id)
        );


        if (examSnap.exists()) {

            const saved = examSnap.data();

            if (Array.isArray(saved.Subjects)) {

                subjects = saved.Subjects.map(subject => {

                    if (typeof subject === "string") {

                        return {
                            name: subject,
                            full: ""
                        };

                    }

                    return {

                        name: subject.name || subject.Name || "",

                        full:
                            subject.full ??
                            subject.FullMarks ??
                            ""

                    };

                }).filter(subject => subject.name);

            }

        }


        /* ---------------------------------
           STEP 2: OLD CLASS SUBJECTS
        --------------------------------- */

        if (subjects.length === 0) {

            subjects = await loadOldClassSubjects(
                classNumber
            );

        }


        /* ---------------------------------
           STEP 3: FULL MARKS
        --------------------------------- */

        const fullMarksMap = await loadFullMarksMap();


        subjects = subjects.map(subject => {

            let full = subject.full;

            if (full === "" || full === null || full === undefined) {

                full = getFullMarks(
                    fullMarksMap,
                    exam,
                    classNumber,
                    subject.name
                );

            }

            return {

                name: subject.name,

                full: full

            };

        });


        /* ---------------------------------
           STEP 4: SHOW SUBJECTS
        --------------------------------- */

        if (subjects.length === 0) {

            addSubjectRow();

            showStatus(
                "इस कक्षा के पुराने विषय नहीं मिले। आप नए विषय जोड़ सकते हैं।"
            );

            return;

        }


        subjects.forEach(subject => {

            addSubjectRow(
                subject.name,
                subject.full
            );

        });


        showStatus(
            `✅ Class ${classNumber} के ${subjects.length} विषय लोड हो गए।`
        );


    }
    catch (error) {

        console.error("Subject loading error:", error);

        addSubjectRow();

        showStatus(
            "विषय लोड नहीं हो सके: " + error.message,
            true
        );

    }

}


/* =========================================
   ADD NEW SESSION
========================================= */

async function addNewSession() {

    const entered = prompt(
        "नया Session लिखें (उदाहरण: 2031-32)"
    );

    if (entered === null) return;

    const value = entered.trim();

    if (!/^\d{4}-\d{2}$/.test(value)) {

        alert("सही Session लिखें। उदाहरण: 2031-32");

        return;

    }

    const startYear = Number(value.substring(0, 4));

    const endYear = Number(value.substring(5, 7));

    if (endYear !== (startYear + 1) % 100) {

        alert("Session सही क्रम में लिखें। उदाहरण: 2031-32");

        return;

    }

    try {

        await setDoc(

            doc(db, "exam_sessions", value),

            {

                Session: value,

                CreatedAt: new Date().toISOString()

            },

            { merge: true }

        );


        const exists = [...sessionSelect.options].some(
            option => option.value === value
        );

        if (!exists) {

            const option = document.createElement("option");

            option.value = value;

            option.textContent = value;

            sessionSelect.appendChild(option);

        }

        sessionSelect.value = value;

        await loadExamSubjects();

        showStatus(
            `✅ Session ${value} सुरक्षित हो गया।`
        );

    }
    catch (error) {

        console.error("Session error:", error);

        alert(
            "Session सेव नहीं हो सका:\n" + error.message
        );

    }

}


/* =========================================
   LOAD SAVED SESSIONS
========================================= */

async function loadSavedSessions() {

    try {

        const snapshot = await getDocs(
            collection(db, "exam_sessions")
        );

        const existing = new Set(
            [...sessionSelect.options].map(
                option => option.value
            )
        );

        const sessions = [];

        snapshot.forEach(item => {

            const data = item.data();

            const value = String(
                data.Session || item.id
            );

            if (
                /^\d{4}-\d{2}$/.test(value) &&
                !existing.has(value)
            ) {

                sessions.push(value);

            }

        });

        sessions.sort();

        sessions.forEach(value => {

            const option = document.createElement("option");

            option.value = value;

            option.textContent = value;

            sessionSelect.appendChild(option);

        });

    }
    catch (error) {

        console.error("Session loading error:", error);

        showStatus(
            "Saved Sessions लोड नहीं हो सके: " + error.message,
            true
        );

    }

}


/* =========================================
   SAVE EXAM SUBJECTS
========================================= */

async function saveExamSubjects() {

    const exam = examSelect.value;
    const session = sessionSelect.value;
    const classNumber = classSelect.value;

    if (!exam) {

        alert("कृपया Examination चुनें।");

        return;

    }

    if (!session) {

        alert("कृपया Session चुनें।");

        return;

    }

    if (!classNumber) {

        alert("कृपया Class चुनें।");

        return;

    }


    const rows = [
        ...subjectsDiv.querySelectorAll(".subjectRow")
    ];

    const subjects = [];

    const seen = new Set();


    for (let i = 0; i < rows.length; i++) {

        const name = rows[i]
            .querySelector(".subjectName")
            .value.trim();

        const fullRaw = rows[i]
            .querySelector(".subjectFull")
            .value.trim();


        if (!name && !fullRaw) continue;


        if (!name || !fullRaw) {

            alert(
                `Subject ${i + 1}: Subject Name और Full Marks दोनों भरें।`
            );

            return;

        }


        const full = Number(fullRaw);


        if (!Number.isFinite(full) || full <= 0) {

            alert(
                `Subject ${i + 1}: Full Marks सही भरें।`
            );

            return;

        }


        const key = normalizeSubject(name);


        if (seen.has(key)) {

            alert(
                `यह विषय दो बार लिखा गया है: ${name}`
            );

            return;

        }


        seen.add(key);


        subjects.push({

            name: name,

            full: full

        });

    }


    if (subjects.length === 0) {

        alert("कम से कम एक विषय जोड़ें।");

        return;

    }


    const id = getExamDocumentId(
        session,
        exam,
        classNumber
    );


    const confirmed = confirm(

        `क्या आप ये सेटिंग सेव करना चाहते हैं?\n\n` +
        `Examination: ${exam}\n` +
        `Session: ${session}\n` +
        `Class: ${classNumber}\n` +
        `Total Subjects: ${subjects.length}\n\n` +
        `पुराने विद्यार्थी रिकॉर्ड नहीं बदले जाएँगे।`

    );


    if (!confirmed) return;


    saveBtn.disabled = true;

    addSubjectBtn.disabled = true;

    showStatus("Saving subjects and full marks...");


    try {

        await setDoc(

            doc(db, "exam_subjects", id),

            {

                Session: session,

                Exam: exam,

                Class: String(classNumber),

                Subjects: subjects,

                UpdatedAt: new Date().toISOString()

            }

        );


        showStatus(

            `✅ सफलतापूर्वक सेव हो गया!\n` +
            `${exam} | ${session} | Class ${classNumber}\n` +
            `${subjects.length} Subjects सुरक्षित हैं।`

        );


    }
    catch (error) {

        console.error("Save error:", error);

        showStatus(
            "❌ सेव नहीं हुआ: " + error.message,
            true
        );

        alert(
            "Firestore Error:\n" + error.message
        );

    }
    finally {

        saveBtn.disabled = false;

        addSubjectBtn.disabled = false;

    }

}


/* =========================================
   EVENTS
========================================= */

addSubjectBtn.addEventListener("click", () => {

    addSubjectRow();

});


addSessionBtn.addEventListener("click", addNewSession);


saveBtn.addEventListener("click", saveExamSubjects);


examSelect.addEventListener("change", loadExamSubjects);


sessionSelect.addEventListener("change", loadExamSubjects);


classSelect.addEventListener("change", async () => {

    await Promise.all([

        loadExamSubjects(),

        updateStudentCount()

    ]);

});


/* =========================================
   INITIALIZE
========================================= */

async function initializePage() {

    clearSubjects();

    await loadSavedSessions();

    await updateStudentCount();

}

initializePage();
