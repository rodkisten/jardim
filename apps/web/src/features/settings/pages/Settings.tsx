import { GardenPageHeader } from "@rodkisten/girassol/react";
import { ArrowLeft } from "lucide-react";
import { Link, useSearch } from "@tanstack/react-router";
import { categories } from "../lib/categories";
import { SettingsNavigation } from "../components/SettingsNavigation";
import { AppearanceSettings } from "../components/AppearanceSettings";
import { OrganizationSettings } from "../components/OrganizationSettings";
import { IntelligenceSettings } from "../components/IntelligenceSettings";
import { DeviceSettings } from "../components/DeviceSettings";
import { PrivacySettings } from "../components/PrivacySettings";
export function SettingsPage() {
  const { section } = useSearch({ from: "/settings" });
  const active = categories.find((item) => item.id === section);
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-8">
      <div className="space-y-2">
        {active && (
          <Link
            to="/settings"
            search={{}}
            className="inline-flex items-center gap-2 text-sm text-primary"
          >
            <ArrowLeft className="size-4" /> Configurações
          </Link>
        )}
        <GardenPageHeader title={active?.title ?? "Configurações"} category="Seu espaço, suas escolhas" description={active?.description} />
      </div>
      {!active ? <SettingsNavigation /> : null}
      {active?.id === "appearance" && <AppearanceSettings />}
      {active?.id === "organization" && <OrganizationSettings />}
      {active?.id === "intelligence" && <IntelligenceSettings />}
      {active?.id === "device" && <DeviceSettings />}
      {active?.id === "privacy" && <PrivacySettings />}
    </section>
  );
}
