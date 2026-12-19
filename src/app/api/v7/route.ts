import { requireViewer, json } from "@/lib/auth";
import data from "@/data/v7/data.json";
import cases from "@/data/v7/cases.json";
import fin from "@/data/v7/fin.json";
import v2 from "@/data/v7/v2.json";
import v3 from "@/data/v7/v3.json";
import v4 from "@/data/v7/v4.json";
import v6 from "@/data/v7/v6.json";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;
  const shell = await readFile(path.join(process.cwd(), "src/components/v7-shell.html"), "utf8");
  return json({ shell, data, cases, fin, v2, v3, v4, v6 });
}
