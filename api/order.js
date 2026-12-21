// Fonction serveur Vercel : valide la commande, recalcule les prix, gère le stock, limite les abus, envoie les confirmations.
const crypto = require('crypto');
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, ...(String(K).startsWith('eyJ') ? { Authorization: 'Bearer ' + K } : {}), 'Content-Type': 'application/json' };
const REG = ['Adamaoua','Centre','Est','Extrême-Nord','Littoral','Nord','Nord-Ouest','Ouest','Sud','Sud-Ouest'];
const CTR = ['Cameroun','Canada','France','États-Unis',"Côte d'Ivoire"];
const PH = /^\+[0-9]{8,15}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const bad = (res, m, c = 400) => res.status(c).json({ error: m });
const rest = (path, opt = {}) => fetch(`${U}/rest/v1/${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return bad(res, 'Méthode non autorisée', 405);
  if (!U || !K) return bad(res, 'Configuration serveur incomplète.', 500);
  const keyRole = (() => { try { return JSON.parse(Buffer.from(K.split('.')[1], 'base64url').toString()).role; } catch { return ''; } })();
  if (/^sb_publishable_/.test(K) || keyRole === 'anon') return bad(res, 'SUPABASE_SERVICE_KEY contient la clé publique : mettez la clé secrète (sb_secret_… ou service_role) dans Vercel, puis redéployez.', 500);
  const site = process.env.SITE_URL; // ex. https://atelier-bogne.vercel.app
  if (site && req.headers.origin !== site) return bad(res, 'Origine refusée.', 403);
  if (!String(req.headers['content-type'] || '').includes('application/json') || Number(req.headers['content-length'] || 0) > 20000) return bad(res, 'Requête invalide.');
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ipHash = crypto.createHash('sha256').update(ip + (process.env.IP_SALT || K.slice(0, 16))).digest('hex').slice(0, 32);
  let done = []; // stocks déjà décrémentés (pour annuler si échec)
  const rollback = () => Promise.allSettled(done.map(d => rest(`products?id=eq.${d.id}`, { method: 'PATCH', body: JSON.stringify({ stock: d.stock }) })));
  try {
    const b = req.body || {}, c = b.customer || {};
    if (b.website) return res.status(200).json({ ok: true, order_no: 'AB-0' });           // piège anti-robot (champ caché)
    if (!(Number(b.el) > 2500)) return bad(res, 'Veuillez réessayer dans un instant.');   // formulaire rempli trop vite = robot
    // Limite persistante (fonctionne même avec plusieurs serveurs) : 5 commandes / 10 min / IP
    const since = new Date(Date.now() - 600000).toISOString();
    const rl = await (await rest(`orders?ip_hash=eq.${ipHash}&created_at=gte.${since}&select=id`)).json();
    if (Array.isArray(rl) && rl.length >= 5) return bad(res, 'Trop de commandes récentes. Réessayez plus tard.', 429);
    if (process.env.TURNSTILE_SECRET) {
      const v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET, response: String(b.ts || ''), remoteip: ip }) })).json();
      if (!v.success) return bad(res, 'Vérification anti-robot échouée.', 403);
    }
    const s = (v, min, max) => typeof v === 'string' && clean(v).length >= min && v.length <= max;
    if (!s(c.name, 2, 100) || !PH.test(c.phone) || !PH.test(c.whatsapp) ||
        !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(c.email || '') || c.email.length > 120 || !s(c.address, 5, 300)) return bad(res, 'Tous les champs sont obligatoires et doivent être valides.');
    // Zones de livraison gérées par l'administrateur (table zones) : pays/région actifs, indicatif et frais viennent de la base
    const zs = await (await rest('zones?active=eq.true&select=kind,name,dial,fee')).json();
    if (!Array.isArray(zs)) return bad(res, 'Service indisponible.', 503);
    const co = zs.find(z => z.kind === 'country' && z.name === c.country);
    const rg = c.country === 'Cameroun' ? zs.find(z => z.kind === 'region' && z.name === c.region) : null;
    if (!co || (c.country === 'Cameroun' && !rg)) return bad(res, 'La livraison vers cette zone est actuellement indisponible.');
    if (!c.phone.startsWith(co.dial) || !c.whatsapp.startsWith(co.dial)) return bad(res, 'Numéro de téléphone invalide pour ce pays.');
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) return bad(res, 'Panier invalide.');
    const ids = [...new Set(b.items.map(i => i && i.id))];
    if (!ids.every(id => typeof id === 'string' && UUID.test(id))) return bad(res, 'Panier invalide.');
    const prods = await (await rest(`products?id=in.(${ids.join(',')})&active=eq.true&select=*`)).json();
    if (!Array.isArray(prods)) return bad(res, 'Service indisponible.', 503);
    const need = {}, lines = [];
    for (const i of b.items) {
      const p = prods.find(x => x.id === i.id), q = parseInt(i.qty, 10);
      if (!p || !(q >= 1 && q <= 50)) return bad(res, 'Article indisponible.');
      if (p.colors.length && !p.colors.includes(i.color)) return bad(res, 'Couleur invalide.');
      if (p.sizes.length && !p.sizes.includes(i.size)) return bad(res, 'Taille invalide.');
      need[p.id] = (need[p.id] || 0) + q;
      lines.push({ id: p.id, name: p.name, color: p.colors.length ? i.color : '', size: p.sizes.length ? i.size : '', qty: q, price: p.price });
    }
    for (const p of prods) if ((need[p.id] || 0) > p.stock) return bad(res, `Stock insuffisant : ${p.name}`);
    for (const p of prods) { // décrément atomique ; en cas d'échec on restaure tout
      const rs = await rest(`products?id=eq.${p.id}&stock=eq.${p.stock}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ stock: p.stock - need[p.id] }) });
      const u = await rs.json().catch(() => null);
      if (!Array.isArray(u)) { console.error('stock update', rs.status, JSON.stringify(u)); await rollback(); return bad(res, 'Erreur base de données (code ' + ((u && u.code) || rs.status) + '). Exécutez update_v2.sql dans Supabase puis réessayez.', 500); }
      if (!u.length) { await rollback(); return bad(res, 'Le stock a changé, veuillez réessayer.', 409); }
      done.push({ id: p.id, stock: p.stock });
    }
    const sub = lines.reduce((a, l) => a + l.price * l.qty, 0);
    const shipping = c.country === 'Cameroun' ? rg.fee : co.fee;
    const total = sub + shipping, no = 'AB-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const ins = await rest('orders', { method: 'POST', body: JSON.stringify({ order_no: no, name: clean(c.name), phone: c.phone, whatsapp: c.whatsapp, email: c.email.toLowerCase(), country: c.country, region: c.region || null, address: clean(c.address), items: lines, subtotal: sub, shipping, total, ip_hash: ipHash }) });
    if (!ins.ok) { console.error('orders insert', ins.status, await ins.text()); await rollback(); return bad(res, 'Enregistrement impossible.', 500); }

    const fc = x => new Intl.NumberFormat('fr-FR').format(x) + ' FCFA';
    const rows = lines.map(l => `<tr><td>${esc(l.name)} ${esc(l.color)} ${esc(l.size)}</td><td>${l.qty}</td><td>${fc(l.price * l.qty)}</td></tr>`).join('');
    const html = `<h2>Atelier Bogne – Commande ${esc(no)}</h2><p>Merci ${esc(clean(c.name))} !</p><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Article</th><th>Qté</th><th>Prix</th></tr>${rows}<tr><td colspan="2">Livraison / expédition</td><td>${fc(shipping)}</td></tr><tr><td colspan="2"><b>Total</b></td><td><b>${fc(total)}</b></td></tr></table><p>Service client : WhatsApp +${esc(process.env.SHOP_WHATSAPP)} · ${esc(process.env.SHOP_EMAIL)}</p>`;
    const text = `Atelier Bogne – Commande ${no}\n` + lines.map(l => `${l.qty}x ${l.name} ${l.color} ${l.size} = ${fc(l.price * l.qty)}`).join('\n') + `\nLivraison: ${fc(shipping)}\nTOTAL: ${fc(total)}`;
    await Promise.allSettled([
      process.env.BREVO_API_KEY && fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender: { name: 'Atelier Bogne', email: process.env.SHOP_EMAIL }, to: [{ email: c.email, name: clean(c.name) }], bcc: [{ email: process.env.SHOP_EMAIL }], subject: `Confirmation de commande ${no}`, htmlContent: html }) }),
      process.env.WA_TOKEN && fetch(`https://graph.facebook.com/v20.0/${process.env.WA_PHONE_ID}/messages`, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.WA_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: c.whatsapp.replace(/\D/g, ''), type: 'text', text: { body: text } }) })
    ]);
    return res.status(200).json({ ok: true, order_no: no });
  } catch (e) { console.error('order', e && e.message); await rollback(); return bad(res, 'Erreur serveur.', 500); }
};
