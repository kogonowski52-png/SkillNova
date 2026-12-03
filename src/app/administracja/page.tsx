import { Dashboard } from "@/components/admin/dashboard";
import type { Query } from "@/lib/admin/data";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <Dashboard query={await searchParams} />;
}
