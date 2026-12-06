import { db } from "./firebase.js";

import {
 collection,
 getDocs,
 doc,
 setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


let students = [];
let subjects = [];

const $ = id => document.getElementById(id);

function clean(value){
 return String(value ?? "").trim().toLowerCase();
}

function pick(data, keys){
 for(const key of keys){
  if(data[key] !== undefined && data[key] !== null){
   return data[key];
  }
 }
 return "";
}

function getStudentClass(data){
 return clean(pick(data,["class","Class","className","ClassName"]));
}

function getStudentName(data){
 return pick(data,["name","Name","studentName","StudentName"]);
}

function getRoll(data){
 return pick(data,["roll","Roll","rollNo","RollNo","RollNumber"]);
}

function getAdmission(data){
 return pick(data,["admission","Admission","admissionNo","AdmissionNo","AdmissionNumber"]);
}

function getExamKey(){
 return $("examType").value;
}


// LOAD STUDENTS AND SUBJECTS

$("loadBtn").addEventListener("click",loadData);

async function loadData(){

 const classNo = $("classSelect").value;
 const exam = $("examType").value;
 const session = $("session").value;

 if(!classNo){
  alert("Please Select Class");
  return;
 }

 $("status").innerText="Loading students and subjects...";
 $("loadBtn").disabled=true;

 try{

  // STUDENTS

  const studentSnap = await getDocs(
   collection(db,"students_v2")
  );

  students=[];

  studentSnap.forEach(d=>{

   const data=d.data();

   if(getStudentClass(data)===clean(classNo)){
    students.push({
     id:d.id,
     ...data
    });
   }

  });

  students.sort((a,b)=>
   String(getRoll(a)).localeCompare(
    String(getRoll(b)),
    undefined,
    {numeric:true}
   )
  );


  // EXAM SUBJECTS

  subjects=[];

  const subjectSnap = await getDocs(
   collection(db,"exam_subjects")
  );

  subjectSnap.forEach(d=>{

   const data=d.data();

   const savedExam=pick(data,["Exam","ExamType","examType"]);
   const savedSession=pick(data,["Session","session"]);
   const savedClass=pick(data,["Class","class"]);

   if(
    clean(savedExam)===clean(exam) &&
    clean(savedSession)===clean(session) &&
    clean(savedClass)===clean(classNo)
   ){

    const list=data.Subjects || data.subjects || [];

    list.forEach(item=>{

     if(typeof item==="string"){
      subjects.push({
       name:item,
       fullMarks:100
      });
     }else{
      subjects.push({
       name:item.subject || item.Subject || item.name || item.Name,
       fullMarks:Number(
        item.fullMarks || item.FullMarks || 100
       )
      });
     }

    });

   }

  });


  // FALLBACK: OLD CLASS SUBJECTS

  if(subjects.length===0){

   const oldDoc=await getDocs(
    collection(db,"class_subjects")
   );

   oldDoc.forEach(d=>{

    if(clean(d.id)===clean(classNo)){

     const list=d.data().Subjects || [];

     list.forEach(item=>{
      subjects.push({
       name:typeof item==="string"
        ? item
        : item.subject || item.Subject || item.name,
       fullMarks:100
      });
     });

    }

   });

  }


  if(students.length===0){
   $("status").innerText="No students found in this class.";
   return;
  }

  if(subjects.length===0){
   $("status").innerText="No subjects found. Please check Class Subject Setup.";
   return;
  }

  // LOAD FULL MARKS FROM OLD COLLECTION IF AVAILABLE

  try{

   const marksSnap=await getDocs(
    collection(db,"exam_full_marks")
   );

   marksSnap.forEach(d=>{

    const m=d.data();

    if(
     clean(pick(m,["Exam","ExamType"]))===clean(exam) &&
     clean(m.Class)===clean(classNo)
    ){

     const subjectName=clean(m.Subject);

     const found=subjects.find(s=>clean(s.name)===subjectName);

     if(found){
      found.fullMarks=Number(m.FullMarks || found.fullMarks);
     }

    }

   });

  }catch(error){
   console.warn("Full marks collection could not be read:",error);
  }


  await renderTable();

  $("status").innerText=
   students.length+" Students | "+subjects.length+
   " Subjects Loaded Successfully.";

 }catch(error){

  console.error(error);

  $("status").innerText=
   "Error: "+error.message;

  alert("Loading Error: "+error.message);

 }finally{
  $("loadBtn").disabled=false;
 }

}


// RENDER TABLE

async function renderTable(){

 const head=$("tableHead");
 const body=$("tableBody");

 head.innerHTML="";
 body.innerHTML="";

 const header=document.createElement("tr");

 header.innerHTML=`
 <th>Roll</th>
 <th>Student Name</th>
 `;

 subjects.forEach(s=>{
  header.innerHTML+=`
  <th>${s.name}<br>
  <small>(${s.fullMarks})</small></th>
  `;
 });

 header.innerHTML+=`<th>Total</th><th>%</th><th>Action</th>`;

 head.appendChild(header);


 // EXISTING RESULTS

 const resultSnap=await getDocs(
  collection(db,"exam_results")
 );

 const savedResults={};

 resultSnap.forEach(d=>{

  const data=d.data();

  const id=data.studentId || "";

  if(
   clean(data.examType)===clean(getExamKey()) &&
   clean(data.session)===$("session").value &&
   clean(data.class)===$("classSelect").value
  ){
   savedResults[id]=data;
  }

 });


 students.forEach(student=>{

  const old=savedResults[student.id];
  const oldSubjects=old?.subjects || [];

  const tr=document.createElement("tr");

  tr.dataset.studentId=student.id;

  tr.innerHTML=`
  <td>${getRoll(student)}</td>
  <td class="name">${getStudentName(student)}</td>
  `;

  subjects.forEach(subject=>{

   const previous=oldSubjects.find(
    s=>clean(s.subject)===clean(subject.name)
   );

   const value=previous ? previous.obtained : "";

   const td=document.createElement("td");

   td.innerHTML=`
   <input type="number"
    min="0"
    max="${subject.fullMarks}"
    class="marksInput"
    data-subject="${encodeURIComponent(subject.name)}"
    value="${value}"
    placeholder="Marks">
   `;

   tr.appendChild(td);

  });

  tr.innerHTML+=`
  <td class="totalCell">${old?.total ?? "-"}</td>
  <td class="percentCell">${old?.percentage ?? "-"}</td>
  <td>
  <button type="button" class="green saveOne">SAVE</button>
  </td>
  `;

  body.appendChild(tr);

 });


 // INDIVIDUAL SAVE

 document.querySelectorAll(".saveOne").forEach(btn=>{

  btn.addEventListener("click",async()=>{

   const row=btn.closest("tr");

   btn.disabled=true;

   try{
    await saveStudent(row);
    alert("Student Result Saved Successfully");
   }catch(error){
    alert("Save Error: "+error.message);
   }finally{
    btn.disabled=false;
   }

  });

 });

}


// CALCULATE AND SAVE ONE STUDENT

async function saveStudent(row){

 const studentId=row.dataset.studentId;

 const student=students.find(s=>s.id===studentId);

 if(!student) throw new Error("Student not found");

 let total=0;
 let fullTotal=0;
 let pass=true;

 const subjectData=[];

 subjects.forEach(subject=>{

  const input=row.querySelector(
   `[data-subject="${encodeURIComponent(subject.name)}"]`
  );

  const raw=input.value.trim();

  if(raw===""){
   throw new Error("Please enter marks for every subject.");
  }

  const obtained=Number(raw);
  const fullMarks=Number(subject.fullMarks);

  if(!Number.isFinite(obtained) || obtained<0 || obtained>fullMarks){
   throw new Error("Invalid marks in "+subject.name);
  }

  total+=obtained;
  fullTotal+=fullMarks;

  if(obtained < fullMarks*0.33){
   pass=false;
  }

  subjectData.push({
   subject:subject.name,
   fullMarks,
   obtained
  });

 });

 const percentage=fullTotal
  ? Number((total/fullTotal*100).toFixed(2))
  : 0;

 let grade="F";

 if(percentage>=90) grade="A+";
 else if(percentage>=80) grade="A";
 else if(percentage>=70) grade="B";
 else if(percentage>=60) grade="C";
 else if(percentage>=50) grade="D";

 const exam=$("examType").value;
 const session=$("session").value;
 const classNo=$("classSelect").value;

 // UNIQUE RESULT ID FOR EACH EXAM / SESSION / STUDENT

 const resultId=encodeURIComponent(
  session+"_"+exam+"_"+studentId
 );

 const resultData={

  studentId,

  admission:getAdmission(student),
  name:getStudentName(student),
  father:pick(student,["father","Father","fatherName","FatherName"]),

  class:classNo,
  roll:getRoll(student),

  examType:exam,
  session,

  subjects:subjectData,

  total,
  fullTotal,
  percentage,
  grade,
  result:pass ? "PASS" : "FAIL",

  updatedAt:new Date()

 };

 await setDoc(
  doc(db,"exam_results",resultId),
  resultData
 );

 row.querySelector(".totalCell").innerText=total;
 row.querySelector(".percentCell").innerText=percentage+"%";

}


// SAVE ALL STUDENTS

$("saveAllBtn").addEventListener("click",async()=>{

 const rows=[...document.querySelectorAll("#tableBody tr")];

 if(rows.length===0){
  alert("Please load students first.");
  return;
 }

 if(!confirm("Are you sure you want to save all student results?")){
  return;
 }

 $("saveAllBtn").disabled=true;

 let success=0;
 let failed=0;

 for(const row of rows){

  try{

   await saveStudent(row);
   success++;

  }catch(error){

   failed++;
   console.error(error);

  }

 }

 $("saveAllBtn").disabled=false;

 alert(
  "RESULT SAVING COMPLETED\n\n"+
  "Successfully Saved: "+success+
  "\nFailed: "+failed
 );

 $("status").innerText=
  "Saved: "+success+" | Failed: "+failed;

});


// SEARCH STUDENT

$("searchStudent").addEventListener("input",()=>{

 const value=clean($("searchStudent").value);

 document.querySelectorAll("#tableBody tr").forEach(row=>{

  row.style.display=
   clean(row.innerText).includes(value) ? "" : "none";

 });

});
