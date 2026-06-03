export async function onRequestPost({ request, env }) {
  const { key } = await request.json().catch(() => ({}));
  const normalized = String(key || '').trim().toLowerCase();
  if (!/^[0-9a-f]{16}$/.test(normalized)) return json({ ok: false }, 400);

  const record = await env.CLEVERLEARN_KV.get(`access:${normalized}`, 'json');
  if (!record) return json({ ok: false }, 403);

  return json({ ok: true, access: { key: normalized, accessId: record.accessId, createdAt: record.createdAt } });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
