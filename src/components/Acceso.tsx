"use client";

import { FormEvent, useState } from "react";

export function Acceso() {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function entrar(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error || "No se pudo abrir el tablero.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="acceso">
      <form className="acceso-card" onSubmit={(event) => void entrar(event)}>
        <img src="/logo-gcn-blanco.png" alt="GCN Grupo Inmobiliario" />
        <h1>Centro de Mando · GCN</h1>
        <p className="acceso-sub">Acceso Dirección</p>
        <label className="acceso-label" htmlFor="password">
          Contraseña
        </label>
        <div className="acceso-field">
          <span className="acceso-lock" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button className="acceso-eye" type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}>
            {visible ? "Ocultar" : "Ver"}
          </button>
        </div>
        {error ? <p className="acceso-error">{error}</p> : null}
        <button className="acceso-enter" type="submit" disabled={busy || !password}>
          Entrar
        </button>
      </form>
    </div>
  );
}
