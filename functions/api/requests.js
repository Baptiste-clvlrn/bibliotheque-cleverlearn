export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}));

  if (body.adminCode && body.action === 'list') {
    if (!isAdmin(body.adminCode, env)) return json({ ok: false, error: 'unauthorized' }, 401);
    const requests = await getJson(env, 'requests', []);
    return json({ ok: true, requests });
  }

  const key = String(body.accessKey || '').trim().toLowerCase();
  const access = await env.CLEVERLEARN_KV.get(`access:${key}`, 'json');
  if (!access) return json({ ok: false, error: 'invalid_key' }, 403);

  const requests = await getJson(env, 'requests', []);
  const item = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    accessKey: key,
    accessId: access.accessId,
    name: body.name || '',
    phone: body.phone || '',
    school: body.school || '',
    students: body.students || '',
    message: body.message || '',
    courses: Array.isArray(body.courses) ? body.courses : [],
  };
  requests.push(item);
  await env.CLEVERLEARN_KV.put('requests', JSON.stringify(requests.slice(-2000)));
  return json({ ok: true, request: item });
}

function isAdmin(adminCode, env) { return Boolean(adminCode && env.ADMIN_CODE && adminCode === env.ADMIN_CODE); }
async function getJson(env, key, fallback) { return (await env.CLEVERLEARN_KV.get(key, 'json')) || fallback; }
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }
