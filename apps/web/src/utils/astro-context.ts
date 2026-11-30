import { aspectTypes, calculateSky } from './astro-engine';
type Position = { name: string; longitude: number };
export function transitAspects(natal: readonly Position[], current: readonly Position[]) {
  return current
    .flatMap((transit) =>
      natal.flatMap((birth) => {
        const distance = Math.abs(
          ((((transit.longitude - birth.longitude + 180) % 360) + 360) % 360) - 180,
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
export function astroContext(instant: string, natalInstant?: string) {
  const current = calculateSky(instant);
  const natal = natalInstant ? calculateSky(natalInstant) : undefined;
  const positions = (sky: ReturnType<typeof calculateSky>) =>
    sky.positions.map(({ name, sign, degree, retrograde }) => ({ name, sign, degree, retrograde }));
  return {
    instant,
    positions: positions(current),
    natal: natal && positions(natal),
    transits: natal ? transitAspects(natal.positions, current.positions).slice(0, 20) : [],
    lunar: { phase: current.phase, illumination: current.illumination },
  };
}
