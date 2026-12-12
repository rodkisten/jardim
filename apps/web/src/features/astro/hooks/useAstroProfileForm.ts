import { useEffect, useState } from "react";
import type { AstroProfile } from "../../../utils/astro-db";
import { saveAstroProfile } from "../services/astro-profile";
import type { AstroProfileForm } from "../components/AstroProfileFields";

export const emptyAstroProfile: AstroProfileForm = {
  name: "",
  birthDate: "",
  birthTime: "",
  city: "",
  latitude: "",
  longitude: "",
  utcOffset: "",
  timezone: "",
  self: false,
};

export function useAstroProfileForm({
  editing,
  selectedProfile,
  onSaved,
}: {
  editing?: string;
  selectedProfile?: AstroProfile;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<AstroProfileForm>(emptyAstroProfile);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editing) {
      setForm(emptyAstroProfile);
      return;
    }
    if (!selectedProfile) return;
    setForm({
      ...selectedProfile,
      timezone: selectedProfile.timezone ?? "",
      latitude:
        selectedProfile.latitude === null
          ? ""
          : String(selectedProfile.latitude),
      longitude:
        selectedProfile.longitude === null
          ? ""
          : String(selectedProfile.longitude),
    });
  }, [editing, selectedProfile]);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await saveAstroProfile(form, editing);
      onSaved();
      setForm(emptyAstroProfile);
      setMessage("Perfil guardado localmente.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Não foi possível guardar.",
      );
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setForm(emptyAstroProfile);
  }

  return { form, setForm, message, setMessage, busy, save, reset };
}
