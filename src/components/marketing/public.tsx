import Link from "next/link";
import { ArrowRight, Bell, BookOpen, Check, Mail } from "lucide-react";
import { subscribeMarketing } from "@/lib/marketing/actions";
import { consentPurposes } from "@/lib/marketing/model";
import { marketingConfig } from "@/lib/marketing/transport";
import { Button } from "@/components/ui/button";
import "./marketing.css";

export const marketingAnswers: Record<string, string> = {
  zapis:
    "Jeżeli zapis jest dostępny dla tego adresu testowego, wiadomość z potwierdzeniem pojawi się w Mailpit.",
  potwierdzono: "Wybrana zgoda została potwierdzona.",
  link: "Ten link nie jest już aktywny. Możesz rozpocząć nowy zapis.",
  wypis: "Wniosek o wycofanie zgody został przyjęty.",
};

export function Signup({
  course,
  compact = false,
}: {
  course?: string;
  compact?: boolean;
}) {
  const kind = course ? "interest" : "newsletter";
  const Icon = course ? Bell : Mail;
  return (
    <section
      className={`marketing-signup ${compact ? "marketing-signup-compact" : ""}`}
    >
      <Icon size={22} aria-hidden />
      <div>
        <h2>
          {course ? "Powiadom mnie o dostępności" : "Newsletter Kursavio"}
        </h2>
        <p>
          {course
            ? "Zapis dotyczy tej zapowiedzi."
            : "Porady i wiadomości o programach Akademii."}
        </p>
        {marketingConfig() ? (
          <form action={subscribeMarketing} className="marketing-form">
            <input type="hidden" name="purpose" value={kind} />
            <input type="hidden" name="scope" value={course ?? ""} />
            <label>
              {compact ? "E-mail do newslettera" : "Adres e-mail"}{" "}
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="adres@example.test"
                maxLength={180}
              />
            </label>
            <label className="marketing-trap" aria-hidden>
              Firma <input tabIndex={-1} autoComplete="off" name="company" />
            </label>
            <label className="marketing-check">
              <input type="checkbox" name="accept" value="yes" required />
              {consentPurposes[kind][1]}
            </label>
            <p>
              Potwierdzenie trafi do testowej skrzynki Mailpit.{" "}
              <Link href="/polityka-prywatnosci">Zasady prywatności</Link>
            </p>
            <Button type="submit">
              {course
                ? "Powiadom mnie"
                : compact
                  ? "Zapisz się do newslettera"
                  : "Wyślij potwierdzenie"}{" "}
              <ArrowRight size={17} />
            </Button>
          </form>
        ) : (
          <p>
            {course
              ? "Zapis zainteresowania w przygotowaniu."
              : "Zapisy w przygotowaniu. Poznaj zakres newslettera."}
            {compact && (
              <Link className="text-link" href="/newsletter">
                Zobacz newsletter <ArrowRight size={16} />
              </Link>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

export function NewsletterIntro() {
  return (
    <div className="marketing-masthead">
      <div className="container marketing-masthead-grid">
        <div>
          <span className="marketing-tag">
            <Mail size={17} /> Kursavio
          </span>
          <h1>Nauka, do której warto wracać</h1>
          <p>
            Praktyczna wskazówka do wypróbowania i najnowsze informacje o
            Kursavio w Twojej skrzynce.
          </p>
          <Link className="marketing-light-button" href="#zapis">
            Przejdź do zapisu <ArrowRight size={18} />
          </Link>
        </div>
        <div className="marketing-letter" aria-hidden>
          <span>
            <BookOpen size={34} />
          </span>
          <strong>
            Jedna wskazówka.
            <br />
            Jeden krok dalej.
          </strong>
          <div>
            <Check size={18} /> Excel, AI i projektowanie
          </div>
          <div>
            <Check size={18} /> Nowe programy Akademii
          </div>
        </div>
      </div>
    </div>
  );
}
