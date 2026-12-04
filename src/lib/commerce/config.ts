const hexKey = /^[a-f0-9]{64}$/;

export function localOrigin(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

export function commerceConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const origin = localOrigin(env.KURSAVIO_AUTH_ORIGIN);
  const database = localOrigin(env.KURSAVIO_SUPABASE_URL);
  const machineKey = env.KURSAVIO_COMMERCE_MACHINE_KEY ?? "";
  const webhookKey = env.KURSAVIO_COMMERCE_WEBHOOK_KEY ?? "";
  if (
    env.KURSAVIO_DEPLOYMENT_ENV !== "isolated-test" ||
    env.KURSAVIO_SALES_MODE !== "simulator" ||
    !origin ||
    !database ||
    origin === database ||
    !hexKey.test(machineKey) ||
    !hexKey.test(webhookKey) ||
    machineKey === webhookKey
  )
    return null;
  return { origin, database, machineKey, webhookKey };
}
