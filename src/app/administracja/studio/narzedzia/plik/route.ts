import JSZip from "jszip";
import { can } from "@/lib/admin/access";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { materialFiles } from "@/lib/studio/material-spec";

export const runtime = "nodejs";
const inputLimit = 256 * 1024;
const resultLimit = 8 * 1024 * 1024;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers });

export async function POST(request: Request) {
  if (!(await sameOrigin()))
    return error("Odśwież formularz i spróbuj ponownie.", 403);
  const account = await getAccount();
  if (!account || !can(account.role, "author"))
    return error("Brak uprawnienia do generowania materiałów.", 403);
  const declared = Number(request.headers.get("content-length"));
  if (!Number.isInteger(declared) || declared < 1 || declared > inputLimit) {
    return error("Plik ze specyfikacją musi mieć od 1 bajtu do 256 KiB.", 413);
  }
  if (!(await allowAttempt("studio-materials", account.id, 12))) {
    return error("Za dużo prób. Odczekaj przed następnym generowaniem.", 429);
  }
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > inputLimit)
      return error("Specyfikacja przekracza 256 KiB.", 413);
    const archive = new JSZip();
    let count = 0,
      bytes = 0;
    for await (const file of materialFiles(JSON.parse(body) as unknown)) {
      bytes += file.bytes.length;
      count++;
      if (count > 12 || bytes > resultLimit)
        return error(
          "Jedna paczka może zawierać do 12 plików o łącznym rozmiarze do 8 MiB.",
          413,
        );
      archive.file(file.name, file.bytes);
    }
    if (!count) return error("Dodaj przynajmniej jeden materiał.", 422);
    return new Response(
      await archive.generateAsync({
        type: "arraybuffer",
        compression: "DEFLATE",
      }),
      {
        headers: {
          ...headers,
          "Content-Type": "application/zip",
          "Content-Disposition":
            'attachment; filename="kursavio-materialy.zip"',
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return error(
      "Nie udaje się wygenerować plików. Sprawdź składnię JSON, nazwy materiałów i formuły.",
      422,
    );
  }
}
