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

let setupRecords = [];


function normalizeClass(value){
    return String(value || "").trim().toLowerCase()
        .replace(/^class\s*/i, "").replace(/\s+/g, " ");
}


function examSlug(value){
    return String(value || "").trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}


function subjectSlug(value){
    return encodeURIComponent(String(value || "").trim())
        .replace(/%/g, "_");
}


function getScheduleId(className, session, examName, subjectName){

    return String(session || "").trim() +
        "__" + examSlug(examName) +
        "__class-" + normalizeClass(className) +
        "__subject-" + subjectSlug(subjectName);
}


function normalizeLabel(value){
    return String(value || "").trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ").trim();
}


function getValue(element){
    return element ? String(element.value || "").trim() : "";
}


function getSubjectName(item){
    return typeof item === "string"
        ? item.trim()
        : String(item?.name || "").trim();
}


// ==========================================
// LOAD SESSION AND EXAM FROM FIRESTORE
// ==========================================

async function loadSetupOptions(){

    try{

        const snap = await getDocs(
            collection(db, "exam_subjects")
        );

        setupRecords = [];

        snap.forEach(item => {

            const data = item.data() || {};

            if(data.Session && data.Exam && data.Class){

                setupRecords.push(data);

            }

        });


        // SESSION LIST
        const oldSession = getValue(sessionSelect);

        const sessions = [
            ...new Set(
                setupRecords.map(item =>
                    String(item.Session).trim()
                )
            )
        ].sort();


        sessionSelect.innerHTML =
            '<option value="">Select Session</option>';

        sessions.forEach(session => {

            const option = document.createElement("option");

            option.value = session;
            option.textContent = session;

            sessionSelect.appendChild(option);

        });


        if(sessions.includes(oldSession)){
            sessionSelect.value = oldSession;
        }


        // EXAM LIST
        await populateExams();


    }catch(error){

        console.error("Session/Exam Load Error:", error);

        sessionSelect.innerHTML =
            '<option value="">Session Load Error</option>';

        examSelect.innerHTML =
            '<option value="">Exam Load Error</option>';

    }

}


// ==========================================
// POPULATE EXAM DROPDOWN
// ==========================================

async function populateExams(){

    const session = getValue(sessionSelect);
    const className = getValue(classSelect);

    const oldExam = getValue(examSelect);

    examSelect.innerHTML =
        '<option value="">Select Exam</option>';


    if(!session){
        return;
    }


    let records = setupRecords.filter(item => {

        const sameSession =
            String(item.Session).trim().toLowerCase() ===
            session.trim().toLowerCase();

        const sameClass = !className ||
            normalizeClass(item.Class) ===
            normalizeClass(className);

        return sameSession && sameClass;

    });


    const exams = [
        ...new Map(
            records.map(item => [
                normalizeLabel(item.Exam),
                String(item.Exam).trim()
            ])
        ).values()
    ];


    exams.sort();


    exams.forEach(exam => {

        const option = document.createElement("option");

        option.value = exam;
        option.textContent = exam;

        examSelect.appendChild(option);

    });


    if(exams.includes(oldExam)){
        examSelect.value = oldExam;
    }

}


// ==========================================
// GET SUBJECT SETUP
// ==========================================

async function getExamSubjectDocument(className, session, examName){

    const wantedExam = normalizeLabel(examName);

    const wantedSession = String(session || "")
        .trim().toLowerCase().replace(/\s+/g, " ");


    const matches = setupRecords.filter(data => {

        const docSession = String(data.Session || "")
            .trim().toLowerCase().replace(/\s+/g, " ");

        if(normalizeClass(data.Class) !== normalizeClass(className)){
            return false;
        }

        if(docSession !== wantedSession){
            return false;
        }

        return normalizeLabel(data.Exam) === wantedExam;

    });


    if(matches.length === 1){
        return matches[0];
    }


    if(matches.length > 1){

        throw new Error(
            "इस कक्षा, सत्र और परीक्षा के लिए एक से अधिक Subject Setup रिकॉर्ड मिले हैं।"
        );

    }


    // OLD SUBJECT SETUP FALLBACK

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


// ==========================================
// GET SUBJECTS
// ==========================================

async function getSubjects(){

    const className = getValue(classSelect);
    const session = getValue(sessionSelect);
    const examName = getValue(examSelect);


    if(!className || !session || !examName){
        return [];
    }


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


// ==========================================
// LOAD SUBJECTS AND SAVED SCHEDULE
// ==========================================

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


// ==========================================
// SAVE EXAM SCHEDULE
// ==========================================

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


// ==========================================
// DROPDOWN EVENTS
// ==========================================

if(classSelect){

    classSelect.addEventListener("change", async () => {

        await populateExams();

        await loadSubjects();

    });

}


if(sessionSelect){

    sessionSelect.addEventListener("change", async () => {

        await populateExams();

        await loadSubjects();

    });

}


if(examSelect){

    examSelect.addEventListener("change", loadSubjects);

}


if(saveBtn){

    saveBtn.addEventListener("click", saveSchedule);

}


// ==========================================
// INITIAL LOAD
// ==========================================

async function initialize(){

    await loadSetupOptions();

    await loadSubjects();

}


initialize();
