import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const hidden = "[ukryto]";
const protectedHeaders =
  /(\b(?:authorization|proxy-authorization|cookie|set-cookie|apikey|x-api-key|x-kursavio-project-access|x-kursavio-gateway-signature|x-kursavio-gateway-api|x-kursavio-gateway-read)["']?\s*[:=]\s*).*/gi;
const protectedFields =
  /((?:\b[A-Z_][A-Z_0-9]*(?:PASSWORD|TOKEN|SECRET|(?:API|SERVICE|STORAGE)_KEY|PUBLISHABLE_KEY|MACHINE_KEY|WEBHOOK_KEY|NOTIFICATION_PASSWORD)\b|\b(?:SEKRET|HASLO_POWIADOMIEN|HASH|SECURE|KLUCZ_API)\b|\b(?:password|access_token|refresh_token|client_secret|api_key|code_verifier)\b)["']?\s*(?:=|:)\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;}&]+)/gi;
const protectedQuery =
  /([?&#](?:token|access_token|refresh_token|token_hash|code|code_verifier|api_key|password|client_secret|sekret|hash|secure|haslo_powiadomien|klucz_api)=)[^&#\s"'<>]+/gi;

export function redactDiagnosticLine(line: string) {
  // Formatting escapes can split the names printed by a test runner.
  const plain = line.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "");
  return plain
    .replace(protectedHeaders, "$1" + hidden)
    .replace(protectedQuery, "$1" + hidden)
    .replace(protectedFields, "$1" + hidden)
    .replace(/\bBearer\s+[^\s,;"']+/gi, "Bearer " + hidden)
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, hidden)
    .replace(
      /\bhttps?:\/\/[^\s/@:]+:[^\s/@]+@/gi,
      (url) => url.slice(0, url.indexOf("//") + 2) + hidden + "@",
    );
}

async function filterDiagnostics() {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    if (!process.stdout.write(redactDiagnosticLine(line) + "\n"))
      await new Promise<void>((resolve) =>
        process.stdout.once("drain", resolve),
      );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  void filterDiagnostics().catch(() => {
    console.error("Filtrowanie zapisu diagnostyki przerwane.");
    process.exitCode = 1;
  });
}
