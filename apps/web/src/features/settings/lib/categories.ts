import {
  Palette,
  LayoutGrid,
  Sparkles,
  Shield,
  Smartphone,
} from "lucide-react";
export const categories = [
  {
    id: "appearance",
    title: "Aparência",
    description: "Tema e cor primária",
    icon: Palette,
  },
  {
    id: "organization",
    title: "Organização",
    description: "Layout e módulos",
    icon: LayoutGrid,
  },
  {
    id: "intelligence",
    title: "Inteligência e cultura",
    description: "Insights, Sentio e enriquecimento",
    icon: Sparkles,
  },
  {
    id: "device",
    title: "Dispositivo e armazenamento",
    description: "Offline e dispositivos",
    icon: Smartphone,
  },
  {
    id: "privacy",
    title: "Conta e privacidade",
    description: "Integrações, backup e sincronização",
    icon: Shield,
  },
] as const;
