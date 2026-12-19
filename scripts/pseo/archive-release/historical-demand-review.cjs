'use strict';

// Offline only. Historical Search Console evidence prioritizes a question;
// it neither proves search volume nor changes any release eligibility.
const scopes=Object.freeze({'reviewed-query-theme':3,'landing-page':2,'property-context':1});
const modes=new Set(['enrich','candidate','hold']);
const day=86400000;
function iso(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return NaN;
 const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?t:NaN;
}
const isOwner=p=>typeof p==='string'&&/^\/(en|fr)\/(archive|guides)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\.html)?$/.test(p);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
function choose(rows,{asOf,ownerExists,lagDays=3}){
 const now=iso(asOf);
 if(!Number.isFinite(now)||!nonnegative(lagDays)||typeof ownerExists!=='function'||!Array.isArray(rows))throw Error('Missing historical review scope');
 const seen=new Set(), max=now-lagDays*day;
 return rows.map(({intent,signal=null,owners=[],material='pending',decision,utility=0})=>{
  if(typeof intent!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(intent)||seen.has(intent)||!modes.has(decision)||!Array.isArray(owners)||
   new Set(owners).size!==owners.length||!owners.every(isOwner)||!['exact-reviewed','pending','overlap'].includes(material)||
   !Number.isInteger(utility)||utility<0||utility>2)throw Error('Invalid offline intent or owner');
  seen.add(intent);
  let demand='not-observed',signalRank=0, dated=null;
  if(signal!==null){
   const start=iso(signal.start),end=iso(signal.end);
   if(signal.source!=='gsc'||!Object.hasOwn(scopes,signal.scope)||!Number.isFinite(start)||!Number.isFinite(end)||start>end||end>max||
     !nonnegative(signal.clicks)||!nonnegative(signal.impressions)||signal.clicks>signal.impressions||
     (signal.scope==='landing-page'&&(typeof signal.locator!=='string'||!/^\/(?:en\/|fr\/)?(?:collection\/[a-z0-9-]+\.html|item\.html\?id=[a-z0-9-]+)$/.test(signal.locator))))
    throw Error('Invalid, unlabeled, unfinished or mismatched historical observation');
   demand=signal.scope; signalRank=scopes[signal.scope];dated={start:signal.start,end:signal.end,ageDays:(now-end)/day};
  }
  const ownerStates=owners.map(p=>({route:p,active:ownerExists(p)===true}));
  const active=ownerStates.filter(o=>o.active).length;
  const outcome=decision==='hold'||material!=='exact-reviewed'||!utility?'hold':
    decision==='enrich'?active===owners.length&&active>0?'existing-owner-review':'hold':
    owners.length?'hold':'standalone-intent-review';
  return {intent,ownerStates,material,utility,demand,dated,score:outcome==='hold'?0:(utility*4+signalRank),outcome};
 }).sort((a,b)=>b.score-a.score||a.intent.localeCompare(b.intent,'en'));
}

// Only explicitly comparable, adjacent, equally scoped windows yield numeric
// differences. A missing span is unmeasured, not zero; comparison is not causal.
function windows(input,{asOf,scope,lagDays=3}){
 const now=iso(asOf);if(!Number.isFinite(now)||!nonnegative(lagDays)||typeof scope!=='string'||!scope||
     !Array.isArray(input))throw Error('Invalid cohort comparison scope');
 return [7,14,28].map(days=>{
  const pairs=input.filter(p=>p.days===days&&p.scope===scope);
  if(pairs.length!==1)return {days,state:'unmeasured'};
  const {prior,recent}=pairs[0]; const lo=iso(prior?.start),hi=iso(prior?.end),lo2=iso(recent?.start),hi2=iso(recent?.end);
  if(![lo,hi,lo2,hi2].every(Number.isFinite)||hi-lo!==(days-1)*day||hi2-lo2!==(days-1)*day||lo2-hi!==day||hi2>now-lagDays*day||
      ![prior,recent].every(r=>nonnegative(r.impressions)&&nonnegative(r.clicks)&&r.clicks<=r.impressions))return {days,state:'unmeasured'};
  return {days,state:'observed-not-causal',clicksDelta:recent.clicks-prior.clicks,impressionsDelta:recent.impressions-prior.impressions};
 });
}
module.exports={choose,windows};

if(require.main===module){
 const [, ,inputDir,stageDir]=process.argv;
 if(!inputDir||!stageDir)throw Error('Usage: node historical-demand-review.cjs REVIEW_INPUT.json STAGED_PUBLIC_ROOT');
 const fs=require('node:fs'),path=require('node:path');
 const input=JSON.parse(fs.readFileSync(inputDir,'utf8'));
 const root=path.resolve(stageDir);
 const ownerExists=route=>{
  const file=path.join(root,route.slice(1),route.endsWith('/')?'index.html':'');
  if(!fs.existsSync(file))return false;
  const html=fs.readFileSync(file,'utf8'), u='https://cookandcollect.eu'+route;
  return html.includes('<link rel="canonical" href="'+u+'">')&&!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
 };
 console.log(JSON.stringify({review:choose(input.rows,{asOf:input.asOf,ownerExists}),
   windows:windows(input.comparisons??[],{asOf:input.asOf,scope:input.cohortScope})},null,2));
}
