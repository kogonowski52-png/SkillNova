import Image from "next/image";
import Link from "next/link";
import { list, str } from "@/lib/admin/data";
import { marketingBlocks } from "@/lib/marketing/model";
import { marketingConfig } from "@/lib/marketing/transport";
import { publicDatabase } from "@/lib/supabase/server";

export async function MarketingBanner({
  place,
  target,
}: {
  place: string;
  target?: string;
}) {
  if (!marketingConfig()) return null;
  const result = await publicDatabase()?.rpc("marketing_public", {
    place,
    target,
  });
  return list(result?.data).map((row) => {
    const verified = marketingBlocks.safeParse(row.blocks);
    if (!verified.success) return null;
    const image = verified.data.find((block) => block.type === "image");
    const text = verified.data.find((block) => block.type === "text");
    const link = verified.data.find((block) => block.type === "button");
    return (
      <aside
        key={str(row.id)}
        data-analytics-promotion
        className="container marketing-card marketing-banner"
        aria-label="Informacja od Kursavio"
      >
        {image?.src && (
          <Image
            src={image.src}
            alt={image.alt ?? ""}
            width={110}
            height={83}
          />
        )}
        <strong>{str(row.title)}</strong>
        {text?.text && <p>{text.text}</p>}
        {link?.href && (
          <Link
            className="text-link"
            href={link.href}
            data-analytics-selection="promotion"
          >
            {link.text}
          </Link>
        )}
      </aside>
    );
  });
}
