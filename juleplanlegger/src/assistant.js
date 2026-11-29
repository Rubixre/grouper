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

export function pickGifts(person, settings) {
  const year = settings.year ?? calendarYear();
  const age = ageInYear(person.birthYear, year);
  const rule = ageRule(age, settings);
  const band = priceBand(person.budget);
  const interests = (person.interests ?? []).filter(Boolean);
  if (!band) return [];
  const fitting = gifts.filter((gift) => (
    fitsAge(gift, rule, age)
    && fitsGender(gift, person.gender)
    && gift.price >= band.low
    && gift.price <= band.high
  ));
  const matched = fitting.filter((gift) => matchesInterest(gift, interests));
  const pool = interests.length && matched.length ? matched : fitting;
  const chosen = pool
    .map((gift, index) => ({ gift, index }))
    .sort((a, b) => Math.abs(a.gift.price - person.budget) - Math.abs(b.gift.price - person.budget) || a.index - b.index)
    .map((item) => item.gift);
  return chosen.slice(0, SHOW).map((gift) => ({
    source: "assistent",
    name: gift.name,
    price: gift.price,
    description: gift.reason,
    url: `https://www.google.com/search?q=${encodeURIComponent(`${gift.name} kjøp`)}`,
    image: "",
    category: "",
    myShare: myShare(gift.price, person),
  }));
}

export async function suggestGifts(person, settings) {
  const hits = pickGifts(person, settings);
  return {
    label: "Forslag fra assistenten",
    source: "assistent",
    basis: assistantBasis(person, settings),
    query: "",
    results: hits,
    errors: hits.length ? [] : ["Assistenten hadde ingen forslag i verdibåndet."],
  };
}
