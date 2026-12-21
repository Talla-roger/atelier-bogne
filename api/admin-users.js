// Gestion des comptes administrateurs. Réservé au propriétaire (owner) connecté AVEC la double authentification (aal2).
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, ...(String(K).startsWith('eyJ') ? { Authorization: 'Bearer ' + K } : {}), 'Content-Type': 'application/json' };
const bad = (res, m, c = 400) => res.status(c).json({ error: m });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const strong = p => typeof p === 'string' && p.length >= 12 && p.length <= 72 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p);
const api = (path, opt = {}) => fetch(U + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return bad(res, 'Méthode non autorisée', 405);
  const site = process.env.SITE_URL;
  if (site && req.headers.origin !== site) return bad(res, 'Origine refusée.', 403);
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    if (token.split('.').length !== 3) return bad(res, 'Non autorisé.', 401);
    const who = await api('/auth/v1/user', { headers: { Authorization: 'Bearer ' + token } });   // vérifie la signature du jeton
    if (!who.ok) return bad(res, 'Session invalide.', 401);
    const me = await who.json();
    const aal = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal;
    if (aal !== 'aal2') return bad(res, 'Double authentification requise.', 403);
    const own = await (await api(`/rest/v1/admins?user_id=eq.${me.id}&role=eq.owner&select=user_id`)).json();
    if (!Array.isArray(own) || !own.length) return bad(res, 'Réservé au propriétaire.', 403);
    const b = req.body || {}, log = (action, detail) => api('/rest/v1/audit_log', { method: 'POST', body: JSON.stringify({ actor: me.id, actor_email: me.email, action, target: 'admins', detail }) });

    if (b.action === 'create') {
      const email = String(b.email || '').trim().toLowerCase();
      if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 120) return bad(res, 'E-mail invalide.');
      if (!strong(b.password)) return bad(res, 'Mot de passe : 12 caractères minimum avec majuscule, minuscule et chiffre.');
      const r = await api('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password: b.password, email_confirm: true }) });
      const u = await r.json(); if (!r.ok) return bad(res, u.msg || u.message || 'Création impossible.');
      const ins = await api('/rest/v1/admins', { method: 'POST', body: JSON.stringify({ user_id: u.id, email, role: 'manager' }) });
      if (!ins.ok) { await api('/auth/v1/admin/users/' + u.id, { method: 'DELETE' }); return bad(res, 'Création impossible.', 500); }
      await log('CREATE_ADMIN', email); return res.json({ ok: true });
    }
    if (!UUID.test(String(b.id)) || b.id === me.id) return bad(res, 'Opération refusée.');
    const tgt = await (await api(`/rest/v1/admins?user_id=eq.${b.id}&select=email,role`)).json();
    if (!Array.isArray(tgt) || !tgt.length || tgt[0].role === 'owner') return bad(res, 'Compte introuvable ou protégé.');
    if (b.action === 'delete') { await api('/auth/v1/admin/users/' + b.id, { method: 'DELETE' }); await log('DELETE_ADMIN', tgt[0].email); return res.json({ ok: true }); }
    if (b.action === 'password') {
      if (!strong(b.password)) return bad(res, 'Mot de passe trop faible.');
      const r = await api('/auth/v1/admin/users/' + b.id, { method: 'PUT', body: JSON.stringify({ password: b.password }) });
      if (!r.ok) return bad(res, 'Échec.', 500); await log('RESET_PASSWORD', tgt[0].email); return res.json({ ok: true });
    }
    if (b.action === 'reset2fa') {
      const f = await (await api(`/auth/v1/admin/users/${b.id}/factors`)).json();
      for (const x of Array.isArray(f) ? f : []) await api(`/auth/v1/admin/users/${b.id}/factors/${x.id}`, { method: 'DELETE' });
      await log('RESET_2FA', tgt[0].email); return res.json({ ok: true });
    }
    return bad(res, 'Action inconnue.');
  } catch (e) { return bad(res, 'Erreur serveur.', 500); }
};
