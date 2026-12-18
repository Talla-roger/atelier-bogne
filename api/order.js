// Fonction serveur Vercel : valide la commande, recalcule les prix, décrémente le stock, envoie les confirmations.
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' };
const REG = ['Adamaoua','Centre','Est','Extrême-Nord','Littoral','Nord','Nord-Ouest','Ouest','Sud','Sud-Ouest'];
const CTR = ['Cameroun','Canada','France','États-Unis',"Côte d'Ivoire"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hits = new Map();
const bad = (res, m, c = 400) => res.status(c).json({ error: m });

module.exports = async (req, res) => {
  if (req.method !== 'POST') return bad(res, 'Méthode non autorisée', 405);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); setTimeout(() => hits.delete(ip), 60000);
  if (n > 5) return bad(res, 'Trop de tentatives, réessayez dans une minute.', 429);
  try {
    const b = req.body || {}, c = b.customer || {};
    if (b.website) return res.status(200).json({ ok: true, order_no: 'AB-0' }); // piège anti-robot
    const s = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
    if (!s(c.name, 2, 100) || !/^\+?[0-9 ]{8,16}$/.test(c.phone) || !/^\+?[0-9 ]{8,16}$/.test(c.whatsapp) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email || '') || (c.email || '').length > 120 || !CTR.includes(c.country) ||
        (c.country === 'Cameroun' && !REG.includes(c.region)) || !s(c.address, 5, 300)) return bad(res, 'Tous les champs sont obligatoires et doivent être valides.');
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) return bad(res, 'Panier invalide.');
    const ids = [...new Set(b.items.map(i => i.id))];
    if (!ids.every(id => UUID.test(id))) return bad(res, 'Panier invalide.');
    const r = await fetch(`${U}/rest/v1/products?id=in.(${ids.join(',')})&active=eq.true&select=*`, { headers: H });
    const prods = await r.json(); const need = {}, lines = [];
    for (const i of b.items) {
      const p = prods.find(x => x.id === i.id), q = parseInt(i.qty, 10);
      if (!p || !(q >= 1 && q <= 50)) return bad(res, 'Article indisponible.');
      if (p.colors.length && !p.colors.includes(i.color)) return bad(res, 'Couleur invalide.');
      if (p.sizes.length && !p.sizes.includes(i.size)) return bad(res, 'Taille invalide.');
      need[p.id] = (need[p.id] || 0) + q;
      lines.push({ id: p.id, name: p.name, color: i.color || '', size: i.size || '', qty: q, price: p.price });
    }
    for (const p of prods) if ((need[p.id] || 0) > p.stock) return bad(res, `Stock insuffisant : ${p.name}`);
    for (const p of prods) { // décrément atomique (échoue si le stock a changé entre-temps)
      const u = await fetch(`${U}/rest/v1/products?id=eq.${p.id}&stock=eq.${p.stock}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=representation' }, body: JSON.stringify({ stock: p.stock - need[p.id] }) });
      if (!(await u.json()).length) return bad(res, 'Le stock a changé, veuillez réessayer.', 409);
    }
    const sub = lines.reduce((a, l) => a + l.price * l.qty, 0);
    const shipping = c.country !== 'Cameroun' ? 10000 : c.region === 'Littoral' ? 1000 : c.region === 'Centre' ? 1500 : 2000;
    const total = sub + shipping, no = 'AB-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const ins = await fetch(`${U}/rest/v1/orders`, { method: 'POST', headers: H, body: JSON.stringify({ order_no: no, name: c.name.trim(), phone: c.phone, whatsapp: c.whatsapp, email: c.email, country: c.country, region: c.region || null, address: c.address.trim(), items: lines, subtotal: sub, shipping, total }) });
    if (!ins.ok) return bad(res, 'Enregistrement impossible.', 500);

    const fc = x => new Intl.NumberFormat('fr-FR').format(x) + ' FCFA';
    const rows = lines.map(l => `<tr><td>${esc(l.name)} ${esc(l.color)} ${esc(l.size)}</td><td>${l.qty}</td><td>${fc(l.price * l.qty)}</td></tr>`).join('');
    const html = `<h2>Atelier Bogne – Commande ${esc(no)}</h2><p>Merci ${esc(c.name)} !</p><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Article</th><th>Qté</th><th>Prix</th></tr>${rows}<tr><td colspan="2">Livraison / expédition</td><td>${fc(shipping)}</td></tr><tr><td colspan="2"><b>Total</b></td><td><b>${fc(total)}</b></td></tr></table><p>Service client : WhatsApp +${esc(process.env.SHOP_WHATSAPP)} · ${esc(process.env.SHOP_EMAIL)}</p>`;
    const text = `Atelier Bogne – Commande ${no}\n` + lines.map(l => `${l.qty}x ${l.name} ${l.color} ${l.size} = ${fc(l.price * l.qty)}`).join('\n') + `\nLivraison: ${fc(shipping)}\nTOTAL: ${fc(total)}`;
    await Promise.allSettled([
      process.env.BREVO_API_KEY && fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender: { name: 'Atelier Bogne', email: process.env.SHOP_EMAIL }, to: [{ email: c.email, name: c.name }], bcc: [{ email: process.env.SHOP_EMAIL }], subject: `Confirmation de commande ${no}`, htmlContent: html }) }),
      process.env.WA_TOKEN && fetch(`https://graph.facebook.com/v20.0/${process.env.WA_PHONE_ID}/messages`, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.WA_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: c.whatsapp.replace(/\D/g, ''), type: 'text', text: { body: text } }) })
    ]);
    return res.status(200).json({ ok: true, order_no: no });
  } catch (e) { return bad(res, 'Erreur serveur.', 500); }
};
