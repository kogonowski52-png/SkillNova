import Link from "next/link";
import { Gift } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { Button } from "@/components/ui/button";
import { list, obj, str } from "@/lib/admin/data";
import { requireAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { accountMarketing } from "@/lib/marketing/actions";
import { marketingConfig } from "@/lib/marketing/transport";
import { commerceMetadata } from "@/lib/commerce/server";

const path = "/panel/polecenia";
export const metadata = commerceMetadata;
const states: Record<string, string> = {
  joined: "W oczekiwaniu na zakup",
  qualified: "Kwalifikacja w toku",
  rewarded: "Przyznano kod",
  rejected: "Warunki niespełnione",
  review: "Sprawa do wyjaśnienia",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ kod?: string; stan?: string }>;
}) {
  const account = await requireAccount(path);
  const enabled = !!marketingConfig();
  const result = enabled
    ? await (
        await authDatabase()
      )?.rpc("marketing_customer", { operation: "read" })
    : null;
  const data = obj(result?.data);
  const received = obj(data.received);
  const query = await searchParams;
  const own = str(data.link);
  return (
    <AccountShell
      title="Polecenia"
      current={path}
      name={account.profile.first_name}
      intro="Udostępnij swój link osobie, która chce poznać Kursavio."
    >
      <article className="marketing-card">
        <Gift size={26} />
        <h2>Zasady próby</h2>
        <p>
          Nowa osoba może użyć testowego kodu 10% przy pierwszym kwalifikowanym
          zamówieniu od 29,99 zł. Kod polecającego o wartości 10 zł jest
          przyznawany po zapłacie, realizacji i zakończeniu siedmiodniowego
          okresu kwalifikacji.
        </p>
        {enabled ? (
          own ? (
            <label className="marketing-form">
              Twój link{" "}
              <input
                readOnly
                value={`${marketingConfig()?.origin}${path}?kod=${own}`}
              />
            </label>
          ) : (
            <form action={accountMarketing}>
              <input type="hidden" name="operation" value="link" />
              <Button type="submit">Utwórz mój link</Button>
            </form>
          )
        ) : (
          <p>Program poleceń w przygotowaniu.</p>
        )}
      </article>
      {enabled && (
        <div className="marketing-stack">
          {query.stan && (
            <p className="marketing-notice" role="status">
              {query.stan === "ok"
                ? "Polecenie zostało zapisane."
                : "Kod polecenia jest niedostępny."}
            </p>
          )}
          <article className="marketing-card">
            <h2>Otrzymane polecenie</h2>
            {received.code ? (
              <>
                <strong>{str(received.code)}</strong>
                <p>{states[str(received.status)]}</p>
                <Link
                  className="text-link"
                  href={`/koszyk?kod=${str(received.code)}`}
                >
                  Otwórz koszyk z kodem
                </Link>
              </>
            ) : (
              <form action={accountMarketing} className="marketing-form">
                <input type="hidden" name="operation" value="join" />
                <label>
                  Kod polecenia{" "}
                  <input
                    required
                    name="code"
                    defaultValue={query.kod}
                    maxLength={40}
                  />
                </label>
                <Button type="submit">Użyj polecenia</Button>
              </form>
            )}
          </article>
          <article className="marketing-card">
            <h2>Historia moich poleceń</h2>
            {list(data.history).length ? (
              <ul>
                {list(data.history).map((row) => (
                  <li key={str(row.id)}>
                    {states[str(row.status)]}
                    {row.reward ? (
                      <span>
                        {" "}
                        ·{" "}
                        <Link href={`/koszyk?kod=${str(row.reward)}`}>
                          {str(row.reward)}
                        </Link>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Brak poleceń do wyświetlenia.</p>
            )}
          </article>
        </div>
      )}
    </AccountShell>
  );
}
