import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  allCourses,
  featuredCourses,
  findCourse,
  publishedCourses,
  sampleLesson,
} from "../src/data/catalog";
import { categories } from "../src/data/categories";
import { bundles, paths } from "../src/data/offers";
import { catalogSchema, priceLabel } from "../src/domain/course";
import { normalize, toSlug } from "../src/domain/text";
import {
  catalogHref,
  filterCourses,
  parseFilters,
} from "../src/domain/filters";

describe("katalog", () => {
  it("obejmuje 100 różnych planów, poprawny program i 16 różnych kompozycji w grupie polecanej", () => {
    const planned = allCourses.filter(
      (course) => course.status === "coming_soon",
    );
    expect(planned).toHaveLength(100);
    expect(
      categories.map(
        (category) =>
          planned.filter((course) => course.category === category.id).length,
      ),
    ).toEqual([15, 15, 10, 10, 10, 10, 10, 10, 5, 5]);
    expect(catalogSchema.safeParse(allCourses).success).toBe(true);
    expect(new Set(featuredCourses.map(({ cover }) => cover.art)).size).toBe(
      16,
    );
  });
  it("ma tylko jedną opublikowaną pozycję z publiczną bezpłatną treścią", () => {
    expect(publishedCourses).toHaveLength(1);
    expect(publishedCourses[0].price).toBe(0);
    expect(sampleLesson(publishedCourses[0].slug)).toContain("Ćwiczenie");
    expect(sampleLesson("chatgpt-od-podstaw")).toBeNull();
    expect(findCourse("brak")).toBeUndefined();
  });
  it("odrzuca duplikaty oraz publikację przed recenzją", () => {
    expect(
      catalogSchema.safeParse([allCourses[0], allCourses[0]]).success,
    ).toBe(false);
    expect(
      catalogSchema.safeParse([{ ...publishedCourses[0], expertReview: true }])
        .success,
    ).toBe(false);
  });
  it("wiąże wszystkie pakiety i ścieżki z istniejącymi kursami", () => {
    expect(bundles).toHaveLength(6);
    expect(paths).toHaveLength(8);
    const ids = new Set(allCourses.map((course) => Number(course.id.slice(3))));
    expect(
      [...bundles, ...paths].every((offer) =>
        offer.courses.every((id) => ids.has(id)),
      ),
    ).toBe(true);
  });
  it("normalizuje polskie znaki i wyświetla grosze w PLN", () => {
    expect(normalize("ŁÓDŹ")).toBe("lodz");
    expect(toSlug("Skuteczna sprzedaż na OLX")).toBe(
      "skuteczna-sprzedaz-na-olx",
    );
    expect(priceLabel(3999)).toMatch(/39,99\s+zł/);
    expect(priceLabel(24900)).toMatch(/249\s+zł/);
  });
  it("przyjmuje poprawne wartości URL i pomija błędne pola", () => {
    expect(
      parseFilters({
        q: " Sprzedaż ",
        strona: "0",
        kategoria: "ecommerce",
        sort: "nazwa",
        certyfikat: "2",
        cena: ["do30", "od30"],
      }),
    ).toEqual({ q: "Sprzedaż", kategoria: "ecommerce", sort: "nazwa" });
    expect(catalogHref({ q: "żółć", strona: "4" }, { darmowe: "1" })).toBe(
      "/kursy?q=%C5%BC%C3%B3%C5%82%C4%87&darmowe=1",
    );
  });
  it("wyszukuje bez znaków diakrytycznych i nigdy nie zwraca wersji roboczych", () => {
    const draft = { ...allCourses[0], status: "draft" } as const;
    expect(filterCourses([draft], {})).toEqual([]);
    const results = filterCourses(allCourses, {
      q: "sprzedaz allegro",
      kategoria: "ecommerce",
      dostepnosc: "coming_soon",
    });
    expect(results.map(({ slug }) => slug)).toEqual(["sprzedaz-na-allegro"]);
  });
  it("łączy filtry i sortuje po cenie bez zmiany danych źródłowych", () => {
    const results = filterCourses(allCourses, {
      kategoria: "excel",
      certyfikat: "1",
      format: "pdf",
      cena: "od30",
      sort: "cena_malejaco",
    });
    expect(results.length).toBeGreaterThan(1);
    expect(
      results.every(
        (course) =>
          course.price >= 3000 &&
          course.formats.includes("pdf") &&
          course.certificate,
      ),
    ).toBe(true);
    expect(results.map(({ price }) => price)).toEqual(
      results.map(({ price }) => price).sort((a, b) => b - a),
    );
    expect(allCourses[0].id).toBe("SN-001");
  });
});

it("mapuje 100 zapowiedzi na 100 odrębnych plików okładek WebP", async () => {
  const planned = allCourses.filter(
    (course) => course.status === "coming_soon",
  );
  const assetHashes = await Promise.all(
    planned.map(async ({ slug, cover }) => {
      expect(cover.asset).toBe(slug);
      const bytes = await readFile(
        new URL(`../public/images/courses/${slug}.webp`, import.meta.url),
      );
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      return createHash("sha256").update(bytes).digest("hex");
    }),
  );
  expect(new Set(assetHashes).size).toBe(planned.length);
});

it("wycenia wszystkie zapowiedzi według poziomu, podaje grosze i pozostawia jedną bezpłatną próbkę", () => {
  const planned = allCourses.filter(
    (course) => course.status === "coming_soon",
  );
  expect(planned).toHaveLength(100);
  for (const course of planned) {
    expect(course.price).toBe(
      course.level === "podstawowy"
        ? 2999
        : course.level === "sredni"
          ? 3999
          : course.minutes >= 420
            ? 5999
            : 4999,
    );
  }
  expect(
    allCourses.filter((course) => course.price === 0).map(({ id }) => id),
  ).toEqual(["SN-101"]);
  expect(allCourses.find(({ id }) => id === "SN-001")?.price).toBe(2999);
  expect(allCourses.find(({ id }) => id === "SN-016")?.price).toBe(2999);
});
