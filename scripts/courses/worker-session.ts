import { constants } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const workerSessionState = z.strictObject({
  user: z.uuid(),
  refreshToken: z.string().min(12).max(2048),
});

export function workerSessionPath(path: string) {
  if (!isAbsolute(path)) throw new Error("Wymagana bezwzględna ścieżka sesji.");
  return path;
}

export async function readPrivateWorkerFile(path: string) {
  const handle = await open(
    workerSessionPath(path),
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = await handle.stat();
    if (
      !stat.isFile() ||
      stat.uid !== process.getuid?.() ||
      (stat.mode & 0o777) !== 0o600 ||
      stat.size > 4096
    )
      throw new Error(
        "Plik poświadczeń musi należeć do procesu i mieć tryb 0600.",
      );
    return await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
}

export function studioMachineSession(
  endpoint: { url: string; key: string },
  path: string,
  expectedUser: string,
) {
  const user = z.uuid().parse(expectedUser);
  const target = workerSessionPath(path);
  const auth = createClient(endpoint.url, endpoint.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).auth;
  let cached: { token: string; expiresAt: number } | undefined;
  let refreshing: Promise<string> | undefined;

  async function refresh() {
    const existing = workerSessionState.parse(
      JSON.parse(await readPrivateWorkerFile(target)),
    );
    if (existing.user !== user)
      throw new Error("Nieprawidłowa tożsamość techniczna.");
    const { data, error } = await auth.refreshSession({
      refresh_token: existing.refreshToken,
    });
    if (
      error ||
      !data.session ||
      data.user?.id !== user ||
      data.user.role !== "authenticated" ||
      !data.session.expires_at ||
      data.session.expires_at * 1000 <= Date.now()
    ) {
      throw new Error("Sesja konta technicznego jest niedostępna.");
    }

    const record = workerSessionState.parse({
      user,
      refreshToken: data.session.refresh_token,
    });
    const dir = dirname(target);
    const temporary = join(dir, ".studio-session-" + randomUUID());
    try {
      const file = await open(temporary, "wx", 0o600);
      try {
        await file.writeFile(JSON.stringify(record) + "\n");
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(temporary, target);
      const volume = await open(dir, constants.O_DIRECTORY);
      try {
        await volume.sync();
      } finally {
        await volume.close();
      }
    } finally {
      await rm(temporary, { force: true });
    }
    cached = {
      token: data.session.access_token,
      expiresAt: data.session.expires_at * 1000,
    };
    return cached.token;
  }

  return async () => {
    if (cached && Date.now() + 60_000 < cached.expiresAt) return cached.token;
    refreshing ??= refresh().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  };
}
