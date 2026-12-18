import { ACCESS, wsecret, load, save, run } from '../lib/core.js';

async function setup(req) {
  const E = process.env, T = E.TELEGRAM_TOKEN, diag = { gemini: !!E.GEMINI_API_KEY };
  try {
    const me = await (await fetch(`https://api.telegram.org/bot${T}/getMe`)).json();
    if (!me.ok) throw new Error(me.description);
    diag.bot = me.result.username;
    const host = E.VERCEL_PROJECT_PRODUCTION_URL || req.headers.host;
    const w = await (await fetch(`https://api.telegram.org/bot${T}/setWebhook`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: `https://${host}/api/telegram`, secret_token: wsecret(), allowed_updates: ['message'] })
    })).json();
    diag.webhook = w.ok ? 'ok' : w.description;
  } catch (e) { diag.botError = T ? e.message : 'TELEGRAM_TOKEN is missing'; }
  try { const s = await load(); diag.cloud = 'ok'; diag.linked = !!s.chatId; } catch (e) { diag.cloud = e.message; }
  return diag;
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
    const b = req.body || {};
    if (String(b.code) !== ACCESS()) return res.status(401).json({ error: 'Wrong code' });
    if (b.task === 'ping') return res.json({ ok: true, hasKey: !!process.env.GEMINI_API_KEY });
    if (b.task === 'setup') return res.json({ diag: await setup(req) });
    if (b.task === 'sync_get') { const s = await load(); return res.json({ state: { profile: s.profile, linked: !!s.chatId } }); }
    if (b.task === 'sync_put') { const s = await load(); s.profile = b.profile; await save(s); return res.json({ ok: true }); }
    const out = await run(b.task, b.profile || {}, b);
    res.json(out);
  } catch (e) { res.status(500).json({ error: e.message }); }
}
