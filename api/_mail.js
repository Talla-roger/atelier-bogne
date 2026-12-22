// Envoi d'e-mails via Brevo + modèles. (Le préfixe "_" empêche Vercel d'en faire une page publique.)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fc = x => new Intl.NumberFormat('fr-FR').format(x) + ' FCFA';

// Option recommandée sans nom de domaine : envoi direct par Gmail (mot de passe d'application). Sinon Brevo.
async function sendGmail({ to, name, subject, html }) {
  try {
    const user = process.env.GMAIL_USER, pass = String(process.env.GMAIL_APP_PASSWORD).replace(/\s/g, '');
    const tr = require('nodemailer').createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
    await tr.sendMail({ from: `"Atelier Bogne" <${user}>`, replyTo: user, to: name ? `"${String(name).replace(/["\r\n]/g, '')}" <${to}>` : to, subject, html });
    return { ok: true };
  } catch (e) { console.error('gmail', e && e.message); return { ok: false, error: ('Gmail : ' + (e && e.message) + (/Invalid login|535|Username and Password/i.test(e && e.message) ? ' → mot de passe d\'application incorrect (16 caractères, validation en 2 étapes activée)' : '')).slice(0, 260) }; }
}
const provider = () => ({
  active: process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD ? 'gmail' : process.env.BREVO_API_KEY && process.env.SHOP_EMAIL ? 'brevo' : 'aucun',
  GMAIL_USER: !!process.env.GMAIL_USER, GMAIL_APP_PASSWORD: !!process.env.GMAIL_APP_PASSWORD, BREVO_API_KEY: !!process.env.BREVO_API_KEY, SHOP_EMAIL: !!process.env.SHOP_EMAIL
});
async function sendMail({ to, name, subject, html }) {
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return sendGmail({ to, name, subject, html });
  const key = process.env.BREVO_API_KEY, from = process.env.SHOP_EMAIL;
  if (!key || !from) return { ok: false, error: 'Aucun service d\'envoi actif : GMAIL_USER et GMAIL_APP_PASSWORD ne sont pas vus par le serveur (ajoutez-les dans Vercel puis faites Redeploy, et vérifiez que api/_mail.js est à jour sur GitHub)' };
  try {
    const body = { sender: { name: 'Atelier Bogne', email: from }, replyTo: { email: from }, to: [{ email: to, name }], subject, htmlContent: html };
    if (String(to).toLowerCase() !== from.toLowerCase()) body.bcc = [{ email: from }];
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('brevo', r.status, JSON.stringify(j)); return { ok: false, error: `Brevo ${r.status} : ${j.message || j.code || 'erreur'}${r.status === 401 ? ' → clé API Brevo invalide : créez-la dans SMTP & API → onglet « Clés API » (elle commence par xkeysib-), ou utilisez Gmail' : ''}`.slice(0, 260) }; }
    return { ok: true };
  } catch (e) { console.error('brevo', e && e.message); return { ok: false, error: String(e && e.message).slice(0, 200) }; }
}
const wrap = body => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #ddd;color:#1c1c1e"><div style="background:#0b0b0c;color:#c8ccd2;padding:20px;text-align:center;font:22px Georgia,serif;letter-spacing:6px">ATELIER BOGNE</div><div style="padding:24px;line-height:1.6">${body}</div><div style="padding:14px;text-align:center;background:#f7f7f8;font-size:12px;color:#777">Service client : WhatsApp +${esc(process.env.SHOP_WHATSAPP)} · ${esc(process.env.SHOP_EMAIL)}</div></div>`;
const table = o => `<table width="100%" cellpadding="8" style="border-collapse:collapse;border:1px solid #ddd"><tr style="background:#f7f7f8"><th align="left">Article</th><th>Qté</th><th align="right">Prix</th></tr>${(o.items || []).map(l => `<tr><td>${esc(l.name)} ${esc(l.color)} ${esc(l.size)}</td><td align="center">${esc(l.qty)}</td><td align="right">${fc(l.price * l.qty)}</td></tr>`).join('')}<tr><td colspan="2">Livraison / expédition</td><td align="right">${fc(o.shipping)}</td></tr><tr><td colspan="2"><b>Total</b></td><td align="right"><b>${fc(o.total)}</b></td></tr></table>`;
function orderMail(o) {
  const en = o.lang === 'en';
  return { subject: (en ? 'Order confirmation ' : 'Confirmation de commande ') + o.order_no,
    html: wrap(`<h2>${en ? 'Thank you' : 'Merci'} ${esc(o.name)} !</h2><p>${en ? 'Your order' : 'Votre commande'} <b>${esc(o.order_no)}</b> ${en ? 'has been received.' : 'a bien été enregistrée.'}</p>${table(o)}<p>${en ? 'Our team will contact you to arrange payment and delivery.' : 'Notre équipe vous contactera pour convenir du règlement et de la livraison.'}</p>`) };
}
const ST = {
  confirmed: ['Commande confirmée', 'Order confirmed', 'Votre commande est confirmée. Nous la préparons avec soin.', 'Your order is confirmed. We are preparing it with care.'],
  shipped: ['Commande expédiée', 'Order shipped', 'Votre commande a été expédiée. Elle arrive bientôt chez vous.', 'Your order has been shipped and will reach you soon.'],
  delivered: ['Commande livrée', 'Order delivered', 'Votre commande a été livrée. Merci de votre confiance !', 'Your order has been delivered. Thank you for your trust!'],
  cancelled: ['Commande annulée', 'Order cancelled', 'Votre commande a été annulée. Contactez-nous pour toute question.', 'Your order has been cancelled. Contact us for any question.']
};
function statusMail(o, status) {
  const en = o.lang === 'en', s = ST[status]; if (!s) return null;
  return { subject: `${en ? s[1] : s[0]} – ${o.order_no}`, html: wrap(`<h2>${en ? s[1] : s[0]}</h2><p>${en ? 'Hello' : 'Bonjour'} ${esc(o.name)},</p><p>${en ? s[3] : s[2]}</p><p>${en ? 'Order number' : 'Numéro de commande'} : <b>${esc(o.order_no)}</b></p>${table(o)}`) };
}
module.exports = { provider, sendMail, orderMail, statusMail };
