import { requireViewer } from "@/lib/auth";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;
  const runtime = await readFile(path.join(process.cwd(), "src/components/v7-runtime.js"), "utf8");
  return new Response(runtime, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
