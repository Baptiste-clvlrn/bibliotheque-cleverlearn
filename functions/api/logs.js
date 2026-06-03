export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}));

  if (body.adminCode && body.action === 'list') {
    if (!isAdmin(body.adminCode, env)) return json({ ok: false, error: 'unauthorized' }, 401);
    const filter = String(body.filter || '').trim().toLowerCase();
    const logs = await getJson(env, 'interactions', []);
    const filtered = logs.filter((log) => !filter || String(log.accessKey || '').toLowerCase().includes(filter) || String(log.accessId || '').toLowerCase().includes(filter));
    return json({ ok: true, logs: filtered });
  }

  const key = String(body.accessKey || '').trim().toLowerCase();
  const access = await env.CLEVERLEARN_KV.get(`access:${key}`, 'json');
  if (!access) return json({ ok: false, error: 'invalid_key' }, 403);

  const logs = await getJson(env, 'interactions', []);
  logs.push({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    accessKey: key,
    accessId: access.accessId,
    event: String(body.event || 'event'),
    path: String(body.path || ''),
    query: String(body.query || ''),
    metadata: body.metadata || {},
  });
  await env.CLEVERLEARN_KV.put('interactions', JSON.stringify(logs.slice(-5000)));
  return json({ ok: true });
}

function isAdmin(adminCode, env) { return Boolean(adminCode && env.ADMIN_CODE && adminCode === env.ADMIN_CODE); }
async function getJson(env, key, fallback) { return (await env.CLEVERLEARN_KV.get(key, 'json')) || fallback; }
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }
