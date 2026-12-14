"use strict";
// This harness is never bundled by the site build. It may attach only to a
// localhost fixture explicitly marked as a private preview.
const key = "cc-cro-private-measurement-v1";
const TTL = 15 * 60 * 1000;
const guide = /^\/(en|fr)\/guides\/le-creuset-dating-guide\.html$/;
const product = /^\/(en|fr)\/collection\/([a-z0-9][a-z0-9-]{0,119})\.html$/;
const placements = new Set(["lead", "inline", "mobile", "desktop"]);
const confirmed = new Set(["submit_purchase_enquiry", "submit_make_offer"]);
const empty = () => ({shown:0, clicked:0, productVisit:0, enquiryOrOffer:0});
function attach(win) {
  const d=win.document, loc=win.location;
  if (!["localhost","127.0.0.1"].includes(loc.hostname) ||
      !d.querySelector('meta[name="cc-shared-placement-preview"][content="1"]')) return null;
  let storage; try {storage=win.sessionStorage;} catch {return null;}
  const remove=()=>{try {storage.removeItem(key);} catch {}};
  function read() {
    try {
      const row=JSON.parse(storage.getItem(key));
      const match=product.exec(row?.path);
      if(!match || !placements.has(row.placement) || !Number.isSafeInteger(row.expiry) ||
         row.expiry<=Date.now() || row.expiry>Date.now()+TTL ||
         typeof row.shown!=="boolean" || typeof row.visited!=="boolean" ||
         typeof row.action!=="boolean" || (row.action&&!row.visited)) { remove(); return null; }
      return {path:row.path, placement:row.placement, expiry:row.expiry, shown:row.shown, visited:row.visited, action:row.action};
    } catch {remove();return null;}
  }
  const save=row=>{try {storage.setItem(key,JSON.stringify(row));return true;} catch {return false;}};
  const source=guide.exec(loc.pathname), item=product.exec(loc.pathname);
  let liveShown=false, shownPaths=new Set();
  if (source) {
    remove();
    // Only the actual recommendation component, never the ordinary shop link.
    const cards=[...d.querySelectorAll("[data-cc-cro-pilot] [data-cc-cro-slot] a.cc-cro-card")];
    const valid=card=>{
      if(!cards.includes(card))return null;
      const slot=card.closest("[data-cc-cro-slot]");
      const m=product.exec(card.pathname);
      if (!slot || slot.hidden || !card.getClientRects().length || card.origin!==loc.origin ||
          card.search || card.hash || !m || m[1]!==source[1] || !placements.has(slot.dataset.ccCroSlot)) return null;
      return slot.dataset.ccCroSlot;
    };
    const timers=new Map();
    const cancel=card=>{win.clearTimeout(timers.get(card));timers.delete(card);};
    if (typeof win.IntersectionObserver==="function") {
      const observer=new win.IntersectionObserver(entries=>{
        for(const e of entries){
          const card=e.target;
          if(e.intersectionRatio<0.5 || d.hidden || !valid(card)){cancel(card);continue;}
          if(!timers.has(card)&&!shownPaths.has(card.pathname)){
            timers.set(card,win.setTimeout(()=>{
              timers.delete(card);
              if(!d.hidden&&valid(card)){shownPaths.add(card.pathname);liveShown=true;observer.unobserve(card);}
            },1000));
          }
        }
      },{threshold:[0,0.5]});
      cards.forEach(card=>observer.observe(card));
      d.addEventListener("visibilitychange",()=>{
        for(const card of timers.keys())cancel(card);
        if(!d.hidden) for(const card of cards){ if(!shownPaths.has(card.pathname)){observer.unobserve(card);observer.observe(card);} }
      });
      win.addEventListener("pagehide",()=>{observer.disconnect();for(const card of timers.keys())cancel(card);},{once:true});
    }
    d.addEventListener("click",event=>{
      if(!event.isTrusted || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      const card=event.target.closest?.("a.cc-cro-card");
      const placement=card&&valid(card);
      if(!placement || (card.target&&card.target!=="_self") || card.hasAttribute("download"))return;
      save({path:card.pathname, placement, expiry:Date.now()+TTL, shown:shownPaths.has(card.pathname),visited:false,action:false});
    });
  } else if (item && d.body.dataset.purchasable==="true" && d.body.dataset.itemId===item[2]) {
    const row=read();
    if(row?.path!==loc.pathname)remove();
    else {
      row.visited=true;
      save(row);
      // The unmodified enquiry UI invokes these two events only after an OK
      // response. In this fixture they never reach the live analytics backend.
      win.ccTrack=(eventName,payload)=>{
        const state=read();
        if (state?.path!==loc.pathname || !state.visited || !confirmed.has(eventName) ||
            payload?.item_id!==item[2]) return;
        save({...state,action:true});
      };
    }
  } else remove();
  return ()=>{
    if(source)return {...empty(),shown:Number(liveShown)};
    const row=read();
    if(!row?.shown || row.path!==loc.pathname || !row.visited)return empty();
    return {shown:1, clicked:1, productVisit:1, enquiryOrOffer:Number(row.action)};
  };
}
module.exports={attach};
