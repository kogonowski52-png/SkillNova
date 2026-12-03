import Link from "next/link";
import { z } from "zod";
import { AccountShell } from "@/components/account/shell";
import { SupportForm } from "@/components/admin/forms";
import { requireAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { adminDate, list, param, str, num, type Query } from "@/lib/admin/data";
import { meta } from "@/lib/seo";
import "../../../admin.css";

export const metadata = meta(
  "Moje zgłoszenia",
  "Sprawy zgłoszone do obsługi Kursavio.",
  "/panel/zgloszenia",
  { index: false },
);
export default async function MyCases({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const account = await requireAccount("/panel/zgloszenia");
  const db = await authDatabase();
  const q = param(await searchParams, "sprawa");
  const id = z.uuid().safeParse(q).success ? q : "";
  const [response, detail] = await Promise.all([
    db?.rpc("support_self", {}),
    id ? db?.rpc("support_self", { case_id: id }) : null,
  ]);
  const selected = list(detail?.data)[0];
  return (
    <AccountShell
      current="/panel/zgloszenia"
      title="Moje zgłoszenia"
      name={account.profile.first_name}
      intro="Napisz do obsługi i sprawdź odpowiedzi w swoich sprawach."
    >
      <div className="adm-support adm-stack">
        <section className="exam-card">
          <h2>Moje sprawy</h2>
          {list(response?.data).length ? (
            <ul>
              {list(response?.data).map((row) => (
                <li key={str(row.id)}>
                  <Link href={"/panel/zgloszenia?sprawa=" + str(row.id)}>
                    {str(row.title)}
                  </Link>{" "}
                  · {adminDate(row.updated_at)}
                </li>
              ))}
            </ul>
          ) : (
            <p>Brak zgłoszeń.</p>
          )}
        </section>
        {selected && (
          <section className="exam-card adm-stack">
            <h2>{str(selected.title)}</h2>
            <p>{str(selected.body)}</p>
            {list(selected.messages).map((message) => (
              <div className="adm-thread" key={num(message.id)}>
                <b>
                  {message.kind === "reply"
                    ? "Odpowiedź obsługi"
                    : "Twoja wiadomość"}
                </b>
                <small>{adminDate(message.date, true)}</small>
                <p>{str(message.body)}</p>
              </div>
            ))}
            {selected.status !== "closed" && <SupportForm id={id} />}
          </section>
        )}
        <section className="exam-card adm-stack">
          <h2>Nowe zgłoszenie</h2>
          <SupportForm />
        </section>
      </div>
    </AccountShell>
  );
}
