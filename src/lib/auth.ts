import { timingSafeEqual } from "node:crypto";
import { requireIdentity } from "../../cursor/identity";

export async function requireViewer(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind !== "person") {
    return json({ error: "No autorizado." }, 403);
  }
  return identity;
}

export function syncTokenConfigured() {
  return (process.env.GCN_SYNC_TOKEN?.trim() ?? "") !== "";
}

export function syncAuthorized(request: Request) {
  const expected = process.env.GCN_SYNC_TOKEN?.trim() ?? "";
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const alternate = request.headers.get("x-gcn-sync-token")?.trim() ?? "";
  const provided = bearer || alternate;
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}
