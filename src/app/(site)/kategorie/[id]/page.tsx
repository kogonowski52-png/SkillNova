import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/breadcrumb";
import { CategoryIcon, categoryStyle } from "@/components/category-visual";
import { CourseCard } from "@/components/course-card";
import { SectionIntro } from "@/components/sections";
import { getCatalog } from "@/lib/catalog";
import Image from "next/image";
import { pageMeta, redirectOldPath } from "@/lib/website";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const category = (await getCatalog()).categoryById[id];
  if (!category) {
    await redirectOldPath("/kategorie/" + id);
    notFound();
  }
  return pageMeta(
    category.seo?.title || category.name,
    category.seo?.description || category.description,
    `/kategorie/${id}`,
    {
      index: false,
      image: category.image ?? undefined,
    },
  );
}

export default async function CategoryPage({ params }: Props) {
  const { id } = await params;
  const category = (await getCatalog()).categoryById[id];
  if (!category) {
    await redirectOldPath("/kategorie/" + id);
    notFound();
  }
  const courses = (await getCatalog()).courses.filter(
    (item) => item.category === id,
  );
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb
            items={[
              ["Kursy", "/kursy"],
              [category.name, `/kategorie/${id}`],
            ]}
            jsonLd={false}
          />
          <span className="eyebrow" style={categoryStyle(category)}>
            <CategoryIcon category={category} /> Kategoria
          </span>
          <h1>{category.name}</h1>
          <p>{category.description}</p>
          {category.image && (
            <Image src={category.image} alt="" width={300} height={180} />
          )}
        </div>
      </div>
      <section className="section container">
        <SectionIntro
          title="Kursy w tej kategorii"
          action={["Filtruj kursy", `/kursy?kategoria=${id}`]}
        />
        <div className="course-grid">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </section>
    </>
  );
}
