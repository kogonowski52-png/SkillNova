import { availability, formats, levels, type Course } from "./course";
import { normalize } from "./text";
import { categories, categoryById } from "../data/categories";

const sortLabels = {
  polecane: "Polecane",
  nazwa: "Nazwa A–Z",
  cena_rosnaco: "Cena rosnąco",
  cena_malejaco: "Cena malejąco",
  najnowsze: "Najnowsze",
};
const prices = { do30: "Do 30 zł", od30: "Od 30 zł" };
export const filterOptions = {
  kategoria: Object.fromEntries(categories.map(({ id, name }) => [id, name])),
  poziom: levels,
  cena: prices,
  format: formats,
  dostepnosc: availability,
  sort: sortLabels,
};

export type SearchParams = Record<string, string | string[] | undefined>;
const entries = [
  "kategoria",
  "poziom",
  "cena",
  "format",
  "dostepnosc",
] as const;
export type FilterKey =
  (typeof entries)[number] | "sort" | "q" | "darmowe" | "certyfikat" | "strona";
export type Filters = Partial<Record<FilterKey, string>>;
export const pageSize = 12;

export function parseFilters(
  params: SearchParams,
  categoryNames: Record<string, string> = filterOptions.kategoria,
): Filters {
  const selected: Filters = {};
  for (const key of [...entries, "sort"] as const) {
    const value = params[key];
    if (
      typeof value === "string" &&
      Object.hasOwn(
        key === "kategoria" ? categoryNames : filterOptions[key],
        value,
      )
    )
      selected[key] = value;
  }
  for (const key of ["darmowe", "certyfikat"] as const) {
    if (params[key] === "1") selected[key] = "1";
  }
  if (typeof params.q === "string" && params.q.trim())
    selected.q = params.q.trim().slice(0, 100);
  if (typeof params.strona === "string" && /^[1-9]\d{0,5}$/.test(params.strona))
    selected.strona = params.strona;
  return selected;
}

export function catalogHref(filters: Filters = {}, changes: Filters = {}) {
  const base = { ...filters, strona: undefined, ...changes };
  const query = new URLSearchParams(
    Object.entries(base).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
  return query.size ? `/kursy?${query}` : "/kursy";
}

export function matchesQuery(
  text: string,
  course: Course,
  categoryName = categoryById[course.category]?.name ?? "",
) {
  const terms = normalize(text).split(/\s+/).filter(Boolean);
  const field = normalize(
    [course.title, course.summary, categoryName, ...course.tags].join(" "),
  );
  return terms.every((term) => field.includes(term));
}

export function filterCourses(
  courses: Course[],
  filters: Filters,
  categoryNames: Record<string, string> = filterOptions.kategoria,
) {
  const results = courses.filter(
    (course) =>
      course.status !== "draft" &&
      (!filters.q ||
        matchesQuery(filters.q, course, categoryNames[course.category])) &&
      (!filters.kategoria || course.category === filters.kategoria) &&
      (!filters.poziom || course.level === filters.poziom) &&
      (!filters.cena ||
        (filters.cena === "do30"
          ? course.price < 3000
          : course.price >= 3000)) &&
      (!filters.format ||
        course.formats.some((value) => value === filters.format)) &&
      (!filters.dostepnosc || course.status === filters.dostepnosc) &&
      (!filters.darmowe || course.price === 0) &&
      (!filters.certyfikat || course.certificate),
  );
  switch (filters.sort) {
    case "cena_rosnaco":
      return results.sort((left, right) => left.price - right.price);
    case "cena_malejaco":
      return results.sort((left, right) => right.price - left.price);
    case "nazwa":
      return results.sort((left, right) =>
        left.title.localeCompare(right.title, "pl"),
      );
    case "najnowsze":
      return results.sort((left, right) =>
        (right.publishedAt ?? "").localeCompare(left.publishedAt ?? ""),
      );
    default:
      return results;
  }
}
