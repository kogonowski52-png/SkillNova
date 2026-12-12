// Run once on a trusted administration host, with the worker stopped.
import { createClient } from "@supabase/supabase-js";
import { realpath, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { Database } from "@/lib/supabase/database";
import { supabaseConfig } from "@/lib/supabase/config";
import {
  readPrivateWorkerFile,
  workerSessionPath,
  workerSessionState,
} from "./worker-session";

async function enroll() {
  const config = supabaseConfig();
  const credentials = process.env.KURSAVIO_STUDIO_ENROLL_SERVICE_KEY_FILE;
  const output = process.env.KURSAVIO_STUDIO_SESSION_FILE;
  if (!config || !credentials || !output)
    throw new Error("Brak konfiguracji rejestracji.");
  const requested = workerSessionPath(output);
  const directory = await realpath(dirname(requested));
  const directoryStat = await stat(directory);
  const path = join(directory, basename(requested));
  const repository = await realpath(
    fileURLToPath(new URL("../../", import.meta.url)),
  );
  const fromRepository = relative(repository, path);
  if (
    (!fromRepository.startsWith("../") && !isAbsolute(fromRepository)) ||
    directoryStat.uid !== process.getuid?.() ||
    (directoryStat.mode & 0o777) !== 0o700
  )
    throw new Error("Wymagany jest prywatny katalog sesji poza repozytorium.");
  const user = z.uuid().parse(process.env.KURSAVIO_STUDIO_WORKER_USER_ID);
  const options = {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  };
  const secret = (await readPrivateWorkerFile(credentials)).trim();
  const admin = createClient(config.url, secret, options);
  const lookup = await admin.auth.admin.getUserById(user);
  const account = lookup.data.user;
  if (
    lookup.error ||
    !account?.email ||
    !account.email_confirmed_at ||
    account.role !== "authenticated"
  )
    throw new Error("Brak potwierdzonego konta technicznego.");

  // An Admin generateLink call returns the token internally. It sends no email.
  const link = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: account.email,
  });
  const tokenHash = link.data.properties?.hashed_token;
  if (link.error || !tokenHash || link.data.user?.id !== user)
    throw new Error("Nie utworzono jednorazowego poświadczenia.");
  const client = createClient<Database>(config.url, config.key, options);
  const { data, error } = await client.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  if (error || !data.session || data.user?.id !== user)
    throw new Error("Nie uzyskano sesji konta technicznego.");
  try {
    const role = await client
      .from("user_roles")
      .select("role")
      .eq("user_id", user)
      .single();
    if (role.error || role.data.role !== "student")
      throw new Error("Konto worker musi mieć rolę student.");
    const allowed = await client.rpc("studio_worker", { operation: "cleanup" });
    if (allowed.error)
      throw new Error("Konto worker nie jest włączone w Studio.");
    const state = workerSessionState.parse({
      user,
      refreshToken: data.session.refresh_token,
    });
    await writeFile(path, JSON.stringify(state) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    await client.auth.signOut({ scope: "local" }).catch(() => undefined);
    throw error;
  }
  console.log(
    "Zapisano sesję aktywnego konta Studio bez roli administracyjnej.",
  );
}

enroll().catch(() => {
  console.error(
    "Rejestracja sesji Studio nie powiodła się. Sprawdź konto, klucz operatora i dostępność nowej ścieżki.",
  );
  process.exitCode = 1;
});
