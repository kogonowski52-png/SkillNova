import { need } from "@/lib/admin/data";
import "../../studio.css";

export default async function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await need("academy");
  return <div className="studio-root">{children}</div>;
}
