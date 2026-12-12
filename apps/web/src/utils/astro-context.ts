import { aspectTypes, calculateSky, signs } from "./astro-engine";
import { natalAxes, type HouseSystem } from "./astro-houses";
export const elements = ["Fogo", "Terra", "Ar", "Água"] as const;
export const modalities = ["Cardinal", "Fixa", "Mutável"] as const;
export function natalDetails(
  instant: string,
  latitude?: number | null,
  longitude?: number | null,
  system: HouseSystem = "equal",
) {
  const sky = calculateSky(instant);
  const axes =
    latitude != null && longitude != null
      ? natalAxes(instant, latitude, longitude, system)
      : null;
  const planets = sky.positions.map((p) => ({
    name: p.name,
    element: elements[signs.indexOf(p.sign) % 4],
    modality: modalities[signs.indexOf(p.sign) % 3],
    house: axes?.houseOf(p.longitude),
  }));
  return {
    system,
    planets,
    axes: axes
      ? {
          asc: axes.asc,
          mc: axes.mc,
          desc: axes.desc,
          ic: axes.ic,
          cusps: axes.cusps,
        }
      : undefined,
    aspects: sky.aspects.map((a) => ({
      a: a.a,
      b: a.b,
      name: a.name,
      deviation: a.deviation,
    })),
    elements: elements.map((name) => ({
      name,
      count: planets.filter((p) => p.element === name).length,
    })),
    modalities: modalities.map((name) => ({
      name,
      count: planets.filter((p) => p.modality === name).length,
    })),
  };
}
type Position = { name: string; longitude: number };
export function transitAspects(
  natal: readonly Position[],
  current: readonly Position[],
) {
  return current
    .flatMap((transit) =>
      natal.flatMap((birth) => {
        const distance = Math.abs(
          ((((transit.longitude - birth.longitude + 180) % 360) + 360) % 360) -
            180,
        );
        return aspectTypes
          .filter((type) => Math.abs(distance - type.angle) <= type.orb)
          .map((type) => ({
            transit: transit.name,
            natal: birth.name,
            aspect: type.name,
            deviation: Math.round(Math.abs(distance - type.angle) * 100) / 100,
          }));
      }),
    )
    .sort((a, b) => a.deviation - b.deviation);
}
export function astroContext(
  instant: string,
  natalInstant?: string,
  latitude?: number | null,
  longitude?: number | null,
  system: HouseSystem = "equal",
) {
  const current = calculateSky(instant);
  const natal = natalInstant ? calculateSky(natalInstant) : undefined;
  const positions = (sky: ReturnType<typeof calculateSky>) =>
    sky.positions.map(({ name, sign, degree, retrograde }) => ({
      name,
      sign,
      degree,
      retrograde,
    }));
  return {
    instant,
    positions: positions(current),
    natal: natal && positions(natal),
    natalDetails: natalInstant
      ? natalDetails(natalInstant, latitude, longitude, system)
      : undefined,
    transits: natal
      ? transitAspects(natal.positions, current.positions).slice(0, 20)
      : [],
    lunar: { phase: current.phase, illumination: current.illumination },
  };
}
