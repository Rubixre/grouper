import { ageInYear, isChildListing } from "./age.js";
import { myShare } from "./money.js";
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

export function selectHits(hits, person, settings, savedPrices, limit) {
  const year = settings.year;
  const age = ageInYear(person.birthYear, year);
  const adult = age >= settings.adultAge;
  const kept = [];
  for (const hit of hits) {
    const priced = resolvePrice(hit, savedPrices);
    const next = { ...hit, price: priced.price, fromSaved: priced.fromSaved };
    if (adult && isChildListing(next, settings)) continue;
    if (next.price == null) {
      kept.push({ ...next, myShare: null });
    } else {
      const share = myShare(next.price, person);
      if (share == null || share > Number(person.budget)) continue;
      kept.push({ ...next, myShare: share });
    }
    if (kept.length >= limit) break;
  }
  return kept;
}

export function mergeSources(prisjaktHits, finnHits, person, settings, savedPrices) {
  return [
    ...selectHits(prisjaktHits, person, settings, savedPrices, PRISJAKT_SHOW),
    ...selectHits(finnHits, person, settings, savedPrices, FINN_SHOW),
  ];
}
