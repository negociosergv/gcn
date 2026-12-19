"use client";

import { useEffect, useState } from "react";

type V5Payload = {
  shell: string;
  data: unknown;
  cases: unknown;
  v2: unknown;
  v3: unknown;
  v4: unknown;
};

declare global {
  interface Window {
    GCN_DATA?: unknown;
    GCN_CASES?: unknown;
    GCN_V2?: unknown;
    GCN_V3?: unknown;
    GCN_V4?: unknown;
    __gcnBootCore?: () => void;
    __gcnApplyDecisions?: (rows: unknown[]) => void;
    __gcnBooted?: boolean;
  }
}

function syncSidebarChrome() {
  const apply = () => {
    const ticker = document.querySelector(".ticker");
    const topbar = document.querySelector(".topbar");
    const chrome = (ticker?.getBoundingClientRect().height ?? 0) + (topbar?.getBoundingClientRect().height ?? 0);
    const remaining = Math.max(0, chrome - window.scrollY);
    document.documentElement.style.setProperty("--chrome-h", `${remaining}px`);
  };
  apply();
  window.addEventListener("scroll", apply, { passive: true });
  window.addEventListener("resize", apply);
}

export function Dashboard() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const response = await fetch("/api/v5", { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) {
        setError("No se pudo cargar el tablero.");
        return;
      }
      const payload = (await response.json()) as V5Payload;
      if (cancelled) return;

      window.GCN_DATA = payload.data;
      window.GCN_CASES = payload.cases;
      window.GCN_V2 = payload.v2;
      window.GCN_V3 = payload.v3;
      window.GCN_V4 = payload.v4;

      const root = document.getElementById("gcn-v5");
      if (!root) return;
      root.innerHTML = payload.shell;

      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector("script[data-gcn-runtime]");
        if (existing) {
          resolve();
          return;
        }
        const script = document.createElement("script");
        script.src = "/v5-runtime.js";
        script.dataset.gcnRuntime = "1";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("runtime"));
        document.body.appendChild(script);
      });
      if (cancelled) return;
      window.__gcnBootCore?.();
      syncSidebarChrome();

      const tablero = await fetch("/api/tablero", { cache: "no-store" });
      if (tablero.ok) {
        const body = (await tablero.json()) as { decisiones?: unknown[] };
        window.__gcnApplyDecisions?.(body.decisiones ?? []);
      }
    }

    void boot().catch(() => setError("No se pudo abrir el diseño del tablero."));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      {error ? <p className="boot">{error}</p> : null}
      <div id="gcn-v5" />
    </>
  );
}
