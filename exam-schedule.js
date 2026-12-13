import { db } from "./firebase.js";

import {
doc,
getDoc,
getDocs,
setDoc,
collection
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const classBox = document.getElementById("class");
const sessionBox = document.getElementById("session");
const examBox = document.getElementById("exam");
const subjects = document.getElementById("subjects");
const saveBtn = document.getElementById("saveBtn");

let subjectDocuments = [];
let currentSubjects = [];

// =====================================================
// CLASS CHANGE
// =====================================================

classBox.onchange = async () => {

subjects.innerHTML = "";
sessionBox.innerHTML = '<option value="">Select Session</option>';
examBox.innerHTML = '<option value="">Select Exam</option>';

subjectDocuments = [];
currentSubjects = [];

const className = classBox.value;

if (!className) return;

subjects.innerHTML = `<div class="message">Loading Subjects...</div>`;

try {

    const snapshot = await getDocs(
        collection(db, "exam_subjects")
    );

    snapshot.forEach(item => {

        const data = item.data();

        if (
            String(data.Class) === String(className) &&
            data.Session &&
            data.Exam
        ) {

            subjectDocuments.push(data);

        }

    });


    // -------------------------------------------------
    // FALLBACK: OLD CLASS SUBJECTS
    // -------------------------------------------------

    if (subjectDocuments.length === 0) {

        const oldSnap = await getDoc(
            doc(db, "class_subjects", className)
        );

        if (oldSnap.exists()) {

            const oldData = oldSnap.data();

            const oldSubjects = Array.isArray(oldData.Subjects)
                ? oldData.Subjects
                : [];

            if (oldSubjects.length > 0) {

                subjectDocuments.push({

                    Class: className,
                    Session: "2026-27",
                    Exam: "General",
                    Subjects: oldSubjects.map(item => {

                        return typeof item === "string"
                            ? { name: item }
                            : item;

                    })

                });

            }

        }

    }


    if (subjectDocuments.length === 0) {

        subjects.innerHTML = `
            <div class="message">
                ⚠️ इस Class के लिए कोई Subject नहीं मिला।
                पहले Subject Setup में Subjects Save करें।
            </div>
        `;

        return;

    }


    const sessions = [
        ...new Set(
            subjectDocuments.map(item => item.Session)
        )
    ];


    sessions.sort();


    sessions.forEach(session => {

        sessionBox.innerHTML += `
            <option value="${escapeHTML(session)}">
                ${escapeHTML(session)}
            </option>
        `;

    });


    // यदि केवल एक Session है तो उसे चुन लें

    if (sessions.length === 1) {

        sessionBox.value = sessions[0];

        loadExams();

    }

}
catch (error) {

    console.error(error);

    subjects.innerHTML = `
        <div class="message">
            Subjects Load नहीं हुए: ${escapeHTML(error.message)}
        </div>
    `;

}

};

// =====================================================
// SESSION CHANGE
// =====================================================

sessionBox.onchange = () => {

loadExams();

};

// =====================================================
// LOAD EXAMS
// =====================================================

function loadExams() {

examBox.innerHTML = '<option value="">Select Exam</option>';

subjects.innerHTML = "";

const session = sessionBox.value;

if (!session) return;

const exams = [
    ...new Set(
        subjectDocuments
            .filter(item => item.Session === session)
            .map(item => item.Exam)
    )
];


exams.forEach(exam => {

    examBox.innerHTML += `
        <option value="${escapeHTML(exam)}">
            ${escapeHTML(exam)}
        </option>
    `;

});


if (exams.length === 1) {

    examBox.value = exams[0];

    loadSubjects();

}

}

// =====================================================
// EXAM CHANGE
// =====================================================

examBox.onchange = () => {

loadSubjects();

};

// =====================================================
// LOAD SUBJECTS
// =====================================================

async function loadSubjects() {

const className = classBox.value;
const session = sessionBox.value;
const exam = examBox.value;

subjects.innerHTML = "";
currentSubjects = [];

if (!className || !session || !exam) return;


try {

    const subjectData = subjectDocuments.find(item => {

        return (
            String(item.Class) === String(className) &&
            item.Session === session &&
            item.Exam === exam
        );

    });


    if (!subjectData || !Array.isArray(subjectData.Subjects)) {

        subjects.innerHTML = `
            <div class="message">
                ⚠️ इस Exam के Subjects नहीं मिले।
            </div>
        `;

        return;

    }


    currentSubjects = subjectData.Subjects

        .map(item => {

            return typeof item === "string"
                ? item
                : item.name;

        })

        .filter(Boolean);


    if (currentSubjects.length === 0) {

        subjects.innerHTML = `
            <div class="message">
                ⚠️ कोई Subject उपलब्ध नहीं है।
            </div>
        `;

        return;

    }


    for (const subjectName of currentSubjects) {

        const scheduleSnap = await getDoc(

            doc(
                db,
                "exam_schedule",
                className + "_" + subjectName
            )

        );


        let date = "";
        let startTime = "";
        let endTime = "";


        if (scheduleSnap.exists()) {

            const schedule = scheduleSnap.data();

            date = schedule.Date || "";
            startTime = schedule.StartTime || "";
            endTime = schedule.EndTime || "";

        }


        subjects.innerHTML += `

            <div
                class="row"
                data-subject="${escapeHTML(subjectName)}"
            >

                <h3>
                    ${escapeHTML(subjectName)}
                </h3>

                <label>Exam Date</label>

                <input
                    type="date"
                    class="date"
                    value="${escapeHTML(date)}"
                >

                <label>Start Time</label>

                <input
                    type="time"
                    class="startTime"
                    value="${escapeHTML(startTime)}"
                >

                <label>End Time</label>

                <input
                    type="time"
                    class="endTime"
                    value="${escapeHTML(endTime)}"
                >

            </div>

        `;

    }

}
catch (error) {

    console.error(error);

    alert(
        "Subjects load नहीं हो सके:\n" +
        error.message
    );

}

}

// =====================================================
// SAVE EXAM SCHEDULE
// =====================================================

saveBtn.onclick = async () => {

const className = classBox.value;
const session = sessionBox.value;
const exam = examBox.value;


if (!className || !session || !exam) {

    alert("कृपया Class, Session और Exam चुनें।");

    return;

}


const rows = document.querySelectorAll(
    ".row[data-subject]"
);


if (rows.length === 0) {

    alert("इस Exam के लिए कोई Subject नहीं मिला।");

    return;

}


try {

    saveBtn.disabled = true;
    saveBtn.innerText = "Saving...";


    for (const row of rows) {

        const subjectName = row.dataset.subject;

        const date = row.querySelector(".date").value;
        const startTime = row.querySelector(".startTime").value;
        const endTime = row.querySelector(".endTime").value;


        await setDoc(

            doc(
                db,
                "exam_schedule",
                className + "_" + subjectName
            ),

            {

                Class: className,
                Subject: subjectName,

                Date: date,
                StartTime: startTime,
                EndTime: endTime

            },

            { merge: true }

        );

    }


    alert("✅ Exam Schedule Saved Successfully");


}
catch (error) {

    console.error(error);

    alert(
        "❌ Schedule Save नहीं हुआ:\n" +
        error.message
    );

}
finally {

    saveBtn.disabled = false;
    saveBtn.innerText = "💾 Save Schedule";

}

};

// =====================================================
// HTML ESCAPE
// =====================================================

function escapeHTML(value) {

return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

}
