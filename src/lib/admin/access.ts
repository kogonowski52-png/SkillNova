import type { Role } from "@/lib/supabase/database";

const academic = ["editor", "admin", "superadmin"] as const;
const operations = ["admin", "superadmin"] as const;
const support = ["support", "admin", "superadmin"] as const;

export const permissions = {
  desk: ["editor", "support", "admin", "superadmin"],
  academy: academic,
  author: academic,
  media: academic,
  questions: academic,
  website: academic,
  customers: support,
  support: support,
  publish: operations,
  pricing: operations,
  sales_support: support,
  sales_ops: operations,
  access: operations,
  certificates: operations,
  audit: operations,
  owner: ["superadmin"],
} satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;
export function can(role: Role, permission: Permission) {
  return (permissions[permission] as readonly Role[]).includes(role);
}

export const roleNames: Record<Role, string> = {
  student: "Kursant",
  editor: "Redaktor",
  support: "Obsługa",
  admin: "Administrator",
  superadmin: "Właściciel",
};

export const menu = [
  {
    title: "Przegląd",
    links: [
      ["", "Pulpit", "desk", "dashboard"],
      ["raporty", "Raporty", "desk", "chart"],
      ["aktywnosc", "Aktywność", "audit", "activity"],
    ],
  },
  {
    title: "Akademia",
    links: [
      ["studio", "Studio Kursów", "academy", "book"],
      ["kursy", "Kursy", "academy", "book"],
      ["gotowosc", "Gotowość katalogu", "academy", "ready"],
      ["kategorie", "Kategorie", "academy", "category"],
      ["materialy", "Materiały", "media", "media"],
      ["banki-pytan", "Banki pytań", "questions", "bank"],
      ["egzaminy", "Quizy i egzaminy", "questions", "exam"],
      ["certyfikaty", "Certyfikaty", "certificates", "award"],
    ],
  },
  {
    title: "Klienci",
    links: [
      ["uzytkownicy", "Użytkownicy", "customers", "users"],
      ["dostepy", "Dostępy do kursów", "access", "key"],
      ["zgloszenia", "Zgłoszenia", "support", "support"],
      ["role", "Role i uprawnienia", "owner", "shield"],
    ],
  },
  {
    title: "Handel",
    links: [
      ["cennik", "Cennik", "pricing", "price"],
      ["pakiety", "Pakiety", "pricing", "box"],
      ["sciezki", "Ścieżki zawodowe", "pricing", "route"],
      ["premium", "Kursavio Premium", "pricing", "box"],
      ["marketing", "Marketing", "website", "website"],
      ["analityka", "Analityka", "pricing", "chart"],
      ["sprzedaz", "Sprzedaż", "sales_ops", "cart"],
      ["finanse", "Finanse", "sales_ops", "chart"],
      ["zwroty", "Zwroty", "sales_ops", "price"],
      ["reklamacje", "Reklamacje", "sales_support", "support"],
      ["zamowienia", "Zamówienia", "sales_support", "cart"],
      ["platnosci", "Próby płatności", "sales_ops", "price"],
    ],
  },
  {
    title: "Strona internetowa",
    links: [
      ["cms", "Strona główna i CMS", "website", "website"],
      ["blog", "Blog", "website", "article"],
      ["seo", "SEO", "website", "search"],
    ],
  },
  {
    title: "System",
    links: [
      ["dokumenty", "Dokumenty prawne", "owner", "law"],
      ["ustawienia", "Ustawienia", "owner", "settings"],
      ["audyt", "Dziennik audytowy", "audit", "list"],
      ["system", "Stan systemu", "owner", "server"],
    ],
  },
] as const satisfies readonly {
  title: string;
  links: readonly (readonly [string, string, Permission, string])[];
}[];

export const adminHref = (segment = "") =>
  segment ? `/administracja/${segment}` : "/administracja";
