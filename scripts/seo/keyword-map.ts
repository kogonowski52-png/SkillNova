import { allCourses } from "../../src/data/catalog";
import { bundles, paths } from "../../src/data/offers";
import { articles } from "../../src/data/editorial";
import { articleTopic } from "../../src/data/blog-topics";

let document = `# Robocza mapa intencji SEO

Propozycje wynikają z publicznych programów zapowiedzi i ich celów. Pierwszych 40 wpisów wymaga porównania z prywatną wersją programu podczas odbioru. Pytania to hipotezy do recenzji redakcyjnej. Wpisy nie zmieniają zatwierdzonych metadanych i nie są publikowane przez aplikację. Zestaw odtworzysz przez \`tsx scripts/seo/keyword-map.ts\`.

`;

for (const course of allCourses.filter(
  ({ status }) => status === "coming_soon",
)) {
  const id = Number(course.id.slice(3));
  const [goal, alternative] = course.goals;
  const related = allCourses
    .filter(
      (item) => item.slug !== course.slug && item.subject === course.subject,
    )
    .sort(
      (left, right) =>
        Math.abs(Number(left.id.slice(3)) - id) -
        Math.abs(Number(right.id.slice(3)) - id),
    )
    .slice(0, 2);
  const links = related
    .map((item) => `[${item.title}](https://kursavio.pl/kursy/${item.slug})`)
    .join(", ");
  const topicArticles = articles.filter(
    (article) => articleTopic(article.category)?.category === course.category,
  );
  const suggested = [
    ...topicArticles.map(
      (article) =>
        `[${article.title}](https://kursavio.pl/blog/${article.slug})`,
    ),
    ...bundles
      .filter((offer) => offer.courses.includes(id))
      .slice(0, 1)
      .map(
        (bundle) =>
          `[Pakiet: ${bundle.title}](https://kursavio.pl/pakiety/${bundle.slug})`,
      ),
    ...paths
      .filter((offer) => offer.courses.includes(id))
      .slice(0, 1)
      .map(
        (path) =>
          `[Ścieżka: ${path.title}](https://kursavio.pl/sciezki/${path.slug})`,
      ),
  ].join(", ");
  document += `## ${course.id} · ${course.title}

- Tytuł SEO: ${course.title} – program kursu
- Opis SEO: ${course.summary.split(". Program opiera")[0].replace(/[.]$/, "")}. W planie: ${goal.toLocaleLowerCase("pl")}${alternative ? ` oraz ${alternative.toLocaleLowerCase("pl")}` : ""}.
- Intencja i frazy: wybór programu do praktycznego zadania „${goal}”. Fraza główna „${course.title}”. Propozycje dodatkowe: ${course.goals.join(", ")}.
- Pytania: Jakich podstaw potrzebuję, żeby przećwiczyć zagadnienie „${goal}”? Czy zapowiedź obejmuje ćwiczenie „${alternative ?? goal}”?
- Powiązane kursy: ${links || "do wyboru podczas recenzji"}.
- Artykuł, pakiet lub ścieżka: ${suggested || "do rozważenia po przygotowaniu treści"}.

`;
}

process.stdout.write(document.trimEnd() + "\n");
