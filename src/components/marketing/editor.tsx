"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { marketingBlock, type MarketingBlock } from "@/lib/marketing/model";
import { marketingTemplates } from "@/data/marketing-templates";
import { renderMarketingEmail } from "@/lib/marketing/email";

const blockNames: Record<MarketingBlock["type"], string> = {
  logo: "Logo",
  heading: "Nagłówek",
  text: "Akapit",
  image: "Grafika",
  button: "Przycisk",
  course: "Karta kursu",
  bundle: "Karta pakietu",
  premium: "Oferta Premium",
  divider: "Separator",
  benefits: "Lista korzyści",
  footer: "Stopka",
  legal: "Informacja prawna",
  unsubscribe: "Wypisanie",
};

export function MarketingEditor({
  seed,
  origin,
  kind = "email",
}: {
  seed?: MarketingBlock[];
  origin: string;
  kind?: "email" | "page";
}) {
  const [blocks, setBlocks] = useState<MarketingBlock[]>(
    seed ?? marketingTemplates[0].blocks,
  );
  const [mobile, setMobile] = useState(false);
  const [next, setNext] = useState<MarketingBlock["type"]>("text");
  const content = blocks.flatMap(
    (block) => marketingBlock.safeParse(block).data ?? [],
  );
  const preview = renderMarketingEmail({
    origin,
    preheader: "Podgląd testowy",
    blocks: content,
  });
  function replace(index: number, change: Partial<MarketingBlock>) {
    setBlocks(
      blocks.map((entry, i) => (i === index ? { ...entry, ...change } : entry)),
    );
  }
  function reorder(index: number, offset: number) {
    const changed = [...blocks];
    [changed[index], changed[index + offset]] = [
      changed[index + offset],
      changed[index],
    ];
    setBlocks(changed);
  }
  return (
    <div className="marketing-editor">
      <div className="marketing-form">
        <h3>Bloki treści</h3>
        {kind === "email" && (
          <label>
            Wybierz szablon{" "}
            <select
              defaultValue=""
              onChange={(event) => {
                const template = marketingTemplates.find(
                  (t) => t.id === event.target.value,
                );
                if (template) setBlocks(template.blocks);
              }}
            >
              <option value="">Wybierz gotowy program</option>
              {marketingTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
        {blocks.map((block, index) => (
          <div className="marketing-block marketing-form" key={index}>
            <div className="marketing-block-toolbar">
              <strong>{blockNames[block.type]}</strong>
              <div>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={index === 0}
                  onClick={() => reorder(index, -1)}
                  aria-label={`Przesuń blok ${index + 1} wyżej`}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={index === blocks.length - 1}
                  onClick={() => reorder(index, 1)}
                  aria-label={`Przesuń blok ${index + 1} niżej`}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={blocks.length <= 1}
                  onClick={() =>
                    setBlocks(blocks.filter((_, i) => i !== index))
                  }
                  aria-label={`Usuń blok ${index + 1}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            {[
              "heading",
              "text",
              "button",
              "course",
              "bundle",
              "premium",
              "benefits",
              "legal",
              "footer",
            ].includes(block.type) && (
              <label>
                Treść{" "}
                <textarea
                  maxLength={1600}
                  value={block.text ?? ""}
                  onChange={(event) =>
                    replace(index, { text: event.target.value })
                  }
                />
              </label>
            )}
            {["button", "course", "bundle", "premium"].includes(block.type) && (
              <label>
                Ścieżka w Kursavio{" "}
                <input
                  value={block.href ?? ""}
                  maxLength={151}
                  onChange={(event) =>
                    replace(index, { href: event.target.value })
                  }
                />
              </label>
            )}
            {block.type === "image" && (
              <>
                <label>
                  Adres w /images/{" "}
                  <input
                    value={block.src ?? ""}
                    onChange={(event) =>
                      replace(index, { src: event.target.value })
                    }
                  />
                </label>
                <label>
                  Opis grafiki{" "}
                  <input
                    maxLength={180}
                    value={block.alt ?? ""}
                    onChange={(event) =>
                      replace(index, { alt: event.target.value })
                    }
                  />
                </label>
              </>
            )}
          </div>
        ))}
        <label>
          Typ bloku{" "}
          <select
            value={next}
            onChange={(e) => setNext(e.target.value as MarketingBlock["type"])}
          >
            {Object.entries(blockNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="adm-button"
          disabled={blocks.length >= 24}
          onClick={() => setBlocks([...blocks, { type: next }])}
        >
          <Plus size={16} /> Dodaj blok
        </button>
      </div>
      <div>
        <h3>Podgląd</h3>
        <div className="marketing-admin-links">
          <button
            type="button"
            className="adm-button"
            aria-pressed={!mobile}
            onClick={() => setMobile(false)}
          >
            Komputer
          </button>
          <button
            type="button"
            className="adm-button"
            aria-pressed={mobile}
            onClick={() => setMobile(true)}
          >
            Telefon
          </button>
        </div>
        <iframe
          title="Podgląd wiadomości"
          sandbox=""
          srcDoc={preview.html}
          style={{ width: mobile ? 375 : "100%" }}
        />
        <details>
          <summary>Wersja tekstowa</summary>
          <pre style={{ whiteSpace: "pre-wrap" }}>{preview.text}</pre>
        </details>
      </div>
    </div>
  );
}
