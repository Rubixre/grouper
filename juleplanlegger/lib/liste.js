import { calendarYear } from "./age.js";
import { defaultSettings, genders, statuses } from "./settings.js";
import { normalizeCount, normalizeExtra, roundKr } from "./money.js";

const statusIds = new Set(statuses.map((status) => status.id));
const genderIds = new Set(genders.map((gender) => gender.id));

function integerIn(value, min, max) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return null;
  return number;
}

function text(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export function sanitizeSettings(input) {
  const source = input ?? {};
  const settings = {
    youngMaxAge: integerIn(source.youngMaxAge, 0, 30) ?? defaultSettings.youngMaxAge,
    youngSpan: integerIn(source.youngSpan, 0, 30) ?? defaultSettings.youngSpan,
    olderSpan: integerIn(source.olderSpan, 0, 40) ?? defaultSettings.olderSpan,
    adultAge: integerIn(source.adultAge, 1, 120) ?? defaultSettings.adultAge,
    childAgeCutoff: integerIn(source.childAgeCutoff, 1, 120) ?? defaultSettings.childAgeCutoff,
    childCategories: [],
  };
  const categories = Array.isArray(source.childCategories) ? source.childCategories : defaultSettings.childCategories;
  const seen = new Set();
  for (const category of categories) {
    const label = text(category, 40).toLowerCase();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    settings.childCategories.push(label);
    if (settings.childCategories.length >= 30) break;
  }
  if (settings.childCategories.length === 0) {
    settings.childCategories = [...defaultSettings.childCategories];
  }
  if (settings.youngMaxAge >= settings.adultAge) {
    settings.youngMaxAge = Math.max(0, settings.adultAge - 1);
  }
  const version = integerIn(source.ageSpanVersion, 1, 10);
  if (version == null && settings.youngSpan === 1 && settings.olderSpan === 2) {
    settings.youngSpan = 0;
    settings.olderSpan = 0;
  }
  settings.ageSpanVersion = defaultSettings.ageSpanVersion;
  return settings;
}

function sanitizeChosen(input) {
  if (!input || typeof input !== "object") return null;
  const name = text(input.name, 180);
  const url = text(input.url, 500);
  const price = Number(input.price);
  const source = input.source === "finn" ? "finn" : input.source === "prisjakt" ? "prisjakt" : input.source === "assistent" ? "assistent" : "";
  const note = text(input.note, 280);
  if (!name || !Number.isFinite(price) || price < 0 || !source) return null;
  if (source !== "assistent" && (!url || !/^https?:\/\//i.test(url))) return null;
  const chosen = { name, url: /^https?:\/\//i.test(url) ? url : "", price: roundKr(price), source };
  if (note) chosen.note = note;
  return chosen;
}

export function sanitizePerson(input) {
  if (!input || typeof input !== "object") return null;
  const id = text(input.id, 80);
  const name = text(input.name, 80);
  if (!/^[A-Za-z0-9-]{8,80}$/.test(id) || !name) return null;
  let budget = null;
  if (input.budget != null && input.budget !== "") {
    const value = Number(input.budget);
    if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return null;
    budget = roundKr(value);
  }
  let birthYear = null;
  if (input.birthYear != null && input.birthYear !== "") {
    birthYear = integerIn(input.birthYear, 1900, 2100);
    if (birthYear == null) return null;
  }
  const interests = [];
  const seen = new Set();
  for (const interest of Array.isArray(input.interests) ? input.interests : []) {
    const label = text(interest, 40);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    interests.push(label);
    if (interests.length >= 20) break;
  }
  return {
    id,
    name,
    budget,
    birthYear,
    interests,
    status: statusIds.has(input.status) ? input.status : "ikke-kjopt",
    shareCount: normalizeCount(input.shareCount),
    extraKr: normalizeExtra(input.extraKr),
    gender: genderIds.has(input.gender) ? input.gender : "",
    chosen: sanitizeChosen(input.chosen),
  };
}

function sanitizeSavedPrices(input) {
  const saved = {};
  if (!input || typeof input !== "object") return saved;
  for (const [url, value] of Object.entries(input)) {
    const key = text(url, 500);
    const price = Number(value?.price);
    if (!/^https?:\/\//i.test(key) || !Number.isFinite(price) || price < 0 || price > 1_000_000) continue;
    saved[key] = { price: roundKr(price), name: text(value?.name, 180) };
    if (Object.keys(saved).length >= 500) break;
  }
  return saved;
}

export function sanitizeListe(input) {
  const people = [];
  const seen = new Set();
  for (const person of Array.isArray(input?.people) ? input.people : []) {
    const clean = sanitizePerson(person);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    people.push(clean);
    if (people.length >= 200) break;
  }
  return {
    people,
    savedPrices: sanitizeSavedPrices(input?.savedPrices),
    settings: sanitizeSettings(input?.settings),
  };
}

export function searchBlockers(person, year = calendarYear()) {
  const missing = [];
  if (!person?.name?.trim()) missing.push("navn");
  if (person?.budget == null || !Number.isFinite(Number(person.budget))) missing.push("budsjett");
  const birthYear = Number(person?.birthYear);
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > year) missing.push("fødselsår");
  return missing;
}

export function suggestionBlockers(person, year = calendarYear()) {
  const missing = searchBlockers(person, year);
  if (!genderIds.has(person?.gender)) missing.push("kjønn");
  return missing;
}
