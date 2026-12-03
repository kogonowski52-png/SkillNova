import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { list, need, obj, type RecordData } from "@/lib/admin/data";
import { z } from "zod";

export const courseId = z.string().regex(/^SN-\d{3,15}$/);
export const studioVersion = z.string().regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/);
export const studioPath = (part = "") =>
  "/administracja/studio" + (part ? "/" + part : "");
export const teachingPath = (id: string, part = "", version?: string) =>
  studioPath(id + (part ? "/" + part : "")) +
  (version ? "?wersja=" + encodeURIComponent(version) : "");

export const studioRead = cache(
  async (section: string, filters: RecordData = {}) => {
    const { db } = await need("academy");
    const reply = await db.rpc("studio_read", { section, filters });
    return { data: reply.data, failed: Boolean(reply.error) };
  },
);
export const studioCourse = cache(async (id: string, version = "") => {
  if (
    !courseId.safeParse(id).success ||
    (version && !studioVersion.safeParse(version).success)
  )
    notFound();
  const response = await studioRead("course", {
    course: id,
    ...(version ? { version } : {}),
  });
  if (!response.data && !response.failed) notFound();
  const data = obj(response.data);
  return {
    ...response,
    data,
    course: obj(data.course),
    version: obj(data.version),
    program: list(data.program),
  };
});

export const studioJobs = cache(async (filters: RecordData = {}) => {
  const { db } = await need("author");
  const reply = await db.rpc("studio_jobs_read", { filters });
  const value = obj(reply.data);
  return {
    jobs: list(value.jobs),
    worker: value.worker === true,
    failed: Boolean(reply.error),
  };
});
