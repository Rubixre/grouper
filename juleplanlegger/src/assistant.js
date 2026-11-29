import { ageInYear, ageRule, calendarYear } from "../lib/age.js";
import { myShare, priceBand } from "../lib/money.js";
import { genderLabel } from "../lib/settings.js";
import { gifts } from "./gifts.js";

const SHOW = 8;

function fold(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function assistantBasis(person, settings) {
  const year = settings.year ?? calendarYear();
  const age = ageInYear(person.birthYear, year);
  const who = [genderLabel(person.gender), `${age} år`].filter(Boolean).join(", ");
  const interests = (person.interests ?? []).filter(Boolean);
  return interests.length ? `${who}. Interesser: ${interests.join(", ")}.` : `${who}. Uten oppgitte interesser.`;
}

function fitsAge(gift, rule, age) {
  if (rule.adult) return gift.minAge >= 18;
  return gift.minAge === age && gift.maxAge === age;
}

function fitsGender(gift, gender) {
  if (!gift.for?.length || gender === "annet") return true;
  return gift.for.includes(gender);
}

function matchesInterest(gift, interests) {
  const needles = interests.map(fold).filter((item) => item.length >= 3);
  if (!needles.length) return false;
  return (gift.tags ?? []).some((tag) => {
    const folded = fold(tag);
    if (folded.length < 3) return false;
    return needles.some((needle) => folded.includes(needle) || needle.includes(folded));
  });
}

function byBudget(budget) {
  return (a, b) => Math.abs(a.gift.price - budget) - Math.abs(b.gift.price - budget) || a.index - b.index;
}

function asHit(gift, person) {
  return {
    source: "assistent",
    name: gift.name,
    price: gift.price,
    description: gift.reason,
    url: `https://www.google.com/search?q=${encodeURIComponent(`${gift.name} kjøp`)}`,
    image: "",
    category: "",
    myShare: myShare(gift.price, person),
  };
}

export function planGifts(person, settings) {
  const year = settings.year ?? calendarYear();
  const age = ageInYear(person.birthYear, year);
  const rule = ageRule(age, settings);
  const band = priceBand(person.budget);
  const interests = (person.interests ?? []).map((item) => String(item).trim()).filter(Boolean);
  if (!band) return { hits: [], misses: [] };
  const fitting = gifts
    .map((gift, index) => ({ gift, index }))
    .filter(({ gift }) => (
      fitsAge(gift, rule, age)
      && fitsGender(gift, person.gender)
      && gift.price >= band.low
      && gift.price <= band.high
    ));
  if (!interests.length) {
    return { hits: fitting.sort(byBudget(person.budget)).slice(0, SHOW).map(({ gift }) => asHit(gift, person)), misses: [] };
  }
  const groups = interests.map((interest) => ({
    interest,
    gifts: fitting.filter(({ gift }) => matchesInterest(gift, [interest])).sort(byBudget(person.budget)),
  }));
  const chosen = [];
  const seen = new Set();
  let progressed = true;
  while (chosen.length < SHOW && progressed) {
    progressed = false;
    for (const group of groups) {
      const next = group.gifts.find(({ gift }) => !seen.has(gift.name));
      if (!next) continue;
      seen.add(next.gift.name);
      chosen.push(next.gift);
      progressed = true;
      if (chosen.length >= SHOW) break;
    }
  }
  const misses = groups.filter((group) => group.gifts.length === 0).map((group) => group.interest);
  const hits = (chosen.length ? chosen : fitting.sort(byBudget(person.budget)).slice(0, SHOW).map(({ gift }) => gift))
    .map((gift) => asHit(gift, person));
  return { hits, misses };
}

export function pickGifts(person, settings) {
  return planGifts(person, settings).hits;
}

export async function suggestGifts(person, settings) {
  const { hits, misses } = planGifts(person, settings);
  const band = priceBand(person.budget);
  const errors = misses.map((interest) => (
    band
      ? `Ingen «${interest}» mellom ${band.low} og ${band.high} kr for denne alderen.`
      : `Ingen «${interest}» for denne alderen.`
  ));
  if (!hits.length) errors.push("Assistenten hadde ingen forslag i verdibåndet.");
  return {
    label: "Forslag fra assistenten",
    source: "assistent",
    basis: assistantBasis(person, settings),
    query: "",
    results: hits,
    errors,
  };
}
