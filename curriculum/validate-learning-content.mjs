#!/usr/bin/env node
import fs from "node:fs";

const contentPath=process.argv[2]||"curriculum/learning-content-library.json";
const topicsPath=process.argv[3]||"curriculum/topic-objective-catalog.json";
const syllabusPath=process.argv[4]||"curriculum/syllabus-version-register.json";
const readJson=path=>JSON.parse(fs.readFileSync(path,"utf8"));
let library,topics,syllabi;
try {
 library=readJson(contentPath);
 topics=readJson(topicsPath);
 syllabi=readJson(syllabusPath);
} catch(error) {
 console.error("Could not read valid JSON input:",error.message);
 process.exit(2);
}
const errors=[];
const add=(path,message)=>errors.push(path+": "+message);
const nonEmpty=value=>typeof value==="string"&&value.trim().length>0;
const unique=(items,path)=>{
 const seen=new Set();
 for(const id of items){if(seen.has(id))add(path,'duplicate identifier "'+id+'"');seen.add(id);}
};
const objectiveMap=new Map();
for(const record of topics.records||[]){
 const walk=nodes=>(nodes||[]).forEach(topic=>{
  (topic.objectives||[]).forEach(objective=>objectiveMap.set(objective.id,{objective,record}));
  walk(topic.children||[]);
 });
 walk(record.topics||[]);
}
const syllabusMap=new Map((syllabi.records||[]).flatMap(group=>(group.subjects||[]).map(subject=>[
 group.qualification_id+"|"+subject.local_subject_title,
 {groupStatus:group.verification_status,subjectStatus:subject.verification_status}
])));
if(library.schema_version!=="1.0.0")add("$.schema_version","must equal 1.0.0");
if(!Array.isArray(library.records))add("$.records","must be an array");
else {
 const lessonIds=[];
 library.records.forEach((lesson,index)=>{
  const path="$.records["+index+"]";
  if(!nonEmpty(lesson.id))add(path+".id","is required");else lessonIds.push(lesson.id);
  for(const key of ["title","syllabus_record_id","qualification_id","local_subject_title","language"]){
   if(!nonEmpty(lesson[key]))add(path+"."+key,"is required");
  }
  const syllabus=syllabusMap.get(lesson.qualification_id+"|"+lesson.local_subject_title);
  if(!syllabus)add(path+".local_subject_title","does not match a subject in the syllabus version register");
  if(["published","archived"].includes(lesson.status)&&syllabus&&(syllabus.groupStatus!=="verified"||syllabus.subjectStatus!=="verified")){
   add(path+".status","cannot be published until its syllabus version and subject mapping are verified");
  }
  if(!Array.isArray(lesson.objective_ids)||lesson.objective_ids.length===0)add(path+".objective_ids","at least one verified objective is required");
  else lesson.objective_ids.forEach(id=>{
   const found=objectiveMap.get(id);
   if(!found)add(path+".objective_ids",'objective "'+id+'" does not exist in the topic catalogue');
   else {
    if(found.record.verification_status!=="verified")add(path+".objective_ids",'objective "'+id+'" is not in a verified topic record');
    if(found.record.qualification_id!==lesson.qualification_id||found.record.local_subject_title!==lesson.local_subject_title||found.record.syllabus_record_id!==lesson.syllabus_record_id){
     add(path+".objective_ids",'objective "'+id+'" belongs to a different syllabus subject record');
    }
   }
  });
  if(!Array.isArray(lesson.sections)||lesson.sections.length===0)add(path+".sections","at least one section is required");
  if(!Array.isArray(lesson.activities))add(path+".activities","must be an array");
  if(!Array.isArray(lesson.sources))add(path+".sources","must be an array");
  const sourceIds=[];
  (lesson.sources||[]).forEach((source,j)=>{
   const sp=path+".sources["+j+"]";
   sourceIds.push(source.id);
   for(const key of ["id","title","publisher","rights_note","accessed_at","licence_status"]){
    if(!nonEmpty(source[key]))add(sp+"."+key,"is required");
   }
   try{const url=new URL(source.url);if(url.protocol!=="https:")add(sp+".url","must use HTTPS");}
   catch{add(sp+".url","must be a valid HTTPS URL");}
   if(["published","archived"].includes(lesson.status)&&!["original","open_licence","permission_granted"].includes(source.licence_status)){
    add(sp+".licence_status","published lessons require approved rights evidence");
   }
  });
  unique(sourceIds,path+".sources");
  for(const id of lesson.source_reference_ids||[]){
   if(!sourceIds.includes(id))add(path+".source_reference_ids",'source "'+id+'" is not declared in lesson sources');
  }
  if(!["draft","in_review","approved","published","archived"].includes(lesson.status))add(path+".status","has an unsupported value");
  if(["published","archived"].includes(lesson.status)&&!nonEmpty(lesson.review_note))add(path+".review_note","published content requires a review note");
  const sectionIds=[],activityIds=[];
  (lesson.sections||[]).forEach((section,j)=>{
   sectionIds.push(section.id);
   if(!nonEmpty(section.id)||!nonEmpty(section.heading)||!nonEmpty(section.body))add(path+".sections["+j+"]","requires id, heading and body");
  });
  (lesson.activities||[]).forEach((activity,j)=>{
   const ap=path+".activities["+j+"]";
   activityIds.push(activity.id);
   if(!nonEmpty(activity.id)||!nonEmpty(activity.prompt))add(ap,"requires id and prompt");
   if(!Array.isArray(activity.questions))add(ap+".questions","must be an array");
   else activity.questions.forEach((question,k)=>{
    const qp=ap+".questions["+k+"]";
    if(!nonEmpty(question.id)||!nonEmpty(question.prompt))add(qp,"requires id and prompt");
    for(const sourceId of question.source_reference_ids||[]){
     if(!sourceIds.includes(sourceId))add(qp+".source_reference_ids",'source "'+sourceId+'" is not declared');
    }
   });
  });
  unique(sectionIds,path+".sections");
  unique(activityIds,path+".activities");
 });
 unique(lessonIds,"$.records");
}
if(errors.length){
 console.error("Learning content validation failed with "+errors.length+" issue(s):");
 errors.forEach(error=>console.error(" - "+error));
 process.exit(1);
}
console.log("Learning content structure passed for "+library.records.length+" lesson(s). This does not certify factual accuracy, age suitability, accessibility quality or copyright permission.");
