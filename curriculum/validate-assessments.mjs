#!/usr/bin/env node
import fs from "node:fs";

const libraryPath=process.argv[2]||"curriculum/assessment-library.json";
const topicsPath=process.argv[3]||"curriculum/topic-objective-catalog.json";
const syllabusPath=process.argv[4]||"curriculum/syllabus-version-register.json";
const read=path=>JSON.parse(fs.readFileSync(path,"utf8"));
let library,topics,syllabi;
try { library=read(libraryPath); topics=read(topicsPath); syllabi=read(syllabusPath); }
catch(error){ console.error("Could not read valid JSON input:",error.message); process.exit(2); }
const errors=[];
const add=(p,m)=>errors.push(p+": "+m);
const nonEmpty=v=>typeof v==="string"&&v.trim().length>0;
const unique=(ids,path)=>{const seen=new Set();for(const id of ids){if(seen.has(id))add(path,'duplicate identifier "'+id+'"');seen.add(id);}};
const objectives=new Map();
const walk=nodes=>(nodes||[]).forEach(t=>{(t.objectives||[]).forEach(o=>objectives.set(o.id,{objective:o,record:activeRecord}));walk(t.children||[]);});
let activeRecord;
for(const record of topics.records||[]){activeRecord=record;walk(record.topics||[]);}
const syllabusMap=new Map();
for(const group of syllabi.records||[])for(const subject of group.subjects||[]){
 syllabusMap.set(group.qualification_id+"|"+subject.local_subject_title,{group,subject});
}
if(library.schema_version!=="1.0.0")add("$.schema_version","must equal 1.0.0");
if(!Array.isArray(library.records))add("$.records","must be an array");
else {
 const questionMap=new Map(),questionIds=[];
 library.records.forEach((q,i)=>{
  const p="$.records["+i+"]";
  if(!nonEmpty(q.id))add(p+".id","is required");else {questionIds.push(q.id);questionMap.set(q.id,q);}
  for(const k of ["syllabus_record_id","qualification_id","local_subject_title","prompt","language"])if(!nonEmpty(q[k]))add(p+"."+k,"is required");
  if(!["single_choice","multiple_select","short_answer","numeric_response","matching","ordering","extended_response","research_task","project_task"].includes(q.question_type))add(p+".question_type","is unsupported");
  if(["single_choice","multiple_select"].includes(q.question_type)&&(!Array.isArray(q.options)||q.options.length<2))add(p+".options","choice questions require at least two options");
  const mapping=syllabusMap.get(q.qualification_id+"|"+q.local_subject_title);
  if(!mapping)add(p+".local_subject_title","does not match the syllabus version register");
  if(["published","archived"].includes(q.status)&&mapping&&(mapping.group.verification_status!=="verified"||mapping.subject.verification_status!=="verified"))add(p+".status","cannot publish against an unverified syllabus");
  if(!Array.isArray(q.objective_ids)||!q.objective_ids.length)add(p+".objective_ids","at least one verified objective is required");
  else for(const id of q.objective_ids){
   const found=objectives.get(id);
   if(!found)add(p+".objective_ids",'unknown objective "'+id+'"');
   else if(found.record.verification_status!=="verified"||found.record.qualification_id!==q.qualification_id||found.record.local_subject_title!==q.local_subject_title||found.record.syllabus_record_id!==q.syllabus_record_id)add(p+".objective_ids",'objective "'+id+'" is unverified or belongs to another syllabus');
  }
  const sourceIds=[];
  for(const [j,s] of (q.sources||[]).entries()){
   sourceIds.push(s.id);
   if(!nonEmpty(s.id)||!nonEmpty(s.title)||!nonEmpty(s.publisher)||!nonEmpty(s.rights_note)||!nonEmpty(s.accessed_at))add(p+".sources["+j+"]","source metadata is incomplete");
   try{if(new URL(s.url).protocol!=="https:")add(p+".sources["+j+"].url","must use HTTPS");}catch{add(p+".sources["+j+"].url","must be a valid HTTPS URL");}
   if(["published","archived"].includes(q.status)&&!["original","open_licence","permission_granted"].includes(s.licence_status))add(p+".sources["+j+"].licence_status","published questions require approved rights evidence");
  }
  unique(sourceIds,p+".sources");
  for(const id of q.source_reference_ids||[])if(!sourceIds.includes(id))add(p+".source_reference_ids",'source "'+id+'" is not declared');
  if(["published","archived"].includes(q.status)&&!nonEmpty(q.review_note))add(p+".review_note","published question requires a review note");
  if(["extended_response","research_task","project_task"].includes(q.question_type)&&q.manual_marking!==true)add(p+".manual_marking","must be true for human-reviewed response types");
  const privateFields=["correct_option_ids","answer_text","answer_explanation","explanation","accepted_answers","marking_rubric","rubric","model_answer","answer_key","solution","scoring_rules"];
  for(const key of privateFields)if(Object.hasOwn(q,key))add(p+"."+key,"private answers, solutions and marking material must never be stored in the public catalogue");
 });
 unique(questionIds,"$.records");
 if(!Array.isArray(library.assessments))add("$.assessments","must be an array");
 const assessmentIds=[];
 (library.assessments||[]).forEach((a,i)=>{
  const p="$.assessments["+i+"]";
  if(!nonEmpty(a.id))add(p+".id","is required");else assessmentIds.push(a.id);
  for(const k of ["syllabus_record_id","qualification_id","local_subject_title","title","language"])if(!nonEmpty(a[k]))add(p+"."+k,"is required");
  if(!Array.isArray(a.question_ids)||!a.question_ids.length)add(p+".question_ids","at least one question is required");
  else for(const id of a.question_ids){const q=questionMap.get(id);if(!q)add(p+".question_ids",'unknown question "'+id+'"');else if(q.qualification_id!==a.qualification_id||q.local_subject_title!==a.local_subject_title||q.syllabus_record_id!==a.syllabus_record_id)add(p+".question_ids",'question "'+id+'" belongs to another syllabus');else if(["published","archived"].includes(a.status)&&!["published","archived"].includes(q.status))add(p+".question_ids",'question "'+id+'" is not published');}
  if(!Array.isArray(a.objective_ids)||!a.objective_ids.length)add(p+".objective_ids","at least one objective is required");
  else for(const id of a.objective_ids){
   const found=objectives.get(id);
   if(!found)add(p+".objective_ids",'unknown objective "'+id+'"');
   else if(found.record.verification_status!=="verified"||found.record.qualification_id!==a.qualification_id||found.record.local_subject_title!==a.local_subject_title||found.record.syllabus_record_id!==a.syllabus_record_id)add(p+".objective_ids",'objective "'+id+'" is unverified or belongs to another syllabus');
  }
  if(!["draft","in_review","approved","published","archived"].includes(a.status))add(p+".status","has an unsupported value");
  if(["published","archived"].includes(a.status)&&!nonEmpty(a.review_note))add(p+".review_note","published assessment requires a review note");
 });
 unique(assessmentIds,"$.assessments");
}
if(errors.length){console.error("Assessment validation failed with "+errors.length+" issue(s):");errors.forEach(e=>console.error(" - "+e));process.exit(1);}
console.log("Assessment catalogue passed structural and reference checks. This does not certify question accuracy, fairness, accessibility or marking quality.");
