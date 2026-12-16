export function areaForPath(pathname: string) {
  const segment = pathname.split("/")[1];
  switch (segment) {
    case "studio":
      return "studio";
    case "fe":
      return "faith";
    case "astro":
      return "astro";
    case "faith":
      return "faith";
    case "diary":
    case "mood":
      return "diary";
    case "herbarium":
      return "herbarium";
    case "acervo":
      return "culture";
    default:
      return "garden";
  }
}
