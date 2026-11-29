export const OSLO = "Europe/Oslo";

export function calendarYear(date = new Date(), timeZone = OSLO) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric" }).format(date));
}

export function ageInYear(birthYear, year) {
  return year - Number(birthYear);
}

export function ageRule(age, settings) {
  if (!Number.isFinite(age)) return { adult: false, low: null, high: null, span: null };
  if (age >= settings.adultAge) return { adult: true, low: null, high: null, span: null };
  const span = age <= settings.youngMaxAge ? settings.youngSpan : settings.olderSpan;
  return {
    adult: false,
    span,
    low: Math.max(0, age - span),
    high: age + span,
  };
}

export function withAgeQuery(text, birthYear, settings, year) {
  const age = ageInYear(birthYear, year);
  const rule = ageRule(age, settings);
  return { age, rule, query: String(text ?? "").trim() };
}

export function ageSummary(birthYear, settings, year) {
  const age = ageInYear(birthYear, year);
  const rule = ageRule(age, settings);
  if (!Number.isFinite(age)) return "Fødselsår mangler.";
  if (rule.adult) {
    return `Fyller ${age} år i ${year}. Søket bruker ikke årsspenn, og skjuler barneleker.`;
  }
  if (rule.low === rule.high) {
    return `Fyller ${age} år i ${year}. Varer som oppgir en annen alder enn ${age} år, skjules.`;
  }
  return `Fyller ${age} år i ${year}. Varer som selv oppgir en alder utenfor ${rule.low}–${rule.high} år, skjules.`;
}

export function statedAgeRanges(text) {
  const source = String(text ?? "");
  const ranges = [];
  for (const match of source.matchAll(/(\d{1,2})\s*(?:-|–|—|til)\s*(\d{1,2})\s*år/giu)) {
    const low = Number(match[1]);
    const high = Number(match[2]);
    if (high >= low) ranges.push([low, high]);
  }
  for (const match of source.matchAll(/fra\s*(\d{1,2})\s*år/giu)) ranges.push([Number(match[1]), 120]);
  for (const match of source.matchAll(/(?:^|[^\p{L}\p{N}])(\d{1,2})\s*\+(?:\s*år)?/giu)) {
    ranges.push([Number(match[1]), 120]);
  }
  return ranges;
}

export function fitsAgeSpan(hit, rule) {
  if (!rule || rule.adult || rule.low == null) return true;
  const prose = [hit?.name, hit?.description, hit?.category].filter(Boolean).join("\n");
  const ranges = statedAgeRanges(prose);
  if (!ranges.length) return true;
  return ranges.some(([low, high]) => high >= rule.low && low <= rule.high);
}

function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

// Hele ord, eller et sammensatt ord som slutter på termen (barneleker).
// Prefiks unngås, så et merke som Babyliss ikke treffer «baby».
export function matchesCategoryTerm(term, text) {
  const needle = String(term ?? "").trim().toLowerCase();
  if (!needle) return false;
  return words(text).some((word) => word === needle || (word.length > needle.length && word.endsWith(needle)));
}

export function describesChild(text, cutoff) {
  const source = String(text ?? "");
  const limit = Number(cutoff);
  if (!Number.isFinite(limit)) return false;

  const range = /(\d{1,2})\s*(?:-|–|—|til)\s*(\d{1,2})\s*år/giu;
  for (const match of source.matchAll(range)) {
    const max = Number(match[2]);
    if (max < limit) return true;
  }

  const fromAge = /fra\s*(\d{1,2})\s*år/giu;
  for (const match of source.matchAll(fromAge)) {
    if (Number(match[1]) < limit) return true;
  }

  const plus = /(?:^|[^\p{L}\p{N}])(\d{1,2})\s*\+(?:\s*år)?/giu;
  for (const match of source.matchAll(plus)) {
    if (Number(match[1]) < limit) return true;
  }
  return false;
}

export function isChildListing(hit, settings) {
  const prose = [hit.name, hit.description, hit.category].filter(Boolean).join("\n");
  if (describesChild(prose, settings.childAgeCutoff)) return true;
  const categorySource = hit.category?.trim()
    ? hit.category
    : [hit.name, hit.description].filter(Boolean).join("\n");
  return (settings.childCategories ?? []).some((term) => matchesCategoryTerm(term, categorySource));
}
