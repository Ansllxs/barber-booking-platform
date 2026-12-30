import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
function pepper() {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) throw new Error("Acceso sin configurar.");
  return secret;
}

export async function hashBarberPin(pin: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await derive(pepper() + ":" + pin, salt, 32)) as Buffer;
  return salt + "." + key.toString("hex");
}

export async function matchesBarberPin(pin: string, hash: string) {
  if (!/^[0-9a-f]{32}\.[0-9a-f]{64}$/.test(hash)) return false;
  const [salt, saved] = hash.split(".");
  const key = (await derive(pepper() + ":" + pin, salt, 32)) as Buffer;
  return timingSafeEqual(key, Buffer.from(saved, "hex"));
}
