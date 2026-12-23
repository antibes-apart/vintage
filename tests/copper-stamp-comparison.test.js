'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const c=require('../scripts/pseo/copper-stamp-comparison.cjs');
const root=path.resolve(__dirname,'..');
const slug=c.rows[0].slug;
const records=c.rows.map(r=>JSON.parse(fs.readFileSync(path.join(root,'archive',r.slug,'info.json'),'utf8')));
const first=records[0];
const input={sourceDir:path.join(root,'archive'),outRoot:root,records,linked:new Map()};
const alter=(match,fn)=>(file,encoding)=>{
  const raw=fs.readFileSync(file,encoding);
  return file.endsWith(match)?fn(raw):raw;
};
const suffix=(row,ext)=>row.slug+'/view-'+row.view+ext;
test('two exact Cuivrelac and incomplete copper stamp views are admitted together',()=>{
  const result=c.select(root);
  assert.deepEqual(result.map(r=>r.slug),c.rows.map(r=>r.slug));
  assert.equal(result.length,2);
  assert.equal(c.prepare(input).length,2);
  assert.deepEqual(c.prepare({...input,linked:new Map([[slug,{}]])}),[]);
  assert.deepEqual(c.prepare({...input,records:[first]}),[]);
  assert.equal(c.render(root,'de'),'');
  assert.equal(c.back(c.prepare(input),{...first,category:'Other'},'en'),'');
  assert.equal(c.back(c.prepare(input),{...first,shop_item:'unconfirmed'},'en'),'');
  assert.equal(c.back(c.prepare(input),{...first,photos:[]},'en'),'');
  assert.match(c.back(c.prepare(input),first,'en'),new RegExp('#'+c.anchor));
});
test('both locale blocks and backlinks fail closed on changed record, full/small asset or release pins',()=>{
  const row=c.rows[1];
  const manifest=(mutate)=>alter('archive/public-photo-release.json',raw=>{
    const j=JSON.parse(raw);mutate(j.objects[row.slug]);return JSON.stringify(j);
  });
  const errors=[
    alter('/'+row.slug+'/info.json',b=>Buffer.concat([b,Buffer.from(' ')])),
    alter(suffix(row,'.webp'),b=>Buffer.concat([b,Buffer.from('x')])),
    alter(suffix(row,'-small.webp'),b=>Buffer.concat([b,Buffer.from('x')])),
    manifest(p=>{p.gallery_owner='some-gallery';}),
    manifest(p=>{p.record_sha256='0'.repeat(64);}),
    manifest(p=>{p.assets=p.assets.filter(a=>!a.path.endsWith(suffix(row,'.webp')));}),
    (file,encoding)=>{if(file.endsWith(suffix(row,'-small.webp')))throw Object.assign(Error('Missing photo'),{code:'ENOENT'});return fs.readFileSync(file,encoding);}
  ];
  for(const read of errors){
    assert.deepEqual(c.select(root,read),[]);
    for(const l of ['en','fr']){
      assert.equal(c.render(root,l,read),'');
      assert.equal(c.back(c.prepare(input,read),first,l),'');
    }
  }
});
for(const lang of ['en','fr'])test(lang+' rendered copper guide and archive detail pages use the same canonical owners and exact picture links',()=>{
  const guide=fs.readFileSync(path.join(root,lang,'guides/vintage-french-copper-cookware.html'),'utf8');
  const section=guide.match(new RegExp('<section[^>]*id="'+c.anchor+'"[^>]*>([\\s\\S]*?)</section>'))?.[1];
  assert.ok(section);
  assert.equal((guide.match(new RegExp('id="'+c.anchor+'"','g'))||[]).length,1);
  assert.match(section,/LE CELLIER, CUIVRELAC and MODELE DEPOSE|LE CELLIER, CUIVRELAC et MODELE DEPOSE/);
  assert.match(section,/DE CUISINE/);
  assert.match(section,lang==='en'?/do not establish that it is the measured diameter or a date/:/n’établissent ni qu’il s’agit du diamètre mesuré, ni d’une date/);
  assert.doesNotMatch(section,/href="[^"]*collection\/|data-cc-stock=|buy now/i);
  const guidePath=lang+'/guides/vintage-french-copper-cookware.html';
  assert.ok(guide.includes('rel="canonical" href="https://cookandcollect.eu/'+guidePath+'"'));
  const other=lang==='fr'?'en':'fr';
  assert.ok(guide.includes('hreflang="'+other+'" href="https://cookandcollect.eu/'+other+'/guides/vintage-french-copper-cookware.html"'));
  for(const {slug,photo,keys} of c.select(root)){
    assert.ok(section.includes('href="/'+keys.full+'"'));
    assert.ok(section.includes('src="/'+keys.small+'" width="'+photo.small.width+'" height="'+photo.small.height+'"'));
    assert.ok(section.includes('href="../archive/'+slug+'.html"'));
    const route=lang+'/archive/'+slug+'.html';
    const html=fs.readFileSync(path.join(root,route),'utf8');
    assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
    assert.ok(html.includes('../guides/vintage-french-copper-cookware.html#'+c.anchor));
    assert.ok(html.includes('archive-not-for-sale'));
    assert.doesNotMatch(html,/"@type"\s*:\s*"Offer"/);
  }
  const sitemap=fs.readFileSync(path.join(root,'sitemap-archive.xml'),'utf8');
  for(const {slug} of c.rows)assert.equal(sitemap.split('<loc>https://cookandcollect.eu/'+lang+'/archive/'+slug+'.html</loc>').length,2);
});
