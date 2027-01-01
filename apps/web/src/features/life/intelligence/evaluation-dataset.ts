// Authored synthetic multilingual fixtures, never personal LIFE data.
export const evaluationDocuments = [
  { id: "travel", text: "Viagem de férias" },
  { id: "music", text: "Music at home" },
  { id: "food", text: "Comida con amigos" },
  { id: "family", text: "Famille réunie" },
  { id: "hiking", text: "Senderismo en montaña" },
  { id: "study", text: "Étude du soir" },
  { id: "work", text: "Trabalho remoto" },
  { id: "health", text: "Health appointment" },
] as const;

export const evaluationQueries = [
  { text: "voyage", expected: "travel", language: "fr" },
  { text: "música", expected: "music", language: "pt" },
  { text: "nourriture", expected: "food", language: "fr" },
  { text: "familia", expected: "family", language: "es" },
  { text: "hiking", expected: "hiking", language: "en" },
  { text: "estudio", expected: "study", language: "es" },
  { text: "travail", expected: "work", language: "fr" },
  { text: "saúde", expected: "health", language: "pt" },
  { text: "biblioteca astronômica", expected: null, language: "pt" },
  { text: "unrelated telescope", expected: null, language: "en" },
  { text: "horloge inconnue", expected: null, language: "fr" },
] as const;
