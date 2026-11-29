#!/usr/bin/env node
import fs from "node:fs";

const contentPath=process.argv[2]||"curriculum/learning-content-library.json";
const topicsPath=process.argv[3]||"curriculum/topic-objective-catalog.json";
const syllabusPath=process.argv[4]||"curriculum/syllabus-version-register.json";
const readJson=path=>JSON.parse(fs.readFileSync(path,"utf8"));
let library,topics,syllabi;
try{library=readJson(contentPath);topics=readJson(topicsPath);syllabi=readJson(syllabusPath);}
catch(error){console.error("Could not read valid JSON input:",error.message);process.exit(2);}
const errors=[];
const add=(path,msg)=>errors.push(path+": "+msg);
const nonEmpty=x=>typeof x==="string"&&x.trim().length>0;
const unique=(items,path)=>{const seen=new Set();for(const id of items){if(seen.has(id))add(path,'duplicate identifier "'+id+'"');seen.add(id);}};
const objectives=new Map();
for(const record of topics.records||[]){
 const walk=nodes=>(nodes||[]).forEach(t=>{
  (t.objectives||[]).forEach(o=>objectives.set(o.id,{objective:o,record}));
  walk(t.children||[]);
 });
 walk(record.topics||[]);
}
const syllabusRecords=new Set((syllabi.records||[]).flatMap(r=>(r.subjects||[]).map(s=>r.qualification_id+"|"+s.local_subject_title)));
const ids=[];
if(library.schema_version!=="1.0.0")add("$.schema_version","must equal 1.0.0");
if(!Array.isArray(library.records))add("$.records","must be an array");
else library.records.forEach((lesson,i)=>{
 const p="$.records["+i+"]";
 if(!nonEmpty(lesson.id))add(p+".id","is required");else ids.push(lesson.id);
 for(const key of ["title","syllabus_record_id","qualification_id","local_subject_title","language"])if(!nonEmpty(lesson[key]))add(p+"."+key,"is required");
 if(!Array.isArray(lesson.objective_ids)||lesson.objective_ids.length===0)add(p+".objective_ids","at least one approved objective is required");
 else lesson.objective_ids.forEach(id=>{
  const found=objectives.get(id);
  if(!found)add(p+".objective_ids",'objective "'+id+'" does not exist in the topic catalogue');
  else if(found.record.verification_status!=="verified")add(p+".objective_ids",'objective "'+id+'" is not in a verified topic record');
 });
 if(!Array.isArray(lesson.sections)||lesson.sections.length===0)add(p+".sections","at least one lesson section is required");
 if(!Array.isArray(lesson.activities))add(p+".activities","must be an array");
 if(!Array.isArray(lesson.sources))add(p+".sources","must be an array");
 else{
  const sourceIds=[];
  lesson.sources.forEach((source,j)=>{
   const sp=p+".sources["+j+"]";sourceIds.push(source.id);
   for(const key of ["id","title","publisher","rights_note","accessed_at"])if(!nonEmpty(source[key]))add(sp+"."+key,"is required");
   try{const url=new URL(source.url);if(url.protocol!=="https:")add(sp+".url","must use HTTPS");}catch{add(sp+".url","must be a valid HTTPS URL");}
   if(["published","archived"].includes(lesson.status)&&!["original","open_licence","permission_granted"].includes(source.licence_status))add(sp+".licence_status","published lessons require approved rights evidence");
  });
  unique(sourceIds,p+".sources");
  for(const id of lesson.source_reference_ids||[])if(!sourceIds.includes(id))add(p+".source_reference_ids",'source "'+id+'" is not declared in lesson sources');
 }
 if(!["draft","in_review","approved","published","archived"].includes(lesson.status))add(p+".status","has an unsupported status");
 if(["published","archived"].includes(lesson.status)&&lesson.review_note===null)add(p+".review_note","published content requires a review note");
 const seenSections=[],seenActivities=[];
 (lesson.sections||[]).forEach((sec,j)=>{if(!nonEmpty(sec.id)||!nonEmpty(sec.heading)||!nonEmpty(sec.body))add(p+".sections["+j+"]","requires id, heading and body");seenSections.push(sec.id);});
 (lesson.activities||[]).forEach((activity,j)=>{
  const ap=p+".activities["+j+"]";seenActivities.push(activity.id);
  if(!nonEmpty(activity.id)||!nonEmpty(activity.prompt))add(ap,"requires id and prompt");
  if(!Array.isArray(activity.questions))add(ap+".questions","must be an array");
  else activity.questions.forEach((question,k)=>{
   const qp=ap+".questions["+k+"]";
   if(!nonEmpty(question.id)||!nonEmpty(question.prompt))add(qp,"requires id and prompt");
   const optionIds=(question.options||[]).map(x=>x.id);
   for(const id of question.correct_option_ids||[])if(!optionIds.includes(id))add(qp+".correct_option_ids",'option "'+id+'" does not exist');
   for(const id of question.source_reference_ids||[])if(!(lesson.sources||[]).some(source=>source.id===id))add(qp+".source_reference_ids",'source "'+id+'" is not declared');
  });
 });
 unique(seenSections,p+".sections");unique(seenActivities,p+".activities");
});
unique(ids,"$.records");
if(errors.length){console.error("Learning content validation failed with "+errors.length+" issue(s):");errors.forEach(e=>console.error(" - "+e));process.exit(1);}
console.log("Learning content structure passed for "+library.records.length+" lesson(s). This does not certify factual accuracy, age suitability, accessibility quality or copyright permission.");
