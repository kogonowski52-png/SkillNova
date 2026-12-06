import { createHmac, randomBytes } from "node:crypto";
import { realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const [file] = process.argv.slice(2);
if (!file || !isAbsolute(file))
  throw new Error("Wskaż nowy, prywatny plik poza repozytorium.");
const destination = join(realpathSync(dirname(file)), basename(file));
const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const local = relative(root, destination);
if (
  !local ||
  (local !== ".." && !local.startsWith("../") && !isAbsolute(local))
)
  throw new Error("Wskaż nowy, prywatny plik poza repozytorium.");
const secret = randomBytes(40).toString("hex");
const sign = (role) => {
  const part = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const content =
    part({ alg: "HS256", typ: "JWT" }) +
    "." +
    part({
      role,
      iss: "supabase",
      exp: Math.floor(Date.now() / 1000) + 365 * 86400,
    });
  return (
    content +
    "." +
    createHmac("sha256", secret).update(content).digest("base64url")
  );
};
const settings = {
  KURSAVIO_DB_PASSWORD: randomBytes(32).toString("hex"),
  KURSAVIO_SUPABASE_JWT_SECRET: secret,
  KURSAVIO_SUPABASE_ANON_KEY: sign("anon"),
  KURSAVIO_SUPABASE_SERVICE_KEY: sign("service_role"),
};
writeFileSync(
  destination,
  Object.entries(settings)
    .map(([name, value]) => `${name}=${value}\n`)
    .join(""),
  { flag: "wx", mode: 0o600 },
);
