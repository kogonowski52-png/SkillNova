import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  FlaskConical,
  ReceiptText,
} from "lucide-react";
import type { ReactNode } from "react";
import { TestFlag } from "./cart";
import {
  accessPolicy,
  fulfillmentLabels,
  gross,
  productNames,
  statusLabels,
  type Cart,
  type Order,
} from "@/lib/commerce/model";
import { Button } from "@/components/ui/button";

export function CommerceHeading({
  title,
  intro,
  step,
  test,
}: {
  title: string;
  intro: string;
  step: 1 | 2 | 3;
  test: boolean;
}) {
  return (
    <section className="commerce-heading">
      <div className="container commerce-heading-inner">
        <div>
          {test && <TestFlag />}
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        {test && (
          <ol className="commerce-steps" aria-label="Etapy zamówienia">
            {["Koszyk", "Zamówienie", "Płatność"].map((label, index) => (
              <li
                key={label}
                aria-current={index + 1 === step ? "step" : undefined}
              >
                <span>
                  {index + 1 < step ? <Check size={14} /> : index + 1}
                </span>
                {label}
                {index < 2 && (
                  <ChevronRight className="commerce-step-arrow" size={14} />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export function CheckoutSummary({ cart }: { cart: Cart }) {
  return (
    <aside className="commerce-summary" aria-label="Podsumowanie zamówienia">
      <div>
        <TestFlag />
        <h2>Podsumowanie</h2>
        <ul className="commerce-breakdown">
          {cart.items.map(
            (item) =>
              item.available && (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{accessPolicy(item.accessDays)}</small>
                    {item.plannedStart && (
                      <small>
                        Przewidywany start{" "}
                        {new Date(item.plannedStart).toLocaleString("pl-PL", {
                          timeZone: "Europe/Warsaw",
                        })}
                      </small>
                    )}
                  </div>
                  <b>{gross(item.amount)}</b>
                </li>
              ),
          )}
        </ul>
        {cart.discount && (
          <p>
            Kod {cart.discount.code} · rabat {gross(cart.discount.amount)}
          </p>
        )}
        <div className="commerce-amount">
          <span>Razem do zapłaty</span>
          <strong>{gross(cart.total ?? cart.subtotal)}</strong>
        </div>
        <p>
          Po potwierdzeniu symulowanej płatności materiały odblokują się w
          panelu kursanta.
        </p>
      </div>
      <div className="commerce-summary-foot">
        <ReceiptText size={20} />
        <span>
          Wartość wyrażona w PLN. Potwierdzenie będzie dostępne w historii
          zamówień.
        </span>
      </div>
    </aside>
  );
}

export function SalesStatus({ order }: { order: Order }) {
  return (
    <div className="commerce-statuses">
      <span data-state={order.status}>{statusLabels[order.status]}</span>
      <span data-state={order.fulfillment}>
        {fulfillmentLabels[order.fulfillment]}
      </span>
    </div>
  );
}

export function orderDate(value: string) {
  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Warsaw",
  }).format(new Date(value));
}

export function OrderHero({
  order,
  waiting,
  hotPayOffline = false,
}: {
  order: Order;
  waiting: boolean;
  hotPayOffline?: boolean;
}) {
  const received = order.fulfillment === "fulfilled";
  const issue =
    order.status === "failed" ||
    order.status === "cancelled" ||
    order.status === "expired" ||
    order.fulfillment === "needs_review";
  const Icon = received ? Check : issue ? CircleAlert : Clock3;
  const title = received
    ? "Możesz już rozpocząć naukę"
    : order.fulfillment === "needs_review"
      ? "Sprawdzamy realizację zamówienia"
      : order.status === "paid"
        ? "Płatność potwierdzona. Przyznajemy dostęp"
        : order.status === "failed"
          ? order.latestAttempt === "cancelled"
            ? "Próba płatności została anulowana"
            : order.latestAttempt === "expired"
              ? "Próba płatności wygasła"
              : "Płatność testowa się nie powiodła"
          : statusLabels[order.status];
  return (
    <div
      className={`commerce-order-hero ${received ? "is-ready" : issue ? "is-issue" : ""}`}
    >
      <span className="commerce-order-icon">
        <Icon size={28} />
      </span>
      <div>
        <TestFlag />
        <h2>{title}</h2>
        <p>
          {received
            ? "Kursy z tego zamówienia znajdziesz również w Moich kursach."
            : waiting
              ? hotPayOffline
                ? "Oczekujemy na potwierdzenie płatności testowej. Status zmieni się po zweryfikowanej notyfikacji."
                : "Symulator zaplanował potwierdzenie. Status zmieni się po przetworzeniu zdarzenia."
              : order.status === "failed"
                ? "Jeśli zamówienie jest nadal ważne, możesz wykonać nową próbę."
                : "Status pochodzi z rejestru zamówień Kursavio."}
        </p>
        <SalesStatus order={order} />
      </div>
    </div>
  );
}

export function OrderItems({ order }: { order: Order }) {
  return (
    <section className="commerce-sheet">
      <div className="commerce-section-title">
        <h2>Produkty i dostęp</h2>
      </div>
      <ul className="commerce-order-items">
        {order.items.map((item) => (
          <li key={item.id}>
            <div className="commerce-order-item-head">
              <div>
                <strong>{item.title}</strong>
                <p>
                  {item.kind && <strong>{productNames[item.kind]} · </strong>}
                  {accessPolicy(item.accessDays)}
                </p>
                {item.snapshot && (
                  <p>
                    Wersja oferty {item.snapshot.edition} ·{" "}
                    {item.snapshot.accessTerms}
                  </p>
                )}
                {item.period && (
                  <p>
                    Dostęp od{" "}
                    {new Date(item.period.startsAt).toLocaleString("pl-PL", {
                      timeZone: "Europe/Warsaw",
                    })}{" "}
                    do{" "}
                    {new Date(item.period.endsAt).toLocaleString("pl-PL", {
                      timeZone: "Europe/Warsaw",
                    })}
                    . <Link href="/panel/premium">Zobacz okresy Premium</Link>
                  </p>
                )}
              </div>
              <b>{gross(item.amount)}</b>
            </div>
            {item.courses.map((course) => (
              <div key={course.id} className="commerce-order-course">
                <BookOpen size={18} />
                <div>
                  <strong>{course.title}</strong>
                  <small>
                    Wydanie przy zamówieniu {course.version} · nauka w bieżącym
                    opublikowanym wydaniu
                  </small>
                </div>
                {order.fulfillment === "fulfilled" && (
                  <Link className="text-link" href={`/nauka/${course.slug}`}>
                    Rozpocznij naukę <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            ))}
          </li>
        ))}
      </ul>
      <div className="commerce-amount">
        <span>Wartość zamówienia</span>
        <strong>{gross(order.total)}</strong>
      </div>
    </section>
  );
}

export function TestNotice({ children }: { children: ReactNode }) {
  return (
    <div className="commerce-notice" role="status">
      <FlaskConical size={20} />
      <p>{children}</p>
    </div>
  );
}
export function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link commerce-back" href={href}>
      <ArrowLeft size={17} />
      {children}
    </Link>
  );
}
export function DisabledCheckout() {
  return (
    <div className="commerce-empty">
      <span className="commerce-empty-icon">
        <ReceiptText size={32} />
      </span>
      <h2>Zamówienia są teraz niedostępne</h2>
      <p>Programy i lekcje próbne znajdziesz w katalogu.</p>
      <Button asChild>
        <Link href="/kursy">
          Przejdź do kursów <ArrowRight size={17} />
        </Link>
      </Button>
    </div>
  );
}
