// Konkrete varer med typisk norsk butikkpris. minAge og maxAge er samme år.
// Tom «for»-liste passer alle kjønn. Voksne har minAge 18.

function gift(name, price, age, tags, reason, genders) {
  return { name, price, minAge: age, maxAge: age, tags, reason, ...(genders ? { for: genders } : {}) };
}

const child = [
  gift("Sophie la girafe, original biteleke", 269, 1, ["bite", "baby", "leke"], "Biteleken i naturgummi, den vanlige modellen for ettåringer."),
  gift("Done by Deer Peekaboo skål med sugekopp", 249, 1, ["spise", "baby"], "Silikonskål som sitter fast i bordet. Passer når de spiser selv."),
  gift("Fisher-Price Linkimals lama", 279, 1, ["musikk", "baby", "lyd"], "Lamaen sier lyder og lyser når ettåringen trykker på den."),

  gift("BRIO Mitt første togbane-sett", 279, 2, ["tog", "brio", "tre"], "Togbane i tre med få deler, laget for toåringer."),
  gift("Oball klassisk rangle, 10 cm", 229, 2, ["rangle", "baby"], "Hullballen de kan gripe med hele hånden."),

  gift("BRIO Mitt første tog", 249, 3, ["tog", "brio"], "Et kort tog i tre som en treåring kan trille selv."),
  gift("Plus-Plus BIG, 50 brikker i grunnfarger", 269, 3, ["bygge", "plus-plus"], "Store brikker som en treåring får sammen uten å måtte sikte."),
  gift("Djeco puslespill 24 biter, Pachat", 229, 3, ["puslespill"], "24 store biter og et motiv laget for treåringer."),

  gift("LEGO Duplo redningshelikopter", 279, 4, ["lego", "duplo", "bygge"], "Duplo-helikopter med store klosser. Anbefalt fra 2 år, valgt som gave til en fireåring."),
  gift("Playmobil 1.2.3 dyretransport", 299, 4, ["dyr", "playmobil", "bil"], "Lastebil med dyr i stor Playmobil-størrelse for fireåringer."),

  gift("LEGO Classic medium klossboks", 289, 5, ["lego", "bygge"], "Den mellomstore klossboksen. Settet er merket 4+, og passer som gave når de fyller 5."),
  gift("Ravensburger puslespill 3×49 biter", 249, 5, ["puslespill"], "Tre puslespill i esken, med bitestørrelse for femåringer."),

  gift("Schleich Farm World stor bondegård", 549, 6, ["gård", "bondegård", "dyr", "schleich"], "Bondegård med gjerde, dyr og bonde, i eske til en seksåring."),
  gift("Playmobil Country stor låve med dyr", 499, 6, ["gård", "bondegård", "dyr", "playmobil"], "Låve, traktor og dyr i Country-serien, i en størrelse en seksåring kan leke med."),
  gift("Schleich Horse Club hest med rytter", 469, 6, ["gård", "hest", "dyr", "schleich"], "Hest, sal og rytter fra Horse Club. Figuren er i samme skala som bondegården."),
  gift("BRIO bondegård med dyr og gjerde", 529, 6, ["gård", "bondegård", "tog", "brio"], "Gårdsbygning i tre som kan kobles på et BRIO-tog."),
  gift("Select Brillant Super fotball, størrelse 3", 299, 6, ["fotball", "sport"], "Str. 3 er kampballen for de yngste. Omkretsen passer en seksåring."),
  gift("Fotballmål i stål, 2×1 meter", 499, 6, ["fotball", "sport"], "Et lite mål til hagen. Størrelsen passer en seksåring."),
  gift("LEGO City brannbil med stige", 329, 6, ["lego", "bil", "brann"], "Brannbil med stige og en minifigur. Settet er merket 5+."),

  gift("4M KidzLabs krystalldyrking", 299, 7, ["eksperiment", "vitenskap"], "Et sett der en sjuåring dyrker krystaller selv. Det følger med det som trengs."),
  gift("Ravensburger puslespill 150 biter", 279, 7, ["puslespill"], "150 biter er neste steg etter 100-biters puslespill, og passer en sjuåring."),
  gift("SmartGames IQ Focus", 289, 7, ["spill", "smartgames"], "Brett med 120 oppgaver. Vanskeligheten starter lavt og øker, slik at en sjuåring kommer i gang."),
  gift("LEGO Creator 3-i-1 papegøye", 329, 7, ["lego", "bygge", "dyr"], "Tre modeller av de samme klossene. Settet er merket 7+."),

  gift("LEGO Speed Champions Nissan Skyline GT-R", 269, 8, ["bil", "lego", "bilbane"], "Modellen av Nissan Skyline, med fører. Settet er merket 6+, og er en konkret bilgave til en åtteåring."),
  gift("Siku Super Volvo FH trekkvogn med henger", 279, 8, ["bil", "lastebil", "volvo", "siku"], "Trykkstøpt lastebil i metall, Volvo FH med henger, i lekestørrelse for åtteåringer."),
  gift("Maisto Volvo XC60 1:24", 249, 8, ["bil", "volvo", "maisto"], "Stor modellbil i skala 1:24, med dører som kan åpnes."),
  gift("Hot Wheels 10-pack biler", 229, 8, ["bil", "hot wheels"], "Ti navngitte Hot Wheels-biler i én eske."),
  gift("Select Talento fotball, størrelse 4", 249, 8, ["fotball", "sport"], "Treningsball i str. 4 til en åtteåring."),
  gift("Select Numero 10 fotball, størrelse 4", 299, 8, ["fotball", "sport"], "Str. 4 er ballen for 8–12 år i klubb. Denne er valgt for den som fyller 8."),
  gift("Derbystar Brillant APS fotball, størrelse 4", 329, 8, ["fotball", "sport"], "Kampball i str. 4, den vanlige størrelsen når de går fra str. 3."),

  gift("Caran d'Ache Neocolor II, 10 farger", 279, 9, ["tegne", "tegning", "male", "kreativ"], "Voksfarger som kan brukes tørre eller med vann. Ti farger i metalleske."),
  gift("Faber-Castell Goldfaber Aqua, 12 tusjer", 249, 9, ["tegne", "tegning", "tusj", "kreativ"], "Tolv akvarelltusjer med to spisser, til tegning på papir."),
  gift("Winsor & Newton Cotman akvarell, 12 farger", 289, 9, ["tegne", "tegning", "male", "akvarell", "kreativ"], "Akvarellsett med tolv half pans og en pensel."),
  gift("Canson XL skissebok A4 og kullblyanter", 229, 9, ["tegne", "tegning", "skisse", "kreativ"], "A4-bok med tykt papir og et sett kullblyanter."),

  gift("Staedtler pigment liner, 6 stk, og skissebok A4", 299, 10, ["tegne", "tegning", "tusj", "skisse", "kreativ"], "Seks penner i ulike tykkelser og en A4-skissebok. Blekk som ikke blekner."),
  gift("Caran d'Ache Fibralo, 15 tusjer", 329, 10, ["tegne", "tegning", "tusj", "kreativ"], "Femten filtpenner med tynn og tykk spiss, i eske."),
  gift("Djeco DIY drømmefanger", 289, 10, ["kreativ", "hobby", "djeco"], "Sett med ring, tråd og fjær der de lager drømmefangeren selv."),
  gift("Plus-Plus 240 brikker, pastel", 349, 10, ["kreativ", "bygge", "plus-plus"], "240 pastellbrikker og en byggeplate. Eske merket 5+, valgt for en tiåring som bygger."),
  gift("Nintendo eShop gavekort, 250 kr", 250, 10, ["gaming", "spill", "nintendo"], "Kort på 250 kroner til Nintendo eShop. De velger spillet selv på Switch."),
  gift("Nintendo eShop gavekort, 300 kr", 300, 10, ["gaming", "spill", "nintendo"], "Kort på 300 kroner til Nintendo eShop. De velger spillet selv på Switch."),
  gift("PlayStation Store gavekort, 250 kr", 250, 10, ["gaming", "spill", "playstation"], "Kort på 250 kroner til PlayStation Store."),
  gift("Xbox gavekort, 250 kr", 250, 10, ["gaming", "spill", "xbox"], "Kort på 250 kroner til Microsoft Store for Xbox."),
  gift("PowerA kontroll til Nintendo Switch, kablet", 249, 10, ["gaming", "spill", "nintendo"], "Ekstra håndkontroll med ledning til Switch."),

  gift("Nerf Elite 2.0 Commander", 269, 11, ["nerf", "spill", "sport"], "Blasteren Commander i Elite 2.0, med piler. Anbefalt fra 8 år, valgt for en elleveåring."),
  gift("Exit: The Game – Polarstasjonen", 249, 11, ["spill", "escape", "brettspill"], "Escape-spill i én eske, med oppgaver en elleveåring leser selv."),
  gift("Rubik's Speed Cube sett", 229, 11, ["kube", "spill"], "Speed cube med løsere mekanikk enn den vanlige kuben, pluss en bok med trekk."),
  gift("Alex Rider: Stormbreaker, innbundet", 239, 11, ["lese", "bok", "bøker"], "Første boken om Alex Rider, i innbundet utgave for elleveåringer."),

  gift("LEGO Technic terrengbil", 289, 12, ["lego", "bil", "bygge"], "Technic-bil med styring. Serien er merket 7+, og denne modellen er valgt for en tolvåring."),
  gift("Ticket to Ride First Journey", 279, 12, ["spill", "brettspill"], "Den kortere utgaven av Ticket to Ride, med regler for barn fra 6 år. Valgt for en tolvåring som spiller med familien."),

  gift("JBL Go 3 høyttaler", 499, 13, ["musikk", "lyd", "jbl"], "Liten høyttaler som tåler vann. Vanlig pris ligger rundt 500 kroner."),
  gift("Uno Flip", 229, 13, ["spill", "uno"], "Uno med en ekstra side på kortene. Spillet er merket 7+."),

  gift("Ark-gavekort, 250 kr", 250, 14, ["lese", "bok", "bøker"], "Gavekort på 250 kroner hos Ark, så fjortenåringen velger boken selv."),
  gift("Moleskine notatbok, linjert, large", 269, 14, ["skrive", "notat"], "Den svarte Moleskine-boken i large, linjert, med hard perm."),
  gift("Spotify gavekort, 249 kr", 249, 14, ["musikk", "spotify"], "Gavekort til Spotify, så de betaler abonnementet en periode."),
  gift("Adidas Originals caps", 279, 14, ["klær", "adidas", "sport"], "Caps med trekløver. Størrelsen velges i butikken."),

  gift("Kinogavekort, 2 billetter", 299, 15, ["kino", "film"], "To kinobilletter på ett kort. Prisen er et anslag for to vanlige billetter."),
  gift("Sketchbook Procreate-kompatibel penn til nettbrett", 349, 15, ["tegne", "tegning", "digital"], "Pekepenn til nettbrett de allerede har. Sjekk at spissen passer modellen."),

  gift("Nintendo eShop gavekort, 300 kr", 300, 16, ["gaming", "spill", "nintendo"], "Kort på 300 kroner til eShop."),
  gift("The Ordinary hyalseum og niacinamide", 329, 16, ["hud", "pleie"], "To flasker fra The Ordinary. Vanlig startsett for tenåringer som vil ha enkel hudpleie.", ["jente", "kvinne", "annet"]),

  gift("JBL Tune Flex ørepropper", 549, 17, ["musikk", "lyd", "jbl"], "Trådløse propper med støydemping. Vanlig pris er rundt 500–600 kroner."),
  gift("Ark-gavekort, 300 kr", 300, 17, ["lese", "bok"], "Gavekort på 300 kroner hos Ark."),
];

const adult = [
  gift("Hario V60 bryggesett i glass", 349, 18, ["kaffe", "brygge"], "Trakt, karaffel og filtre til håndbrygg. Passer den som maler bønnene selv."),
  gift("Fiskars Functional Form grønnsakskniv", 299, 18, ["kjøkken", "mat", "lage"], "Den lille Fiskars-kniven i Functional Form, med svart håndtak."),
  gift("Woolpower ullsokker, to par", 329, 18, ["ull", "sokker", "tur", "friluft"], "To par tynne ullsokker. Størrelsen velges i butikken."),
  gift("Rituals The Ritual of Jing, liten", 299, 18, ["hud", "pleie", "rituals"], "Lite Jing-sett med krem og duft.", ["kvinne", "jente", "annet"]),
  gift("Proraso barberingssett, tre deler", 329, 18, ["barbering", "pleie"], "Barberkrem, etterbarberingsvann og såpe fra Proraso.", ["mann", "annet"]),
  gift("Nigella Lawson Cook, Eat, Repeat", 329, 18, ["mat", "lage", "bok", "koke"], "Innbundet kokebok med oppskrifter til hverdag og selskap."),
  gift("Iittala Kastehelmi lysestake, 64 mm", 279, 18, ["hjem", "iittala"], "Lysestaken i klart glass, 64 mm."),
  gift("Aeropress og Tim Wendelboe-bønner, 250 g", 549, 18, ["kaffe"], "Aeropress og en pose bønner på 250 gram."),
  gift("Eva Trio stekepanne, 24 cm", 549, 18, ["kjøkken", "mat", "lage"], "Rustfri panne i 24 cm, den vanlige mellomstørrelsen."),
];

export const gifts = [
  ...child,
  ...adult.map((item) => ({ ...item, maxAge: 120 })),
];
