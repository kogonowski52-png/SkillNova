import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCard } from "@/components/course-card";
import { FavoritesList } from "@/components/favorites";
import { getCatalog } from "@/lib/catalog";
import { getAccount } from "@/lib/auth/session";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Ulubione",
  "Kursy zapisane na tym urządzeniu.",
  "/ulubione",
  { index: false },
);

export default async function FavoritesPage() {
  const { courses: publicCourses } = await getCatalog();
  const account = await getAccount();
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb items={[["Ulubione", "/ulubione"]]} jsonLd={false} />
          <h1>Ulubione kursy</h1>
          <p>
            {account
              ? "Twoja lista synchronizuje się z kontem."
              : "Twoja lista jest zapisywana w tej przeglądarce."}
          </p>
        </div>
      </div>
      <section className="section container">
        <FavoritesList
          entries={publicCourses.map((course) => ({
            slug: course.slug,
            card: <CourseCard key={course.id} course={course} />,
          }))}
        />
      </section>
    </>
  );
}
