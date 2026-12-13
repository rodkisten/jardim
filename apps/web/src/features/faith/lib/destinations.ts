import {
  Cross,
  BookOpen,
  CalendarDays,
  Heart,
  Sunrise,
  NotebookPen,
  Sparkles,
  HandHeart,
} from "lucide-react";
import { rosaryNames } from "../../../utils/faith";
export function faithDestinations(rosary: { type: string }) {
  return [
    {
      id: "formation",
      title: "Fides et Ratio",
      description: "Formação católica · 365 dias",
      icon: BookOpen,
    },
    {
      id: "scripture",
      title: "Sacra Scriptura",
      description: "Biblioteca bíblica",
      icon: BookOpen,
    },
    {
      id: "library",
      title: "Bibliotheca",
      description: "Teologia e referências",
      icon: NotebookPen,
    },
    {
      id: "novenas",
      title: "Novenas",
      description: "Nove dias de oração",
      icon: Heart,
    },
    {
      id: "prayers",
      title: "Orações aos santos",
      description: "Intercessão e devoção",
      icon: HandHeart,
    },
    {
      id: "ejaculations",
      title: "Jaculatórias",
      description: "Pequenas orações ao longo do dia",
      icon: Sparkles,
    },
    {
      id: "dates",
      title: "Datas da Igreja",
      description: "Solenidades, festas e memórias",
      icon: CalendarDays,
    },
    {
      id: "missal",
      title: "Missale Romanum",
      description: "Missal Romano · acompanhar e estudar a Missa",
      icon: Cross,
    },
    {
      id: "readings",
      title: "Liturgia diária",
      description: "Escute a Palavra",
      icon: BookOpen,
    },
    {
      id: "lectio",
      title: "Lectio Divina",
      description: "Da Palavra à vida",
      icon: Sunrise,
    },
    {
      id: "rosary",
      title: "Santo Terço",
      description: "Mistérios " + (rosaryNames[rosary.type] || rosary.type),
      icon: Cross,
    },
    {
      id: "saints",
      title: "Santos do dia",
      description: "Testemunhas da fé",
      icon: Heart,
    },
    {
      id: "notes",
      title: "Vida espiritual",
      description: "Orações, intenções e reflexões",
      icon: NotebookPen,
    },
    {
      id: "calendar",
      title: "Calendário litúrgico",
      description: "O tempo da Igreja",
      icon: CalendarDays,
    },
  ];
}
