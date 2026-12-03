import { StudioCoursePage } from "@/components/studio/course-page";
import type { Query } from "@/lib/admin/data";
export default async function StudioCourseRoute({
  params,
  searchParams,
}: {
  params: Promise<{ course: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ course }, query] = await Promise.all([params, searchParams]);
  return <StudioCoursePage id={course} query={query} />;
}
