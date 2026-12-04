import Link from "next/link";
import { ArrowRight, ReceiptText } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { SalesStatus, orderDate } from "@/components/commerce/views";
import { TestFlag } from "@/components/commerce/cart";
import { requireAccount } from "@/lib/auth/session";
import { commerceMetadata, customerOrders } from "@/lib/commerce/server";
import { gross } from "@/lib/commerce/model";

export const metadata = { title: "Moje zamówienia", ...commerceMetadata };
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ strona?: string }>;
}) {
  const page = Math.min(
    10000,
    Math.max(1, Math.trunc(Number((await searchParams).strona) || 1)),
  );
  const [account, result] = await Promise.all([
    requireAccount("/panel/zamowienia"),
    customerOrders(page),
  ]);
  return (
    <AccountShell
      title="Moje zamówienia"
      intro="Historia zakupów, statusy dostępu i potwierdzenia."
      name={account.profile.first_name}
      current="/panel/zamowienia"
    >
      <div className="commerce-stack">
        {result && (
          <div>
            <TestFlag />
          </div>
        )}
        {!result?.rows.length && (
          <div className="commerce-empty">
            <span className="commerce-empty-icon">
              <ReceiptText size={29} />
            </span>
            <h2>
              {page === 1 ? "Brak zamówień" : "Brak zamówień na tej stronie"}
            </h2>
            <p>Tu pojawią się zamówienia i dokumenty związane z zakupami.</p>
            <Link
              className="text-link"
              href={page === 1 ? "/kursy" : "/panel/zamowienia"}
            >
              {page === 1 ? "Przejdź do katalogu" : "Wróć do historii"}{" "}
              <ArrowRight size={16} />
            </Link>
          </div>
        )}
        {result?.rows.map((order) => (
          <article
            className="commerce-sheet commerce-history-row"
            key={order.id}
          >
            <div>
              <span className="commerce-meta">
                {orderDate(order.createdAt)}
              </span>
              <h2>{order.number}</h2>
              <p>{order.items.map((item) => item.title).join(" · ")}</p>
              <SalesStatus order={order} />
            </div>
            <div className="commerce-history-end">
              <strong>{gross(order.total)}</strong>
              <Link
                href={`/panel/zamowienia/${order.id}`}
                className="text-link"
              >
                Szczegóły <ArrowRight size={16} />
              </Link>
              <Link
                className="text-link"
                href={`/panel/zamowienia/${order.id}/potwierdzenie`}
              >
                Potwierdzenie TXT
              </Link>
            </div>
          </article>
        ))}
        {result && (
          <nav aria-label="Strony historii" className="commerce-pagination">
            {page > 1 && <Link href={`?strona=${page - 1}`}>Poprzednia</Link>}
            {result.total > page * 15 && (
              <Link href={`?strona=${page + 1}`}>Następna</Link>
            )}
          </nav>
        )}
      </div>
    </AccountShell>
  );
}
