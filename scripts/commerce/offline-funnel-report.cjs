"use strict";

// Offline only. Input is a single aggregate row from one fixed cohort/window.
// Each stage counts distinct sessions that reached all preceding stages.
const stages = ["shown", "clicked", "productVisit", "enquiryOrOffer"];
function summarize(row) {
  if (!row || Object.getPrototypeOf(row) !== Object.prototype ||
      Object.keys(row).length !== stages.length ||
      !stages.every(key => Object.hasOwn(row, key))) {
    throw new TypeError("Only one aggregate funnel row is accepted");
  }
  let previous = null;
  let gap = false;
  for (const key of stages) {
    const value = row[key];
    if (value === null) { gap = true; continue; }
    if (!Number.isSafeInteger(value) || value < 0 ||
        gap || (previous !== null && value > previous)) {
      throw new RangeError("Invalid or incompatible cohort counts");
    }
    previous = value;
  }
  const status = n => n === null ? "unavailable" : n > 0 && n < 10 ? "suppressed" : "measured";
  const counts = Object.fromEntries(stages.map(key => {
    const n = row[key], state = status(n);
    return [key, {state, count: state === "measured" ? n : null}];
  }));
  function rate(numerator, denominator) {
    const n = counts[numerator], d = counts[denominator];
    if (n.state === "unavailable" || d.state === "unavailable") return {state:"unavailable", percent:null};
    if (n.state === "suppressed" || d.state === "suppressed") return {state:"suppressed", percent:null};
    if (!d.count) return {state:"no-denominator", percent:null};
    return {state:"measured", percent:Math.round(n.count * 10000 / d.count) / 100};
  }
  return {counts, clickRate:rate("clicked","shown"), productVisitRate:rate("productVisit","clicked"),
    confirmedActionRate:rate("enquiryOrOffer","productVisit")};
}
module.exports = {summarize};
