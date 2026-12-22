'use strict';
/* Atelier Bogne – site de petites annonces de bracelets */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ld = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const sb = window.supabase.createClient(CFG.url, CFG.anon);

const REGIONS = ['Adamaoua','Centre','Est','Extrême-Nord','Littoral','Nord','Nord-Ouest','Ouest','Sud','Sud-Ouest'];
const COUNTRIES = ['Cameroun','Canada','France','États-Unis',"Côte d'Ivoire"];
const CUR = {
  XAF_C: { n: 'FCFA – Afrique centrale', s: 'FCFA', r: 1 },
  XAF_W: { n: "FCFA – Afrique de l'Ouest", s: 'FCFA', r: 1 },
  USD: { n: 'Dollar américain', s: '$US', r: 1 / CFG.rates.USD },
  CAD: { n: 'Dollar canadien', s: '$CA', r: 1 / CFG.rates.CAD },
  EUR: { n: 'Euro', s: '€', r: 1 / CFG.rates.EUR }
};
const MATS = ['fil','acier','pierre','argent925','or','cuir'];
const T = {
 fr: { bracelet:'Bracelet', lang:'Langue', cur:'Devise', cart:'Panier', admin:'Espace privé', type:'Type de bracelet', type_bras:'Bras', type_cheviliere:'Chevillère', type_pour_rien:'Pour reins',
  mat:'Matière', mat_fil:'En fil', mat_acier:'En acier inoxydable', mat_pierre:'En pierre naturelle', mat_argent925:'En argent 925', mat_or:'En or', mat_cuir:'Cuir',
  price:'Prix', min:'Min', max:'Max', gender:'Genre', gen_femme:'Femme', gen_homme:'Homme', gen_enfant:'Enfant', gift:'Idéal cadeau', apply:'Valider', reset:'Réinitialiser',
  details:'Détails',shop:'Boutique',allb:'Tous les bracelets',help:'Service client',lg:'Informations légales',mentions:'Mentions légales',cgv:'Conditions de vente',privacy:'Confidentialité et cookies',delivt:'Livraison et retours',madein:'Créé avec passion au Cameroun',pay:'Règlement convenu avec le service client',cmd:'Commander',img:'Photo',instock:'En stock', outstock:'Rupture de stock', add:'Ajouter au panier', remove:'Retirer', empty:'Aucune annonce ne correspond à ces filtres.', color:'Couleur', size:'Taille', qty:'Quantité',
  order:'Passer la commande', back:'Retour aux annonces', similar:'Annonces similaires', total:'Total', article:'Article', unit:'Prix unitaire', line:'Sous-total', del:'Supprimer', validate:'Valider la commande',
  cartempty:'Votre panier est vide.', name:'Nom complet', phone:"Téléphone (appel)", wa:'Numéro WhatsApp', email:'E-mail', country:'Pays', region:'Région', address:'Adresse de livraison', shipping:'Livraison / expédition', grand:'Total à payer',
  send:'Valider', close:'Fermer', ok:'Commande enregistrée ! Numéro :', okmsg2:'Votre commande est bien enregistrée. Notre équipe vous contacte très vite par WhatsApp. Gardez votre numéro de commande.',okmsg:'Un e-mail de confirmation vous a été envoyé. Gardez votre numéro de commande.', choose:'Choisir…', err:'Une erreur est survenue. Réessayez.',
  tag:'Bracelets d\'exception, façonnés à la main au Cameroun.',since:'Depuis 2016',about:'Bijoux artisanaux créés au Cameroun depuis 2016.', contact:'Service client', links:'Informations', legal:'Mentions légales, CGV et confidentialité', rights:'Tous droits réservés.', deliv:'Livraison : Littoral 1 000 FCFA · Centre 1 500 FCFA · autres régions 2 000 FCFA · international 10 000 FCFA.' },
 en: { bracelet:'Bracelet', lang:'Language', cur:'Currency', cart:'Cart', admin:'Private area', type:'Bracelet type', type_bras:'Wrist', type_cheviliere:'Anklet', type_pour_rien:'Waist',
  mat:'Material', mat_fil:'Thread', mat_acier:'Stainless steel', mat_pierre:'Natural stone', mat_argent925:'925 silver', mat_or:'Gold', mat_cuir:'Leather',
  price:'Price', min:'Min', max:'Max', gender:'Gender', gen_femme:'Women', gen_homme:'Men', gen_enfant:'Kids', gift:'Gift idea', apply:'Apply', reset:'Reset',
  details:'Details',shop:'Shop',allb:'All bracelets',help:'Customer service',lg:'Legal information',mentions:'Legal notice',cgv:'Terms of sale',privacy:'Privacy and cookies',delivt:'Delivery and returns',madein:'Crafted with passion in Cameroon',pay:'Payment arranged with customer service',cmd:'Order now',img:'Photo',instock:'In stock', outstock:'Out of stock', add:'Add to cart', remove:'Remove', empty:'No listing matches these filters.', color:'Color', size:'Size', qty:'Quantity',
  order:'Place order', back:'Back to listings', similar:'Similar listings', total:'Total', article:'Item', unit:'Unit price', line:'Subtotal', del:'Delete', validate:'Confirm order',
  cartempty:'Your cart is empty.', name:'Full name', phone:'Phone (calls)', wa:'WhatsApp number', email:'Email', country:'Country', region:'Region', address:'Delivery address', shipping:'Delivery / shipping', grand:'Total to pay',
  send:'Confirm', close:'Close', ok:'Order saved! Number:', okmsg2:'Your order is saved. Our team will contact you shortly on WhatsApp. Keep your order number.',okmsg:'A confirmation email has been sent. Keep your order number.', choose:'Choose…', err:'Something went wrong. Please retry.',
  tag:'Exceptional bracelets, handcrafted in Cameroon.',since:'Since 2016',about:'Handmade jewelry crafted in Cameroon since 2016.', contact:'Customer service', links:'Information', legal:'Legal notice, terms and privacy', rights:'All rights reserved.', deliv:'Delivery: Littoral 1,000 FCFA · Centre 1,500 FCFA · other regions 2,000 FCFA · international 10,000 FCFA.' }
};
let Z = [], OPEN = false;
let lang = ld('lang','fr'), cur = ld('cur','XAF_C'), cart = ld('cart',[]), P = [];
let F = { type:[], mat:[], gen:[], gift:false, min:'', max:'' };
const t = k => T[lang][k] || k;
const fmt = x => { const c = CUR[cur]; return new Intl.NumberFormat(lang, { maximumFractionDigits: c.r === 1 ? 0 : 2 }).format(x * c.r) + ' ' + c.s };
const get = id => P.find(p => p.id === id);
const inCart = id => cart.some(i => i.id === id);
const saveCart = () => sv('cart', cart);
const num = n => Math.max(0, parseInt(n, 10) || 0);
const img = p => (p.images && p.images[0]) || '';
const safeUrl = u => /^https:\/\/[a-z0-9.-]+\.supabase\.co\//i.test(u) ? esc(u) : '';
const ship = (c, r) => c !== 'Cameroun' ? 10000 : r === 'Littoral' ? 1000 : r === 'Centre' ? 1500 : 2000;

/* ---------- Layout ---------- */
function header() {
  const SH = { XAF_C: 'FCFA · CEMAC', XAF_W: 'FCFA · UEMOA', USD: 'USD $', CAD: 'CAD $', EUR: 'EUR €' };
  const n = cart.reduce((a, i) => a + i.qty, 0);
  $('#hd').innerHTML = `<a class="logo" href="#/" aria-label="Atelier Bogne">B</a><a class="brand" href="#/"><b>Atelier Bogne</b><small>${t('since')}</small></a><a class="nm" href="#/">${t('bracelet')}</a>
  <div class="tools"><div class="seg" role="group" aria-label="${t('lang')}"><button data-a="lang" data-v="fr" aria-pressed="${lang === 'fr'}">FR</button><button data-a="lang" data-v="en" aria-pressed="${lang === 'en'}">EN</button></div>
  <select id="sc" aria-label="${t('cur')}">${Object.entries(CUR).map(([k, v]) => `<option value="${k}" title="${esc(v.n)}" ${k === cur ? 'selected' : ''}>${SH[k]}</option>`).join('')}</select>
  <a class="cartb" href="#/cart" aria-label="${t('cart')} (${n})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>${n ? `<span class="cnt">${n}</span>` : ''}</a></div>`;
  const wa = `https://wa.me/${esc(CFG.whatsapp)}`;
  $('#ft').innerHTML = `<div class="fg"><div><a class="logo fl" href="#/" aria-label="Atelier Bogne">B</a><h4>Atelier Bogne</h4><p>${t('about')}</p><p class="sm-t">${t('since')} · Cameroun</p></div>
  <div><h4>${t('shop')}</h4><a href="#/">${t('allb')}</a><a href="#/cart">${t('cart')}</a><a href="#/delivery">${t('delivt')}</a></div>
  <div><h4>${t('help')}</h4><a href="${wa}" rel="noopener">WhatsApp : +${esc(CFG.whatsapp)}</a><a href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a><p class="sm-t">${t('pay')}</p></div>
  <div><h4>${t('lg')}</h4><a href="#/mentions">${t('mentions')}</a><a href="#/cgv">${t('cgv')}</a><a href="#/privacy">${t('privacy')}</a><a href="#/delivery">${t('delivt')}</a></div></div>
  <div class="fbot"><span>© 2016–${new Date().getFullYear()} Atelier Bogne. ${t('rights')}</span><span>${t('madein')}</span><a href="#/admin">${t('admin')}</a></div>`;
  document.documentElement.lang = lang;
}

/* ---------- Pages ---------- */
function filtered() {
  return P.filter(p => (!F.type.length || F.type.includes(p.type)) && (!F.mat.length || F.mat.includes(p.material)) && (!F.gen.length || F.gen.includes(p.gender)) &&
    (!F.gift || p.gift) && (F.min === '' || p.price >= F.min) && (F.max === '' || p.price <= F.max));
}
const chk = (n, v, arr, lab) => `<label><input type="checkbox" data-f="${n}" value="${v}" ${arr.includes(v)?'checked':''}> ${esc(lab)}</label>`;
function card(p) {
  return `<article class="card"><a href="#/p/${esc(p.id)}">${img(p)?`<img src="${safeUrl(img(p))}" alt="${esc(p.name)}" loading="lazy">`:'<div class="ph"></div>'}</a>
  <div class="in"><h3>${esc(p.name)}</h3><p class="mut">${t('mat_'+p.material)}</p><p class="pr">${fmt(p.price)}</p>
  <p class="${p.stock>0?'ok':'no'}">${p.stock>0?t('instock'):t('outstock')}</p>
  <div class="acts"><div class="two2"><button class="btn sm alt" data-a="tog" data-id="${esc(p.id)}" ${p.stock<1&&!inCart(p.id)?'disabled':''}>${inCart(p.id)?t('remove'):t('add')}</button><a class="btn sm alt" href="#/p/${esc(p.id)}">${t('details')}</a></div>
  <button class="btn cmd" data-a="cmd" data-id="${esc(p.id)}" ${p.stock<1?'disabled':''}>${t('cmd')}</button></div></div></article>`;
}
function home() {
  const mats = MATS.filter(m => P.some(p => p.material === m));
  const list = filtered();
  $('#app').innerHTML = `<section class="hero"><p class="since">${t('since')}</p><h1>Atelier Bogne</h1><p>${t('tag')}</p></section><div class="wrap layout"><aside><form id="ff">
   <fieldset><legend>${t('type')}</legend>${['bras','cheviliere','pour_rien'].map(v=>chk('type',v,F.type,t('type_'+v))).join('')}</fieldset>
   <fieldset><legend>${t('mat')}</legend>${mats.map(v=>chk('mat',v,F.mat,t('mat_'+v))).join('')}</fieldset>
   <fieldset><legend>${t('price')} (${CUR[cur].s})</legend><input type="number" min="0" id="pmin" placeholder="${t('min')}" value="${F.min===''?'':Math.round(F.min*CUR[cur].r)}" aria-label="${t('min')}"> <input type="number" min="0" id="pmax" placeholder="${t('max')}" value="${F.max===''?'':Math.round(F.max*CUR[cur].r)}" aria-label="${t('max')}"></fieldset>
   <fieldset><legend>${t('gender')}</legend>${['femme','homme','enfant'].map(v=>chk('gen',v,F.gen,t('gen_'+v))).join('')}</fieldset>
   <fieldset><legend>${t('gift')}</legend><label><input type="checkbox" id="fg" ${F.gift?'checked':''}> ${t('gift')}</label></fieldset>
   <div class="row"><button class="btn sm" type="submit">${t('apply')}</button><button class="btn alt sm" type="button" data-a="reset">${t('reset')}</button></div></form></aside>
   <section><div class="grid">${list.map(card).join('')}</div>${list.length?'':`<p>${t('empty')}</p>`}</section></div>`;
}
function detail(id) {
  const p = get(id); if (!p) return location.hash = '#/';
  const d = lang === 'en' && p.description_en ? p.description_en : p.description;
  const sim = P.filter(x => x.id !== p.id && x.type === p.type).slice(0, 3);
  const max = Math.min(p.stock, 20);
  $('#app').innerHTML = `<div class="wrap"><div class="det"><div><img id="big" src="${safeUrl(img(p))}" alt="${esc(p.name)}">
   <div class="thumbs">${(p.images||[]).map(u=>`<img src="${safeUrl(u)}" data-a="pic" data-src="${safeUrl(u)}" alt="">`).join('')}</div></div>
   <div><h1>${esc(p.name)}</h1><p class="mut">${t('mat_'+p.material)} · ${t('gen_'+p.gender)}</p><p class="pr">${fmt(p.price)}</p>
   <p class="${p.stock>0?'ok':'no'}">${p.stock>0?t('instock')+' ('+p.stock+')':t('outstock')}</p><p>${esc(d)}</p>
   ${p.colors?.length?`<div class="fld"><label for="col">${t('color')}</label><select id="col">${p.colors.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>`:''}
   ${p.sizes?.length?`<div class="fld"><label for="siz">${t('size')}</label><select id="siz">${p.sizes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>`:''}
   ${max?`<div class="fld"><label for="qty">${t('qty')}</label><select id="qty">${Array.from({length:max},(_,i)=>`<option>${i+1}</option>`).join('')}</select></div>`:''}
   <div class="row"><button class="btn" data-a="addd" data-id="${esc(p.id)}" ${max?'':'disabled'}>${t('add')}</button><button class="btn cmd" data-a="go" ${cart.length?'':'disabled'}>${t('order')}</button><a class="btn alt" href="#/">${t('back')}</a></div></div></div>
   <h2>${t('similar')}</h2><div class="grid">${sim.map(card).join('')}</div></div>`;
}
function cartPage() {
  cart = cart.filter(i => get(i.id)); saveCart();
  if (!cart.length) { $('#app').innerHTML = `<div class="wrap"><h1>${t('cart')}</h1><p>${t('cartempty')}</p><a class="btn" href="#/">${t('back')}</a></div>`; return; }
  let sum = 0;
  const rows = cart.map((i, n) => { const p = get(i.id), max = Math.max(1, Math.min(p.stock, 20)), l = p.price * i.qty; sum += l;
    return `<tr><td>${img(p)?`<img class="cimg" src="${safeUrl(img(p))}" alt="${esc(p.name)}">`:'<div class="ph cimg"></div>'}</td><td>${esc(p.name)}</td><td>${p.colors?.length?`<select data-c="${n}" data-k="color">${p.colors.map(c=>`<option ${c===i.color?'selected':''}>${esc(c)}</option>`).join('')}</select>`:'–'}</td>
    <td>${p.sizes?.length?`<select data-c="${n}" data-k="size">${p.sizes.map(c=>`<option ${c===i.size?'selected':''}>${esc(c)}</option>`).join('')}</select>`:'–'}</td>
    <td><select data-c="${n}" data-k="qty">${Array.from({length:max},(_,k)=>`<option ${k+1===i.qty?'selected':''}>${k+1}</option>`).join('')}</select></td>
    <td>${fmt(p.price)}</td><td>${fmt(l)}</td><td><button class="btn alt sm" data-a="del" data-n="${n}">${t('del')}</button></td></tr>`; }).join('');
  $('#app').innerHTML = `<div class="wrap"><h1>${t('cart')}</h1><div class="tw"><table><thead><tr><th>${t('img')}</th><th>${t('article')}</th><th>${t('color')}</th><th>${t('size')}</th><th>${t('qty')}</th><th>${t('unit')}</th><th>${t('line')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="tot">${t('total')} : ${fmt(sum)}</p><div class="row"><button class="btn" data-a="checkout">${t('validate')}</button><a class="btn alt" href="#/">${t('back')}</a></div></div>`;
  if (OPEN) { OPEN = false; checkout(); }
}
function page(k) {
  const d = PG[lang][k] || PG.fr[k];
  let h = d.h.replace(/\{\{email\}\}/g, esc(CFG.email)).replace(/\{\{wa\}\}/g, esc(CFG.whatsapp));
  if (k === 'delivery') h = h.replace('<h2>Délais', zoneTable() + '<h2>Délais').replace('<h2>Lead times', zoneTable() + '<h2>Lead times');
  $('#app').innerHTML = `<div class="wrap prose"><h1>${esc(d.t)}</h1>${h}<p class="sm-t">${lang === 'fr' ? 'Dernière mise à jour : décembre 2026' : 'Last updated: December 2026'}</p></div>`;
}
function zoneTable() {
  const row = z => `<tr><td>${esc(z.name)}</td><td>${z.fee == null ? '' : esc(fmt(z.fee))}</td></tr>`;
  return `<div class="tw"><table><thead><tr><th>${t('country')} / ${t('region')}</th><th>${t('shipping')}</th></tr></thead><tbody>${Z.filter(z => z.kind === 'country' && z.fee != null).map(row).join('')}${Z.filter(z => z.kind === 'region').map(z => row({ ...z, name: 'Cameroun – ' + z.name })).join('')}</tbody></table></div>`;
}

/* ---------- Commande ---------- */
function checkout() {
  const m = $('#modal'); m.hidden = false; T0 = Date.now(); TS = '';
  const cs = Z.filter(z => z.kind === 'country'), rs = Z.filter(z => z.kind === 'region');
  const ph = (n, l, ac) => `<div class="fld"><label>${l}<span class="phin"><b class="dial">+</b><input name="${n}" type="tel" inputmode="numeric" required pattern="[0-9 ]{6,14}" maxlength="16" ${ac}></span></label></div>`;
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true"><h2>${t('validate')}</h2>${cs.length ? '' : `<p class="msg">${t('err')}</p>`}<form id="of" autocomplete="on">
   <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
   <div class="fld"><label>${t('country')}<select name="country" required><option value="">${t('choose')}</option>${cs.map(c => `<option>${esc(c.name)}</option>`).join('')}</select></label></div>
   <div class="fld" id="rg" hidden><label>${t('region')}<select name="region"><option value="">${t('choose')}</option>${rs.map(c => `<option>${esc(c.name)}</option>`).join('')}</select></label></div>
   <div class="fld"><label>${t('name')}<input name="name" required minlength="2" maxlength="100" autocomplete="name"></label></div>
   ${ph('phone', t('phone'), 'autocomplete="off"')}${ph('whatsapp', t('wa'), 'autocomplete="off"')}
   <div class="fld"><label>${t('email')}<input name="email" type="email" required maxlength="120" autocomplete="email"></label></div>
   <div class="fld"><label>${t('address')}<textarea name="address" required minlength="5" maxlength="300" rows="3"></textarea></label></div>
   <div id="tsw"></div>
   <p>${t('shipping')} : <b id="sh">–</b><br>${t('grand')} : <b id="gt">–</b></p><div id="er"></div>
   <div class="row"><button class="btn cmd" type="submit">${t('send')}</button><button class="btn alt" type="button" data-a="close">${t('close')}</button></div></form></div>`;
  turnstile();
}
function turnstile() {
  if (!CFG.turnstile) return;
  const go = () => window.turnstile.render('#tsw', { sitekey: CFG.turnstile, callback: k => { TS = k; } });
  if (window.turnstile) return go();
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = go; document.head.appendChild(s);
}
function recalc() {
  const f = $('#of'); if (!f) return;
  const c = f.country.value, r = f.region.value, co = Z.find(z => z.kind === 'country' && z.name === c), rg = Z.find(z => z.kind === 'region' && z.name === r);
  $('#rg').hidden = c !== 'Cameroun'; f.region.required = c === 'Cameroun';
  document.querySelectorAll('.dial').forEach(d => { d.textContent = co ? co.dial : '+'; });
  const sub = cart.reduce((a, i) => a + (get(i.id)?.price || 0) * i.qty, 0);
  const fee = !co ? null : c === 'Cameroun' ? (rg ? rg.fee : null) : co.fee;
  $('#sh').textContent = fee == null ? '–' : fmt(fee); $('#gt').textContent = fee == null ? '–' : fmt(sub + fee);
}
let T0 = 0, TS = '';
async function submitOrder(f) {
  if (CFG.turnstile && !TS) return $('#er').innerHTML = `<p class="msg">${t('err')} (anti-robot)</p>`;
  const btn = f.querySelector('[type=submit]'); btn.disabled = true; $('#er').innerHTML = '';
  const body = { website: f.website.value, customer: Object.fromEntries(['name','phone','whatsapp','email','country','region','address'].map(k => [k, k === 'region' && f.country.value !== 'Cameroun' ? '' : (k === 'phone' || k === 'whatsapp') ? (Z.find(z => z.kind === 'country' && z.name === f.country.value)?.dial || '') + f[k].value.replace(/\D/g, '') : f[k].value.trim()])), el: Date.now() - T0, ts: TS, items: cart.map(i => ({ id: i.id, qty: i.qty, color: i.color, size: i.size })), lang };
  try {
    const r = await fetch('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || t('err'));
    cart = []; saveCart(); header();
    const wa = `https://wa.me/${esc(CFG.whatsapp)}?text=${encodeURIComponent('Commande ' + j.order_no)}`;
    $('#modal .box').innerHTML = `<h2>${t('ok')} ${esc(j.order_no)}</h2><p class="msg g">${t(j.mail ? 'okmsg' : 'okmsg2')}</p><a class="btn" href="${wa}" rel="noopener">WhatsApp</a> <button class="btn alt" data-a="close">${t('close')}</button>`;
    await load();
  } catch (e) { $('#er').innerHTML = `<p class="msg">${esc(e.message || t('err'))}</p>`; btn.disabled = false; }
}

/* ---------- Événements (aucun script inline : compatible CSP stricte) ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
  if (a === 'tog') { const id = b.dataset.id; if (inCart(id)) cart = cart.filter(i => i.id !== id); else { const p = get(id); cart.push({ id, qty: 1, color: p.colors?.[0] || '', size: p.sizes?.[0] || '' }); } saveCart(); header(); home(); }
  else if (a === 'reset') { F = { type:[], mat:[], gen:[], gift:false, min:'', max:'' }; home(); }
  else if (a === 'pic') $('#big').src = b.dataset.src;
  else if (a === 'addd') { const id = b.dataset.id; cart = cart.filter(i => i.id !== id); cart.push({ id, qty: num($('#qty')?.value) || 1, color: $('#col')?.value || '', size: $('#siz')?.value || '' }); saveCart(); header(); $('[data-a=go]').disabled = false; b.textContent = '✓'; }
  else if (a === 'lang') { lang = b.dataset.v; sv('lang', lang); route(); }
  else if (a === 'go') location.hash = '#/cart';
  else if (a === 'cmd') { const id = b.dataset.id; if (!inCart(id)) { const p = get(id); cart.push({ id, qty: 1, color: p.colors?.[0] || '', size: p.sizes?.[0] || '' }); } saveCart(); header(); OPEN = true; if (location.hash === '#/cart') cartPage(); else location.hash = '#/cart'; }
  else if (a === 'del') { cart.splice(+b.dataset.n, 1); saveCart(); header(); cartPage(); }
  else if (a === 'checkout') checkout();
  else if (a === 'close') $('#modal').hidden = true;
  else if (window.adminClick) window.adminClick(a, b);
});
document.addEventListener('change', e => {
  const x = e.target;
  if (x.id === 'sl') { lang = x.value; sv('lang', lang); route(); }
  else if (x.id === 'sc') { cur = x.value; sv('cur', cur); route(); }
  else if (x.dataset.c !== undefined) { const i = cart[+x.dataset.c]; i[x.dataset.k] = x.dataset.k === 'qty' ? num(x.value) : x.value; saveCart(); cartPage(); header(); }
  else if (x.closest('#of')) recalc();
});
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.id === 'ff') { e.preventDefault(); const q = n => [...f.querySelectorAll(`[data-f=${n}]:checked`)].map(i => i.value);
    const c = CUR[cur].r; F = { type:q('type'), mat:q('mat'), gen:q('gen'), gift:f.querySelector('#fg').checked, min: f.pmin.value === '' ? '' : f.pmin.value / c, max: f.pmax.value === '' ? '' : f.pmax.value / c }; home(); }
  else if (f.id === 'of') { e.preventDefault(); submitOrder(f); }
  else if (window.adminSubmit) { e.preventDefault(); window.adminSubmit(f); }
});

/* ---------- Démarrage ---------- */
async function load() { const { data, error } = await sb.from('products').select('*').eq('active', true).order('created_at', { ascending: false }); P = data || []; const z = await sb.from('zones').select('*').eq('active', true).order('sort'); Z = z.data || []; if (error) console.warn('Chargement des annonces impossible'); }
async function route() {
  header(); const h = location.hash.slice(1) || '/';
  if (h.startsWith('/p/')) detail(h.slice(3)); else if (h === '/cart') cartPage(); else if (h === '/legal') page('mentions'); else if (PG.fr[h.slice(1)]) page(h.slice(1));
  else if (h === '/admin') window.adminPage ? window.adminPage() : 0; else home();
}
window.addEventListener('hashchange', () => { $('#modal').hidden = true; route(); scrollTo(0, 0); });
load().then(route);
