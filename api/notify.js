// Changement de statut d'une commande (un seul pas en avant) + notification du client. Admin connecté avec 2FA (aal2).
const { provider, sendMail, orderMail, statusMail } = require('./_mail.js');
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, ...(String(K).startsWith('eyJ') ? { Authorization: 'Bearer ' + K } : {}), 'Content-Type': 'application/json' };
const bad = (res, m, c = 400) => res.status(c).json({ error: m });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const api = (path, opt = {}) => fetch(U + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
const allowed = (from, to) => to === 'cancelled' ? ['new', 'confirmed', 'shipped'].includes(from) : FLOW.includes(from) && FLOW.indexOf(to) === FLOW.indexOf(from) + 1;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return bad(res, 'Méthode non autorisée', 405);
  const site = process.env.SITE_URL;
  if (site && req.headers.origin !== site) return bad(res, 'Origine refusée.', 403);
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    if (token.split('.').length !== 3) return bad(res, 'Non autorisé.', 401);
    const who = await api('/auth/v1/user', { headers: { Authorization: 'Bearer ' + token } });
    if (!who.ok) return bad(res, 'Session invalide.', 401);
    const me = await who.json();
    if (JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal !== 'aal2') return bad(res, 'Double authentification requise.', 403);
    const adm = await (await api(`/rest/v1/admins?user_id=eq.${me.id}&select=user_id`)).json();
    if (!Array.isArray(adm) || !adm.length) return bad(res, 'Réservé aux administrateurs.', 403);
    const b = req.body || {};
    if (b.action === 'mailtest') {
      const r = await sendMail({ to: me.email, name: 'Test', subject: 'Test Atelier Bogne – envoi d\'e-mails', html: '<p>Si vous lisez ce message, l\'envoi d\'e-mails fonctionne.</p>' });
      return res.json({ ok: r.ok, provider: provider(), to: me.email, error: r.error || null });
    }
    if (!UUID.test(String(b.id))) return bad(res, 'Commande invalide.');
    const rows = await (await api(`/rest/v1/orders?id=eq.${b.id}&select=*`)).json();
    if (!Array.isArray(rows) || !rows.length) return bad(res, 'Commande introuvable.', 404);
    const o = rows[0];
    if (b.action === 'resend') {
      const m = orderMail(o), r = await sendMail({ to: o.email, name: o.name, ...m });
      await api(`/rest/v1/orders?id=eq.${o.id}`, { method: 'PATCH', body: JSON.stringify({ email_status: r.ok ? 'sent' : 'error: ' + r.error }) });
      return res.json({ ok: r.ok, mail: r });
    }
    if (b.action !== 'status' || !allowed(o.status, b.status)) return bad(res, `Changement interdit : « ${o.status} » → « ${b.status} ». Seul le statut suivant est autorisé.`, 409);
    const up = await api(`/rest/v1/orders?id=eq.${o.id}&status=eq.${o.status}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: b.status }) });
    const u = await up.json().catch(() => null);
    if (!Array.isArray(u) || !u.length) return bad(res, 'La commande a déjà été modifiée par un autre compte. Actualisez la page.', 409);
    const m = statusMail(o, b.status), r = m ? await sendMail({ to: o.email, name: o.name, ...m }) : { ok: false, error: 'aucun modèle' };
    return res.json({ ok: true, mail: r });
  } catch (e) { console.error('notify', e && e.message); return bad(res, 'Erreur serveur.', 500); }
};
