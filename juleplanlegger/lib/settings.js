export const PRISJAKT_SHOW = 15;
export const FINN_SHOW = 5;
export const PRISJAKT_PAGE = 60;
export const PRISJAKT_PAGES = 6;

export const defaultSettings = {
  youngMaxAge: 6,
  youngSpan: 0,
  olderSpan: 0,
  ageSpanVersion: 2,
  adultAge: 18,
  childAgeCutoff: 18,
  childCategories: ["leker", "baby", "barneutstyr", "barneklær", "barnemøbler"],
};

export const statuses = [
  { id: "ikke-kjopt", label: "Ikke kjøpt" },
  { id: "kjopt", label: "Kjøpt" },
  { id: "pakket", label: "Pakket" },
];

export const genders = [
  { id: "jente", label: "Jente" },
  { id: "gutt", label: "Gutt" },
  { id: "kvinne", label: "Kvinne" },
  { id: "mann", label: "Mann" },
  { id: "annet", label: "Annet" },
];

export function genderLabel(id) {
  return genders.find((gender) => gender.id === id)?.label ?? "";
}

export function emptyListe() {
  return { people: [], savedPrices: {}, settings: structuredClone(defaultSettings) };
}

export function statusLabel(id) {
  return statuses.find((status) => status.id === id)?.label ?? "Ikke kjøpt";
}
