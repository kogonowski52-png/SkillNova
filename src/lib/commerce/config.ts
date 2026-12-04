const hexKey = /^[a-f0-9]{64}$/;
type Environment = Readonly<Record<string, string | undefined>>;
type CommerceSettings = {
  origin: string;
  database: string;
  machineKey: string;
  webhookKey: string;
};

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
  env: Environment = process.env,
): CommerceSettings | null {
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
    !localGatewaySettings(env, base) &&
    !hotPayOfflineSettings(env, base)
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

function localGatewaySettings(env: Environment, base: CommerceSettings) {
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
  return {
    kind: "local_gateway" as const,
    base,
    origin,
    accountId,
    apiKey,
    readKey,
    callbackKey,
    machineKey,
  };
}

export function gatewayConfig(env: Environment = process.env) {
  const base = commerceConfig(env);
  return base && localGatewaySettings(env, base);
}

function hotPayOfflineSettings(env: Environment, base: CommerceSettings) {
  if (env.KURSAVIO_COMMERCE_TEST_PROVIDER !== "hotpay-offline") return null;
  const origin = localOrigin(env.KURSAVIO_HOTPAY_OFFLINE_ORIGIN);
  const accountId = env.KURSAVIO_HOTPAY_OFFLINE_ACCOUNT ?? "";
  const serviceSecret = env.KURSAVIO_HOTPAY_OFFLINE_SERVICE_SECRET ?? "";
  const password = env.KURSAVIO_HOTPAY_OFFLINE_NOTIFICATION_PASSWORD ?? "";
  const apiKey = env.KURSAVIO_HOTPAY_OFFLINE_API_KEY ?? "";
  const machineKey = env.KURSAVIO_HOTPAY_OFFLINE_MACHINE_KEY ?? "";
  const keys = [
    serviceSecret,
    password,
    apiKey,
    machineKey,
    base.webhookKey,
    base.machineKey,
  ];
  if (
    !origin ||
    new URL(origin).hostname !== "127.0.0.1" ||
    origin === base.origin ||
    origin === base.database ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(accountId) ||
    !keys.every((key) => hexKey.test(key)) ||
    new Set(keys).size !== keys.length
  )
    return null;
  return {
    kind: "hotpay" as const,
    base,
    origin,
    accountId,
    machineKey,
    serviceSecret,
    password,
    apiKey,
    currency: "PLN" as const,
    returnUrl: "https://kursavio.test/panel/zamowienia",
    redirect: { host: "checkout.kursavio.test", pathPrefix: "/platnosc/" },
  };
}

export function activeGateway(env: Environment = process.env) {
  const base = commerceConfig(env);
  return (
    base &&
    (localGatewaySettings(env, base) ?? hotPayOfflineSettings(env, base))
  );
}

export function hotPayOfflineConfig(env: Environment = process.env) {
  const config = activeGateway(env);
  return config?.kind === "hotpay" ? config : null;
}

export function simulatorEnabled() {
  return !!commerceConfig() && !activeGateway();
}
