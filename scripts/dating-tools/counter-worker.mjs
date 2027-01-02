/* Optional first-party Cloudflare D1 adapter. Not mounted or deployed by default.
   Call handleDatingCounts(request, env) only on the configured same-origin route.
   Bind env.DATING_COUNTS to the D1 database after owner-approved deployment. */

export async function handleDatingCounts(request,env){
 const brands=new Set((env.DATING_BRANDS||'Le Creuset,Cousances').split(',').map(s=>s.trim()).filter(Boolean));
 const url=new URL(request.url),headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'};
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(url.pathname!=='/api/dating-counts')return reply({error:'not-found'},404);
 if(request.headers.get('Sec-GPC')==='1')return new Response(null,{status:204,headers});
 if(!env.DATING_COUNTS)return reply({error:'not-configured'},503);
 if(request.method==='GET'){
  const rows=await env.DATING_COUNTS.prepare('SELECT brand, completed FROM dating_counts').all();
  let total=0;
  for(const row of rows.results||[]){
   if(!brands.has(row.brand)||!Number.isSafeInteger(row.completed)||row.completed<0)return reply({error:'invalid-count'},503);
   total+=row.completed;
  }
  if(!Number.isSafeInteger(total))return reply({error:'invalid-count'},503);
  // Only the global total is public: per-brand counts can reveal small cells by subtraction.
  return reply({total:total>=100?total:null});
 }
 if(request.method!=='POST')return reply({error:'method'},405);
 if(request.headers.get('Origin')!==url.origin||request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')
  return reply({error:'origin-or-type'},403);
 const declared=Number(request.headers.get('Content-Length')||0);if(declared>100)return reply({error:'size'},413);
 const reader=request.body?.getReader();let raw='',size=0;const decoder=new TextDecoder();
 if(reader){for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>100){await reader.cancel();return reply({error:'size'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}
 let body;try{body=JSON.parse(raw);}catch{return reply({error:'json'},400);}
 if(!body||Object.keys(body).length!==1||!brands.has(body.brand))return reply({error:'brand'},400);
 // The Cloudflare rate-limit binding must be provisioned before enabling writes.
 // The IP is an ephemeral limiter key, never written to D1 or returned to the client.
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip||typeof env.DATING_RATE_LIMITER?.limit!=='function')return reply({error:'limiter-not-configured'},503);
 let limit;try{limit=await env.DATING_RATE_LIMITER.limit({key:ip});}catch{return reply({error:'limiter-unavailable'},503);}
 if(!limit?.success)return reply({error:'rate-limit'},429);
 await env.DATING_COUNTS.prepare('INSERT INTO dating_counts (brand, completed) VALUES (?, 1) ON CONFLICT(brand) DO UPDATE SET completed = completed + 1 WHERE completed < 9007199254740991').bind(body.brand).run();
 return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}

