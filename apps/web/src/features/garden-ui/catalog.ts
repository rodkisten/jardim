import { musicFixtures } from "./music/fixtures";
import { GardenBlock } from "./schema";
type Template = {
  label: string;
  category: string;
  block: Record<string, unknown>;
};
export const gardenTemplates: Template[] = [
  {
    label: "GitHub",
    category: "DevTools",
    block: { type: "github", kind: "repository", url: "https://github.com/rodkisten/jardim" },
  },
  ...musicFixtures.map(({ id: _id, version: _version, ...block }) => ({
    label: block.type,
    category: "Música",
    block,
  })),
  {
    label: "Quiz",
    category: "Interativo",
    block: {
      type: "quiz",
      title: "Revisão",
      questions: [
        {
          id: "q1",
          prompt: "Quanto é 2 + 2?",
          options: ["3", "4"],
          correctIndex: 1,
          explanation: "2 + 2 = 4.",
        },
      ],
    },
  },
  {
    label: "Card de estudo",
    category: "Conteúdo",
    block: {
      type: "study-card",
      title: "Estudo",
      subtitle: "Contexto",
      content: "Escreva aqui.",
    },
  },
  {
    label: "Referência bíblica",
    category: "Conteúdo",
    block: {
      type: "bible-reference",
      book: "joao",
      chapter: 3,
      verses: "16",
      title: "João 3:16",
    },
  },
  {
    label: "Dashboard",
    category: "Dados",
    block: {
      type: "dashboard",
      title: "Overview",
      metrics: [
        { id: "jobs", title: "Jobs", value: 24, change: 12 },
        { id: "success", title: "Sucesso", value: 98, unit: "%", change: 2 },
      ],
    },
  },
  {
    label: "Flowchart",
    category: "DevTools",
    block: {
      type: "flowchart",
      title: "Fluxo de entrega",
      nodes: [
        { id: "build", label: "Build" },
        { id: "test", label: "Test" },
        { id: "deploy", label: "Deploy" },
      ],
      edges: [
        { from: "build", to: "test" },
        { from: "test", to: "deploy" },
      ],
    },
  },
  {
    label: "Calculator",
    category: "Interativo",
    block: {
      type: "calculator",
      title: "Calculadora",
      left: 12,
      right: 5,
      operation: "multiply",
      unit: "",
    },
  },
  {
    label: "Timer",
    category: "Interativo",
    block: { type: "timer", title: "Foco", seconds: 1500 },
  },
  {
    label: "Pipeline",
    category: "DevTools",
    block: {
      type: "pipeline",
      title: "CI",
      steps: [
        { id: "build", label: "Build", status: "success", durationMs: 1200 },
        { id: "test", label: "Test", status: "running" },
        { id: "deploy", label: "Deploy", status: "pending" },
      ],
    },
  },
  {
    label: "Flashcards",
    category: "Interativo",
    block: {
      type: "flashcards",
      title: "Estudo",
      cards: [
        {
          id: "one",
          question: "O que é SSR?",
          answer: "Server-side rendering.",
        },
        {
          id: "two",
          question: "O que é SSG?",
          answer: "Static site generation.",
        },
      ],
    },
  },
  {
    label: "Slider",
    category: "Interativo",
    block: {
      type: "slider",
      title: "Volume",
      min: 0,
      max: 100,
      initial: 40,
      step: 1,
      unit: "%",
    },
  },
  {
    label: "Terminal",
    category: "DevTools",
    block: {
      type: "terminal",
      title: "Build",
      lines: [
        { level: "info", message: "Starting build" },
        { level: "success", message: "Build completed" },
      ],
    },
  },
  {
    label: "Sparkline",
    category: "Dados",
    block: {
      type: "sparkline",
      title: "Tendência",
      data: [12, 18, 14, 25, 22, 31],
      unit: "",
    },
  },
  {
    label: "Gauge",
    category: "Dados",
    block: {
      type: "gauge",
      title: "Capacidade",
      value: 72,
      max: 100,
      unit: "%",
    },
  },
  {
    label: "Overview",
    category: "DevTools",
    block: {
      type: "overview",
      schema_version: 1,
      title: "Command overview",
      status: "unknown",
      components: [],
    },
  },
  {
    label: "Métrica",
    category: "Dados",
    block: { type: "metric", title: "Métrica", value: 12, unit: "" },
  },
  {
    label: "Progresso",
    category: "Dados",
    block: { type: "progress", title: "Progresso", value: 50, max: 100 },
  },
  {
    label: "Gráfico",
    category: "Dados",
    block: {
      type: "chart",
      title: "Gráfico",
      variant: "bar",
      data: [
        { label: "A", value: 10 },
        { label: "B", value: 20 },
      ],
    },
  },
  {
    label: "Tabela",
    category: "Dados",
    block: {
      type: "table",
      columns: ["Nome", "Valor"],
      rows: [["Exemplo", "10"]],
    },
  },
  {
    label: "Contador",
    category: "Interativo",
    block: { type: "counter", title: "Contador", initial: 0, min: 0, max: 100 },
  },
  {
    label: "Checklist",
    category: "Interativo",
    block: {
      type: "checklist",
      title: "Tarefas",
      items: [{ id: "task-1", label: "Nova tarefa", checked: false }],
    },
  },
  {
    label: "Formulário",
    category: "Interativo",
    block: {
      type: "form",
      title: "Formulário",
      fields: [{ id: "field-1", type: "textarea", label: "Resposta" }],
      action: "save-local",
    },
  },
  {
    label: "Calendário",
    category: "Organização",
    block: {
      type: "calendar",
      month: new Date().toISOString().slice(0, 7),
      events: [
        { date: new Date().toISOString().slice(0, 10), title: "Evento" },
      ],
    },
  },
  {
    label: "Timeline",
    category: "Organização",
    block: {
      type: "timeline",
      items: [{ date: new Date().toISOString().slice(0, 10), title: "Marco" }],
    },
  },
  {
    label: "Quadro de projetos",
    category: "Organização",
    block: {
      type: "project-board",
      title: "Projetos",
      items: [
        {
          id: "project-1",
          name: "Projeto",
          priority: "P1",
          status: "em andamento",
          description: "Descrição",
        },
      ],
    },
  },
  {
    label: "Status de projetos",
    category: "Organização",
    block: {
      type: "project-status",
      items: [{ name: "Projeto", status: "pending", description: "Descrição" }],
    },
  },
  {
    label: "Reflexão",
    category: "Conteúdo",
    block: { type: "reflection", title: "Reflexão", content: "Escreva aqui" },
  },
  {
    label: "Destaque",
    category: "Conteúdo",
    block: {
      type: "callout",
      title: "Nota",
      variant: "info",
      content: "Escreva aqui",
    },
  },
  {
    label: "Links",
    category: "Conteúdo",
    block: {
      type: "links",
      title: "Links",
      items: [{ label: "Exemplo", url: "https://example.com" }],
    },
  },
  {
    label: "Código",
    category: "Conteúdo",
    block: {
      type: "code",
      language: "javascript",
      content: 'console.log("Olá");',
    },
  },
  {
    label: "Diagrama",
    category: "Conteúdo",
    block: {
      type: "diagram",
      title: "Diagrama",
      language: "mermaid",
      content: "flowchart TD\n A --> B",
    },
  },
  {
    label: "Música",
    category: "Mídia",
    block: {
      type: "music",
      title: "Música",
      artist: "Artista",
      url: "https://example.com",
    },
  },
  {
    label: "Galeria",
    category: "Mídia",
    block: { type: "gallery", items: [{ alt: "Imagem", caption: "Legenda" }] },
  },
  {
    label: "Grade",
    category: "Layout",
    block: {
      type: "grid",
      columns: 2,
      children: [
        { type: "metric", title: "Métrica", value: 10 },
        { type: "reflection", title: "Nota", content: "Texto" },
      ],
    },
  },
  {
    label: "Accordion",
    category: "Layout",
    block: {
      type: "accordion",
      items: [{ title: "Seção", content: "Conteúdo" }],
    },
  },
  {
    label: "Abas",
    category: "Layout",
    block: {
      type: "tabs",
      items: [{ label: "Primeira", content: "Conteúdo" }],
    },
  },
];
export function createGardenBlock(template: Template) {
  return GardenBlock.parse({
    version: 1,
    id: crypto.randomUUID(),
    ...template.block,
  });
}
export function normalizeBlockQuery(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

// These components render inside Overview; standalone insertion remains disabled.
export const gardenOverviewComponentTypes = [
  "metric-grid",
  "test-results",
  "dependency-changes",
  "security-audit",
  "build-steps",
  "diagnostics",
  "stack-trace",
  "duration-chart",
  "cache-stats",
  "log-viewer",
  "command-result",
] as const;
export const gardenPlannedTemplates = [
  {
    type: "metric-grid",
    label: "MetricGrid",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "test-results",
    label: "TestResults",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "dependency-changes",
    label: "DependencyChanges",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "security-audit",
    label: "SecurityAudit",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "build-steps",
    label: "BuildSteps",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "diagnostics",
    label: "Diagnostics",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "stack-trace",
    label: "StackTrace",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "duration-chart",
    label: "DurationChart",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "cache-stats",
    label: "CacheStats",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "log-viewer",
    label: "LogViewer",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
  {
    type: "command-result",
    label: "CommandResult",
    category: "DevTools",
    status: "embedded",
    disabled: true,
  },
] as const;
