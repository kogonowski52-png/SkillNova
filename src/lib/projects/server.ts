import { createHmac } from "node:crypto";
import { z } from "zod";
import { projectZipLimit, safeProjectName } from "@/lib/projects/archive";
import { supabaseConfig } from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";
import { sha256 } from "@/lib/studio/archive";

const bucket = "kursavio-project-packages";
const objectKey =
  /^projects\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.zip$/;
export const projectDigest = z.string().regex(/^[0-9a-f]{64}$/);
export const projectCourse = z.string().regex(/^SN-\d{3,15}$/);
export const projectVersion = z
  .string()
  .max(40)
  .regex(/^\d+\.\d+\.\d+$/);
const filename = z.string().refine(safeProjectName);
const byteSize = z.number().int().min(22).max(projectZipLimit);

export const projectFile = z.object({
  id: z.uuid(),
  key: z.string().regex(objectKey),
  name: filename,
  bytes: byteSize,
  digest: projectDigest,
});
const listing = z.array(
  z.object({
    id: z.uuid(),
    file_name: filename,
    byte_size: byteSize,
    sha256: projectDigest,
    state: z.enum(["reserved", "validated", "approved", "retired"]),
    module_position: z.number().int().positive(),
    lesson_position: z.number().int().positive(),
    own: z.boolean(),
  }),
);

export async function listProjectPackages(key: {
  target: string;
  edition: string;
  section?: number;
  item?: number;
}) {
  const db = await authDatabase();
  if (!db) return [];
  const { data } = await db.rpc("project_package_list", key);
  const items = listing.safeParse(data);
  return items.success ? items.data : [];
}

function signature(parts: (string | number)[]) {
  const secret = process.env.KURSAVIO_ADMIN_MEDIA_ATTESTATION;
  if (!secret || !projectDigest.safeParse(secret).success) return null;
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update(parts.join("|"))
    .digest("hex");
}

export function projectValidationProof(
  actor: string,
  project: z.infer<typeof projectFile>,
) {
  return signature([
    "project-validated-v1",
    project.id,
    actor,
    project.key,
    project.bytes,
    project.digest,
  ]);
}

type AuthDb = NonNullable<Awaited<ReturnType<typeof authDatabase>>>;

export async function projectStorage(
  db: AuthDb,
  actor: string,
  key: string,
  bytes?: Buffer,
) {
  const config = supabaseConfig();
  if (!config || !objectKey.test(key)) return null;
  const operation = bytes ? "insert" : "read";
  const expires = Math.floor(Date.now() / 1000) + 35;
  const proof = signature([
    "project-storage-v1",
    operation,
    actor,
    key,
    expires,
  ]);
  if (!proof) return null;
  const { data } = await db.auth.getSession();
  const token = data.session?.access_token;
  if (!token || data.session?.user.id !== actor) return null;
  const headers: Record<string, string> = {
    apikey: config.key,
    authorization: "Bearer " + token,
    "x-kursavio-project-access": expires + "." + proof,
  };
  if (bytes) {
    headers["content-type"] = "application/zip";
    headers["cache-control"] = "max-age=0";
    headers["x-upsert"] = "false";
  }
  const route = bytes ? "object" : "object/authenticated";
  return fetch(config.url + "/storage/v1/" + route + "/" + bucket + "/" + key, {
    method: bytes ? "POST" : "GET",
    headers,
    body: bytes ? new Uint8Array(bytes) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
}

export async function boundedBody(
  payload: Request | Response,
  maximum: number,
) {
  const size = Number(payload.headers.get("content-length"));
  if (!Number.isInteger(size) || size < 1 || size > maximum || !payload.body)
    return null;
  const reader = payload.body.getReader();
  const output = Buffer.alloc(size);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return length === size ? output : null;
      if (length + value.length > size) {
        await reader.cancel();
        return null;
      }
      output.set(value, length);
      length += value.length;
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function verifiedProjectBytes(
  db: AuthDb,
  actor: string,
  project: z.infer<typeof projectFile>,
) {
  const source = await projectStorage(db, actor, project.key);
  if (
    !source?.ok ||
    source.headers.get("content-type")?.split(";", 1)[0] !== "application/zip"
  ) {
    await source?.body?.cancel();
    return null;
  }
  const bytes = await boundedBody(source, project.bytes);
  return bytes?.length === project.bytes && sha256(bytes) === project.digest
    ? bytes
    : null;
}
