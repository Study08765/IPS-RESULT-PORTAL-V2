import { db } from "./firebase.js";

import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  collection
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const examSelect = document.getElementById("examSelect");
const sessionSelect = document.getElementById("sessionSelect");
const addSessionBtn = document.getElementById("addSessionBtn");
const classSelect = document.getElementById("classSelect");
const subjectsDiv = document.getElementById("subjects");
const addSubjectBtn = document.getElementById("addSubject");
const saveBtn = document.getElementById("saveBtn");
const statusBox = document.getElementById("status");
const studentCount = document.getElementById("studentCount");

// Class का नाम एक समान करना
function normalizeClass(value) {
  const match = String(value || "").match(/\d+/);
  return match ? `Class ${match[0]}` : String(value || "").trim();
}

// Subject का नाम सामान्य करना
function normalizeSubject(value) {
  let subject = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (subject === "math" || subject === "maths") {
    return "mathematics";
  }

  if (subject === "sst" || subject === "social sciences") {
    return "social science";
  }

  if (subject === "gk") {
    return "general knowledge";
  }

  return subject;
}

// HTML सुरक्षा
function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Firestore Document ID
function examDocumentId(session, exam, classNumber) {
  const examKey = String(exam)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${session}__${examKey}__class-${classNumber}`;
}

// Status दिखाना
function showStatus(message, isError = false) {
  statusBox.style.display = "block";
  statusBox.textContent = message;

  statusBox.style.background = isError
    ? "#fff1f0"
    : "#edf5ff";

  statusBox.style.color = isError
    ? "#b42318"
    : "#0b3d91";
}

// नया Subject Row जोड़ना
function addSubjectRow(subjectName = "", fullMarks = "") {
  const row = document.createElement("div");

  row.className = "subjectRow";

  row.innerHTML = `
    <input
      type="text"
      class="subjectName"
      placeholder="Subject Name"
      value="${escapeHTML(subjectName)}"
      aria-label="Subject name"
    >

    <input
      type="number"
      class="subjectFull"
      placeholder="Full Marks"
      min="1"
      step="1"
      value="${escapeHTML(fullMarks)}"
      aria-label="Full marks"
    >

    <button
      type="button"
      class="deleteBtn"
      aria-label="Remove subject"
    >×</button>
  `;

  row.querySelector(".deleteBtn").addEventListener("click", () => {
    row.remove();
  });

  subjectsDiv.appendChild(row);
}

// सभी Subjects हटाना
function clearSubjects() {
  subjectsDiv.innerHTML = "";
  addSubjectRow();
}

// Class मिलान करना
function isSameClass(studentClass, selectedClass) {
  return (
    normalizeClass(studentClass).toLowerCase() ===
    normalizeClass(selectedClass).toLowerCase()
  );
}

// कक्षा के विद्यार्थियों की संख्या
async function updateStudentCount() {
  const classNumber = classSelect.value;

  if (!classNumber) {
    studentCount.textContent = "Select a class";
    return;
  }

  studentCount.textContent = "Loading student count...";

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

  } catch (error) {
    console.error("Student count error:", error);

    studentCount.textContent =
      "Student count उपलब्ध नहीं है";
  }
}

// परीक्षा के Subjects लोड करना
async function loadExamSubjects() {
  const exam = examSelect.value;
  const session = sessionSelect.value;
  const classNumber = classSelect.value;

  subjectsDiv.innerHTML = "";

  if (!exam || !session || !classNumber) {
    addSubjectRow();
    return;
  }

  try {
    const id = examDocumentId(
      session,
      exam,
      classNumber
    );

    const snap = await getDoc(
      doc(db, "exam_subjects", id)
    );

    if (snap.exists()) {
      const saved = snap.data();

      const rows = Array.isArray(saved.Subjects)
        ? saved.Subjects
        : [];

      rows.forEach(item => {
        addSubjectRow(
          item.name || item.Name || "",
          item.full ?? item.FullMarks ?? ""
        );
      });
    }

    if (!subjectsDiv.children.length) {
      addSubjectRow();
    }

  } catch (error) {
    console.error("Exam subjects load error:", error);

    addSubjectRow();

    showStatus(
      "विषय लोड नहीं हो सके: " + error.message,
      true
    );
  }
}

// नया Session जोड़ना
async function addNewSession() {
  const entered = prompt(
    "नया Session लिखें (उदाहरण: 2031-32)"
  );

  if (entered === null) return;

  const value = entered.trim();

  if (!/^\d{4}-\d{2}$/.test(value)) {
    alert(
      "Session इस प्रारूप में लिखें: 2031-32"
    );
    return;
  }

  const exists = [...sessionSelect.options].some(
    option => option.value === value
  );

  if (exists) {
    sessionSelect.value = value;
    await loadExamSubjects();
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

  } catch (error) {
    console.error("Session save error:", error);

    alert(
      "नया Session सुरक्षित नहीं हो सका: " +
      error.message
    );

    return;
  }

  const option = document.createElement("option");

  option.value = value;
  option.textContent = value;

  sessionSelect.appendChild(option);
  sessionSelect.value = value;

  await loadExamSubjects();
}

// परीक्षा के Subjects और Full Marks सेव करना
async function saveExamSubjects() {
  const exam = examSelect.value;
  const session = sessionSelect.value;
  const classNumber = classSelect.value;

  if (!exam) {
    return alert("कृपया Examination चुनें।");
  }

  if (!session) {
    return alert("कृपया Session चुनें।");
  }

  if (!classNumber) {
    return alert("कृपया Class चुनें।");
  }

  const subjects = [];
  const seen = new Set();

  const rows = [
    ...subjectsDiv.querySelectorAll(".subjectRow")
  ];

  for (let index = 0; index < rows.length; index++) {

    const name = rows[index]
      .querySelector(".subjectName")
      .value.trim();

    const fullRaw = rows[index]
      .querySelector(".subjectFull")
      .value.trim();

    if (!name && !fullRaw) continue;

    if (!name || !fullRaw) {
      return alert(
        `Subject ${index + 1}: विषय का नाम और Full Marks दोनों भरें।`
      );
    }

    const full = Number(fullRaw);

    if (!Number.isFinite(full) || full <= 0) {
      return alert(
        `Subject ${index + 1}: Full Marks शून्य से अधिक संख्या होनी चाहिए।`
      );
    }

    const key = normalizeSubject(name);

    if (seen.has(key)) {
      return alert(
        `एक ही विषय दो बार दिया गया है: ${name}`
      );
    }

    seen.add(key);

    subjects.push({
      name: name,
      full: full
    });
  }

  if (!subjects.length) {
    return alert(
      "कम से कम एक विषय और उसका Full Marks भरें।"
    );
  }

  const id = examDocumentId(
    session,
    exam,
    classNumber
  );

  saveBtn.disabled = true;
  addSubjectBtn.disabled = true;

  showStatus(
    "Saving exam subjects and full marks..."
  );

  try {
    const ref = doc(db, "exam_subjects", id);

    const existing = await getDoc(ref);

    if (existing.exists()) {

      const proceed = confirm(
        `${exam} | ${session} | Class ${classNumber} की सेटिंग पहले से मौजूद है। क्या आप इसे नए विषयों/पूर्णांकों से बदलना चाहते हैं?`
      );

      if (!proceed) {
        showStatus("कोई बदलाव नहीं किया गया।");
        return;
      }
    }

    await setDoc(ref, {
      Session: session,
      Exam: exam,
      Class: String(classNumber),
      Subjects: subjects,
      UpdatedAt: new Date().toISOString()
    });

    showStatus(
      `✅ ${exam} ${session} — Class ${classNumber} के ${subjects.length} विषय और पूर्णांक सुरक्षित हो गए। विद्यार्थियों के पुराने रिकॉर्ड में कोई बदलाव नहीं किया गया।`
    );

  } catch (error) {
    console.error(
      "Save exam subjects error:",
      error
    );

    showStatus(
      "सेव नहीं हो सका: " + error.message,
      true
    );

    alert("Error:\n" + error.message);

  } finally {
    saveBtn.disabled = false;
    addSubjectBtn.disabled = false;
  }
}

// Buttons और Events
addSubjectBtn.addEventListener("click", () => {
  addSubjectRow();
});

addSessionBtn.addEventListener("click", addNewSession);

saveBtn.addEventListener("click", saveExamSubjects);

examSelect.addEventListener(
  "change",
  loadExamSubjects
);

sessionSelect.addEventListener(
  "change",
  loadExamSubjects
);

classSelect.addEventListener("change", async () => {
  await Promise.all([
    loadExamSubjects(),
    updateStudentCount()
  ]);
});

// Firestore से पहले से सेव Sessions लोड करना
async function loadSavedSessions() {
  try {
    const snapshot = await getDocs(
      collection(db, "exam_sessions")
    );

    const known = new Set(
      [...sessionSelect.options].map(
        option => option.value
      )
    );

    const sessions = [];

    snapshot.forEach(item => {
      const value = item.data().Session || item.id;

      if (
        /^\d{4}-\d{2}$/.test(String(value)) &&
        !known.has(String(value))
      ) {
        sessions.push(String(value));
      }
    });

    sessions.sort();

    sessions.forEach(value => {
      const option = document.createElement("option");

      option.value = value;
      option.textContent = value;

      sessionSelect.appendChild(option);
    });

  } catch (error) {
    console.error(
      "Saved sessions load error:",
      error
    );

    showStatus(
      "पहले से सेव Session लोड नहीं हो सके: " +
      error.message,
      true
    );
  }
}

// पेज शुरू होने पर
clearSubjects();
loadSavedSessions();
