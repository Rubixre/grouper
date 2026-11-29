export function visibleError(error) {
  const message = error instanceof Error ? error.message : "";
  if (error instanceof TypeError && /fetch|network|load failed/i.test(message)) {
    return "Får ikke kontakt med serveren. La terminalen med node server.js stå åpen, og åpne http://127.0.0.1:8787. Ikke åpne html-filen direkte.";
  }
  return message || "Noe gikk galt.";
}
