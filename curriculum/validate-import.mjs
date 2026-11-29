#!/usr/bin/env node
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node curriculum/validate-import.mjs <batch.json>");
  process.exit(2);
}
let batch;
try { batch = JSON.parse(fs.readFileSync(file, "utf8")); }
catch (error) { console.error("Could not read valid JSON:", error.message); process.exit(2); }

const errors = [];
const add = (path, message) => errors.push(`${path}: ${message}`);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const validDate = value => typeof value === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const unique = (items, path, key = x => x) => {
  const seen = new Set();
  for (const item of items) { const value=key(item); if(seen.has(value)) add(path,`duplicate identifier "${value}"`); seen.add(value); }
};
const enums = {
 topic_type:["topic","subtopic","unit","strand"],
 objective_type:["knowledge","skill","understanding","application","investigation","other"],
 cognitive_level:["remember","understand","apply","analyse","evaluate","create","other"],
 difficulty_band:["introductory","developing","proficient","advanced","not_set"]
};

if (!isObject(batch)) add("$", "must be a JSON object");
else {
 if(batch.schema_version!=="1.0.0") add("$.schema_version",'must equal "1.0.0"');
 if(!nonEmpty(batch.batch_id)) add("$.batch_id","is required");
 if(!nonEmpty(batch.prepared_at)||Number.isNaN(Date.parse(batch.prepared_at))) add("$.prepared_at","must be a valid date-time");
 if(!Array.isArray(batch.records)) add("$.records","must be an array");
 else {
  const recordIds=[];
  batch.records.forEach((r,i)=>{
   const p=`$.records[${i}]`;
   if(!isObject(r)) return add(p,"must be an object");
   if(!/^[a-z0-9][a-z0-9._-]{2,99}$/.test(r.id||"")) add(p+".id","must be 3–100 lowercase letters, numbers, dots, underscores, or hyphens");
   recordIds.push(r.id);
   for(const field of ["country_name","region","education_system","authority","local_level","qualification","subject"]) if(!nonEmpty(r[field])) add(p+"."+field,"is required");
   if(r.country_code!==null&&!/^[A-Z]{2}$/.test(r.country_code||"")) add(p+".country_code","must be an uppercase two-letter code or null for international programmes");
   if(!["planned","research_required","in_progress","reviewed","published"].includes(r.coverage_status)) add(p+".coverage_status","has an unsupported status");
   const v=r.syllabus_version;
   if(!isObject(v)) add(p+".syllabus_version","is required");
   else {
    if(!nonEmpty(v.label)) add(p+".syllabus_version.label","is required");
    if(!validDate(v.valid_from)) add(p+".syllabus_version.valid_from","must use YYYY-MM-DD");
    if(v.valid_to!==null&&!validDate(v.valid_to)) add(p+".syllabus_version.valid_to","must be a date or null");
    if(!["draft","in_review","approved","published","archived"].includes(v.status)) add(p+".syllabus_version.status","has an unsupported status");
    if(validDate(v.valid_from)&&validDate(v.valid_to)&&v.valid_to<v.valid_from) add(p+".syllabus_version","valid_to cannot be earlier than valid_from");
   }
   const objectiveIds=new Set(), topicIds=new Set(), objectiveRefs=[];
   const sourceIds=new Set();
   if(!Array.isArray(r.sources)||r.sources.length<1) add(p+".sources","at least one source is required");
   else r.sources.forEach((src,j)=>{
    const sp=p+`.sources[${j}]`;
    if(!isObject(src)) return add(sp,"must be an object");
    if(src.id){if(sourceIds.has(src.id)) add(sp+".id","duplicate source identifier");sourceIds.add(src.id);}
    for(const field of ["title","publisher","rights_note"]) if(!nonEmpty(src[field])) add(sp+"."+field,"is required");
    try{const u=new URL(src.url);if(u.protocol!=="https:")add(sp+".url","must use HTTPS");}catch{add(sp+".url","must be a valid HTTPS URL");}
    if(!validDate(src.accessed_at))add(sp+".accessed_at","must use YYYY-MM-DD");
    if(src.document_date!==null&&src.document_date!==undefined&&!validDate(src.document_date))add(sp+".document_date","must use YYYY-MM-DD or null");
    if(nonEmpty(src.rights_note)&&src.rights_note.trim().length<10)add(sp+".rights_note","please explain source usage rights in more detail");
   });
   const walkTopics=(topics,path)=>{
    if(!Array.isArray(topics)) {add(path,"must be an array");return;}
    topics.forEach((t,j)=>{
     const tp=path+`[${j}]`;
     if(!isObject(t))return add(tp,"must be an object");
     if(!nonEmpty(t.id)||!nonEmpty(t.title))add(tp,"requires an id and title");
     if(nonEmpty(t.id)){if(topicIds.has(t.id))add(tp+".id","duplicate topic identifier in this syllabus record");topicIds.add(t.id);}
     if(t.topic_type&&!enums.topic_type.includes(t.topic_type))add(tp+".topic_type","has an unsupported topic type");
     if(t.sequence_number!==undefined&&(!Number.isInteger(t.sequence_number)||t.sequence_number<0))add(tp+".sequence_number","must be a non-negative integer");
     if(t.canonical_concept_ids!==undefined&&!Array.isArray(t.canonical_concept_ids))add(tp+".canonical_concept_ids","must be an array");
     if(!Array.isArray(t.learning_objectives))add(tp+".learning_objectives","must be an array");
     else t.learning_objectives.forEach((o,k)=>{
      const op=tp+`.learning_objectives[${k}]`;
      if(!isObject(o)||!nonEmpty(o.id)||!nonEmpty(o.text)||o.text.trim().length<8){add(op,"requires an id and meaningful objective text");return;}
      if(objectiveIds.has(o.id))add(op+".id","duplicate objective identifier in this syllabus record");
      objectiveIds.add(o.id);
      for(const key of ["objective_type","cognitive_level","difficulty_band"])if(o[key]&&!enums[key].includes(o[key]))add(op+"."+key,"has an unsupported value");
      if(o.sequence_number!==undefined&&(!Number.isInteger(o.sequence_number)||o.sequence_number<0))add(op+".sequence_number","must be a non-negative integer");
      const prereqs=o.prerequisite_ids||[];
      if(!Array.isArray(prereqs))add(op+".prerequisite_ids","must be an array");
      else prereqs.forEach(id=>objectiveRefs.push({from:o.id,to:id,path:op+".prerequisite_ids"}));
      if(o.source_reference_ids!==undefined&&!Array.isArray(o.source_reference_ids))add(op+".source_reference_ids","must be an array");
      else (o.source_reference_ids||[]).forEach(id=>{if(!sourceIds.has(id))add(op+".source_reference_ids",`source "${id}" is not declared in this record`);});
     });
     const children=t.children===undefined?[]:t.children;
     if(!Array.isArray(children))add(tp+".children","must be an array");
     else walkTopics(children,tp+".children");
     if((!Array.isArray(t.learning_objectives)||t.learning_objectives.length===0)&&children.length===0)add(tp,"must contain learning objectives or child topics");
    });
   };
   if(!Array.isArray(r.topics))add(p+".topics","must be an array");else walkTopics(r.topics,p+".topics");
   for(const ref of objectiveRefs)if(!objectiveIds.has(ref.to))add(ref.path,`prerequisite "${ref.to}" does not exist in this syllabus record`);
   const graph=new Map([...objectiveIds].map(id=>[id,[]]));
   for(const ref of objectiveRefs)if(graph.has(ref.from)&&graph.has(ref.to))graph.get(ref.from).push(ref.to);
   const visiting=new Set(),visited=new Set();
   const visit=id=>{if(visiting.has(id))return true;if(visited.has(id))return false;visiting.add(id);for(const next of graph.get(id)||[])if(visit(next))return true;visiting.delete(id);visited.add(id);return false;};
   for(const id of graph.keys())if(visit(id)){add(p+".topics","prerequisite relationships contain a cycle");break;}
  });
  unique(recordIds.filter(Boolean),"$.records",x=>x);
 }
}
if(errors.length){console.error(`Validation failed with ${errors.length} issue(s):`);for(const error of errors)console.error(" - "+error);process.exit(1);}
console.log(`Structure check passed for ${batch.records.length} record(s). This is not an accuracy, authority, or copyright approval.`);
