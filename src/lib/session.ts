import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export const SESSION_COOKIE = "gcn_dashboard_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;

const attempts = globalThis as unknown as {
  loginFailures?: Map<string, number[]>;
};

function failures() {
  attempts.loginFailures ??= new Map();
  return attempts.loginFailures;
}

export function dashboardPassword() {
  return process.env.GCN_DASHBOARD_PASSWORD?.trim() ?? "";
}

export function passwordConfigured() {
  return dashboardPassword() !== "";
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export function passwordMatches(provided: string) {
  const expected = dashboardPassword();
  if (!expected || !provided) return false;
  return timingSafeEqual(digest(provided), digest(expected));
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

export function loginBlocked(request: Request) {
  const key = clientKey(request);
  const now = Date.now();
  const recent = (failures().get(key) ?? []).filter((stamp) => now - stamp < LOGIN_WINDOW_MS);
  failures().set(key, recent);
  return recent.length >= LOGIN_MAX_FAILURES;
}

export function recordLoginFailure(request: Request) {
  const key = clientKey(request);
  const recent = failures().get(key) ?? [];
  recent.push(Date.now());
  failures().set(key, recent);
}

export function clearLoginFailures(request: Request) {
  failures().delete(clientKey(request));
}

async function signingSecret() {
  const existing = await sql<{ value: string }>("select value from app_secrets where name = $1", ["session_hmac"]);
  if (existing[0]?.value) return existing[0].value;
  const value = randomBytes(32).toString("hex");
  await sql("insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing", [
    "session_hmac",
    value,
  ]);
  const stored = await sql<{ value: string }>("select value from app_secrets where name = $1", ["session_hmac"]);
  if (!stored[0]?.value) throw new Error("No se pudo preparar la sesión del tablero.");
  return stored[0].value;
}

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function cookieValue(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return "";
}

export async function hasDashboardSession(request: Request) {
  return sessionTokenValid(cookieValue(request));
}

export async function sessionTokenValid(token: string | undefined) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires * 1000 < Date.now()) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = sign(await signingSecret(), payload);
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function createSessionCookie() {
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `v1.${expires}`;
  const token = `${payload}.${sign(await signingSecret(), payload)}`;
  const secure = process.env.NODE_ENV === "production" || (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secure ? "; Secure" : ""}`;
}
