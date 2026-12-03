import { StudioCoursePage } from "@/components/studio/course-page";
import type { Query } from "@/lib/admin/data";
export default async function StudioSectionRoute({
  params,
  searchParams,
}: {
  params: Promise<{ course: string; section: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ course, section }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  return <StudioCoursePage id={course} section={section} query={query} />;
}
