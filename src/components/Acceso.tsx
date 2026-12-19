"use client";

import { FormEvent, useState } from "react";

export function Acceso() {
  const [password, setPassword] = useState("");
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
      <div className="acceso-brand">
        <img src="/logo-gcn-blanco.png" alt="GCN Grupo Inmobiliario" />
        <p>Gerencia · Marketing</p>
      </div>
      <form className="acceso-card" onSubmit={(event) => void entrar(event)}>
        <p className="kicker">Global CEO Net</p>
        <h1>Tablero General de Gerencia</h1>
        <p className="lead">Ingresa la contraseña compartida por Dirección para ver el corte comercial.</p>
        <label className="acceso-label" htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error ? <p className="acceso-error">{error}</p> : null}
        <button className="primary" type="submit" disabled={busy || !password}>
          Entrar
        </button>
      </form>
    </div>
  );
}
