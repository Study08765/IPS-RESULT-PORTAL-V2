import { db } from "./firebase.js";

import {
 collection,
 getDocs,
 doc,
 setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let students = [];
let subjects = [];
let savedResults = {};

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

function classNumber(value){
 const match = String(value ?? "").match(/\d+/);
 return match ? match[0] : clean(value);
}

function getStudentClass(data){
 return classNumber(pick(data,[
  "Class","class","className","ClassName"
 ]));
}

function getStudentName(data){
 return pick(data,["Name","name","studentName","StudentName"]);
}

function getRoll(data){
 return pick(data,["Roll","roll","rollNo","RollNo","RollNumber"]);
}

function getAdmission(data){
 return pick(data,[
  "Admission","admission","AdmissionNo","admissionNo",
  "AdmissionNumber","admissionNumber"
 ]);
}

function normalizeSubject(value){
 return clean(value).replace(/\s+/g," ");
}

function getLegacySubjects(student){
 if(
  clean(student.ExamType) === clean($("examType").value) &&
  clean(student.Session) === clean($("session").value) &&
  Array.isArray(student.Subjects)
 ){
  return student.Subjects;
 }
 return [];
}


// LOAD DATA

$("loadBtn").addEventListener("click",loadData);

async function loadData(){

 const classNo=$("classSelect").value;
 const exam=$("examType").value;
 const session=$("session").value;

 if(!classNo){
  alert("Please Select Class");
  return;
 }

 $("loadBtn").disabled=true;
 $("status").innerText="Loading students and subjects...";

 try{

  // STUDENTS

  const studentSnap=await getDocs(
   collection(db,"students_v2")
  );

  students=[];

  studentSnap.forEach(d=>{

   const data=d.data();

   if(getStudentClass(data)===classNumber(classNo)){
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

  if(students.length===0){
   $("status").innerText="No students found in this class.";
   return;
  }


  // EXAM SUBJECTS

  subjects=[];

  const subjectSnap=await getDocs(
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
    classNumber(savedClass)===classNumber(classNo)
   ){

    const list=data.Subjects || data.subjects || [];

    list.forEach(item=>{

     if(typeof item==="string"){
      subjects.push({
       name:item,
       fullMarks:""
      });
     }else{
      subjects.push({
       name:item.subject || item.Subject || item.name || item.Name,
       fullMarks:Number(
        item.full || item.Full ||
        item.fullMarks || item.FullMarks || 0
       )
      });
     }

    });

   }

  });


  // FALLBACK: CLASS SUBJECTS

  if(subjects.length===0){

   const oldSnap=await getDocs(
    collection(db,"class_subjects")
   );

   oldSnap.forEach(d=>{

    if(classNumber(d.id)===classNumber(classNo)){

     const list=d.data().Subjects || [];

     list.forEach(item=>{

      const name=typeof item==="string"
       ? item
       : item.subject || item.Subject || item.name || item.Name;

      if(name){
       subjects.push({
        name,
        fullMarks:typeof item==="object"
         ? Number(item.full || item.Full || item.fullMarks || item.FullMarks || 0)
         : 0
       });
      }

     });

    }

   });

  }


  if(subjects.length===0){
   $("status").innerText="No subjects found. Check Class Subject Setup.";
   return;
  }


  // LOAD FULL MARKS

  try{

   const marksSnap=await getDocs(
    collection(db,"exam_full_marks")
   );

   marksSnap.forEach(d=>{

    const m=d.data();

    if(
     clean(pick(m,["Exam","ExamType"]))===clean(exam) &&
     classNumber(m.Class)===classNumber(classNo)
    ){

     const found=subjects.find(
      s=>normalizeSubject(s.name)===normalizeSubject(m.Subject)
     );

     if(found && Number(m.FullMarks)>0){
      found.fullMarks=Number(m.FullMarks);
     }

    }

   });

  }catch(error){
   console.warn("Full marks could not be loaded:",error);
  }


  // OLD FULL MARKS FROM STUDENT RECORDS

  students.forEach(student=>{

   const legacy=getLegacySubjects(student);

   legacy.forEach(old=>{

    const name=old.name || old.Name || old.Subject || old.subject;

    const found=subjects.find(
     s=>normalizeSubject(s.name)===normalizeSubject(name)
    );

    const full=Number(
     old.full ?? old.FullMarks ?? old.fullMarks ?? 0
    );

    if(found && full>0 && !found.fullMarks){
     found.fullMarks=full;
    }

   });

  });


  // LOAD EXISTING NEW RESULTS

  const resultSnap=await getDocs(
   collection(db,"exam_results")
  );

  savedResults={};

  resultSnap.forEach(d=>{

   const data=d.data();

   if(
    clean(data.examType)===clean(exam) &&
    clean(data.session)===clean(session) &&
    classNumber(data.class)===classNumber(classNo)
   ){
    savedResults[data.studentId]=data;
   }

  });

  renderTable();

  $("status").innerText=
   students.length+" Students | "+
   subjects.length+" Subjects Loaded Successfully.";

 }catch(error){

  console.error(error);
  $("status").innerText="Error: "+error.message;
  alert("Loading Error: "+error.message);

 }finally{
  $("loadBtn").disabled=false;
 }

}


// RENDER TABLE

function renderTable(){

 const head=$("tableHead");
 const body=$("tableBody");

 head.innerHTML="";
 body.innerHTML="";

 const header=document.createElement("tr");

 header.innerHTML="<th>Roll</th><th>Student Name</th>";

 subjects.forEach(s=>{
  header.innerHTML+=`
   <th>${s.name}<br>
   <small>(${s.fullMarks || "Not Set"})</small></th>
  `;
 });

 header.innerHTML+="<th>Total</th><th>%</th><th>Action</th>";

 head.appendChild(header);


 students.forEach(student=>{

  const old=savedResults[student.id];

  // पुराने रिजल्ट से प्राप्तांक पढ़ें
  const legacy=getLegacySubjects(student);

  const oldSubjects=
   old?.subjects ||
   legacy;

  const tr=document.createElement("tr");

  tr.dataset.studentId=student.id;

  tr.innerHTML=`
   <td>${getRoll(student)}</td>
   <td class="name">${getStudentName(student)}</td>
  `;

  let oldTotal=0;
  let oldFullTotal=0;
  let complete=true;

  subjects.forEach(subject=>{

   const previous=oldSubjects.find(s=>
    normalizeSubject(
     s.subject || s.name || s.Name || s.Subject
    )===normalizeSubject(subject.name)
   );

   const value=previous
    ? previous.obtained ?? previous.ObtainedMarks ?? ""
    : "";

   const full=Number(
    subject.fullMarks ||
    previous?.full ||
    previous?.fullMarks ||
    previous?.FullMarks ||
    0
   );

   if(value!=="" && full>0){
    oldTotal+=Number(value);
    oldFullTotal+=full;
   }else{
    complete=false;
   }

   const td=document.createElement("td");

   td.innerHTML=`
    <input type="number"
     min="0"
     ${full>0 ? `max="${full}"` : ""}
     class="marksInput"
     data-subject="${encodeURIComponent(subject.name)}"
     value="${value}"
     placeholder="Marks">
   `;

   tr.appendChild(td);

  });

  const total=old?.total ?? (complete ? oldTotal : "-");

  const percentage=old?.percentage ??
   (complete && oldFullTotal
    ? (oldTotal/oldFullTotal*100).toFixed(2)
    : "-");

  tr.innerHTML+=`
   <td class="totalCell">${total}</td>
   <td class="percentCell">${percentage}</td>
   <td>
    <button type="button" class="green saveOne">SAVE</button>
   </td>
  `;

  body.appendChild(tr);

 });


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


// SAVE ONE STUDENT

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
  const fullMarks=Number(subject.fullMarks);

  if(raw===""){
   throw new Error("Enter marks for "+subject.name);
  }

  if(fullMarks<=0){
   throw new Error("Full Marks not configured for "+subject.name);
  }

  const obtained=Number(raw);

  if(!Number.isFinite(obtained) || obtained<0 || obtained>fullMarks){
   throw new Error("Invalid marks in "+subject.name);
  }

  total+=obtained;
  fullTotal+=fullMarks;

  if(obtained<fullMarks*0.33){
   pass=false;
  }

  subjectData.push({
   subject:subject.name,
   fullMarks,
   obtained
  });

 });

 const percentage=Number((total/fullTotal*100).toFixed(2));

 let grade="F";

 if(percentage>=90) grade="A+";
 else if(percentage>=80) grade="A";
 else if(percentage>=70) grade="B";
 else if(percentage>=60) grade="C";
 else if(percentage>=50) grade="D";

 const exam=$("examType").value;
 const session=$("session").value;
 const classNo=$("classSelect").value;

 const resultId=encodeURIComponent(
  session+"_"+exam+"_"+studentId
 );

 const resultData={

  studentId,
  admission:getAdmission(student),
  name:getStudentName(student),

  father:pick(student,["Father","father","FatherName","fatherName"]),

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

 savedResults[studentId]=resultData;

}


// SAVE ALL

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


// SEARCH

$("searchStudent").addEventListener("input",()=>{

 const value=clean($("searchStudent").value);

 document.querySelectorAll("#tableBody tr").forEach(row=>{
  row.style.display=
   clean(row.innerText).includes(value) ? "" : "none";
 });

});
