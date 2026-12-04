import { categories } from "../src/data/categories";
import { bundles, paths } from "../src/data/offers";
import {
  publicCourses,
  featuredCourses,
  sampleLesson,
} from "../src/data/catalog";
import { pricing } from "../src/data/pricing";

const sql = (value: string | number | boolean | null): string => {
  if (value === null) return "null";
  if (typeof value !== "string") return String(value);
  return "'" + value.replaceAll("'", "''") + "'";
};

const print = (
  table: string,
  columns: string,
  values: Parameters<typeof sql>[0][],
) =>
  console.log(
    `insert into public.${table} (${columns}) values (${values.map(sql).join(", ")}) on conflict do nothing;`,
  );

console.log(
  "begin;\nset local standard_conforming_strings = on;\ndo $kursavio_seed$\nbegin",
);
console.log(
  "  insert into app_private.catalog_imports(id) values ('stage2-initial-v1') on conflict do nothing;\n  if not found then return; end if;",
);
categories.forEach((c, i) => {
  print(
    "categories",
    "id, name, short, description, color, tint, icon, position",
    [c.id, c.name, c.short, c.description, c.color, c.tint, c.icon, i],
  );
  c.subjects.forEach((name, j) =>
    print("subcategories", "category_id, name, position", [c.id, name, j]),
  );
});
publicCourses.forEach((c, i) => {
  const featured = featuredCourses.findIndex((f) => f.id === c.id);
  print(
    "courses",
    "id, slug, category_id, subject, status, access, current_version, published_at, position, featured_position",
    [
      c.id,
      c.slug,
      c.category,
      c.subject,
      c.status,
      c.access ?? "paid",
      c.version,
      c.publishedAt ?? null,
      i,
      featured >= 0 ? featured : null,
    ],
  );
  console.log("if found then");
  const fields = {
    summary: c.summary,
    description: c.description,
    goals: c.goals,
    audience: c.audience,
    prerequisites: c.prerequisites,
    moduleCount: c.moduleCount,
    lessonCount: c.lessonCount,
    minutes: c.minutes,
    formats: c.formats,
    cover: c.cover,
    tags: c.tags,
    seo: c.seo,
    certificate: c.certificate,
    expertReview: c.expertReview,
  };
  print("course_versions", "course_id, version, title, level, catalog_fields", [
    c.id,
    c.version,
    c.title,
    c.level,
    JSON.stringify(fields),
  ]);
  c.modules.forEach((m, j) => {
    print("modules", "course_id, version, position, outline_title", [
      c.id,
      c.version,
      j + 1,
      m.title,
    ]);
    m.lessons.forEach((l, k) => {
      const body = j === 0 && k === 0 ? sampleLesson(c.slug) : null;
      print(
        "lessons",
        "course_id, version, module_position, position, outline_title, public_preview",
        [c.id, c.version, j + 1, k + 1, l, !!body],
      );
      if (body)
        print(
          "lesson_bodies",
          "course_id, version, module_position, position, markdown",
          [c.id, c.version, j + 1, k + 1, body],
        );
    });
  });
  const priceId = `course:${c.id}`;
  print("products", "id, course_id", [priceId, c.id]);
  print("prices", "product_id, amount_grosze", [priceId, c.price]);
  console.log("end if;");
});
for (const [kind, offers] of [
  ["pakiety", bundles],
  ["sciezki", paths],
] as const) {
  offers.forEach((o, i) => {
    // All skills come from the versioned seed. ARRAY members are encoded as SQL literals.
    console.log(`insert into public.offers (kind, slug, title, category_id, art, hours, level, skills, position)
      values (${[kind, o.slug, o.title, o.category, o.art, o.hours, o.level].map(sql).join(", ")}, array[${o.skills.map(sql).join(", ")}], ${i}) on conflict do nothing;`);
    console.log("if found then");
    const id = `${kind}:${o.slug}`;
    o.courses.forEach((course, j) =>
      print("offer_courses", "kind, offer_slug, course_id, position", [
        kind,
        o.slug,
        `SN-${String(course).padStart(3, "0")}`,
        j,
      ]),
    );
    print("products", "id, offer_kind, offer_slug", [id, kind, o.slug]);
    print("prices", "product_id, amount_grosze", [id, o.price]);
    console.log("end if;");
  });
}
for (const [days, amount] of [
  [30, pricing.subscription.monthly],
  [365, pricing.subscription.yearly],
]) {
  const id = `premium:${days}`;
  print("products", "id, premium_days", [id, days]);
  print("prices", "product_id, amount_grosze", [id, amount]);
}
console.log("end\n$kursavio_seed$;");
console.log(`do $offers$ begin
  if to_regprocedure('app_private.offer_backfill_drafts()') is not null then
    perform app_private.offer_backfill_drafts();
    perform app_private.offer_seed_proposals();
  end if;
end $offers$;
commit;`);
