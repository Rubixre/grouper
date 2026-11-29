export function roundKr(value) {
  return Math.round(Number(value) * 100) / 100;
}

export function normalizeCount(value) {
  const count = Math.floor(Number(value));
  if (!Number.isFinite(count) || count < 1) return 1;
  return count;
}

export function normalizeExtra(value) {
  const extra = Number(value);
  if (!Number.isFinite(extra) || extra < 0) return 0;
  return roundKr(extra);
}

// Lik del er prisen delt på antallet, og antallet inkluderer deg.
// Tillegget legges bare på når dere er flere. Alene er din del hele prisen.
export function myShare(price, person) {
  if (price == null || !Number.isFinite(Number(price))) return null;
  const amount = Number(price);
  const count = normalizeCount(person?.shareCount);
  if (count <= 1) return roundKr(amount);
  return roundKr(amount / count + normalizeExtra(person?.extraKr));
}

// Budsjettet er omtrentlig verdi på varen. 300 gir 270–350: nedre grense
// ligger tett på budsjettet, og litt over er fortsatt greit. Din del ved spleis kan være lavere.
function wholeKr(value) {
  return Math.round(Number(value));
}

export function priceBand(budget) {
  const value = Number(budget);
  if (!Number.isFinite(value) || value < 0) return null;
  return { low: wholeKr(value * 0.9), high: wholeKr((value * 7) / 6) };
}

export function inPriceBand(price, budget) {
  const band = priceBand(budget);
  if (!band || price == null || !Number.isFinite(Number(price))) return false;
  return Number(price) >= band.low && Number(price) <= band.high;
}

export function aboveBand(price, budget) {
  const band = priceBand(budget);
  if (!band || price == null || !Number.isFinite(Number(price))) return false;
  return Number(price) > band.high;
}

export function formatKr(value) {
  if (value == null || !Number.isFinite(Number(value))) return "Uten pris";
  const amount = Number(value);
  const fraction = Math.round(Math.abs(amount) * 100) % 100 !== 0;
  return new Intl.NumberFormat("nb-NO", {
    style: "currency",
    currency: "NOK",
    minimumFractionDigits: fraction ? 2 : 0,
    maximumFractionDigits: fraction ? 2 : 0,
  }).format(amount);
}

export function totals(people) {
  let budget = 0;
  let chosen = 0;
  let budgetCount = 0;
  let chosenCount = 0;
  for (const person of people) {
    if (person.budget != null && Number.isFinite(Number(person.budget))) {
      budget = roundKr(budget + Number(person.budget));
      budgetCount += 1;
    }
    const share = myShare(person.chosen?.price, person);
    if (share != null) {
      chosen = roundKr(chosen + share);
      chosenCount += 1;
    }
  }
  return { budget, chosen, budgetCount, chosenCount };
}
