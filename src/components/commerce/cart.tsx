"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleAlert,
  FlaskConical,
  Layers3,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  accessLabels,
  accessPolicy,
  errors,
  gross,
  linesSchema,
  type Lines,
  type Product,
} from "@/lib/commerce/model";
import { reportCartChange } from "@/components/marketing/analytics";
import { Button } from "@/components/ui/button";

const CartContext = createContext<{
  lines: Lines;
  busy: boolean;
  message: string;
  enabled: boolean;
  change: (
    operation: "add" | "remove" | "merge",
    productId?: string,
  ) => Promise<boolean>;
} | null>(null);

export function CartProvider({
  initial,
  merge,
  children,
}: {
  initial: Lines | null;
  merge: boolean;
  children: ReactNode;
}) {
  const [view, setView] = useState<{ baseline: Lines | null; lines: Lines }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [merged, setMerged] = useState(!merge);
  const lock = useRef(false);
  const router = useRouter();
  const lines =
    view && view.baseline === initial ? view.lines : (initial ?? []);
  async function change(
    operation: "add" | "remove" | "merge",
    productId?: string,
  ) {
    if (lock.current || !initial) return false;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/koszyk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operation, productId }),
      });
      const result = await response.json();
      const next = linesSchema.safeParse(result.lines).data;
      if (!response.ok || !next) {
        setMessage(errors[result.error] ?? errors.offline);
        return false;
      }
      setView({ baseline: initial, lines: next });
      setMessage(
        operation === "add"
          ? "Dodano do koszyka."
          : operation === "remove"
            ? "Usunięto z koszyka."
            : "Połączono koszyki.",
      );
      if (operation === "add") reportCartChange("add_to_cart");
      if (operation === "remove") reportCartChange("remove_from_cart");
      router.refresh();
      return true;
    } catch {
      setMessage(errors.offline);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!merge || merged) return;
    const timer = window.setTimeout(() => {
      setMerged(true);
      void change("merge");
    }, 0);
    return () => window.clearTimeout(timer);
    // One merge per signed-in layout. Explicit cart actions can retry a failed merge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merge, merged]);
  return (
    <CartContext.Provider
      value={{ lines, busy, message, enabled: initial !== null, change }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function CartHeader() {
  const cart = useContext(CartContext);
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const lines = cart?.lines ?? [];
  const total = lines.reduce(
    (amount, line) =>
      amount + (line.available && !line.owned ? line.amount : 0),
    0,
  );
  return (
    <details
      className="commerce-mini"
      ref={menu}
      onKeyDown={(e) => {
        if (e.key === "Escape" && menu.current?.open) {
          menu.current.open = false;
          trigger.current?.focus();
        }
      }}
    >
      <summary
        className="icon-button"
        ref={(node) => {
          trigger.current = node;
        }}
        aria-label={`Podgląd koszyka. Liczba pozycji: ${lines.length}`}
      >
        <ShoppingBag size={21} aria-hidden="true" />
        {lines.length > 0 && (
          <span className="commerce-count" aria-hidden="true">
            {lines.length}
          </span>
        )}
      </summary>
      <div className="commerce-mini-panel">
        <div className="commerce-mini-head">
          <h2>Koszyk</h2>
          {cart?.enabled && <TestFlag />}
        </div>
        {lines.length ? (
          <>
            <ul>
              {lines.slice(0, 4).map((line) => (
                <li key={line.id}>
                  <span>
                    {line.available ? line.title : "Pozycja niedostępna"}
                  </span>
                  {line.available && !line.owned && (
                    <strong>{gross(line.amount)}</strong>
                  )}
                </li>
              ))}
            </ul>
            {lines.length > 4 && (
              <p>Pozostałe pozycje w koszyku: {lines.length - 4}</p>
            )}
            <div className="commerce-mini-total">
              <span>Razem do podsumowania</span>
              <strong>{gross(total)}</strong>
            </div>
          </>
        ) : (
          <p>
            {cart?.enabled
              ? "Dodaj kurs, aby zobaczyć go w koszyku."
              : "Zakupy w Kursavio są obecnie wyłączone."}
          </p>
        )}
        <Button asChild className="commerce-small">
          <Link
            href="/koszyk"
            onClick={() => {
              if (menu.current) menu.current.open = false;
            }}
          >
            Otwórz koszyk <ChevronRight size={16} />
          </Link>
        </Button>
      </div>
    </details>
  );
}

export function TestFlag() {
  return (
    <span className="commerce-test">
      <FlaskConical size={14} /> Tryb testowy
    </span>
  );
}

export function AddProduct({ product }: { product: Product }) {
  const cart = useContext(CartContext);
  const [feedback, setFeedback] = useState(false);
  if (!cart?.enabled) return null;
  if (product.owned)
    return (
      <Button asChild>
        <Link href={`/nauka/${product.slug}`}>
          <BookOpen size={16} /> Rozpocznij naukę
        </Link>
      </Button>
    );
  const present = cart.lines.some((item) => item.id === product.id);
  return (
    <div className="commerce-add">
      {present ? (
        <Button asChild>
          <Link href="/koszyk">
            <Check size={17} /> W koszyku
          </Link>
        </Button>
      ) : (
        <Button
          disabled={cart.busy}
          onClick={async () => {
            setFeedback(true);
            await cart.change("add", product.id);
          }}
        >
          <ShoppingBag size={17} /> Dodaj do koszyka
        </Button>
      )}
      <small>Zakup testowy</small>
      {feedback && !present && cart.message && (
        <span role="status">{cart.message}</span>
      )}
    </div>
  );
}

export function CartContent() {
  const cart = useContext(CartContext);
  if (!cart?.enabled || cart.lines.length === 0)
    return (
      <div className="commerce-empty">
        <span className="commerce-empty-icon">
          <ShoppingBag size={32} />
        </span>
        <h2>
          {cart?.enabled
            ? "Twój koszyk jest pusty"
            : "Zakupy są obecnie wyłączone"}
        </h2>
        <p>
          {cart?.enabled
            ? "Wybierz kurs, a jego program i cena pojawią się w tym miejscu."
            : "Sprawdź programy kursów lub rozpocznij od otwartej lekcji."}
        </p>
        <Button asChild>
          <Link href="/kursy">
            Przejdź do katalogu <ArrowRight size={17} />
          </Link>
        </Button>
        <span className="sr-only" role="status">
          {cart?.message}
        </span>
      </div>
    );
  const total = cart.lines.reduce(
    (amount, line) =>
      amount + (line.available && !line.owned ? line.amount : 0),
    0,
  );
  const valid = cart.lines.every((line) => line.available && !line.owned);
  return (
    <div className="commerce-grid">
      <div className="commerce-stack">
        <div className="commerce-section-title">
          <h2>Produkty w koszyku</h2>
          <span>{cart.lines.length}</span>
        </div>
        {cart.message && (
          <div role="status" className="commerce-feedback">
            {cart.message}
          </div>
        )}
        {cart.lines.map((line) => (
          <article className="commerce-line" key={line.id}>
            {line.available ? (
              <>
                <div className="commerce-thumb">
                  {line.cover ? (
                    <Image
                      src={`/images/courses/${line.cover}.webp`}
                      fill
                      sizes="152px"
                      alt=""
                    />
                  ) : (
                    <Layers3 size={28} />
                  )}
                </div>
                <div className="commerce-line-copy">
                  <span className="commerce-meta">{line.category}</span>
                  <h3>
                    <Link
                      href={
                        line.kind.startsWith("premium")
                          ? "/premium"
                          : `/${line.kind === "course" ? "kursy" : line.kind === "path" ? "sciezki" : "pakiety"}/${line.slug}`
                      }
                    >
                      {line.title}
                    </Link>
                  </h3>
                  <p>{accessPolicy(line.accessDays)}</p>
                  {line.plannedStart && (
                    <p>
                      Przewidywany start kolejnego okresu{" "}
                      {new Date(line.plannedStart).toLocaleString("pl-PL", {
                        timeZone: "Europe/Warsaw",
                      })}
                      . Termin jest ustalany przy realizacji.
                    </p>
                  )}
                  {line.allOwned && !line.owned && (
                    <p className="commerce-warning">
                      <CircleAlert size={16} /> Masz już bezterminowy dostęp do
                      wszystkich kursów z tej pozycji. Cena pozostaje bez zmian.
                    </p>
                  )}
                  {line.courses.map((course) => (
                    <div key={course.id} className="commerce-course-in-line">
                      {line.kind !== "course" && (
                        <strong>{course.title}</strong>
                      )}
                      <span>
                        {course.materials.length
                          ? course.materials
                              .map(
                                (file) => file.name || file.kind.toUpperCase(),
                              )
                              .join(" · ")
                          : "Lekcje online"}
                      </span>
                      {course.access?.map((scope) => (
                        <span
                          className="commerce-overlap"
                          key={`${scope.source}-${scope.expiresAt}`}
                        >
                          {accessLabels[scope.source] ?? scope.source} ·{" "}
                          {scope.expiresAt
                            ? `aktywny do ${new Date(scope.expiresAt).toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" })}`
                            : "masz już dostęp bez daty końcowej"}
                        </span>
                      ))}
                    </div>
                  ))}
                  {line.owned && (
                    <p className="commerce-warning">
                      <CircleAlert size={16} /> Usuń ten kurs. Jest już na Twoim
                      koncie.
                    </p>
                  )}
                  {line.seenPrice !== null &&
                    line.seenPrice !== line.amount && (
                      <p className="commerce-warning">
                        <CircleAlert size={16} /> Cena zmieniła się z{" "}
                        {gross(line.seenPrice)} na {gross(line.amount)}.
                      </p>
                    )}
                </div>
                <div className="commerce-line-end">
                  <strong>{gross(line.amount)}</strong>
                  <Remove id={line.id} title={line.title} />
                </div>
              </>
            ) : (
              <>
                <div className="commerce-line-copy">
                  <h3>Produkt stał się niedostępny</h3>
                  <p>Usuń tę pozycję, aby kontynuować zamówienie.</p>
                </div>
                <Remove id={line.id} title="niedostępny produkt" />
              </>
            )}
          </article>
        ))}
        <Link href="/kursy" className="text-link commerce-back">
          <ArrowLeft size={17} /> Wróć do katalogu
        </Link>
      </div>
      <aside className="commerce-summary" aria-label="Podsumowanie koszyka">
        <div>
          <TestFlag />
          <h2>Podsumowanie</h2>
          <div className="commerce-amount">
            <span>Suma produktów</span>
            <strong>{gross(total)}</strong>
          </div>
          <p>
            Treści cyfrowe trafią do panelu kursanta po potwierdzeniu
            symulowanej płatności.
          </p>
          {valid ? (
            <Button asChild>
              <Link href="/zamowienie">
                Przejdź do zamówienia <ArrowRight size={17} />
              </Link>
            </Button>
          ) : (
            <Button disabled>Sprawdź pozycje</Button>
          )}
        </div>
        <div className="commerce-summary-foot">
          <ArrowDownRight size={20} />
          <span>
            Kwota zostanie ponownie sprawdzona przed złożeniem zamówienia.
          </span>
        </div>
      </aside>
    </div>
  );
}

function Remove({ id, title }: { id: string; title: string }) {
  const cart = useContext(CartContext);
  return (
    <button
      type="button"
      className="commerce-remove"
      disabled={cart?.busy}
      onClick={() => void cart?.change("remove", id)}
      aria-label={`Usuń: ${title}`}
    >
      <Trash2 size={17} /> Usuń
    </button>
  );
}
