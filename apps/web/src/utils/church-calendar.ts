/** Gregorian computus; dates are UTC to avoid daylight-saving shifts. */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1));
}

export function movableDates(year: number): string[][] {
  const easter = easterSunday(year);
  const dates: [number, string][] = [
    [-46, "Quarta-feira de Cinzas"],
    [-7, "Domingo de Ramos"],
    [-3, "Quinta-feira Santa"],
    [-2, "Sexta-feira da Paixão"],
    [-1, "Sábado Santo"],
    [0, "Domingo da Ressurreição"],
    [42, "Ascensão do Senhor (domingo no Brasil)"],
    [49, "Pentecostes"],
    [56, "Santíssima Trindade"],
    [60, "Corpus Christi"],
    [68, "Sagrado Coração de Jesus"],
  ];
  const result = dates.map(([offset, title]) => {
    const date = new Date(easter.getTime() + offset * 86400000);
    return [date.toISOString().slice(5, 10), title];
  });
  const advent = new Date(Date.UTC(year, 10, 27));
  advent.setUTCDate(advent.getUTCDate() + ((7 - advent.getUTCDay()) % 7));
  result.push([
    advent.toISOString().slice(5, 10),
    "Primeiro Domingo do Advento",
  ]);
  result.push([
    new Date(advent.getTime() - 7 * 86400000).toISOString().slice(5, 10),
    "Cristo Rei do Universo",
  ]);
  return result;
}
