import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/shell";
import { AdminForms } from "@/components/account/settings";
import { mayAdminister, requireAccount } from "@/lib/auth/session";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Administracja",
  "Administracja Kursavio.",
  "/administracja",
  { index: false },
);
export default async function AdminPage() {
  const account = await requireAccount("/administracja");
  if (!mayAdminister(account.role)) notFound();
  return (
    <AccountShell
      current="/administracja"
      title="Administracja"
      name={account.profile.first_name}
      intro="Zarządzaj dostępem i rolami. Zmiany są rejestrowane."
    >
      <Link href="/administracja/certyfikaty" className="exam-link">
        Administracja certyfikatami
      </Link>
      <AdminForms canChangeRoles={account.role === "superadmin"} />
    </AccountShell>
  );
}
