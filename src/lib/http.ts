export async function readJsonLimited(request: Request, maxBytes: number) {
  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    return { ok: false as const, status: 413, error: "La solicitud es demasiado grande." };
  }
  if (buffer.byteLength === 0) {
    return { ok: false as const, status: 400, error: "El cuerpo está vacío." };
  }
  try {
    const text = new TextDecoder().decode(buffer);
    return { ok: true as const, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false as const, status: 400, error: "El cuerpo no es JSON válido." };
  }
}
