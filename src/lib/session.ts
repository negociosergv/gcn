import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export const SESSION_COOKIE = "gcn_dashboard_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;

export const LOGIN_GATE_COOKIE = "gcn_login_gate";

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

function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

export function loginGateId(request: Request) {
  const existing = readCookie(request, LOGIN_GATE_COOKIE).trim();
  if (/^[a-f0-9]{32}$/.test(existing)) return { id: existing, created: false };
  return { id: randomBytes(16).toString("hex"), created: true };
}

export function loginGateCookie(id: string) {
  const secure = process.env.NODE_ENV === "production" || (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  return `${LOGIN_GATE_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure ? "; Secure" : ""}`;
}

export async function loginBlocked(gateId: string) {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
  const rows = await sql<{ n: string }>(
    "select count(*)::text as n from login_attempts where gate_id = $1 and attempted_at >= $2::timestamptz",
    [gateId, since],
  );
  const globalRows = await sql<{ n: string }>(
    "select count(*)::text as n from login_attempts where attempted_at >= $1::timestamptz",
    [since],
  );
  return Number(rows[0]?.n ?? 0) >= LOGIN_MAX_FAILURES || Number(globalRows[0]?.n ?? 0) >= 40;
}

export async function recordLoginFailure(gateId: string) {
  await sql("insert into login_attempts (gate_id) values ($1)", [gateId]);
}

export async function clearLoginFailures(gateId: string) {
  await sql("delete from login_attempts where gate_id = $1", [gateId]);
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
  return readCookie(request, SESSION_COOKIE);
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
