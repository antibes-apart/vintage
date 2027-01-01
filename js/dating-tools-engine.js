/* Pure, provider-free dating questionnaire. Data and periods come from the
   validated Family Memory projection, not from this engine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DatingEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const known=v=>typeof v==='string'&&v!=='unknown';
 const matches=(rule,a)=>Object.entries(rule.requires).every(([k,vs])=>known(a[k])&&vs.includes(a[k]));
 function candidates(data,brand,a){
  return data.families.filter(f=>f.brand===brand&&(!known(a.shape)||a.shape===f.shape)&&(!known(a.model)||a.model===f.design));
 }
 function next(data,brand,a){
  const c=candidates(data,brand,a);
  if(!c.length)return null;
  const order=['shape','model','mark','base','finish','layout','origin','lid','underside','knob','assembly'];
  const needs=id=>c.some(f=>f.rules.some(r=>Object.hasOwn(r.requires,id)));
  for(const id of order){
   if(Object.hasOwn(a,id))continue;
   if(!['shape','model','mark'].includes(id)&&!needs(id)&&!['assembly','layout'].includes(id))continue;
   if(id==='layout'&&(!known(a.base)||!c.some(f=>f.variants.length>1)))continue;
   if(id==='finish'&&!['smooth','smooth-foot','ribbed'].includes(a.base))continue;
   if(id==='origin'&&a.base!=='smooth-foot')continue;
   if(id==='knob'&&!(a.base==='smooth'&&a.finish==='raw'))continue;
   if(id==='assembly'&&!c.some(f=>f.rules.length))continue;
   const q=data.questions.find(q=>q.id===id);if(q)return q;
  }
  return null;
 }
 function result(data,brand,a){
  const possible=candidates(data,brand,a);
  const out={status:'undetermined',families:possible.map(f=>({id:f.id,label:f.label,shape:f.shape})),estimates:[],contexts:[],signatures:[],limitations:[]};
  if(a.assembly==='conflict'||(data.conflicts||[]).some(c=>matches(c,a))){
   out.limitations.push('component-conflict');return out;
  }
  const brandConfig=(data.brands||[]).find(b=>b.id===brand);
  const knownMarks=(data.brands||[]).flatMap(b=>b.bodyMarks);
  if(brandConfig&&knownMarks.includes(a.mark)&&!brandConfig.bodyMarks.includes(a.mark)){
   out.limitations.push('brand-conflict');return out;
  }
  if(possible.length!==1||!known(a.shape)||!known(a.model)){
   out.limitations.push('identity-uncertain');return out;
  }
  const f=possible[0];out.contexts=f.contexts;
  if(known(a.base)){
   out.signatures=f.variants.filter(v=>(!v.features.base||v.features.base===a.base)&&
    (!known(a.layout)||!v.features.layout||v.features.layout===a.layout))
    .map(v=>({id:v.id,features:v.features,confidence:'candidate'}));
  }
  let rs=f.rules.filter(r=>matches(r,a)).sort((x,y)=>y.priority-x.priority);
  // A more specific wordmark or origin rule supersedes a broad rule.
  if(rs.length){
   const max=rs[0].priority;rs=rs.filter(r=>r.priority===max);
   const seen=new Set();rs=rs.filter(r=>!seen.has(r.id)&&seen.add(r.id));
   out.estimates=rs;out.status=rs.length===1&&rs[0].kind==='operational-estimate'?'estimated':'conditional';
  } else {out.status=f.contexts.length?'context-only':'undetermined';out.limitations.push('no-supported-interval');}
  return out;
 }
 function colourRefinement(data,brand,familyId,estimate,colourId){
  if(!estimate||!colourId)return null;
  const c=data.colours.find(c=>c.id===colourId&&c.familyIds.includes(familyId));
  if(!c||!Number.isInteger(c.from)||estimate.period.to!==null&&c.from>estimate.period.to)return null;
  return {period:{from:Math.max(estimate.period.from||c.from,c.from),to:estimate.period.to},
    source:c.source,kind:'conditional-colour-context'};
 }
 return {candidates,next,result,colourRefinement};
});
