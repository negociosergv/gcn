"use client";

import { useEffect, useState } from "react";

type V7Payload = {
  shell: string;
  data: unknown;
  cases: unknown;
  fin: unknown;
  v2: unknown;
  v3: unknown;
  v4: unknown;
  v6: unknown;
  syncedAtLabel?: string;
  generado?: string | null;
};

declare global {
  interface Window {
    GCN_DATA?: unknown;
    GCN_CASES?: unknown;
    GCN_V7_FIN?: unknown;
    GCN_V2?: unknown;
    GCN_V3?: unknown;
    GCN_V4?: unknown;
    GCN_V6?: unknown;
    __gcnBootCore?: () => void;
    __gcnApplyDecisions?: (rows: unknown[]) => void;
  }
}

export function Dashboard() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const response = await fetch("/api/v7", { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) {
        setError("No se pudo cargar el tablero.");
        return;
      }
      const payload = (await response.json()) as V7Payload;
      if (cancelled) return;

      window.GCN_DATA = payload.data;
      window.GCN_CASES = payload.cases;
      window.GCN_V7_FIN = payload.fin;
      window.GCN_V2 = payload.v2;
      window.GCN_V3 = payload.v3;
      window.GCN_V4 = payload.v4;
      window.GCN_V6 = payload.v6;

      const root = document.getElementById("gcn-v7");
      if (!root) return;
      root.innerHTML = payload.shell;

      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector("script[data-gcn-runtime]");
        if (existing) {
          resolve();
          return;
        }
        const script = document.createElement("script");
        script.src = "/api/v7/runtime";
        script.dataset.gcnRuntime = "1";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("runtime"));
        document.body.appendChild(script);
      });
      if (cancelled) return;
      window.__gcnBootCore?.();
      const stamp = payload.syncedAtLabel || payload.generado;
      const clock = document.querySelector(".clockbox small");
      if (clock && stamp && !clock.querySelector("[data-sync-stamp]")) {
        const mark = document.createElement("span");
        mark.dataset.syncStamp = "1";
        mark.textContent = ` · Datos ${stamp}`;
        clock.appendChild(mark);
      }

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
      <div id="gcn-v7" />
    </>
  );
}
