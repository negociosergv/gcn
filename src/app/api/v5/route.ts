import { requireViewer, json } from "@/lib/auth";
import data from "@/data/v5/data.json";
import cases from "@/data/v5/cases.json";
import v2 from "@/data/v5/v2.json";
import v3 from "@/data/v5/v3.json";
import v4 from "@/data/v5/v4.json";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;
  const shell = await readFile(path.join(process.cwd(), "src/components/v5-shell.html"), "utf8");
  return json({ shell, data, cases, v2, v3, v4 });
}
