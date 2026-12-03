export const categories = [
  {
    id: "ai",
    name: "Sztuczna inteligencja",
    short: "Sztuczna inteligencja",
    description: "Modele językowe, automatyzacja i kreatywna praca z AI.",
    color: "#6550d6",
    tint: "#eeebff",
    icon: "sparkles",
    subjects: [
      "Modele językowe",
      "AI w pracy",
      "Kreatywne AI",
      "Automatyzacja",
    ],
  },
  {
    id: "excel",
    name: "Excel i Microsoft Office",
    short: "Excel i Office",
    description: "Arkusze, raportowanie i narzędzia Microsoft 365.",
    color: "#157b57",
    tint: "#e5f5ec",
    icon: "sheet",
    subjects: ["Arkusze i formuły", "Analiza danych", "Microsoft 365"],
  },
  {
    id: "grafika",
    name: "Grafika i projektowanie",
    short: "Grafika i design",
    description: "Grafika użytkowa, wideo i identyfikacja wizualna.",
    color: "#aa4878",
    tint: "#fbeaf3",
    icon: "pen",
    subjects: ["Narzędzia projektowe", "Identyfikacja", "Foto i wideo"],
  },
  {
    id: "marketing",
    name: "Marketing internetowy",
    short: "Marketing",
    description: "Kampanie, treści, SEO i pomiar skuteczności.",
    color: "#265dba",
    tint: "#e8f0ff",
    icon: "megaphone",
    subjects: ["Reklamy", "Social media", "Treści i analityka"],
  },
  {
    id: "ecommerce",
    name: "E-commerce i sprzedaż",
    short: "E-commerce",
    description: "Platformy sprzedażowe, własny sklep i marża.",
    color: "#a65718",
    tint: "#fff1e0",
    icon: "bag",
    subjects: ["Marketplace", "Platformy sklepowe", "Operacje"],
  },
  {
    id: "biuro",
    name: "Administracja i praca biurowa",
    short: "Praca biurowa",
    description: "Dokumenty, organizacja pracy i obsługa klienta.",
    color: "#087a7e",
    tint: "#e3f5f4",
    icon: "briefcase",
    subjects: ["Organizacja biura", "Dokumenty", "Komunikacja"],
  },
  {
    id: "programowanie",
    name: "Programowanie i strony internetowe",
    short: "Programowanie",
    description: "Strony internetowe, kod i utrzymanie usług.",
    color: "#4559c4",
    tint: "#e9eeff",
    icon: "code",
    subjects: ["Frontend", "CMS", "Hosting i backend"],
  },
  {
    id: "biznes",
    name: "Biznes i zarządzanie",
    short: "Biznes i zarządzanie",
    description: "Finanse, projekty, sprzedaż i zarządzanie zespołem.",
    color: "#a64555",
    tint: "#fcecee",
    icon: "chart",
    subjects: ["Finanse i formalności", "Sprzedaż", "Zarządzanie"],
  },
  {
    id: "rozwoj",
    name: "Rozwój osobisty",
    short: "Rozwój osobisty",
    description: "Organizacja dnia, komunikacja i osiąganie celów.",
    color: "#8147ab",
    tint: "#f4eaff",
    icon: "growth",
    subjects: ["Organizacja", "Komunikacja"],
  },
  {
    id: "kariera",
    name: "Kompetencje zawodowe",
    short: "Kariera zawodowa",
    description: "Rekrutacja, marka zawodowa i praca z klientem.",
    color: "#1d708c",
    tint: "#e6f4fa",
    icon: "compass",
    subjects: ["Rekrutacja", "Marka i niezależność"],
  },
] as const;

export const categoryById = Object.fromEntries(
  categories.map((category) => [category.id, category]),
) as Record<CategoryId, Category>;
export type CategoryIconName = (typeof categories)[number]["icon"];
export type Category = {
  image?: string | null;
  seo?: { title?: string | null; description?: string | null };
  id: string;
  name: string;
  short: string;
  description: string;
  color: string;
  tint: string;
  icon: CategoryIconName;
  subjects: readonly string[];
};
export type CategoryId = Category["id"];
