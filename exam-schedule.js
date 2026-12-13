import { db } from "./firebase.js";
import {
    doc,
    getDoc,
    getDocs,
    setDoc,
    collection
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const classSelect = document.getElementById("class");
const sessionSelect = document.getElementById("session");
const examSelect = document.getElementById("exam");
const subjectsContainer = document.getElementById("subjects");
const saveBtn = document.getElementById("saveBtn");

function normalizeClass(value){
    return String(value || "").trim().toLowerCase()
        .replace(/^class\s*/i, "").replace(/\s+/g, " ");
}

function examSlug(value){
    return String(value || "").trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function subjectSlug(value){
    return encodeURIComponent(String(value || "").trim()).replace(/%/g, "_");
}

// Admit Card में भी यही ID formula इस्तेमाल होगा।
function getScheduleId(className, session, examName, subjectName){
    return String(session || "").trim() + "__" + examSlug(examName) +
        "__class-" + normalizeClass(className) +
        "__subject-" + subjectSlug(subjectName);
}

function normalizeLabel(value){
    return String(value || "").trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function getValue(element){
    return element ? String(element.value || "").trim() : "";
}

function getSubjectName(item){
    return typeof item === "string"
        ? item.trim()
        : String(item?.name || "").trim();
}

async function getExamSubjectDocument(className, session, examName){
    const snap = await getDocs(collection(db, "exam_subjects"));

    const wantedExam = normalizeLabel(examName);
    const wantedSession = String(session || "")
        .trim().toLowerCase().replace(/\s+/g, " ");

    const matches = [];

    snap.forEach(item => {
        const data = item.data() || {};

        const docSession = String(data.Session || "")
            .trim().toLowerCase().replace(/\s+/g, " ");

        if(normalizeClass(data.Class) !== normalizeClass(className)) return;
        if(docSession !== wantedSession) return;

        if(normalizeLabel(data.Exam) === wantedExam){
            matches.push(data);
        }
    });

    if(matches.length === 1) return matches[0];

    if(matches.length > 1){
        throw new Error(
            "इस कक्षा, सत्र और परीक्षा के लिए एक से अधिक Subject Setup रिकॉर्ड मिले हैं।"
        );
    }

    // पुराने Subject Setup के लिए fallback
    const legacyIds = [
        String(className),
        normalizeClass(className)
    ];

    for(const id of [...new Set(legacyIds)]){
        const legacy = await getDoc(
            doc(db, "class_subjects", id)
        );

        if(legacy.exists()){
            return legacy.data() || {};
        }
    }

    return null;
}

async function getSubjects(){
    const className = getValue(classSelect);
    const session = getValue(sessionSelect);
    const examName = getValue(examSelect);

    if(!className || !session || !examName) return [];

    const data = await getExamSubjectDocument(
        className,
        session,
        examName
    );

    const raw = Array.isArray(data?.Subjects)
        ? data.Subjects
        : [];

    return raw.map(getSubjectName).filter(Boolean);
}

async function loadSubjects(){
    subjectsContainer.innerHTML = "";

    const className = getValue(classSelect);
    const session = getValue(sessionSelect);
    const examName = getValue(examSelect);

    if(!className || !session || !examName){
        subjectsContainer.innerHTML =
            '<p class="schedule-message">कक्षा, सत्र और परीक्षा चुनें</p>';
        return;
    }

    try{
        const subjectNames = await getSubjects();

        if(!subjectNames.length){
            subjectsContainer.innerHTML =
                '<p class="schedule-message">इस परीक्षा के लिए Subjects नहीं मिले. पहले Subject Setup में विषय जोड़ें.</p>';
            return;
        }

        for(const subjectName of subjectNames){

            const id = getScheduleId(
                className,
                session,
                examName,
                subjectName
            );

            const snap = await getDoc(
                doc(db, "exam_schedule", id)
            );

            const saved = snap.exists()
                ? snap.data()
                : {};

            const row = document.createElement("div");

            row.className = "exam-subject-row";
            row.dataset.subject = subjectName;

            row.innerHTML = `
                <div class="exam-subject-name"></div>

                <label>
                    Date
                    <input type="date" class="schedule-date">
                </label>

                <label>
                    Start Time
                    <input type="time" class="schedule-start">
                </label>

                <label>
                    End Time
                    <input type="time" class="schedule-end">
                </label>
            `;

            row.querySelector(".exam-subject-name").textContent =
                subjectName;

            row.querySelector(".schedule-date").value =
                saved.Date || "";

            row.querySelector(".schedule-start").value =
                saved.StartTime || "";

            row.querySelector(".schedule-end").value =
                saved.EndTime || "";

            subjectsContainer.appendChild(row);
        }

    }catch(error){

        console.error("Subjects/Schedule load error:", error);

        subjectsContainer.innerHTML =
            `<p class="schedule-message">${String(error.message || error)}</p>`;
    }
}

async function saveSchedule(){

    const className = getValue(classSelect);
    const session = getValue(sessionSelect);
    const examName = getValue(examSelect);

    if(!className || !session || !examName){
        alert("कृपया Class, Session और Exam चुनें.");
        return;
    }

    const rows = [
        ...subjectsContainer.querySelectorAll(".exam-subject-row")
    ];

    if(!rows.length){
        alert("पहले परीक्षा के Subjects लोड करें.");
        return;
    }

    saveBtn.disabled = true;

    const oldText = saveBtn.textContent;
    saveBtn.textContent = "Saving...";

    try{

        for(const row of rows){

            const subjectName = row.dataset.subject;

            const DateValue =
                row.querySelector(".schedule-date").value || "";

            const StartTime =
                row.querySelector(".schedule-start").value || "";

            const EndTime =
                row.querySelector(".schedule-end").value || "";

            const id = getScheduleId(
                className,
                session,
                examName,
                subjectName
            );

            await setDoc(
                doc(db, "exam_schedule", id),
                {
                    Class: className,
                    Session: session,
                    Exam: examName,
                    Subject: subjectName,
                    Date: DateValue,
                    StartTime,
                    EndTime,
                    UpdatedAt: new Date().toISOString()
                },
                { merge: true }
            );
        }

        alert("Exam Schedule सफलतापूर्वक Save हो गया.");

    }catch(error){

        console.error("Schedule save error:", error);

        alert(
            "Schedule Save नहीं हो सका:\n" +
            (error.message || error)
        );

    }finally{

        saveBtn.disabled = false;
        saveBtn.textContent = oldText || "Save Schedule";
    }
}

[classSelect, sessionSelect, examSelect].forEach(element => {

    if(element){
        element.addEventListener("change", loadSubjects);
    }

});

if(saveBtn){
    saveBtn.addEventListener("click", saveSchedule);
}

loadSubjects();
