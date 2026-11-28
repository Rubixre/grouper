import { calendarYear, withAgeQuery } from "../lib/age.js";
import { mergeSources } from "../lib/filter.js";
import { searchBlockers } from "../lib/liste.js";
import { searchFinn } from "./finn.js";
import { searchPrisjakt } from "./prisjakt.js";

async function sourceHits(search, query) {
  try {
    return { hits: await search(query), error: null };
  } catch (error) {
    return { hits: [], error: error instanceof Error ? error.message : "Søket feilet" };
  }
}

export async function runSearch(person, settings, savedPrices, kind, manualQuery, deps = {}) {
  const missing = searchBlockers(person);
  if (missing.length) {
    return { error: `Fyll inn ${missing.join(", ")} før du søker.`, groups: [] };
  }
  const year = calendarYear();
  const rules = { ...settings, year };
  const prisjakt = deps.searchPrisjakt ?? searchPrisjakt;
  const finn = deps.searchFinn ?? searchFinn;
  const phrases = kind === "manual"
    ? [{ label: "Eget søk", text: manualQuery }]
    : person.interests.map((interest) => ({ label: interest, text: interest }));
  if (kind === "interests" && phrases.length === 0) {
    return { error: "Legg inn minst ett stikkord, eller bruk eget søk.", groups: [] };
  }

  const groups = [];
  for (const phrase of phrases) {
    const built = withAgeQuery(phrase.text, person.birthYear, settings, year);
    if (!built.query) {
      groups.push({ label: phrase.label, query: "", ageText: "", results: [], errors: ["Søket er tomt."] });
      continue;
    }
    const [fromPrisjakt, fromFinn] = await Promise.all([
      sourceHits(prisjakt, built.query),
      sourceHits(finn, built.query),
    ]);
    const errors = [fromPrisjakt.error, fromFinn.error].filter(Boolean);
    groups.push({
      label: phrase.label,
      query: built.query,
      age: built.age,
      adult: built.rule.adult,
      ageText: built.rule.adult ? "" : `${built.rule.low}–${built.rule.high} år`,
      results: mergeSources(fromPrisjakt.hits, fromFinn.hits, person, rules, savedPrices),
      errors,
    });
  }
  return { error: null, groups };
}
