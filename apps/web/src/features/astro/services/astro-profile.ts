import { historicalOffsets } from "../../../utils/astro-geography";
import { astroDB, type AstroProfile } from "../../../utils/astro-db";
import type { AstroProfileForm } from "../components/AstroProfileFields";

export async function saveAstroProfile(
  form: AstroProfileForm,
  editing?: string,
): Promise<string> {
  const latitude = form.latitude === "" ? null : Number(form.latitude);
  const longitude = form.longitude === "" ? null : Number(form.longitude);
  if (
    !form.name.trim() ||
    !form.birthDate ||
    !form.city.trim() ||
    (latitude !== null &&
      (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
    (longitude !== null &&
      (!Number.isFinite(longitude) || Math.abs(longitude) > 180)) ||
    (latitude === null) !== (longitude === null) ||
    (form.utcOffset &&
      !/^[+-](?:0[0-9]|1[0-3]):[0-5][0-9]$|^[+-]14:00$/.test(form.utcOffset))
  ) {
    throw Error("Confira os dados e o offset UTC.");
  }
  const candidates = historicalOffsets(
    form.birthDate,
    form.birthTime,
    form.timezone,
  );
  const utcOffset =
    form.utcOffset || (candidates.length === 1 ? candidates[0] : "");
  const id = editing ?? crypto.randomUUID();
  const profile: AstroProfile = {
    id,
    name: form.name.trim(),
    birthDate: form.birthDate,
    birthTime: form.birthTime,
    city: form.city.trim(),
    latitude,
    longitude,
    utcOffset,
    timezone: form.timezone,
    self: form.self,
  };
  await astroDB.transaction("rw", astroDB.profiles, async () => {
    if (form.self)
      await astroDB.profiles.toCollection().modify({ self: false });
    await astroDB.profiles.put(profile);
  });
  return id;
}

export async function deleteAstroProfile(id: string): Promise<void> {
  await astroDB.profiles.delete(id);
}
