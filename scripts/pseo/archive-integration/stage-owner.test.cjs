const {test}=require('node:test'),assert=require('node:assert/strict'),{insert}=require('./stage-owner.cjs');
const owner='/fr/guides/test.html', item='/fr/collection/item.html', allowed=new Set([owner,item]);
const html='<html><head><link rel="canonical" href="https://cookandcollect.eu'+owner+'"><link rel="alternate" hreflang="en"></head><main><article>Keep existing content</article></main></html>';
const c={owner,title:'Guide de taille',contacts:[['Exemple',item]],lead:'Comparez la forme.'};
test('insert is strictly additive; head and original guide preserved',()=>{
 const staged=insert(html,c,allowed);
 assert(staged.includes('noindex,nofollow'));
 assert.equal(staged.replace(/<meta name="robots"[^>]+>/,'').replace(/<section[\s\S]+?<\/section>/,''),html);
});
test('refuse unknown link, duplicate insert and wrong canonical',()=>{
 assert.throws(()=>insert(html,{...c,contacts:[['oops','/en/shop/other.html']]},allowed));
 assert.throws(()=>insert(insert(html,c,allowed),c,allowed));
 assert.throws(()=>insert(html.replace('https://cookandcollect.eu','https://invalid.example'),c,allowed));
});
