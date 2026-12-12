import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PDFArray, PDFDocument, PDFName } from "pdf-lib";
import { renderBook } from "../scripts/courses/book";
import {
  adminSql,
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

const studio = "/administracja/studio";
test.skip(!adminTesting, "Studio wymaga lokalnej konfiguracji Supabase.");

test("Podręcznik grupuje krótkie lekcje i materiały, zachowując odsyłacze", async () => {
  const { bytes, pages } = await renderBook(
    {
      id: "SN-901",
      title: "Test układu podręcznika",
      version: "0.2.0",
      revision: 1,
      sources: [],
      modules: [
        {
          title: "Praca własna",
          lessons: Array.from({ length: 3 }, (_, i) => ({
            title: "Lekcja " + (i + 1),
            slug: "lekcja-" + (i + 1),
            body: {
              version: 1,
              goals: ["Rozpoznaj właściwy sposób ustawienia tekstu."],
              blocks: [
                { type: "paragraph", text: "Treść kontrolna krótkiej lekcji." },
              ],
            },
            images: [],
            resources: Array.from({ length: 2 }, (_, j) => ({
              title: "Materiał " + (j + 1),
              description: "Otwórz plik ćwiczeniowy i popraw strukturę.",
            })),
          })),
        },
      ],
    },
    "emerald",
    true,
  );
  expect(pages).toBeLessThan(8);
  const document = await PDFDocument.load(bytes);
  const annotations = document.getPages().flatMap((page) => {
    const array = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    return array?.asArray() ?? [];
  });
  expect(annotations.length).toBeGreaterThanOrEqual(10);
});

test("Studio chroni role, zapisuje rewizje i odrzuca utracone aktualizacje", async ({
  page,
}) => {
  const [editor, student] = await Promise.all([
    staff("editor", "Marta QA"),
    staff("student", "Robert QA"),
  ]);
  await browserSession(page, student);
  await page.goto(studio);
  await expect(
    page.getByRole("heading", { name: "Studio Kursów", exact: true }),
  ).toHaveCount(0);
  expect(
    (await student.client.rpc("studio_read", { section: "catalog" })).error,
  ).toBeTruthy();
  await verifyMfa(editor);
  await page.context().clearCookies();
  await browserSession(page, editor);
  const title = "Studio QA " + randomUUID().slice(0, 8);
  const setup = await editor.client.rpc("studio_write", {
    operation: "create",
    payload: {
      title,
      slug: title.toLowerCase().replaceAll(" ", "-"),
      category: "excel",
      subject: "Arkusze i formuły",
      level: "podstawowy",
      template: "mini",
    },
  });
  expect(setup.error).toBeNull();
  const id = setup.data.id as string,
    version = setup.data.version as string;
  const lesson = "kontrola-rewizji";
  try {
    const added = await editor.client.rpc("studio_write", {
      operation: "lesson",
      payload: {
        course: id,
        version,
        module: 1,
        revision: setup.data.revision,
        title: "Kontrola rewizji",
        slug: lesson,
      },
    });
    expect(added.error).toBeNull();
    const seeded = await editor.client.rpc("studio_write", {
      operation: "save",
      payload: {
        course: id,
        version,
        lesson,
        revision: 0,
        title: "Kontrola rewizji",
        minutes: 15,
        required: true,
        format: "reading",
        content: {
          version: 1,
          goals: ["Sprawdź rewizję"],
          blocks: [
            { type: "paragraph", text: "Treść do próby zapisu." },
            {
              type: "chart",
              title: "Porównanie okresów",
              unit: "zł",
              values: [
                { label: "Marzec", value: 200 },
                { label: "Kwiecień", value: 400 },
              ],
            },
          ],
        },
      },
    });
    expect(seeded.error).toBeNull();
    await page.goto(
      studio + "/" + id + "/lekcje/" + lesson + "?wersja=" + version,
    );
    const field = page.getByRole("textbox", { name: "Tytuł lekcji" });
    await expect(field).toHaveValue("Kontrola rewizji");
    await field.fill("Zapisana próba rewizji");
    await expect
      .poll(
        async () =>
          (
            await editor.client.rpc("studio_read", {
              section: "lesson",
              filters: { course: id, version, lesson },
            })
          ).data?.lesson?.outline_title,
      )
      .toBe("Zapisana próba rewizji");
    const previous = await editor.client.rpc("studio_write", {
      operation: "save",
      payload: {
        course: id,
        version,
        lesson,
        revision: 0,
        title: "Konkurencyjna zmiana",
        minutes: 15,
        required: true,
        format: "reading",
        content: {
          version: 1,
          goals: ["Ćwiczenie"],
          blocks: [{ type: "paragraph", text: "Treść równoległa." }],
        },
      },
    });
    expect(previous.error?.message).toContain("admin_conflict");
    await page.reload();
    await expect(field).toHaveValue("Zapisana próba rewizji");
    await page.getByRole("button", { name: "Podgląd", exact: true }).click();
    await expect(
      page.getByRole("region", { name: "Podgląd dokumentu" }),
    ).toBeVisible();
    const firstBar = page
      .getByRole("region", { name: "Podgląd dokumentu" })
      .locator(".lms-chart li i")
      .first();
    await expect(firstBar).toBeVisible();
    await expect(firstBar).toHaveCSS("background-color", "rgb(67, 46, 176)");
    const proportion = await firstBar.evaluate(
      (bar) =>
        bar.getBoundingClientRect().width /
        bar.parentElement!.getBoundingClientRect().width,
    );
    expect(proportion).toBeCloseTo(0.5);
    const before = (
      await editor.client.rpc("studio_read", {
        section: "lesson",
        filters: { course: id, version, lesson },
      })
    ).data;
    const asset = randomUUID();
    adminSql(
      `insert into public.materials(id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,file_version,content_type,byte_size) values ('${asset}','${id}','${version}',${before.lesson.module_position},${before.lesson.position},'pdf','qa-studio-move/${asset}.pdf',false,'Ślad przeniesienia','1.0.0','application/pdf',400);`,
    );
    await page.goto(studio + "/" + id + "/program?wersja=" + version);
    const row = page
      .locator(".studio-module-body li")
      .filter({ hasText: "Zapisana próba rewizji" });
    await row.getByRole("button", { name: "Przenieś", exact: true }).click();
    await page.getByLabel("Moduł docelowy").selectOption("2");
    await page
      .getByRole("button", { name: "Przenieś do modułu", exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (
            await editor.client.rpc("studio_read", {
              section: "lesson",
              filters: { course: id, version, lesson },
            })
          ).data.lesson.module_position,
      )
      .toBe(2);
    const after = (
      await editor.client.rpc("studio_read", {
        section: "lesson",
        filters: { course: id, version, lesson },
      })
    ).data;
    expect(after.lesson.studio_id).toBe(before.lesson.studio_id);
    expect(after.history).toEqual(before.history);
    expect(after.materials[0].id).toBe(asset);
  } finally {
    adminSql(
      "begin; delete from public.materials where object_key like 'qa-studio-move/%' and course_id='" +
        id +
        "'; delete from app_private.course_editorial where course_id='" +
        id +
        "'; delete from public.prices where product_id in (select id from public.products where course_id='" +
        id +
        "'); delete from public.products where course_id='" +
        id +
        "'; delete from public.courses where id='" +
        id +
        "' and slug like 'studio-qa-%'; commit;",
    );
  }
});

test("dwie prywatne paczki przechodzą import przez dry run, MFA i workera", async ({
  page,
}) => {
  const privateDir = process.env.KURSAVIO_STUDIO_PRIVATE_QA_DIR;
  test.skip(
    !privateDir,
    "Wydzielone środowisko importu wymaga dwóch lokalnych paczek QA i workera.",
  );
  test.setTimeout(150000);
  const owner = await staff("superadmin", "Alicja QA");
  const anonymousWorker = await owner.client.rpc("studio_worker", {
    operation: "claim",
    payload: {},
  });
  expect(anonymousWorker.error).toBeTruthy();
  await verifyMfa(owner);
  await browserSession(page, owner);
  const installed = adminSql(
    "select count(*) from public.course_versions where course_id in ('SN-016','SN-001') and version='0.2.0';",
  );
  if (installed === "0") {
    await page.goto(studio + "/import");
    await expect(
      page.getByRole("heading", { name: /import/i }).first(),
    ).toBeVisible();
    const files = await Promise.all(
      ["Excel-od-podstaw.zip", "ChatGPT-od-podstaw.zip"].map(async (name) => ({
        name,
        mimeType: "application/zip",
        buffer: await readFile(privateDir + "/" + name),
      })),
    );
    await page.locator("input[type=file]").setInputFiles(files);
    await page.getByRole("button", { name: "Sprawdź paczki" }).click();
    const reports = page.getByRole("link", { name: "Otwórz raport próbny" });
    await expect(reports).toHaveCount(2, { timeout: 35000 });
    const paths = await reports.evaluateAll((items) =>
      items.map((anchor) => anchor.getAttribute("href")!),
    );
    expect(
      adminSql(
        "select count(*) from public.course_versions where course_id in ('SN-016','SN-001') and version='0.2.0';",
      ),
    ).toBe("0");
    for (const path of paths) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: "Raport próbny importu" }),
      ).toBeVisible();
      await page
        .getByLabel("Potwierdzam zakres paczki i import do wersji roboczej")
        .check();
      await page
        .getByRole("button", { name: "Zatwierdź import szkicu" })
        .click();
      await expect(page.getByText("Zadanie zapisano."))
        .toBeVisible()
        .catch(async () => {
          await expect
            .poll(() =>
              adminSql(
                "select state from app_private.studio_jobs where id='" +
                  path.split("/").at(-1) +
                  "';",
              ),
            )
            .not.toBe("review");
        });
    }
    await expect
      .poll(
        () =>
          adminSql(
            "select count(*) from app_private.studio_jobs where id in ('" +
              paths.map((path) => path.split("/").at(-1)).join("','") +
              "') and state='done';",
          ),
        { timeout: 100000 },
      )
      .toBe("2");
  } else expect(installed).toBe("2");
  expect(
    adminSql(
      "select count(*) from public.lesson_bodies where (course_id,version)=('SN-016','0.2.0') and lms_content is not null;",
    ),
  ).toBe("31");
  expect(
    adminSql(
      "select count(*) from public.materials where (course_id,version)=('SN-016','0.2.0') and file_version='1.0.0' and not published;",
    ),
  ).toBe("17");
  expect(
    adminSql(
      "select count(*) from public.courses where id in ('SN-016','SN-001') and current_version='0.1.0' and status='coming_soon';",
    ),
  ).toBe("2");
  await page.goto(studio + "/SN-016/podrecznik?wersja=0.2.0");
  await page.getByRole("button", { name: "Zleć generowanie" }).click();
  const link = page.getByRole("link", { name: "Podgląd PDF" }).first();
  await expect
    .poll(
      async () => {
        await page.reload();
        return link.count();
      },
      { timeout: 65000, intervals: [1000, 2000, 3000] },
    )
    .toBeGreaterThan(0);
  const output = await page.request.get((await link.getAttribute("href"))!);
  expect(output.status()).toBe(200);
  expect((await output.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("generator panelu używa wspólnego schematu i chroni prywatne pliki", async ({
  page,
}) => {
  const [editor, student] = await Promise.all([
    staff("editor", "Marta QA"),
    staff("student", "Robert QA"),
  ]);
  const route = studio + "/narzedzia/plik";
  const origin = new URL(
    process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100",
  ).origin;
  const input = {
    workbooks: [
      {
        name: "dobor",
        sheets: [
          {
            title: "Obliczenia",
            rows: [
              ["Kod", "Wynik"],
              ["AP-008", { formula: "RIGHT(A2,3)", value: "008" }],
            ],
          },
        ],
      },
    ],
  };
  await browserSession(page, student);
  const denied = await page.request.post(route, {
    headers: { origin },
    data: input,
  });
  expect(denied.status()).toBe(403);
  const deniedReport = await student.client.rpc(
    "studio_production_categories",
    {},
  );
  expect(deniedReport.error).toBeTruthy();
  await page.context().clearCookies();
  await browserSession(page, editor);
  const invalid = await page.request.post(route, {
    headers: { origin },
    data: {
      workbooks: [
        {
          name: "zly",
          sheets: [
            {
              title: "Ćwiczenie",
              rows: [[{ formula: 'WEBSERVICE("https://example.test")' }]],
            },
          ],
        },
      ],
    },
  });
  expect(invalid.status()).toBe(422);
  await page.goto(studio + "/narzedzia");
  await expect(
    page.getByRole("heading", { name: "Generatory materiałów" }),
  ).toBeVisible();
  const generation = page.waitForEvent("download");
  await page.getByRole("button", { name: "Wygeneruj ZIP" }).click();
  const downloaded = await generation;
  expect(downloaded.suggestedFilename()).toBe("kursavio-materialy.zip");
  const JSZip = (await import("jszip")).default;
  const result = await JSZip.loadAsync(
    await readFile((await downloaded.path()) as string),
  );
  expect(Object.keys(result.files).sort()).toEqual([
    "dane-do-cwiczenia.xlsx",
    "dane-zrodlowe.csv",
    "instrukcja.docx",
    "omowienie.pptx",
  ]);
  await page.goto(studio + "/produkcja");
  await expect(
    page.getByRole("columnheader", { name: "Lekcje z treścią" }).first(),
  ).toBeVisible();
});

test("partia wymaga MFA i jest atomowa przy rozbieżnej sumie", async () => {
  const owner = await staff("superadmin", "Alicja QA");
  const invalid = await owner.client.rpc("studio_batch_enqueue", {
    selection: [{ id: randomUUID(), digest: "0".repeat(64) }],
  });
  expect(invalid.error).toBeTruthy();
  await verifyMfa(owner);
  const first = randomUUID(),
    second = randomUUID();
  const digest = "a".repeat(64),
    other = "b".repeat(64);
  adminSql(`insert into app_private.studio_jobs (id,owner_id,kind,state,course_id,version,course_slug,package_id,digest,archive_bytes)
 values ('${first}','${owner.id}','import','review','SN-999901','0.1.0','qa-atomiczny-pierwszy',gen_random_uuid(),'${digest}',42),
 ('${second}','${owner.id}','import','review','SN-999902','0.1.0','qa-atomiczny-drugi',gen_random_uuid(),'${other}',42);`);
  try {
    const inaccessible = await owner.client.rpc("studio_batch_enqueue", {
      selection: [
        { id: first, digest },
        { id: second, digest: "c".repeat(64) },
      ],
    });
    expect(inaccessible.error).toBeTruthy();
    const remaining = adminSql(
      `select count(*) from app_private.studio_jobs where id in ('${first}','${second}') and state='review';`,
    );
    expect(remaining).toBe("2");
  } finally {
    adminSql(
      `delete from app_private.studio_jobs where id in ('${first}','${second}') and state='review';`,
    );
  }
});

test("konto techniczne importuje syntetyczny szkic i generuje prywatny PDF", async ({
  page,
}, testInfo) => {
  const worker = process.env.KURSAVIO_STUDIO_MACHINE_TEST_USER_ID;
  test.skip(
    !worker || !/^[a-f0-9-]{36}$/.test(worker),
    "Wymagana odrębna sesja techniczna przypisana do fixture.",
  );
  test.setTimeout(110_000);
  const owner = await staff("superadmin", "Odbiór Studio QA");
  await verifyMfa(owner);
  await browserSession(page, owner);
  const suffix = randomInt(90_000_000, 99_999_999);
  const course = `SN-${suffix}`;
  const source = testInfo.outputPath("source");
  const zip = testInfo.outputPath("synthetic-studio.zip");
  await mkdir(testInfo.outputDir, { recursive: true, mode: 0o700 });
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [
      "--import",
      "tsx",
      "scripts/courses/cli.ts",
      ...args,
    ]);
  cli("template", source, course, `staging-qa-${suffix}`, "excel", "0.1.0");
  const metadata = join(source, "course.json");
  const courseDetails = JSON.parse(await readFile(metadata, "utf8"));
  courseDetails.title = "Syntetyczny odbiór sesji Studio";
  courseDetails.subject = "Arkusze i formuły";
  await writeFile(metadata, JSON.stringify(courseDetails));
  const curriculum = join(source, "curriculum.json");
  const outline = JSON.parse(await readFile(curriculum, "utf8"));
  outline.materials.push({
    code: "kontrola",
    path: "materials/kontrola.csv",
    lesson: "pierwsza-lekcja",
    title: "Materiał syntetyczny",
    fileVersion: "1.0.0",
    kind: "attachment",
  });
  await mkdir(join(source, "materials"));
  await writeFile(
    join(source, "materials", "kontrola.csv"),
    "pozycja,wartosc\nprzyklad,2\n",
  );
  await writeFile(curriculum, JSON.stringify(outline));
  cli("pack", source, zip);
  await page.goto(studio + "/import");
  await page.locator("input[type=file]").setInputFiles(zip);
  await page.getByRole("button", { name: "Sprawdź paczki" }).click();
  await page.getByRole("link", { name: "Otwórz raport próbny" }).click();
  await page
    .getByLabel("Potwierdzam zakres paczki i import do wersji roboczej")
    .check();
  await page.getByRole("button", { name: "Zatwierdź import szkicu" }).click();
  await expect
    .poll(
      () =>
        adminSql(`
    select count(*) from app_private.studio_jobs j
    join public.courses c on c.id=j.course_id and c.status='draft'
    join public.materials m on m.course_id=c.id and m.version=j.version and not m.published
    join storage.objects o on o.bucket_id='kursavio-private-materials' and o.name=m.object_key
    where j.course_id='${course}' and j.kind='import' and j.state='done' and j.worker='${worker}';
  `),
      { timeout: 35000 },
    )
    .toBe("1");

  await page.goto(`${studio}/${course}/podrecznik?wersja=0.1.0`);
  await page.getByRole("button", { name: "Zleć generowanie" }).click();
  await expect
    .poll(
      () =>
        adminSql(`
    select count(*) from app_private.studio_jobs where course_id='${course}'
      and kind='handbook' and state='done' and worker='${worker}';
  `),
      { timeout: 45000 },
    )
    .toBe("1");
  await page.reload();
  const link = page.getByRole("link", { name: "Podgląd PDF" }).first();
  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();
  const response = await page.request.get(href!);
  expect(response.status()).toBe(200);
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
