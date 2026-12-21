import { requireViewer } from "@/lib/auth";
import { loadV7Live } from "@/lib/v7-live";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;
  const shell = await readFile(path.join(process.cwd(), "src/components/v7-shell.html"), "utf8");
  const live = await loadV7Live();
  return Response.json(
    { shell, ...live },
    { headers: NO_STORE },
  );
}
