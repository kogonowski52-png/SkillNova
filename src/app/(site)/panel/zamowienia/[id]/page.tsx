import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownToLine, ArrowRight } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import {
  BackLink,
  OrderHero,
  OrderItems,
  orderDate,
} from "@/components/commerce/views";
import { PaymentForm, RefreshStatus } from "@/components/commerce/forms";
import { requireAccount } from "@/lib/auth/session";
import { activeGateway } from "@/lib/commerce/config";
import { cancelOrder } from "@/lib/commerce/actions";
import { commerceMetadata, customerOrder } from "@/lib/commerce/server";
import { methodLabels, statusLabels } from "@/lib/commerce/model";

export const metadata = { title: "Szczegóły zamówienia", ...commerceMetadata };
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ oczekuje?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [account, order] = await Promise.all([
    requireAccount(`/panel/zamowienia/${id}`),
    customerOrder(id),
  ]);
  if (!order) notFound();
  const gateway = activeGateway();
  const hotPayOffline = gateway?.kind === "hotpay";
  const canPay = order.status === "pending" || order.status === "failed";
  const attempt = order.attempts.find((tryout) => tryout.status === "pending");
  const waiting =
    canPay &&
    (!!query.oczekuje ||
      order.attempts.some((tryout) => tryout.scheduled) ||
      (hotPayOffline && attempt?.provider === "hotpay"));
  return (
    <AccountShell
      title={order.number}
      intro={`Zamówienie z ${orderDate(order.createdAt)}`}
      name={account.profile.first_name}
      current="/panel/zamowienia"
    >
      <div className="commerce-stack">
        <BackLink href="/panel/zamowienia">Historia zamówień</BackLink>
        <div className="commerce-section-title">
          <Link
            className="text-link"
            href={"/panel/reklamacje?zamowienie=" + id}
          >
            Zgłoś sprawę dotyczącą zamówienia
          </Link>
          <Link className="text-link" href="/panel/dokumenty">
            Moje dokumenty
          </Link>
        </div>
        <OrderHero
          order={order}
          waiting={waiting}
          hotPayOffline={hotPayOffline}
        />
        {(waiting || order.fulfillment === "pending") && <RefreshStatus />}
        {canPay && (
          <section className="commerce-sheet commerce-stack">
            <div className="commerce-section-title">
              <h2>Płatność testowa</h2>
            </div>
            <p className="commerce-hint">
              Zamówienie ważne do {orderDate(order.expiresAt)}.
            </p>
            {attempt && attempt.provider !== "hotpay" && !waiting && (
              <Link
                className="text-link commerce-fit"
                href={`/${attempt.provider === "local_gateway" ? "platnosc-laboratoryjna" : "platnosc-testowa"}/${attempt.id}`}
              >
                Wróć do otwartej próby <ArrowRight size={16} />
              </Link>
            )}
            {!waiting && (
              <PaymentForm
                laboratory={gateway?.kind === "local_gateway"}
                hotPayOffline={hotPayOffline}
                id={order.id}
                requestKey={randomUUID()}
                retry={order.attempts.length > 0}
              />
            )}
            <form action={cancelOrder}>
              <input type="hidden" name="id" value={id} />
              <button className="commerce-remove" type="submit">
                Anuluj zamówienie
              </button>
            </form>
          </section>
        )}
        <OrderItems order={order} />
        <section className="commerce-sheet commerce-stack">
          <div className="commerce-section-title">
            <h2>Próby płatności</h2>
          </div>
          {order.attempts.length ? (
            <ul className="commerce-attempts">
              {order.attempts.map((tryout) => (
                <li key={tryout.id}>
                  <span>
                    {tryout.provider === "hotpay"
                      ? "HotPay · test offline"
                      : `${methodLabels[tryout.method]} · symulacja`}
                  </span>
                  <strong>{statusLabels[tryout.status]}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="commerce-hint">Nie rozpoczęto próby płatności.</p>
          )}
        </section>
        <section className="commerce-sheet commerce-stack">
          <div className="commerce-section-title">
            <h2>Dokumenty</h2>
          </div>
          <Link
            className="text-link commerce-fit"
            href={`/panel/zamowienia/${id}/potwierdzenie`}
          >
            <ArrowDownToLine size={17} /> Pobierz testowe potwierdzenie
          </Link>
          {order.documents.map((doc) => (
            <details className="commerce-order-document" key={doc.kind}>
              <summary>
                {doc.title} · {doc.version}
              </summary>
              <p>{doc.body}</p>
            </details>
          ))}
          <Link className="text-link commerce-fit" href="/panel/zgloszenia">
            Pomoc dotycząca zakupu <ArrowRight size={17} />
          </Link>
        </section>
      </div>
    </AccountShell>
  );
}
