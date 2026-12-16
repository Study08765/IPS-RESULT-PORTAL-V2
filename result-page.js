import { db } from "./firebase.js";

import {
    doc,
    getDoc,
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* URL PARAMETERS */

const params = new URLSearchParams(window.location.search);

const roll = params.get("roll");
const selectedClass = params.get("class");
const selectedExam = params.get("exam");

const resultBox = document.getElementById("result");


/* EXAM MAPPING */

const examKeys = {

    "Quarterly Examination":"quarterly",

    "Half Yearly Examination":"half_yearly",

    "Annual Examination":"annual"

};


/* HELPERS */

function clean(value){

    return String(value ?? "")
        .trim()
        .toLowerCase();

}


function normalizeClass(value){

    return String(value ?? "")
        .replace(/^Class\s*/i,"")
        .trim();

}


function escapeHTML(value){

    return String(value ?? "")
        .replace(/&/g,"&amp;")
        .replace(/</g,"&lt;")
        .replace(/>/g,"&gt;")
        .replace(/"/g,"&quot;")
        .replace(/'/g,"&#039;");

}


function getNumber(value){

    const n = Number(value);

    return Number.isFinite(n) ? n : 0;

}


/* ERROR DISPLAY */

function showError(message){

    resultBox.innerHTML = `

        <div class="error-box">

            <h2>⚠️ ${escapeHTML(message)}</h2>

            <p>
                Please check your details and try again.
            </p>

            <button onclick="history.back()">
                ← Back
            </button>

        </div>

    `;

}


/* MAINTENANCE CHECK */

async function checkMaintenance(){

    const ref = doc(
        db,
        "portal_settings",
        "system"
    );

    const snap = await getDoc(ref);

    return (
        snap.exists() &&
        snap.data().maintenance === true
    );

}


/* PUBLISHED EXAMINATION */

async function getPublishedExam(){

    const examKey = examKeys[selectedExam];

    if(!examKey){

        throw new Error("Invalid Examination Selected");

    }

    const ref = doc(
        db,
        "settings",
        "result_"+examKey
    );

    const snap = await getDoc(ref);

    if(!snap.exists()){

        throw new Error("RESULT NOT PUBLISHED");

    }

    const data = snap.data();

    if(data.published !== true){

        throw new Error("RESULT NOT PUBLISHED");

    }

    if(!data.session){

        throw new Error("Academic Session Not Set");

    }

    return data;

}


/* LOAD RESULT FROM CORRECT COLLECTION */

async function loadExamResults(exam,session){

    const collectionName =
        exam === "Quarterly Examination"
        ? "students_v2"
        : "exam_results";

    const snapshot = await getDocs(
        collection(db,collectionName)
    );

    const records = [];

    snapshot.forEach(d=>{

        const data = d.data();

        const savedExam =
            data.ExamType ??
            data.examType ??
            data.exam ??
            data.Exam ??
            data.examTitle ??
            "";

        const savedSession =
            data.Session ??
            data.session ??
            "";

        const savedRoll =
            data.Roll ??
            data.roll ??
            data.rollNo ??
            data.RollNo ??
            d.id;

        const savedClass =
            data.Class ??
            data.class ??
            data.className ??
            data.ClassName ??
            "";

        if(

            clean(savedExam) !== clean(exam) ||

            clean(savedSession) !== clean(session) ||

            clean(savedRoll) !== clean(roll) ||

            normalizeClass(savedClass) !==
            normalizeClass(selectedClass)

        ){

            return;

        }


        /* QUARTERLY RESULT VALIDATION */

        if(
            collectionName === "students_v2" &&
            data.ResultCreated !== true
        ){

            return;

        }


        const subjects =
            data.Subjects ??
            data.subjects ??
            [];


        records.push({

            ...data,

            studentId:d.id,

            roll:String(savedRoll),

            class:savedClass,

            name:
                data.Name ??
                data.name ??
                "",

            father:
                data.Father ??
                data.father ??
                data.fatherName ??
                "",

            subjects:Array.isArray(subjects)
                ? subjects
                : [],

            total:getNumber(
                data.Total ??
                data.total ??
                data.ObtainedTotal ??
                0
            ),

            fullTotal:getNumber(
                data.FullTotal ??
                data.fullTotal ??
                0
            ),

            percentage:getNumber(
                data.Percentage ??
                data.percentage ??
                0
            ),

            grade:
                data.Grade ??
                data.grade ??
                "-",

            result:
                data.Result ??
                data.result ??
                "PASS"

        });

    });

    return records;

}


/* SUBJECT HELPERS */

function getSubjectName(subject){

    if(typeof subject === "string"){

        return subject;

    }

    return (
        subject.subject ??
        subject.Subject ??
        subject.name ??
        subject.Name ??
        "-"
    );

}


function getSubjectObtained(subject){

    return getNumber(
        subject.obtained ??
        subject.Obtained ??
        subject.marks ??
        subject.Marks ??
        0
    );

}


function getSubjectFull(subject){

    return getNumber(
        subject.fullMarks ??
        subject.full ??
        subject.Full ??
        subject.FullMarks ??
        subject.totalMarks ??
        0
    );

}


/* RANK CALCULATION */

function calculateRank(records,student){

    const sorted = [...records].sort((a,b)=>{

        return getNumber(b.percentage) -
               getNumber(a.percentage);

    });

    let previousPercentage = null;

    let currentRank = 0;

    for(let i=0;i<sorted.length;i++){

        const percentage =
            getNumber(sorted[i].percentage);

        if(percentage !== previousPercentage){

            currentRank = i+1;

            previousPercentage = percentage;

        }

        sorted[i].rank = currentRank;

    }

    const found = sorted.find(item=>{

        return (
            clean(item.roll) === clean(student.roll) &&
            normalizeClass(item.class) ===
            normalizeClass(student.class)
        );

    });

    return found ? found.rank : "-";

}


/* DISPLAY RESULT */

function displayResult(student,session,records){

    const subjects = student.subjects || [];

    let total = 0;

    let fullTotal = 0;

    let rows = "";


    subjects.forEach(sub=>{

        const name = getSubjectName(sub);

        const obtained = getSubjectObtained(sub);

        const full = getSubjectFull(sub);

        total += obtained;

        fullTotal += full;

        const failed =
            full > 0 &&
            obtained < full * 0.33;

        rows += `

            <tr>

                <td>

                    ${escapeHTML(name)}

                    ${
                        failed
                        ? "<span style='color:red;font-weight:bold'>(F)</span>"
                        : ""
                    }

                </td>

                <td>${full}</td>

                <td>${obtained}</td>

            </tr>

        `;

    });


    /*
       If subject marks are available,
       calculate total from subjects.
       Otherwise use stored totals.
    */

    if(fullTotal === 0){

        total = student.total;

        fullTotal = student.fullTotal;

    }


    const percentage =
        fullTotal > 0
        ? (total / fullTotal * 100).toFixed(2)
        : student.percentage.toFixed(2);


    const grade = student.grade || "-";

    const resultStatus = student.result || "PASS";

    const rank = calculateRank(records,student);

    const isPass = clean(resultStatus) === "pass";


    const resultMessage = isPass

    ? `

        <div style="
            margin-top:20px;
            padding:14px;
            border-radius:12px;
            text-align:center;
            background:#e8f7ed;
            color:#198754;
            font-weight:600;
        ">

            🎉 <strong>Congratulations on your success!</strong>

            Keep working hard and keep shining.

        </div>

    `

    : `

        <div style="
            margin-top:20px;
            padding:14px;
            border-radius:12px;
            text-align:center;
            background:#fff3f3;
            color:#dc3545;
            font-weight:600;
        ">

            🌟 <strong>Keep Going, Keep Growing!</strong>

            Every result is a new opportunity to improve.

        </div>

    `;


    resultBox.innerHTML = `

        <div class="result-card">

            <div class="result-header">

                <h2>🏫 IPS PUBLIC SCHOOL</h2>

                <h3>AHIRORI HARDOI</h3>

                <h4 style="color:#0b3d91;">
                    ${escapeHTML(selectedExam)}
                </h4>

                <h4 style="color:#666;">
                    RESULT ${escapeHTML(session)}
                </h4>

            </div>


            <div class="info-grid">

                <div class="info-box">

                    <b>🎓 Roll No :</b><br>

                    ${escapeHTML(student.roll)}

                </div>


                <div class="info-box">

                    <b>👨‍🎓 Student :</b><br>

                    ${escapeHTML(student.name)}

                </div>


                <div class="info-box">

                    <b>👨 Father :</b><br>

                    ${escapeHTML(student.father || "-")}

                </div>


                <div class="info-box">

                    <b>🏫 Class :</b><br>

                    ${escapeHTML(student.class)}

                </div>

            </div>


            <hr>


            <table class="resultTable">

                <tr>

                    <th>Subject</th>

                    <th>Full Marks</th>

                    <th>Obtained</th>

                </tr>

                ${rows}

            </table>


            <br>


            <div class="summary">

                <div>

                    <h3>${total}</h3>

                    <p>Total Marks</p>

                </div>


                <div>

                    <h3>${percentage}%</h3>

                    <p>Percentage</p>

                </div>


                <div>

                    <h3>${escapeHTML(grade)}</h3>

                    <p>Grade</p>

                </div>


                <div>

                    <h3>${rank}</h3>

                    <p>Class Rank</p>

                </div>


                <div class="${isPass ? "pass" : "fail"}">

                    <h3>${escapeHTML(resultStatus)}</h3>

                    <p>Result</p>

                </div>

            </div>


            <br>


            <div style="
                text-align:center;
                background:#f8f9fa;
                padding:12px;
                border-radius:10px;
                font-weight:bold;
                color:#555;
            ">

                🏆 Examination :

                ${escapeHTML(selectedExam)}

            </div>


            ${resultMessage}


            <button onclick="window.print()">
                🖨️ Print Result
            </button>


        </div>

    `;

}


/* MAIN RESULT FUNCTION */

async function loadResult(){

    try{

        if(!roll){

            showError("Roll Number Missing");

            return;

        }

        if(!selectedClass){

            showError("Class Missing");

            return;

        }

        if(!selectedExam){

            showError("Examination Not Selected");

            return;

        }


        /* MAINTENANCE */

        if(await checkMaintenance()){

            showError("SITE UNDER MAINTENANCE");

            return;

        }


        /* PUBLISH STATUS */

        const publishedData = await getPublishedExam();

        const session = publishedData.session;


        if(
            params.get("session") &&
            clean(params.get("session")) !== clean(session)
        ){

            showError("Result Session Does Not Match");

            return;

        }


        /* FETCH CORRECT COLLECTION */

        const records = await loadExamResults(
            selectedExam,
            session
        );


        if(records.length === 0){

            showError(
                "इस परीक्षा का रिजल्ट नहीं मिला। Roll Number और Class जाँचें।"
            );

            return;

        }


        const student = records[0];


        if(!student.subjects.length){

            showError("Student Result Data Incomplete");

            return;

        }


        /* DISPLAY */

        displayResult(
            student,
            session,
            records
        );

    }
    catch(error){

        console.error("Result Page Error:",error);

        showError(
            error.message || "Unable to load result"
        );

    }

}


/* START */

loadResult();
