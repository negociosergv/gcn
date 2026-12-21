import { timingSafeEqual } from "node:crypto";
import { hasDashboardSession, passwordConfigured, passwordMatches } from "./session";

export async function requireViewer(request: Request) {
  if (await hasDashboardSession(request)) return true;
  return json({ error: "Ingresa la contraseña del tablero." }, 401);
}

export function syncTokenConfigured() {
  return (process.env.GCN_SYNC_TOKEN?.trim() ?? "") !== "" || passwordConfigured();
}

function syncTokenMatches(provided: string) {
  const expected = process.env.GCN_SYNC_TOKEN?.trim() ?? "";
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function syncAuthorized(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const syncToken = request.headers.get("x-gcn-sync-token")?.trim() ?? "";
  const syncPassword = request.headers.get("x-gcn-sync-password")?.trim() ?? "";
  const dashboardPassword = request.headers.get("x-dashboard-password")?.trim() ?? "";
  if (bearer && syncTokenMatches(bearer)) return true;
  if (syncToken && syncTokenMatches(syncToken)) return true;
  if (dashboardPassword && passwordMatches(dashboardPassword)) return true;
  if (syncPassword && passwordMatches(syncPassword)) return true;
  if (bearer && passwordMatches(bearer)) return true;
  if (await hasDashboardSession(request)) return true;
  return false;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}
