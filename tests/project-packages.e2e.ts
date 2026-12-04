import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { sha256 } from "@/lib/studio/archive";
import {
  adminSql,
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

test.skip(
  !adminTesting,
  "Paczki projektowe wymagają izolowanego lokalnego Supabase.",
);
test("Projekt jest prywatny do recenzji, przypięty do wydania i pobierany jako załącznik", async ({
  browser,
  baseURL,
}, testInfo) => {
  test.setTimeout(60_000);
  const marker = randomUUID().replaceAll("-", "").slice(0, 10);
  const course = "SN-" + String(parseInt(marker, 16) + 999_000_000_000);
  const edition = "1.0.0";
  const slug = "proba-projektu-" + marker;
  const [editor, owner, learner, stranger] = await Promise.all([
    staff("admin", "Autor QA"),
    staff("superadmin", "Odbiór QA"),
    staff("student", "Kursant QA"),
    staff("student", "Gość QA"),
  ]);
  const [editing, reviewing, learning, other, anon] = await Promise.all(
    Array.from({ length: 5 }, () =>
      browser.newPage({ baseURL, acceptDownloads: true }),
    ),
  );
  const url = "/administracja/projekty/plik";
  const directory = `/administracja/studio/${course}/materialy?wersja=${edition}`;
  const header = { origin: baseURL! };
  const upload = {
    intent: "upload",
    course,
    version: edition,
    module: "1",
    lesson: "1",
  };
  const zip = new JSZip();
  zip.file("README.md", "Syntetyczny projekt i warunki uruchomienia.");
  zip.file("index.html", "<h1>Fikcyjna aplikacja</h1>");
  zip.file(
    "znak.svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="8" fill="#1254aa"/></svg>',
  );
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  const digest = sha256(bytes);

  adminSql(`
    begin;
    insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
      select '${course}','${slug}',category_id,subject,'draft','paid','${edition}',999999 from public.courses where id='SN-901';
    insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
      select '${course}','${edition}','Próba dostępu projektów',level,catalog_fields,true
      from public.course_versions where course_id='SN-901' and version='1.0.0';
    insert into public.modules values ('${course}','${edition}',1,'Próba projektów');
    insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,lms_published)
      values ('${course}','${edition}',1,1,'Próba lekcji projektowej','proba-projektu',true);
    insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
      values ('${course}','${edition}',1,1,'Próba','{"version":1,"goals":["Próba"],"blocks":[{"type":"paragraph","text":"Treść kontrolna."}]}');
    insert into public.course_entitlements(user_id,course_id,source,source_reference)
      values ('${learner.id}','${course}','admin','prywatny-projekt-qa');
    commit;
  `);
  try {
    await browserSession(editing, editor);
    await browserSession(learning, learner);
    await browserSession(other, stranger);
    const file = {
      name: "proba.zip",
      mimeType: "application/zip",
      buffer: bytes,
    };
    const uploading = (page = editing) =>
      page.request.post(url, {
        headers: header,
        multipart: { ...upload, file },
        maxRedirects: 0,
      });
    expect((await uploading()).status()).toBe(403);
    await Promise.all([verifyMfa(editor), verifyMfa(owner)]);
    await Promise.all([
      editing.context().clearCookies(),
      reviewing.context().clearCookies(),
    ]);
    await Promise.all([
      browserSession(editing, editor),
      browserSession(reviewing, owner),
    ]);
    expect((await uploading(learning)).status()).toBe(403);
    const response = await uploading();
    expect(response.status(), (await response.text()).slice(0, 200)).toBe(303);
    expect((await uploading()).status()).toBe(303);
    const packages = await editor.client.rpc("project_package_list", {
      target: course,
      edition,
    });
    expect(packages.error).toBeNull();
    expect(packages.data).toHaveLength(1);
    const id = packages.data[0].id as string;
    expect(id).toMatch(/^[a-f0-9-]{36}$/);
    const attachment = "/projekty/" + id;
    const sourcePath = "projects/" + id + ".zip";
    expect(
      (
        await editor.client.storage
          .from("kursavio-project-packages")
          .download(sourcePath)
      ).error,
    ).toBeTruthy();
    expect((await learning.request.get(attachment)).status()).toBe(404);
    expect((await anon.request.get(attachment)).status()).toBe(404);
    expect(
      (await reviewing.request.get(attachment)).headers()[
        "content-disposition"
      ],
    ).toBe('attachment; filename="proba.zip"');

    const review = (check: string) =>
      reviewing.request.post(url, {
        headers: header,
        multipart: {
          intent: "approve",
          course,
          version: edition,
          id,
          digest: check,
          reviewed: "yes",
        },
        maxRedirects: 0,
      });
    expect((await review("0".repeat(64))).status()).toBe(409);
    expect(
      (
        await editor.client.rpc("project_package_write", {
          operation: "approve",
          payload: { id, digest, reviewed: true },
        })
      ).error,
    ).toBeTruthy();
    const selfReview = await editing.request.post(url, {
      headers: header,
      multipart: {
        intent: "approve",
        course,
        version: edition,
        id,
        digest,
        reviewed: "yes",
      },
      maxRedirects: 0,
    });
    expect(selfReview.status()).toBe(409);
    expect((await review(digest)).status()).toBe(303);
    expect((await learning.request.get(attachment)).status()).toBe(404);
    await reviewing.goto(directory);
    await expect(
      reviewing.getByText("Zatwierdzona", { exact: true }),
    ).toBeVisible();

    adminSql(
      `update public.courses set status='published',published_at=current_date where id='${course}';`,
    );
    const download = await learning.request.get(attachment + "?podglad=1");
    expect(download.status()).toBe(200);
    expect(download.headers()["content-type"]).toBe("application/zip");
    expect(download.headers()["content-disposition"]).toBe(
      'attachment; filename="proba.zip"',
    );
    expect(download.headers()["cache-control"]).toContain("no-store");
    expect(sha256(await download.body())).toBe(digest);
    expect((await other.request.get(attachment)).status()).toBe(404);
    const storage = await learner.client.storage
      .from("kursavio-project-packages")
      .createSignedUrl(sourcePath, 30);
    expect(storage.error).toBeTruthy();
    await learning.goto(`/nauka/${slug}/proba-projektu`);
    await expect(
      learning.getByRole("link", { name: "Pobierz projekt · proba.zip" }),
    ).toBeVisible();
    if (process.env.KURSAVIO_PROJECT_QA_SCREENSHOTS)
      await reviewing.screenshot({
        path: testInfo.outputPath("recenzja-projektu.png"),
      });

    adminSql(`
      begin;
      insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
        select course_id,'1.1.0',title,level,catalog_fields,lms_enabled from public.course_versions
        where course_id='${course}' and version='${edition}';
      update public.courses set current_version='1.1.0' where id='${course}';
      commit;
    `);
    expect((await learning.request.get(attachment)).status()).toBe(404);
    adminSql(
      `update public.courses set current_version='${edition}' where id='${course}';`,
    );
    expect((await learning.request.get(attachment)).status()).toBe(200);
    adminSql(
      `update public.course_entitlements set revoked_at=now() where course_id='${course}';`,
    );
    expect((await learning.request.get(attachment)).status()).toBe(404);
    expect(
      (
        await reviewing.request.post(url, {
          headers: header,
          multipart: {
            intent: "retire",
            course,
            version: edition,
            id,
            digest,
          },
          maxRedirects: 0,
        })
      ).status(),
    ).toBe(303);
    expect((await reviewing.request.get(attachment)).status()).toBe(404);
    expect(
      adminSql(
        `select count(*) from public.admin_audit where detail->>'object'='${id}' and action in ('project_package_validate','project_package_approve','project_package_retire');`,
      ),
    ).toBe("3");
  } finally {
    adminSql(`
      update public.courses set status='draft', archived_at=now() where id='${course}';
      update public.course_entitlements set revoked_at=now() where course_id='${course}' and revoked_at is null;
      update app_private.project_packages set state='retired' where course_id='${course}';
    `);
    await Promise.all(
      [editing, reviewing, learning, other, anon].map((page) => page.close()),
    );
  }
});
