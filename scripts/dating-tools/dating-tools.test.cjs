const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const data=JSON.parse(fs.readFileSync(path.join(root,'data/dating-tools/family-memory.public.v1.json')));
const E=require('../../js/dating-tools-engine.js');
const base={shape:'round',model:'classic',mark:'lc',base:'smooth',finish:'raw',lid:'blank',knob:'round',assembly:'compatible'};
test('stable identifiers and no private fields',()=>{
 assert.equal(new Set(data.families.map(f=>f.id)).size,data.families.length);
 assert.ok(data.families.every(f=>/^S2C?-[A-F0-9]+$/.test(f.id)));
 assert.doesNotMatch(JSON.stringify(data),/"(?:receipt|ownerReview|customer|transaction|privateNotes)"/);
});
test('LC smooth raw with unlettered lid yields working G3',()=>{
 const r=E.result(data,'Le Creuset',base);
 assert.equal(r.estimates[0].id,'G3');assert.deepEqual(r.estimates[0].period,{from:1970,to:1990});
});
test('specific exterior wordmark overrides base finish, not generic rings',()=>{
 const r=E.result(data,'Le Creuset',{...base,lid:'wordmark'});
 assert.equal(r.estimates[0].id,'post-1989');
 assert.equal(E.result(data,'Le Creuset',{...base,lid:'other'}).estimates.length,0);
});
test('ribbed and wordmarked lid is a major conflict',()=>{
 const r=E.result(data,'Le Creuset',{...base,base:'ribbed',lid:'wordmark'});
 assert.ok(r.limitations.includes('component-conflict'));assert.equal(r.estimates.length,0);
});
test('early origin requires a complete explicit answer',()=>{
 const a={...base,base:'smooth-foot',origin:'absent'};
 assert.equal(E.result(data,'Le Creuset',a).estimates[0].id,'G1a');
 assert.equal(E.result(data,'Le Creuset',{...a,origin:'france'}).estimates[0].id,'G1b');
 assert.equal(E.result(data,'Le Creuset',{...a,origin:'unknown'}).estimates[0].id,'G1');
});
test('Cousances AC is not proof of pre-acquisition manufacture',()=>{
 const r=E.result(data,'Cousances',{shape:'round',model:'classic',mark:'ac',base:'smooth-foot',assembly:'compatible'});
 assert.equal(r.status,'conditional');assert.ok(r.estimates.some(x=>x.id==='cousances-C1-smooth'));
 assert.ok(r.estimates.some(x=>x.id==='cousances-post-G1'));
});
test('named design context is not classic chronology',()=>{
 const r=E.result(data,'Le Creuset',{shape:'rectangular',model:'coquelle',mark:'lc'});
 assert.equal(r.status,'context-only');assert.equal(r.estimates.length,0);assert.ok(r.contexts.length);
});
test('Doufeu comparison requires specific lid underside and marked body',()=>{
 const a={shape:'round',model:'doufeu',mark:'cousances',underside:'radial-return',assembly:'compatible'};
 assert.equal(E.result(data,'Cousances',a).estimates[0].kind,'conditional-alternative');
 assert.equal(E.result(data,'Cousances',{...a,underside:'unknown'}).estimates.length,0);
});
test('unknowns and contradictions do not produce a date',()=>{
 assert.equal(E.result(data,'Le Creuset',{shape:'unknown',model:'unknown'}).estimates.length,0);
 assert.equal(E.result(data,'Le Creuset',{...base,assembly:'conflict'}).estimates.length,0);
 assert.equal(E.result(data,'Le Creuset',{...base,mark:'ac'}).estimates.length,0);
});
test('question progression is finite and skips irrelevant questions',()=>{
 let a={},seen=[];for(let i=0;i<20;i++){const q=E.next(data,'Le Creuset',a);if(!q)break;
  assert.ok(!seen.includes(q.id));seen.push(q.id);a[q.id]=base[q.id]||'unknown';}
 assert.ok(seen.includes('lid'));assert.ok(!seen.includes('origin'));assert.ok(seen.length<15);
});
test('colour refinement is conditional and bounded by base interval',()=>{
 const f=data.families.find(x=>x.id==='S2-FD61D208BF36');
 const r=E.result(data,'Le Creuset',base).estimates[0];
 const c=E.colourRefinement(data,'Le Creuset',f.id,r,'caviar');
 assert.deepEqual(c.period,{from:1981,to:1990});
 assert.equal(E.colourRefinement(data,'Le Creuset',f.id,r,'pueblo-saphir'),null);
});
test('static build emits six indexable routes and idempotent guide links',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dating-build-'));
 try{
  for(const p of ['scripts/dating-tools/build.cjs','data/dating-tools/family-memory.public.v1.json']){
   fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.copyFileSync(path.join(root,p),path.join(tmp,p));
  }
  for(const l of ['en','fr']){fs.mkdirSync(path.join(tmp,l,'guides'),{recursive:true});fs.writeFileSync(path.join(tmp,l,'guides/le-creuset-dating-guide.html'),'<html><head></head><body><h1>Guide</h1></body></html>');}
  fs.writeFileSync(path.join(tmp,'sitemap.xml'),'<urlset></urlset>');
  const run=()=>cp.execFileSync(process.execPath,[path.join(tmp,'scripts/dating-tools/build.cjs')],{env:{...process.env,CC_DATING_COUNTER_PATH:''}});
  run();run();
  const xml=fs.readFileSync(path.join(tmp,'sitemap.xml'),'utf8');assert.equal((xml.match(/<loc>/g)||[]).length,6);
  for(const l of ['en','fr'])for(const slug of ['vintage-cookware-dating-tools','le-creuset-dating-tool','cousances-dating-tool']){
   const html=fs.readFileSync(path.join(tmp,l,'guides',slug+'.html'),'utf8');
   assert.match(html,/rel="canonical"/);assert.match(html,/hreflang="fr"/);assert.doesNotMatch(html,/noindex/);
  }
  const guide=fs.readFileSync(path.join(tmp,'en/guides/le-creuset-dating-guide.html'),'utf8');
  assert.equal((guide.match(/<!--dating-tools-links-->/g)||[]).length,1);assert.match(guide,/cousances-dating-tool/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

test('counter exposes only thresholded aggregates and rejects cross-origin writes',async()=>{
 const {handleDatingCounts}=await import('./counter-worker.mjs');
 const counts=new Map([['Le Creuset',99]]);
 const db={prepare(sql){return {bind(brand){return {async run(){counts.set(brand,(counts.get(brand)||0)+1);}};},
  async all(){return {results:[...counts].map(([brand,completed])=>({brand,completed}))};}};}};
 const env={DATING_COUNTS:db},url='https://cookandcollect.eu/api/dating-counts';
 assert.equal((await (await handleDatingCounts(new Request(url),env)).json()).total,null);
 const post=(origin,brand)=>new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({brand})});
 assert.equal((await handleDatingCounts(post('https://evil.example','Le Creuset'),env)).status,403);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Other'),env)).status,400);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Le Creuset'),env)).status,204);
 const publicCounts=await (await handleDatingCounts(new Request(url),env)).json();
 assert.equal(publicCounts.total,100);assert.equal(publicCounts.brands['Le Creuset'],100);assert.equal(publicCounts.brands.Cousances,null);
});
test('browser scripts parse',()=>{
 const vm=require('node:vm');
 for(const f of ['dating-tools-engine.js','dating-tools-ui.js','dating-tools-counter.js']){
  new vm.Script(fs.readFileSync(path.join(root,'js',f),'utf8'),{filename:f});
 }
});
