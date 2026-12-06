import { expect, test } from "@playwright/test";
import { privacyCookie, privacyVersion } from "../src/lib/marketing/privacy";

test("odmowa, odrębne zgody i wycofanie bez żądań do dostawców", async ({
  page,
  context,
}) => {
  const external: string[] = [];
  const local: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/google|googletag|doubleclick|facebook|fbcdn/.test(url.hostname))
      external.push(url.hostname);
    if (url.pathname === "/api/analityka") local.push(url.pathname);
  });
  await page.goto("/");
  const notice = page.getByRole("region", { name: "Twoja prywatność" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Odrzuć opcjonalne" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(notice).toHaveCount(0);
  const dialog = page.getByRole("dialog");
  const settings = page.getByRole("button", {
    name: "Preferencje prywatności",
  });
  await settings.click();
  const analytics = dialog.getByRole("checkbox", { name: /Analityka/ });
  const advertising = dialog.getByRole("checkbox", { name: /Reklama/ });
  await expect(analytics).not.toBeChecked();
  await expect(advertising).not.toBeChecked();
  await analytics.check();
  await dialog.getByRole("button", { name: "Zapisz ustawienia" }).click();
  await expect(dialog).not.toBeVisible();
  await settings.click();
  await expect(analytics).toBeChecked();
  await expect(advertising).not.toBeChecked();
  await analytics.uncheck();
  await advertising.check();
  await dialog.getByRole("button", { name: "Zapisz ustawienia" }).click();
  await expect(dialog).not.toBeVisible();
  await settings.click();
  await expect(analytics).not.toBeChecked();
  await expect(advertising).toBeChecked();
  await dialog.getByRole("button", { name: "Odrzuć opcjonalne" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(settings).toBeFocused();
  const cookie = (await context.cookies()).find(
    ({ name }) => name === privacyCookie,
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(
    JSON.parse(decodeURIComponent(cookie?.value ?? "")).at(-1),
  ).toMatchObject({
    analytics: false,
    advertising: false,
    version: privacyVersion,
  });
  expect(external).toEqual([]);
  expect(local).toEqual([]);
});

test("stara wersja wymaga ponownej decyzji, a zapis między witrynami jest odrzucany", async ({
  page,
  context,
  baseURL,
  request,
}) => {
  if (!baseURL) throw new Error("Wymagany adres lokalny");
  await context.addCookies([
    {
      name: privacyCookie,
      url: baseURL,
      httpOnly: true,
      value: encodeURIComponent(
        JSON.stringify([
          {
            analytics: true,
            advertising: true,
            version: "10-old",
            decidedAt: new Date().toISOString(),
          },
        ]),
      ),
    },
  ]);
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Twoja prywatność" }),
  ).toBeVisible();
  const cross = await request.post("/api/preferencje-prywatnosci", {
    headers: { "sec-fetch-site": "cross-site" },
    data: { analytics: true, advertising: true },
  });
  expect(cross.status()).toBe(403);
});
