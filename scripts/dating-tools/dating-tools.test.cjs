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
 const r=E.result(data,'Cousances',{shape:'round',model:'classic',material:'iron',mark:'ac',base:'smooth-foot',assembly:'compatible'});
 assert.equal(r.status,'conditional');assert.ok(r.estimates.some(x=>x.id==='cousances-C1-smooth'));
 assert.ok(r.estimates.some(x=>x.id==='cousances-post-G1'));
});
test('named design context is not classic chronology',()=>{
 const r=E.result(data,'Le Creuset',{shape:'rectangular',model:'coquelle',mark:'lc'});
 assert.equal(r.status,'context-only');assert.equal(r.estimates.length,0);assert.ok(r.contexts.length);
});
test('Doufeu comparison requires specific lid underside and marked body',()=>{
 const a={shape:'round',model:'doufeu',material:'iron',mark:'cousances',lidMark:'doufeu-cousances',underside:'radial-return',assembly:'compatible'};
 assert.equal(E.result(data,'Cousances',a).estimates[0].kind,'conditional-alternative');
 assert.equal(E.result(data,'Cousances',{...a,lidMark:'unknown'}).estimates.length,0);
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
  for(const p of ['scripts/dating-tools/build.cjs','scripts/dating-tools/validate.cjs','scripts/dating-tools/publication.json','data/dating-tools/family-memory.public.v1.json','docs/dating-tools/public-photo-editorial-catalogue.json']){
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

test('counter publishes only a global threshold and fails closed without rate limiting',async()=>{
 const {handleDatingCounts}=await import('./counter-worker.mjs');
 const counts=new Map([['Le Creuset',99],['Cousances',0]]);
 const db={prepare(){return {bind(brand){return {async run(){counts.set(brand,(counts.get(brand)||0)+1);}};},
  async all(){return {results:[...counts].map(([brand,completed])=>({brand,completed}))};}};}};
 const env={DATING_COUNTS:db,DATING_RATE_LIMITER:{async limit(){return {success:true};}}};
 const url='https://cookandcollect.eu/api/dating-counts';
 const read=async()=>await (await handleDatingCounts(new Request(url),env)).json();
 const post=(origin,brand,extra={})=>new Request(url,{method:'POST',headers:{Origin:origin,
  'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...extra},body:JSON.stringify({brand})});
 assert.deepEqual(await read(),{total:null});
 assert.equal((await handleDatingCounts(post('https://evil.example','Le Creuset'),env)).status,403);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Other'),env)).status,400);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Le Creuset'),{DATING_COUNTS:db})).status,503);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Le Creuset'),{...env,DATING_RATE_LIMITER:{async limit(){return {success:false};}}})).status,429);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Le Creuset',{'Sec-GPC':'1'}),env)).status,204);
 assert.equal(counts.get('Le Creuset'),99);
 assert.equal((await handleDatingCounts(post('https://cookandcollect.eu','Le Creuset'),env)).status,204);
 assert.deepEqual(await read(),{total:100});
 counts.set('Cousances',1);assert.deepEqual(await read(),{total:101});
});

test('browser scripts parse',()=>{
 const vm=require('node:vm');
 for(const f of ['dating-tools-engine.js','dating-tools-ui.js','dating-tools-counter.js']){
  new vm.Script(fs.readFileSync(path.join(root,'js',f),'utf8'),{filename:f});
 }
});

test('the build pins the exact JSON, checks active photographs and fails closed on substitution',()=>{
 const {load,validate,available}=require('./validate.cjs');
 const bytes=fs.readFileSync(path.join(root,'data/dating-tools/family-memory.public.v1.json'));
 assert.deepEqual(validate(bytes),data);
 assert.throws(()=>validate(JSON.stringify({...data,customer:'example'})),/Unreviewed/);
 const published=load(root);
 assert.equal(published.photos.length,data.photos.length+1);
 assert.deepEqual(published.photos.find(p=>p.id==='editorial-futura').modelIds,['S2-510F2AD954F9','S2-89015CF5D245']);
 const listing=data.photos.find(p=>p.id==='wordmark');
 assert(!available(root,listing,[]));
 assert(!available(root,{...listing,src:'/items/../secret.jpg'},[]));
 assert(!available(root,{...listing,id:'rings'},JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).items));
 const options=data.questions.flatMap(q=>q.options);
 assert.equal(options.find(o=>o.id==='raw').photoId,undefined);
 assert.equal(options.find(o=>o.id==='wordmark').photoId,'wordmark');
 assert.equal(options.find(o=>o.id==='rings').photoId,'rings');
 assert.equal(options.find(o=>o.id==='cousances-lc').photoId,undefined);
});

function walk(brand,observed){
 const answers={};
 for(let i=0;i<=data.questions.length;i++){
  const q=E.next(data,brand,answers);
  if(!q)return {answers,result:E.result(data,brand,answers)};
  const value=observed[q.id]||'unknown';
  assert(!Object.hasOwn(answers,q.id));
  assert(q.options.some(o=>o.id===value),q.id+' '+value);
  answers[q.id]=value;
 }
 throw Error('Questionnaire did not terminate');
}

test('all exported rules are reachable through the actual dynamic questionnaire',()=>{
 for(const f of data.families)for(const r of f.rules){
  const given={category:f.category,shape:f.shape,model:f.design};
  for(const [key,values] of Object.entries(r.requires))given[key]=values[0];
  const {result}=walk(f.brand,given);
  assert(result.estimates.includes(r),f.id+' '+r.id);
  assert(r.sources.length>0);
 }
});

test('no smooth-foot or loop conflict, uncertain ring or dark base silently becomes a wordmark estimate',()=>{
 for(const finish of ['raw','colour-enamel']){
  const r=walk('Le Creuset',{...base,finish,lid:'wordmark'}).result;
  assert.deepEqual(r.estimates[0].period,{from:1989,to:null});
 }
 for(const extra of [{base:'smooth-foot',lid:'wordmark'},{lid:'wordmark',knob:'loop'},{lid:'rings'},{finish:'dark-enamel'}]){
  assert.deepEqual(walk('Le Creuset',{...base,...extra}).result.estimates,[]);
 }
 const {answers}=walk('Le Creuset',{...base,lid:'missing'});
 assert(!('knob' in answers)&&!('lidMark' in answers)&&!('assembly' in answers));
 assert.equal(walk('Le Creuset',{...base,base:'ribbed'}).result.status,'conditional');
 assert.equal(walk('Le Creuset',{...base,base:'ribbed',knob:'loop'}).result.status,'estimated');
});

test('full body inscription identifies acquisition phase, not a date inferred from AC or the lid',()=>{
 const observed={shape:'oval',model:'classic',material:'iron'};
 for(const mark of ['unknown','ac','cousances']){
  assert.deepEqual(walk('Cousances',{...observed,mark,lidMark:'par'}).result.estimates,[]);
 }
 assert.deepEqual(walk('Cousances',{...observed,mark:'cousances-lc'}).result.estimates[0].period,{from:1957,to:null});
 assert(!E.next(data,'Cousances',{shape:'round'}).options.some(o=>o.id==='mama'));
 const sig=walk('Cousances',{...observed,base:'ribbed',layout:'opposed'}).result.signatures;
 assert(sig.length && sig.every(v=>v.features.base==='ribbed'));
 assert(sig.some(v=>v.features.layout?.includes('opposed')));
 const oval=walk('Le Creuset',{...base,shape:'oval',base:'ribbed'}).result;
 assert.equal(E.colourRefinement(data,'Le Creuset',oval.families[0].id,oval.estimates[0],'rayure'),null);
});

test('optional aggregate adapter separates thresholds and rejects sensitive or unapproved writes',async()=>{
 const {handleDatingCounts}=await import('./counter-worker.mjs');
 const url='https://cookandcollect.eu/api/dating-counts';
 const env={DATING_COUNTS:{prepare(sql){
  assert.match(sql,/^SELECT /);
  return {all:async()=>({results:[{brand:'Le Creuset',completed:99},{brand:'Cousances',completed:1}]})};
 }}};
 assert.deepEqual(await (await handleDatingCounts(new Request(url),env)).json(),
  {total:100});
 const send=(value,headers)=>handleDatingCounts(new Request(url,{method:'POST',headers:{
  Origin:'https://cookandcollect.eu','Content-Type':'application/json',...headers},body:JSON.stringify(value)}),env);
 const body={brand:'Cousances'};
 assert.equal((await send(body,{'Sec-GPC':'1'})).status,204);
 assert.equal((await send(body,{'Content-Type':'application/jsonp'})).status,403);
 assert.equal((await send({...body,answer:'test'})).status,400);
 assert.equal((await send({...body,data:'x'.repeat(120)})).status,413);
});

test('published bilingual tools include correct guide links, no counter or external script',()=>{
 for(const lang of ['en','fr']){
  const file=slug=>fs.readFileSync(path.join(root,lang,'guides',slug+'.html'),'utf8');
  const hub=file('vintage-cookware-dating-tools');
  assert.equal((hub.match(/<figcaption>/g)||[]).length,2);
  for(const slug of ['le-creuset-dating-tool','cousances-dating-tool']){
   const html=file(slug);
   assert.match(html,/data-counter-endpoint=""/);
   assert.doesNotMatch(html+hub,/data-dating-counter|track\.js|<script[^>]+src="https?:/);
   assert(html.includes('href="/'+(lang==='en'?'fr':'en')+'/guides/'+slug+'.html"'));
   assert(hub.includes('href="/'+lang+'/guides/'+slug+'.html"'));
  }
  assert(file('cousances-dating-tool').includes('/guides/european-enamelled-cast-iron-makers.html#maker-cousances'));
 }
});

test('expanded category, shape and model choices lead to the intended family without guessing dates',()=>{
 for(const f of data.families){
  const given={category:f.category,shape:f.shape,model:f.design};
  const {result}=walk(f.brand,given);
  assert.deepEqual(result.families.map(x=>x.id),[f.id],f.id);
  if(!f.rules.length)assert.equal(result.estimates.length,0,f.id);
 }
 assert.equal(data.families.filter(f=>f.category==='cocottes').length,33);
 assert(data.families.some(f=>f.category==='saucepans'));
 assert(data.families.filter(f=>/ceramic|sheet-metal/i.test(f.label.en)).every(f=>!f.rules.length));
 const q=E.next(data,'Cousances',{category:'saucepans',shape:'round'});
 assert(q.options.every(o=>o.id==='unknown'||o.id==='other'||data.families.some(f=>f.brand==='Cousances'&&f.category==='saucepans'&&f.shape==='round'&&f.design===o.id)));
});

test('observations reach the represented signatures without turning empty features into evidence',()=>{
 let evidenced=0;
 for(const f of data.families)for(const v of f.variants){
  const given={category:f.category,shape:f.shape,model:f.design};
  for(const [k,feature] of Object.entries(v.features))if(feature)given[k]=[feature].flat()[0];
  const {result}=walk(f.brand,given);
  assert.equal(result.signatures.some(s=>s.id===v.id),Object.values(v.features).some(Boolean),v.id);
  if(Object.values(v.features).some(Boolean))evidenced++;
 }
 assert.equal(evidenced,229);
});

test('all open vessels skip the lid and never receive a lidded generation',()=>{
 for(const f of data.families.filter(f=>!f.hasLid)){
  const given={...base,category:f.category,shape:f.shape,model:f.design,material:'iron',comparison:'comparable',
    mark:f.brand==='Cousances'?'cousances-lc':'lc'};
  const {answers,result}=walk(f.brand,given);
  for(const k of ['lid','lidMark','underside','assembly','knob'])assert(!(k in answers),f.id+' '+k);
  assert(!result.estimates.some(r=>['G3','cousances-post-G3'].includes(r.id)));
 }
});

test('cast iron and comparable construction are required for cross-model periods',()=>{
 const a={category:'saucepans',shape:'round',model:'S2-D813AA9583A5',mark:'lc',
   material:'iron',comparison:'comparable',base:'smooth',finish:'raw',knob:'round',lid:'blank'};
 const run=extra=>walk('Le Creuset',{...a,...extra}).result.estimates;
 assert.equal(run({})[0].id,'G3');
 for(const key of ['material','comparison','lid','knob','finish'])assert.deepEqual(run({[key]:'unknown'}),[]);
 assert.deepEqual(run({lid:'missing'}),[]);
 const fondue={...a,category:'fondue',model:'S2-034CF11D2BBF',darkField:'yes'};
 assert.equal(run(fondue)[0].id,'G3-base-comparison');
 assert.deepEqual(run({...fondue,darkField:'unknown'}),[]);
 const pot={...a,category:'cocottes',model:'S2-DD63910F1CA8',lid:'wordmark'};
 for(const finish of ['raw','colour-enamel'])assert.equal(run({...pot,finish})[0].id,'post-1989');
 const lid=run({...pot,comparison:'unknown'})[0];
 assert.equal(lid.scope,'lid');
 assert.equal(E.colourRefinement(data,'Le Creuset',pot.model,lid,'pueblo-saphir'),null);
});

test('named Cousances models keep the acquisition phase only, with a literal cast-iron body mark',()=>{
 const a={category:'cocottes',shape:'oval',model:'S2-0A11E6C2299F',mark:'cousances-lc',material:'iron',base:'ribbed'};
 const run=extra=>walk('Cousances',{...a,...extra}).result.estimates;
 assert.deepEqual(run({}).map(r=>r.id),['cousances-post1957']);
 for(const extra of [{material:'unknown'},{mark:'ac'},{mark:'cousances'},{mark:'unknown',lidMark:'par'}]){
  assert.deepEqual(run(extra),[]);
 }
});


test('review bundle is isolated, noindex and contains the six actual routes',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dating-preview-'));
 try{
  cp.execFileSync(process.execPath,[path.join(root,'scripts/dating-tools/preview.cjs'),tmp]);
  for(const lang of ['en','fr'])for(const slug of ['vintage-cookware-dating-tools','le-creuset-dating-tool','cousances-dating-tool']){
   const html=fs.readFileSync(path.join(tmp,lang,'guides',slug+'.html'),'utf8');
   assert.match(html,/noindex,nofollow/);
   assert.doesNotMatch(html,/data-dating-counter=/);
   assert(html.includes('href="/'+lang+'/guides/le-creuset-dating-tool.html"')||slug!=='vintage-cookware-dating-tools');
  }
  assert(fs.existsSync(path.join(tmp,'js/dating-tools-engine.js')));
  assert(fs.existsSync(path.join(tmp,'fonts/inter-latin.woff2')));
  assert.throws(()=>cp.execFileSync(process.execPath,[path.join(root,'scripts/dating-tools/preview.cjs'),tmp],{stdio:'pipe'}));
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
