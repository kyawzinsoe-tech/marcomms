const DEFAULT_MAX_JSON_BYTES = 64 * 1024;

type JsonRecordResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; response: Response };

export async function readJsonRecord(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
): Promise<JsonRecordResult> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('application/json'))
    return {
      ok: false,
      response: Response.json(
        { error: 'Content-Type must be application/json.' },
        { status: 415 },
      ),
    };

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes)
    return {
      ok: false,
      response: Response.json(
        { error: 'Request body is too large.' },
        { status: 413 },
      ),
    };

  if (!request.body)
    return {
      ok: false,
      response: Response.json({ error: 'A JSON request body is required.' }, { status: 400 }),
    };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return {
          ok: false,
          response: Response.json(
            { error: 'Request body is too large.' },
            { status: 413 },
          ),
        };
      }
      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      response: Response.json({ error: 'Unable to read the request body.' }, { status: 400 }),
    };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return { ok: true, value: value as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: Response.json({ error: 'Request body must be a JSON object.' }, { status: 400 }),
    };
  }
}
