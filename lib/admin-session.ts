// Web Crypto works in server actions and the Next.js Edge middleware.
export const ADMIN_COOKIE = "coeli_admin_v2";
export const BARBER_COOKIE = "coeli_barber";
export type PanelRole = "admin" | "barber";
export const SESSION_AGE_SECONDS = 60 * 60 * 24 * 30;

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}

async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createAdminSession(
  now = Date.now(),
  role: PanelRole = "admin",
) {
  const secret = sessionSecret();
  if (!secret)
    throw new Error("ADMIN_SESSION_SECRET must have at least 32 characters");
  const expiry = Math.floor(now / 1000) + SESSION_AGE_SECONDS;
  const payload = String(expiry);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await key(secret),
    new TextEncoder().encode(`coeli-panel-v2:${role}:${payload}`),
  );
  const hex = Array.from(new Uint8Array(signature), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return payload + "." + hex;
}

export async function verifyAdminSession(
  value: string | undefined,
  now = Date.now(),
  role: PanelRole = "admin",
) {
  const secret = sessionSecret();
  if (!secret || !value || !/^\d{1,12}\.[a-f0-9]{64}$/.test(value))
    return false;
  const [payload, hex] = value.split(".");
  const seconds = Math.floor(now / 1000);
  const expiry = Number(payload);
  if (expiry <= seconds || expiry > seconds + SESSION_AGE_SECONDS) return false;
  const signature = Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify(
    "HMAC",
    await key(secret),
    signature,
    new TextEncoder().encode(`coeli-panel-v2:${role}:${payload}`),
  );
}
