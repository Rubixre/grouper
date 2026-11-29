import { ageInYear, ageRule, calendarYear } from "../lib/age.js";
import { myShare, priceBand } from "../lib/money.js";
import { genderLabel } from "../lib/settings.js";

const ENDPOINT = "https://api.x.ai/v1/chat/completions";
const MODEL = "grok-4.7";

const SYSTEM = [
  "Du er en shoppingassistent for julegaver i Norge.",
  "Foreslå konkrete produkter som finnes å kjøpe, ikke vage kategorier.",
  "Ikke hent eller nevn treff fra Prisjakt eller Finn.",
  "Svar bare med en JSON-liste.",
  "Hvert element har name (produktnavn), price (heltall kroner) og reason (én kort setning på norsk om hvorfor gaven passer).",
].join(" ");

export function assistantPrompt(person, settings) {
  const year = settings.year ?? calendarYear();
  const age = ageInYear(person.birthYear, year);
  const rule = ageRule(age, settings);
  const band = priceBand(person.budget);
  const interests = (person.interests ?? []).filter(Boolean);
  const lines = [
    `Kjønn: ${genderLabel(person.gender) || "ikke oppgitt"}`,
    `Alder: fyller ${age} år i ${year}.`,
  ];
  if (rule.adult) {
    lines.push("Personen er voksen. Ikke foreslå barneleker, babyutstyr, barneklær eller barnemøbler.");
  } else {
    lines.push(`Gaven skal passe alder ${rule.low}–${rule.high}.`);
  }
  lines.push(interests.length
    ? `Interesser: ${interests.join(", ")}.`
    : "Ingen interesser er oppgitt. Foreslå ut fra kjønn og alder.");
  lines.push(`Typisk pris skal være et heltall fra ${band.low} til ${band.high} kroner.`);
  lines.push("Gi 8 ulike gaver.");
  return lines.join("\n");
}

export function assistantBasis(person, settings) {
  const year = settings.year ?? calendarYear();
  const age = ageInYear(person.birthYear, year);
  const who = [genderLabel(person.gender), `${age} år`].filter(Boolean).join(", ");
  const interests = (person.interests ?? []).filter(Boolean);
  return interests.length ? `${who}. Interesser: ${interests.join(", ")}.` : `${who}. Uten oppgitte interesser.`;
}

function priceNumber(value) {
  if (typeof value === "number") return value;
  const match = String(value ?? "").match(/\d+(?:[.,]\d+)?/);
  if (!match) return NaN;
  return Number(match[0].replace(",", "."));
}

export function suggestionsFromText(text, band) {
  const raw = String(text ?? "");
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end <= start || !band) return [];
  let items;
  try {
    items = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const hits = [];
  const seen = new Set();
  for (const item of items) {
    const name = String(item?.name ?? item?.navn ?? "").trim().slice(0, 180);
    const price = priceNumber(item?.price ?? item?.pris);
    const reason = String(item?.reason ?? item?.grunn ?? "").trim().slice(0, 280);
    if (!name || !Number.isFinite(price)) continue;
    const whole = Math.round(price);
    if (whole < band.low || whole > band.high) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({
      source: "assistent",
      name,
      price: whole,
      description: reason,
      url: `https://www.google.com/search?q=${encodeURIComponent(`${name} kjøp`)}`,
      image: "",
      category: "",
    });
    if (hits.length >= 8) break;
  }
  return hits;
}

function messageText(message) {
  if (!message) return "";
  if (typeof message.content === "string") return message.content;
  if (Array.isArray(message.content)) {
    return message.content.map((part) => part?.text || "").join("\n");
  }
  return "";
}

export async function suggestGifts(person, settings, options = {}) {
  const key = options.apiKey ?? process.env.XAI_API_KEY;
  if (!key) throw new Error("Shopping-assistenten trenger XAI_API_KEY på maskinen som kjører siden.");
  const band = priceBand(person.budget);
  if (!band) throw new Error("Legg inn et budsjett før du henter forslag.");
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: options.model ?? MODEL,
      temperature: 0.4,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: assistantPrompt(person, settings) },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Shopping-assistenten svarte ${response.status}.`);
  const body = await response.json();
  const hits = suggestionsFromText(messageText(body.choices?.[0]?.message), band).map((hit) => ({
    ...hit,
    myShare: myShare(hit.price, person),
  }));
  return {
    label: "Forslag fra assistenten",
    source: "assistent",
    basis: assistantBasis(person, settings),
    query: "",
    results: hits,
    errors: hits.length ? [] : ["Assistenten hadde ingen forslag i verdibåndet."],
  };
}
