import { cookies } from "next/headers";
import { Acceso } from "@/components/Acceso";
import { Dashboard } from "@/components/Dashboard";
import { SESSION_COOKIE, sessionTokenValid } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await sessionTokenValid(token))) return <Acceso />;
  return <Dashboard />;
}
