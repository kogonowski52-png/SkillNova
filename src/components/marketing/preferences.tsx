import Link from "next/link";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addPreference,
  confirmMarketing,
  withdrawMarketing,
  accountMarketing,
} from "@/lib/marketing/actions";
import {
  consentPurposes,
  preferencesSchema,
  tokenSchema,
} from "@/lib/marketing/model";
import { marketingConfig, marketingMachine } from "@/lib/marketing/transport";
import "./marketing.css";

export function PreferenceOptions({
  token,
  account = false,
}: {
  token?: string;
  account?: boolean;
}) {
  return (
    <div className="marketing-grid">
      {(["newsletter", "offers", "cart", "attribution"] as const).map(
        (purpose) => (
          <form
            key={purpose}
            action={account ? accountMarketing : addPreference}
            className="marketing-form marketing-card"
          >
            <input type="hidden" name="operation" value="subscribe" />
            <input type="hidden" name="token" value={token ?? ""} />
            <input type="hidden" name="purpose" value={purpose} />
            <h3>{consentPurposes[purpose][0]}</h3>
            <label className="marketing-check">
              <input type="checkbox" name="accept" value="yes" required />
              {consentPurposes[purpose][1]}
            </label>
            <Button type="submit" variant="outline">
              Potwierdź wybór e-mailem
            </Button>
          </form>
        ),
      )}
    </div>
  );
}

export function CurrentPreferences({
  data,
  token,
  account = false,
}: {
  data: unknown;
  token?: string;
  account?: boolean;
}) {
  const rows = preferencesSchema.safeParse(data).data ?? [];
  return (
    <div className="marketing-stack">
      {!rows.length && <p>Brak zapisów dla tej sesji.</p>}
      {rows.map((item) => (
        <article className="marketing-card marketing-preference" key={item.id}>
          <div>
            <strong>
              {consentPurposes[item.purpose][0]}
              {item.scope ? " · " + item.scope : ""}
            </strong>
            <p>
              {item.withdrawn
                ? "Wycofana"
                : item.confirmed
                  ? "Potwierdzona"
                  : "Czeka na potwierdzenie"}
            </p>
          </div>
          {!item.withdrawn && (
            <form action={account ? accountMarketing : withdrawMarketing}>
              <input type="hidden" name="operation" value="withdraw" />
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="token" value={token ?? ""} />
              <Button type="submit" variant="outline">
                Wycofaj zgodę
              </Button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}

const text = {
  confirm: [
    "Potwierdź zapis",
    "Potwierdzenie zapisze Twój wybór. Samo otwarcie linku nie zmienia zgody.",
    "Potwierdzam zapis",
  ],
  withdraw: [
    "Wypisz się z komunikacji",
    "Po zatwierdzeniu zatrzymamy oczekujące wiadomości marketingowe.",
    "Wypisz mnie",
  ],
  preferences: [
    "Twoje preferencje",
    "Sprawdź zakres zapisów albo wycofaj wybraną zgodę.",
    "",
  ],
} as const;
export async function PreferencePage({
  mode,
  token: raw,
}: {
  mode: keyof typeof text;
  token?: string;
}) {
  const [title, description, label] = text[mode];
  const token = tokenSchema.safeParse(raw).data;
  const eligible = !!token && !!marketingConfig();
  let data: unknown = null;
  if (eligible && mode === "preferences") {
    try {
      data = await marketingMachine("preferences", { token });
    } catch {
      data = null;
    }
  }
  return (
    <section className="container section marketing-narrow">
      <div className="marketing-card">
        <Shield size={25} />
        <h1>{title}</h1>
        <p>{description}</p>
        {eligible && mode !== "preferences" && (
          <form
            action={mode === "confirm" ? confirmMarketing : withdrawMarketing}
            className="marketing-form"
          >
            <input type="hidden" name="token" value={token} />
            <Button type="submit">{label}</Button>
          </form>
        )}
        {eligible && mode === "withdraw" && (
          <Link
            className="text-link"
            href={`/newsletter/preferencje?token=${token}`}
          >
            Zmień poszczególne preferencje
          </Link>
        )}
        {!eligible && (
          <p>
            Użyj linku z wiadomości Kursavio albo otwórz ustawienia swojego
            konta.
          </p>
        )}
      </div>
      {eligible && mode === "preferences" && (
        <>
          <CurrentPreferences data={data} token={token} />
          {data && <PreferenceOptions token={token} />}
        </>
      )}
    </section>
  );
}
