import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readPrivateWorkerFile,
  studioMachineSession,
} from "../scripts/courses/worker-session";

const user = "2118b9b8-d19f-4ec1-bc20-5c0ffdba076b";
const other = "fa133878-bd0e-443e-8e20-9e90ece80f91";
const endpoint = {
  url: "http://127.0.0.1:54321",
  key: "synthetic-publishable-key",
};
let directory: string | undefined;

async function state() {
  directory = await mkdtemp(join(tmpdir(), "studio-session-test-"));
  const file = join(directory, "session.json");
  const original = { user, refreshToken: "before-refresh-synthetic" };
  await writeFile(file, JSON.stringify(original), { mode: 0o600 });
  return { file, original };
}

afterEach(async () => {
  vi.unstubAllGlobals();
  if (directory) await rm(directory, { recursive: true, force: true });
});

function authResponse(id: string) {
  return Response.json({
    access_token: "new-access",
    refresh_token: "new-refresh-synthetic",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id, role: "authenticated", aud: "authenticated" },
  });
}

describe("Sesja konta technicznego Studio", () => {
  it("odnawia raz dla równoległych operacji i zapisuje zrotowany token", async () => {
    const { file } = await state();
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toEqual({
        refresh_token: "before-refresh-synthetic",
      });
      return authResponse(user);
    });
    vi.stubGlobal("fetch", fetch);
    const token = studioMachineSession(endpoint, file, user);
    expect(await Promise.all([token(), token()])).toEqual([
      "new-access",
      "new-access",
    ]);
    expect(await token()).toBe("new-access");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(await readPrivateWorkerFile(file))).toEqual({
      user,
      refreshToken: "new-refresh-synthetic",
    });
  });

  it("odrzuca inną tożsamość bez nadpisywania pliku", async () => {
    const { file, original } = await state();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => authResponse(other)),
    );
    await expect(studioMachineSession(endpoint, file, user)()).rejects.toThrow(
      "Sesja konta technicznego",
    );
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual(original);
  });

  it("odmawia czytania sesji wskazanej przez dowiązanie", async () => {
    const { file } = await state();
    const name = join(directory!, "alias.json");
    await symlink(file, name);
    await expect(readPrivateWorkerFile(name)).rejects.toThrow();
  });
});
