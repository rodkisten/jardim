// Invented, fixed corpus; no personal memories and no provider calls.
export const expandedDocuments = [
  { key: "airport", text: "Viagem de férias no aeroporto de Lisboa" },
  { key: "road", text: "Viagem de carro pela estrada da montanha" },
  { key: "concert", text: "Music concert with friends in London" },
  { key: "piano", text: "Música e aulas de piano" },
  { key: "dinner", text: "Comida española en una cena familiar" },
  { key: "family", text: "Famille réunie pour un anniversaire" },
  { key: "hike", text: "Senderismo por la montaña nevada" },
  { key: "study", text: "Étude du français le soir" },
  { key: "work", text: "Trabalho remoto no escritório" },
  { key: "health", text: "Health appointment at the clinic" },
  { key: "sea", text: "Passeio de barco no oceano" },
  { key: "garden", text: "Flores plantadas no jardim" },
] as const;

export type ExpandedKey = (typeof expandedDocuments)[number]["key"];
type Query = {
  text: string;
  expected: ExpandedKey | null;
  language: string;
  category: string;
};

export const expandedQueries: readonly Query[] = [
  {
    text: "aeroporto lisboa",
    expected: "airport",
    language: "pt",
    category: "exact",
  },
  { text: "viagem carro", expected: "road", language: "pt", category: "exact" },
  {
    text: "concert london",
    expected: "concert",
    language: "en",
    category: "exact",
  },
  { text: "aulas piano", expected: "piano", language: "pt", category: "exact" },
  {
    text: "comida cena",
    expected: "dinner",
    language: "es",
    category: "exact",
  },
  {
    text: "famille anniversaire",
    expected: "family",
    language: "fr",
    category: "exact",
  },
  {
    text: "senderismo montaña",
    expected: "hike",
    language: "es",
    category: "exact",
  },
  {
    text: "étude français",
    expected: "study",
    language: "fr",
    category: "exact",
  },
  {
    text: "trabalho remoto",
    expected: "work",
    language: "pt",
    category: "exact",
  },
  {
    text: "health clinic",
    expected: "health",
    language: "en",
    category: "exact",
  },
  {
    text: "voyage Lisbonne",
    expected: "airport",
    language: "fr",
    category: "cross-language",
  },
  {
    text: "travel by car",
    expected: "road",
    language: "en",
    category: "cross-language",
  },
  {
    text: "musique concert amis",
    expected: "concert",
    language: "fr",
    category: "cross-language",
  },
  {
    text: "music piano lessons",
    expected: "piano",
    language: "en",
    category: "cross-language",
  },
  {
    text: "nourriture espagnole",
    expected: "dinner",
    language: "fr",
    category: "cross-language",
  },
  {
    text: "familia cumpleaños",
    expected: "family",
    language: "es",
    category: "cross-language",
  },
  {
    text: "hiking neige",
    expected: "hike",
    language: "mixed",
    category: "cross-language",
  },
  {
    text: "estudio francés",
    expected: "study",
    language: "es",
    category: "cross-language",
  },
  {
    text: "telecommuting from office",
    expected: "work",
    language: "en",
    category: "paraphrase",
  },
  {
    text: "consulta médica",
    expected: "health",
    language: "pt",
    category: "paraphrase",
  },
  {
    text: "sailing on the sea",
    expected: "sea",
    language: "en",
    category: "paraphrase",
  },
  {
    text: "cultivar plantas",
    expected: "garden",
    language: "pt",
    category: "paraphrase",
  },
  {
    text: "viagem espacial a Marte",
    expected: null,
    language: "pt",
    category: "hard-negative",
  },
  {
    text: "music therapy in hospital",
    expected: null,
    language: "en",
    category: "hard-negative",
  },
  {
    text: "senderismo en desierto",
    expected: null,
    language: "es",
    category: "hard-negative",
  },
  {
    text: "famille de chats sauvages",
    expected: null,
    language: "fr",
    category: "hard-negative",
  },
  {
    text: "la mécanique quantique",
    expected: null,
    language: "fr",
    category: "negative",
  },
  {
    text: "receita de foguete",
    expected: null,
    language: "pt",
    category: "negative",
  },
];
