export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}));
  if (!isAdmin(body.adminCode, env)) return json({ ok: false, error: 'unauthorized' }, 401);

  if (body.action === 'list') {
    const keys = await getKeysWithStats(env);
    return json({ ok: true, keys });
  }

  const accessId = String(body.accessId || '').trim();
  if (!accessId) return json({ ok: false, error: 'missing_access_id' }, 400);

  const key = cryptoRandomHex(16);
  const record = { accessId, key, createdAt: new Date().toISOString() };
  await env.CLEVERLEARN_KV.put(`access:${key}`, JSON.stringify(record));

  const index = await getJson(env, 'access:index', []);
  index.push(record);
  await env.CLEVERLEARN_KV.put('access:index', JSON.stringify(index));

  return json({ ok: true, key: record });
}

async function getKeysWithStats(env) {
  const keys = await getJson(env, 'access:index', []);
  const logs = await getJson(env, 'interactions', []);
  return keys.map((key) => {
    const keyLogs = logs.filter((log) => log.accessKey === key.key);
    const accessCount = keyLogs.filter((log) => log.event === 'page_access').length;
    const lastInteraction = keyLogs.reduce((latest, log) => !latest || log.timestamp > latest ? log.timestamp : latest, '');
    return { ...key, accessCount, lastInteraction };
  });
}
function isAdmin(adminCode, env) { return Boolean(adminCode && env.ADMIN_CODE && adminCode === env.ADMIN_CODE); }
async function getJson(env, key, fallback) { return (await env.CLEVERLEARN_KV.get(key, 'json')) || fallback; }
function cryptoRandomHex(length) {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, length);
}
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }
