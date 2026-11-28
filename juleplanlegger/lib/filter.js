import { ageInYear, ageRule, fitsAgeSpan, isChildListing } from "./age.js";
import { inPriceBand, myShare } from "./money.js";
import { FINN_SHOW, PRISJAKT_SHOW } from "./settings.js";

export function resolvePrice(hit, savedPrices) {
  const sourcePrice = hit.price == null ? null : Number(hit.price);
  const hasSource = sourcePrice != null && Number.isFinite(sourcePrice);
  if (hasSource) return { price: sourcePrice, fromSaved: false };
  const saved = savedPrices?.[hit.url];
  const savedPrice = saved == null ? null : Number(saved.price);
  if (savedPrice != null && Number.isFinite(savedPrice)) return { price: savedPrice, fromSaved: true };
  return { price: null, fromSaved: false };
}

function allowed(hit, person, settings) {
  const age = ageInYear(person.birthYear, settings.year);
  const rule = ageRule(age, settings);
  if (rule.adult) return !isChildListing(hit, settings);
  return fitsAgeSpan(hit, rule);
}

export function selectHits(hits, person, settings, savedPrices, limit) {
  const priced = [];
  const unpriced = [];
  for (const hit of hits) {
    const resolved = resolvePrice(hit, savedPrices);
    const next = { ...hit, price: resolved.price, fromSaved: resolved.fromSaved };
    if (!allowed(next, person, settings)) continue;
    if (next.price == null) {
      unpriced.push({ ...next, myShare: null });
      continue;
    }
    if (!inPriceBand(next.price, person.budget)) continue;
    priced.push({ ...next, myShare: myShare(next.price, person) });
  }
  return [...priced, ...unpriced].slice(0, limit);
}

export function pricedHitCount(hits, person, settings, savedPrices) {
  return selectHits(hits, person, settings, savedPrices, Number.POSITIVE_INFINITY)
    .filter((hit) => hit.price != null).length;
}

export function mergeSources(prisjaktHits, finnHits, person, settings, savedPrices) {
  return [
    ...selectHits(prisjaktHits, person, settings, savedPrices, PRISJAKT_SHOW),
    ...selectHits(finnHits, person, settings, savedPrices, FINN_SHOW),
  ];
}
