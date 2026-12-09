"use strict";
const path=require("node:path"), test=require("node:test"), a=require("node:assert/strict");
const {stock,getRows,render}=require("../scripts/pseo/mixed-piece-cards.cjs");
const cfg=require("../scripts/pseo/mixed-piece-cards.json");
const root=path.resolve(__dirname,"..");
const shop=cfg.pieces.find(x=>x.kind==="item"), arch=cfg.pieces.find(x=>x.kind==="archive");
const fixture={items:[{id:shop.id,sold:false,directSale:true,cover:"items/"+shop.id+"/cover.jpg"}]};
const docs={[arch.id]:{slug:arch.id,photos:[]}};
test("changing sold changes the badge, never the existing collection href",()=>{
 const available=getRows(root,[shop,arch],"fr",{manifest:fixture,archives:docs});
 const sold=getRows(root,[shop,arch],"fr",{manifest:{items:[{...fixture.items[0],sold:true}]},archives:docs});
 a.equal(available[0].status,"available");a.equal(sold[0].status,"sold");
 a.equal(available[0].href,sold[0].href);a.match(sold[0].href,/^\.\.\/collection\//);
 a.equal(sold[1].status,"archive");a.equal(available[1].href,sold[1].href);
 a.match(render(sold,"fr"),/>Vendue<\/span>/);a.match(render(sold,"fr"),/>Archive<\/span>/);
});
test("hidden sale history is not substituted with archive",()=>{
 const rows=getRows(root,[shop,arch],"fr",{manifest:{items:[]},archives:docs});
 a.equal(rows.length,1);a.equal(rows[0].status,"archive");a.match(rows[0].href,/^\.\.\/archive\//);
});
test("reservation, not for sale and status unknown never imply availability",()=>{
 a.equal(stock({sold:false,directSale:true,reserved:true}),"reserved");
 a.equal(stock({sold:true,directSale:true,reserved:true}),"sold");
 a.equal(stock({sold:false,directSale:false}),"off");a.equal(stock({}),"unknown");
});
test("related archive data routed to a shop item and duplicate IDs cannot make double cards",()=>{
 const rows=getRows(root,[shop,shop,arch],"fr",{manifest:fixture,archives:{[arch.id]:{...docs[arch.id],shop_item:shop.id}}});
 a.equal(rows.length,1);a.equal(rows[0].status,"available");
});
test("release links to the piece once and is indexable; only preview adds noindex",()=>{
 const {mount}=require("../scripts/pseo/mixed-piece-cards.cjs");
 const rows=getRows(root,[shop,arch],"fr",{manifest:fixture,archives:docs});
 const target=rows[0].href;
 const base='<html><head></head><body><p><a href="'+target+'">Voir la fiche de la pièce photographiée</a></p>'+
  '<section class="guide-section guide-shop"><h2>Dans la collection</h2></section></body></html>';
 const html=mount(base,rows,"fr");
 a.equal(html.split('href="'+target+'"').length,2);
 a.doesNotMatch(html,/noindex|\btracker\b|application\/ld\+json/);
 a.match(mount(base,rows,"fr",{preview:true}),/noindex,nofollow/);
 a.match(mount(base,[],"fr",{preview:true}),/noindex,nofollow/);
});
