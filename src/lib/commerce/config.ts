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
): {
  origin: string;
  database: string;
  machineKey: string;
  webhookKey: string;
} | null {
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
  const base = { origin, database, machineKey, webhookKey };
  if (
    env.KURSAVIO_COMMERCE_TEST_PROVIDER &&
    env.KURSAVIO_COMMERCE_TEST_PROVIDER !== "simulator" &&
    !localGatewaySettings(env, base)
  )
    return null;
  return base;
}

export function paymentMode(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  switch (env.KURSAVIO_SALES_MODE) {
    case "simulator":
      return "simulator";
    case "sandbox":
      return "sandbox";
    case "live":
      return "live";
    default:
      return "off";
  }
}

function localGatewaySettings(
  env: Readonly<Record<string, string | undefined>>,
  base: NonNullable<ReturnType<typeof commerceConfig>>,
) {
  const origin = localOrigin(env.KURSAVIO_COMMERCE_GATEWAY_ORIGIN);
  const accountId = env.KURSAVIO_COMMERCE_GATEWAY_ACCOUNT ?? "";
  const apiKey = env.KURSAVIO_COMMERCE_GATEWAY_API_KEY ?? "";
  const readKey = env.KURSAVIO_COMMERCE_GATEWAY_READ_KEY ?? "";
  const callbackKey = env.KURSAVIO_COMMERCE_GATEWAY_WEBHOOK_KEY ?? "";
  const machineKey = env.KURSAVIO_COMMERCE_GATEWAY_MACHINE_KEY ?? "";
  const keys = [
    apiKey,
    readKey,
    callbackKey,
    machineKey,
    base.webhookKey,
    base.machineKey,
  ];
  if (
    env.KURSAVIO_COMMERCE_TEST_PROVIDER !== "local-gateway" ||
    !origin ||
    origin === base.origin ||
    origin === base.database ||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(accountId) ||
    !keys.every((key) => hexKey.test(key)) ||
    new Set(keys).size !== keys.length
  )
    return null;
  return { base, origin, accountId, apiKey, readKey, callbackKey, machineKey };
}

export function gatewayConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const base = commerceConfig(env);
  return base && localGatewaySettings(env, base);
}

export function simulatorEnabled() {
  return (
    !!commerceConfig() &&
    process.env.KURSAVIO_COMMERCE_TEST_PROVIDER !== "local-gateway"
  );
}
