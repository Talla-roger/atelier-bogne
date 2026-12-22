'use strict';
/* Espace privé. La vraie sécurité est dans Supabase (RLS + double authentification obligatoire aal2), pas dans ce fichier. */
let AD = { reset: null, cnt: {}, tab: 'dash', prods: [], orders: [], zones: [], team: [], audit: [], edit: null, role: 'manager', q: '', st: '', on: false, factor: null };
const STAT = ['new','confirmed','shipped','delivered','cancelled'];
const SL = { new:'Nouvelle', confirmed:'Confirmée', shipped:'Expédiée', delivered:'Livrée', cancelled:'Annulée' };
const TYPES = ['bras','cheviliere','pour_rien'], GENS = ['femme','homme','enfant'];
const opt = (arr, cur, lab) => arr.map(v => `<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(lab ? lab(v) : v)}</option>`).join('');
const sum = a => a.reduce((x, o) => x + (o.total || 0), 0);
const dayKey = d => new Date(d).toISOString().slice(0, 10);
const strong = p => typeof p === 'string' && p.length >= 12 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p);
const PWMSG = '12 caractères minimum, avec majuscule, minuscule et chiffre.';

/* Déconnexion automatique après 15 min d'inactivité */
let idle; const bump = () => { clearTimeout(idle); if (AD.on) idle = setTimeout(async () => { AD.on = false; await sb.auth.signOut(); loginView('Session expirée par sécurité.'); }, 15 * 60000); };
['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, bump, { passive: true }));

window.adminPage = async function () {
  AD.on = false;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginView();
  const { data: me, error } = await sb.from('admins').select('role,email').eq('user_id', session.user.id).maybeSingle();
  if (error) { await sb.auth.signOut(); return loginView('Erreur base de données : ' + error.message); }
  if (!me) { await sb.auth.signOut(); return loginView("Ce compte n'est pas administrateur."); }
  AD.role = me.role;
  const { data: a } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (a.currentLevel !== 'aal2') return mfaView(a.nextLevel === 'aal2');
  const q = [sb.from('products').select('*').order('created_at', { ascending: false }), sb.from('orders').select('*').order('created_at', { ascending: false }).limit(1000), sb.from('zones').select('*').order('sort')];
  if (AD.role === 'owner') q.push(sb.from('admins').select('*').order('created_at'), sb.from('audit_log').select('*').order('at', { ascending: false }).limit(100));
  const r = await Promise.all(q);
  const st = await sb.from('settings').select('value').eq('key', 'stats_reset_at').maybeSingle(); AD.reset = st.data?.value ? new Date(st.data.value) : null;
  if (AD.role === 'owner') { const c = (tb, f) => { let x = sb.from(tb).select('*', { count: 'exact', head: true }); return f ? f(x) : x; };
    const [a1, a2, a3] = await Promise.all([c('orders'), c('orders', x => x.in('status', ['delivered', 'cancelled'])), c('audit_log')]); AD.cnt = { orders: a1.count || 0, closed: a2.count || 0, audit: a3.count || 0 }; }
  AD.prods = r[0].data || []; AD.orders = r[1].data || []; AD.zones = r[2].data || []; AD.team = r[3]?.data || []; AD.audit = r[4]?.data || [];
  AD.on = true; bump(); adminRender();
};
function loginView(msg) {
  $('#app').innerHTML = `<div class="wrap narrow"><h1>${t('admin')}</h1>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
  <form id="lg"><div class="fld"><label>${t('email')}<input name="email" type="email" required autocomplete="username"></label></div>
  <div class="fld"><label>Mot de passe<input name="password" type="password" required autocomplete="current-password"></label></div><button class="btn cmd">Connexion</button></form></div>`;
}
async function mfaView(verify) {
  if (verify) {
    $('#app').innerHTML = `<div class="wrap narrow"><h1>Vérification en 2 étapes</h1><p>Entrez le code à 6 chiffres affiché dans votre application d'authentification.</p><div id="er"></div>
    <form id="mf"><div class="fld"><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" aria-label="Code"></div><button class="btn cmd">Valider</button> <button class="btn alt" type="button" data-a="logout">Annuler</button></form></div>`; return;
  }
  const { data: l } = await sb.auth.mfa.listFactors();
  for (const f of (l?.all || [])) if (f.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AB-' + Math.random().toString(36).slice(2, 8) });
  if (error) return loginView('Activation de la double authentification impossible : ' + error.message);
  AD.factor = data.id;
  $('#app').innerHTML = `<div class="wrap narrow"><h1>Activez la double authentification</h1><p>Obligatoire pour protéger le site. 1) Installez Google Authenticator, Microsoft Authenticator ou Authy. 2) Scannez ce QR code. 3) Entrez le code à 6 chiffres.</p>
  <img id="qr" class="qr" alt="QR code"><p class="sm-t">Sinon, saisissez cette clé : <code>${esc(data.totp.secret)}</code></p><div id="er"></div>
  <form id="mf"><div class="fld"><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" aria-label="Code"></div><button class="btn cmd">Activer</button> <button class="btn alt" type="button" data-a="logout">Annuler</button></form></div>`;
  $('#qr').src = data.totp.qr_code;
}

/* ---------- Tableau de bord ---------- */
function dash() {
  const O = AD.orders.filter(o => !AD.reset || new Date(o.created_at) >= AD.reset), ok = O.filter(o => o.status !== 'cancelled'), t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const ago = n => new Date(Date.now() - n * 864e5), at = o => new Date(o.created_at);
  const td = ok.filter(o => at(o) >= t0), m30 = ok.filter(o => at(o) >= ago(30)), m7 = ok.filter(o => at(o) >= ago(7));
  const act = AD.prods.filter(p => p.active), out = act.filter(p => p.stock < 1), low = act.filter(p => p.stock > 0 && p.stock < 3);
  const val = act.reduce((a, p) => a + p.price * p.stock, 0), cnt = s => O.filter(o => o.status === s).length;
  const days = [...Array(14)].map((_, i) => dayKey(ago(13 - i))), by = Object.fromEntries(days.map(d => [d, 0]));
  ok.forEach(o => { const k = dayKey(o.created_at); if (k in by) by[k] += o.total; });
  const mx = Math.max(1, ...Object.values(by)), bw = 560 / 14;
  const chart = `<svg class="chart" viewBox="0 0 560 160" role="img" aria-label="Ventes des 14 derniers jours">${days.map((d, i) => { const h = Math.round(by[d] / mx * 120); return `<rect x="${i*bw+6}" y="${130-h}" width="${bw-12}" height="${Math.max(h,1)}" rx="2"><title>${esc(d)} : ${esc(fmt(by[d]))}</title></rect><text x="${i*bw+bw/2}" y="150" text-anchor="middle">${d.slice(8)}</text>`; }).join('')}</svg>`;
  const grp = (arr, key) => Object.entries(arr.reduce((m, o) => { const k = key(o); (m[k] = m[k] || { n: 0, s: 0 }).n++; m[k].s += o.total; return m; }, {})).sort((a, b) => b[1].s - a[1].s).slice(0, 6);
  const geo = grp(ok, o => o.country + (o.region ? ' – ' + o.region : ''));
  const tp = {}; ok.forEach(o => (o.items || []).forEach(i => { const x = tp[i.name] = tp[i.name] || { q: 0, s: 0 }; x.q += i.qty; x.s += i.qty * i.price; }));
  const top = Object.entries(tp).sort((a, b) => b[1].q - a[1].q).slice(0, 6), mxq = Math.max(1, ...top.map(x => x[1].q));
  const kp = (b, l, c) => `<div class="kp"><b>${b}</b>${l}${c ? `<span class="sm-t">${c}</span>` : ''}</div>`;
  return `${AD.role === 'owner' ? `<div class="tb"><span class="sm-t">${AD.reset ? 'Statistiques comptées depuis le ' + esc(AD.reset.toLocaleString()) : 'Statistiques : depuis le début'}</span><button class="btn alt sm" data-a="stats-reset">Réinitialiser les statistiques</button>${AD.reset ? '<button class="btn alt sm" data-a="stats-clear">Tout réafficher</button>' : ''}</div>` : ''}<div class="kpi">${kp(esc(fmt(sum(td))), "Ventes aujourd'hui", td.length + ' commande(s)')}${kp(esc(fmt(sum(m7))), '7 derniers jours', m7.length + ' commande(s)')}${kp(esc(fmt(sum(m30))), '30 derniers jours', m30.length + ' commande(s)')}${kp(esc(fmt(sum(ok))), "Chiffre d'affaires total", ok.length + ' commande(s)')}
  ${kp(esc(fmt(ok.length ? sum(ok) / ok.length : 0)), 'Panier moyen')}${kp(cnt('new'), 'Nouvelles commandes', cnt('confirmed') + ' confirmée(s) · ' + cnt('shipped') + ' expédiée(s)')}${kp(act.length, 'Annonces actives', AD.prods.length - act.length + ' masquée(s)')}${kp(esc(fmt(val)), 'Valeur du stock')}</div>
  <div class="two"><div class="card2"><h3>Ventes – 14 derniers jours</h3>${chart}</div>
  <div class="card2"><h3>Alertes stock</h3>${out.length + low.length ? `<ul>${out.map(p => `<li class="warn">Rupture : ${esc(p.name)}</li>`).join('')}${low.map(p => `<li>Stock bas (${p.stock}) : ${esc(p.name)}</li>`).join('')}</ul>` : '<p>Aucune alerte.</p>'}</div></div>
  <div class="three"><div class="card2"><h3>Meilleures ventes</h3>${top.map(([n, x]) => `<p>${esc(n)} <span class="sm-t">× ${x.q}</span><br><meter class="bar" min="0" max="${mxq}" value="${x.q}"></meter></p>`).join('') || '<p>–</p>'}</div>
  <div class="card2"><h3>Ventes par zone</h3>${geo.map(([k, x]) => `<p>${esc(k)}<br><span class="sm-t">${x.n} cmd · ${esc(fmt(x.s))}</span></p>`).join('') || '<p>–</p>'}</div>
  <div class="card2"><h3>Commandes par statut</h3>${STAT.map(s => `<p><span class="badge ${s}">${SL[s]}</span> ${cnt(s)}</p>`).join('')}</div></div>
  <div class="card2"><h3>Dernières commandes</h3><div class="tw"><table><tbody>${O.slice(0, 6).map(o => `<tr><td>${esc(o.order_no)}</td><td>${esc(o.name)}</td><td>${esc(o.country)}</td><td>${esc(fmt(o.total))}</td><td><span class="badge ${esc(o.status)}">${SL[o.status] || ''}</span></td></tr>`).join('')}</tbody></table></div></div>`;
}
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
function nextOpts(o) {
  const i = FLOW.indexOf(o.status), nx = i >= 0 && i < 3 ? [FLOW[i + 1]] : [], can = ['new', 'confirmed', 'shipped'].includes(o.status) ? ['cancelled'] : [];
  if (!nx.length && !can.length) return `<span class="badge ${esc(o.status)}">${SL[o.status] || ''}</span>`;
  return `<select data-os="${esc(o.id)}" aria-label="Statut"><option value="">${SL[o.status]} (actuel)</option>${[...nx, ...can].map(v => `<option value="${v}">→ ${SL[v]}</option>`).join('')}</select>`;
}
function maintTab() {
  const c = AD.cnt, per = id => `<select id="${id}" aria-label="Ancienneté"><option value="90">+ de 90 jours</option><option value="180">+ de 180 jours</option><option value="365" selected>+ de 1 an</option></select>`;
  return `<p>Réservé au propriétaire. Les suppressions sont <b>définitives</b> : exportez d'abord les commandes en CSV (onglet Commandes). Chaque nettoyage est inscrit dans le journal.</p>
  <div class="two"><div class="card2"><h3>Commandes terminées</h3><p>${c.orders} commande(s) au total, dont ${c.closed} livrée(s) ou annulée(s). Les commandes en cours ne sont jamais supprimées.</p><div class="tb">${per('po')}<button class="btn alt sm" data-a="purge-orders">Supprimer les commandes livrées/annulées</button></div></div>
  <div class="card2"><h3>Journal d'activité</h3><p>${c.audit} ligne(s).</p><div class="tb">${per('pa')}<button class="btn alt sm" data-a="purge-audit">Supprimer les anciennes lignes</button></div></div></div>
  <div class="card2"><h3>Photos inutilisées</h3><p>Supprime du stockage les photos qui ne sont plus rattachées à aucune annonce (anciennes photos remplacées, annonces supprimées).</p><button class="btn alt sm" data-a="purge-photos">Nettoyer les photos</button></div>`;
}
function ordersTab() {
  const rows = AD.orders.filter(o => (!AD.st || o.status === AD.st) && (!AD.q || [o.order_no, o.name, o.phone, o.email, o.country, o.region].join(' ').toLowerCase().includes(AD.q)));
  return `<div class="tb"><input id="oq" type="search" placeholder="Rechercher (n°, nom, tél, e-mail…)" value="${esc(AD.q)}" aria-label="Rechercher"><select id="of2" aria-label="Statut"><option value="">Tous les statuts</option>${opt(STAT, AD.st, v => SL[v])}</select><button class="btn alt sm" data-a="csv">Exporter CSV</button></div>
  <div class="tw"><table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Contact</th><th>Livraison</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead><tbody>${rows.map(o => `<tr><td>${esc(o.order_no)}</td><td>${esc(new Date(o.created_at).toLocaleString())}</td><td>${esc(o.name)}</td>
  <td>${esc(o.phone)}<br><a href="https://wa.me/${esc(String(o.whatsapp).replace(/\D/g, ''))}" rel="noopener">WhatsApp</a><br>${esc(o.email)}</td><td>${esc(o.country)} ${esc(o.region || '')}<br>${esc(o.address)}</td>
  <td>${(o.items || []).map(i => `${esc(i.qty)}× ${esc(i.name)} ${esc(i.color || '')} ${esc(i.size || '')}`).join('<br>')}</td><td>${esc(fmt(o.total))}<br><span class="sm-t">dont livraison ${esc(fmt(o.shipping))}</span></td>
  <td>${nextOpts(o)}<br><span class="sm-t" title="${esc(o.email_status || '')}">${o.email_status === 'sent' ? '✉ e-mail envoyé' : o.email_status ? '⚠ ' + esc(o.email_status) : ''}</span>${o.email_status && o.email_status !== 'sent' ? `<br><button class="btn alt sm" data-a="resend" data-id="${esc(o.id)}">Renvoyer l'e-mail</button>` : ''}<br><button class="btn alt sm" data-a="note" data-id="${esc(o.id)}">Note</button>${o.admin_note ? `<br><span class="sm-t">${esc(o.admin_note)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>${rows.length ? '' : '<p>Aucune commande.</p>'}`;
}
function zonesTab() {
  const tbl = (k, ti) => `<div class="card2"><h3>${ti}</h3><div class="tw"><table><thead><tr><th>Actif</th><th>Nom</th><th>${k === 'country' ? 'Indicatif' : ''}</th><th>Frais (FCFA)</th></tr></thead><tbody>${AD.zones.filter(z => z.kind === k).map(z => `<tr><td><input type="checkbox" data-zt="active" data-z="${esc(k + '|' + z.name)}" ${z.active ? 'checked' : ''} aria-label="Activer ${esc(z.name)}"></td><td>${esc(z.name)}</td><td>${esc(z.dial || '')}</td>
  <td>${z.fee == null ? '<span class="sm-t">selon la région</span>' : `<input type="number" min="0" step="100" data-zt="fee" data-z="${esc(k + '|' + z.name)}" value="${z.fee}" aria-label="Frais ${esc(z.name)}">`}</td></tr>`).join('')}</tbody></table></div></div>`;
  return `<p>Décochez un pays ou une région pour le retirer du formulaire de commande. Les modifications sont immédiates.</p>${tbl('country', 'Pays')}${tbl('region', 'Régions du Cameroun')}`;
}
function teamTab() {
  return `<div class="card2"><h3>Créer un compte de gestion</h3><p class="sm-t">Le gestionnaire gère annonces, commandes et zones. Il devra activer sa double authentification à sa première connexion. Mot de passe : ${PWMSG}</p>
  <form id="tf" class="tb"><input name="email" type="email" placeholder="E-mail" required maxlength="120"><input name="password" type="text" placeholder="Mot de passe provisoire" required minlength="12" autocomplete="off"><button class="btn cmd sm">Créer</button></form><div id="er"></div></div>
  <div class="tw"><table><thead><tr><th>E-mail</th><th>Rôle</th><th>Créé le</th><th></th></tr></thead><tbody>${AD.team.map(m => `<tr><td>${esc(m.email)}</td><td>${m.role === 'owner' ? 'Propriétaire' : 'Gestionnaire'}</td><td>${esc(new Date(m.created_at).toLocaleDateString())}</td><td>${m.role === 'owner' ? '' : `<button class="btn alt sm" data-a="tm-pw" data-id="${esc(m.user_id)}">Nouveau mot de passe</button> <button class="btn alt sm" data-a="tm-2fa" data-id="${esc(m.user_id)}">Réinitialiser 2FA</button> <button class="btn alt sm" data-a="tm-del" data-id="${esc(m.user_id)}">Supprimer</button>`}</td></tr>`).join('')}</tbody></table></div>`;
}
function secTab() {
  return `<div class="card2"><h3>Mon compte</h3><p>Double authentification : <b>activée</b> (obligatoire). Déconnexion automatique après 15 minutes d'inactivité.</p><button class="btn alt sm" data-a="chpw">Changer mon mot de passe</button></div>
  <div class="card2"><h3>Envoi des e-mails</h3><p>Envoie un e-mail de test à votre adresse et indique quel service est utilisé (Gmail ou Brevo).</p><button class="btn alt sm" data-a="mailtest">Tester l'envoi d'e-mails</button></div>
  ${AD.role === 'owner' ? `<div class="card2"><h3>Journal d'activité (100 derniers)</h3><div class="tw"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead><tbody>${AD.audit.map(a => `<tr><td>${esc(new Date(a.at).toLocaleString())}</td><td>${esc(a.actor_email || 'système')}</td><td>${esc(a.action)}</td><td>${esc(a.target)}</td><td>${esc(a.detail)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
}
function prodsTab() {
  return `<button class="btn cmd sm" data-a="ap-new">+ Nouvelle annonce</button><div class="tw"><table><thead><tr><th>Photo</th><th>Nom</th><th>Type</th><th>Matière</th><th>Prix</th><th>Stock</th><th>Visible</th><th></th></tr></thead><tbody>${AD.prods.map(p => `<tr><td>${p.images?.[0] ? `<img class="cimg" src="${safeUrl(p.images[0])}" alt="">` : ''}</td><td>${esc(p.name)}</td><td>${t('type_' + p.type)}</td><td>${t('mat_' + p.material)}</td><td>${esc(fmt(p.price))}</td><td class="${p.stock < 1 ? 'warn' : ''}">${p.stock}</td><td>${p.active ? '✓' : '–'}</td>
  <td><button class="btn alt sm" data-a="ap-edit" data-id="${esc(p.id)}">Modifier</button> <button class="btn alt sm" data-a="ap-del" data-id="${esc(p.id)}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>`;
}
function adminRender() {
  const n = AD.orders.filter(o => o.status === 'new').length, T_ = [['dash', 'Tableau de bord'], ['prod', 'Annonces'], ['ord', 'Commandes' + (n ? ` (${n})` : '')], ['zone', 'Livraison'], ...(AD.role === 'owner' ? [['team', 'Équipe'], ['maint', 'Maintenance']] : []), ['sec', 'Sécurité']];
  const body = { dash, prod: prodsTab, ord: ordersTab, zone: zonesTab, maint: maintTab, team: teamTab, sec: secTab }[AD.tab]();
  $('#app').innerHTML = `<div class="wrap"><div class="tabs">${T_.map(([k, l]) => `<button class="btn ${AD.tab === k ? '' : 'alt'} sm" data-a="at-${k}">${esc(l)}</button>`).join('')}<button class="btn alt sm" data-a="logout">Déconnexion</button></div>${body}</div>`;
}
function prodForm(p) {
  p = p || { name:'', description:'', description_en:'', type:'bras', material:'fil', price:0, gender:'femme', gift:false, colors:[], sizes:[], stock:0, images:[], active:true };
  AD.edit = p.id || null; const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="box"><h2>${p.id ? 'Modifier' : 'Nouvelle'} annonce</h2><form id="pf">
  <div class="fld"><label>Nom<input name="name" required maxlength="120" value="${esc(p.name)}"></label></div>
  <div class="fld"><label>Description (FR)<textarea name="description" rows="3" maxlength="2000">${esc(p.description)}</textarea></label></div>
  <div class="fld"><label>Description (EN)<textarea name="description_en" rows="3" maxlength="2000">${esc(p.description_en)}</textarea></label></div>
  <div class="fld"><label>Type<select name="type">${opt(TYPES, p.type, v => t('type_' + v))}</select></label></div>
  <div class="fld"><label>Matière<select name="material">${opt(MATS, p.material, v => t('mat_' + v))}</select></label></div>
  <div class="fld"><label>Genre<select name="gender">${opt(GENS, p.gender, v => t('gen_' + v))}</select></label></div>
  <div class="fld"><label>Prix en FCFA<input name="price" type="number" min="0" step="1" required value="${p.price}"></label></div>
  <div class="fld"><label>Stock<input name="stock" type="number" min="0" step="1" required value="${p.stock}"></label></div>
  <div class="fld"><label>Couleurs (séparées par des virgules)<input name="colors" value="${esc((p.colors || []).join(', '))}"></label></div>
  <div class="fld"><label>Tailles (séparées par des virgules)<input name="sizes" value="${esc((p.sizes || []).join(', '))}"></label></div>
  <label><input type="checkbox" name="gift" ${p.gift ? 'checked' : ''}> Idéal cadeau</label><br><label><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Annonce visible</label>
  <div class="fld"><label>Photos (max 3, 2 Mo chacune)${p.id ? ' – laisser vide pour garder les actuelles' : ''}<input name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div><div id="er"></div>
  <div class="row"><button class="btn cmd">Enregistrer</button><button class="btn alt" type="button" data-a="close">Fermer</button></div></form></div>`;
}
const list = s => s.split(',').map(x => x.trim()).filter(Boolean).slice(0, 20);
async function team(body, url = '/api/admin-users') {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur'); return j;
}
const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
window.adminClick = async function (a, b) {
  try {
    if (a.startsWith('at-')) { AD.tab = a.slice(3); adminRender(); }
    else if (a === 'logout') { AD.on = false; await sb.auth.signOut(); loginView(); }
    else if (a === 'ap-new') prodForm();
    else if (a === 'ap-edit') prodForm(AD.prods.find(p => p.id === b.dataset.id));
    else if (a === 'ap-del') { if (confirm('Supprimer cette annonce ?')) { const { error } = await sb.from('products').delete().eq('id', b.dataset.id); if (error) throw error; await load(); adminPage(); } }
    else if (a === 'note') { const o = AD.orders.find(x => x.id === b.dataset.id), v = prompt('Note interne (visible seulement par l\'équipe)', o.admin_note || ''); if (v !== null) { const { error } = await sb.from('orders').update({ admin_note: v.slice(0, 1000) }).eq('id', o.id); if (error) throw error; o.admin_note = v.slice(0, 1000); adminRender(); } }
    else if (a === 'mailtest') { const r = await team({ action: 'mailtest' }, '/api/notify'), p = r.provider || {};
      alert((r.ok ? '✅ E-mail de test envoyé à ' + r.to + ' (vérifiez aussi les spams).' : '❌ Échec : ' + r.error) + '\n\nService actif : ' + p.active + '\nGMAIL_USER : ' + (p.GMAIL_USER ? 'défini' : 'ABSENT') + '\nGMAIL_APP_PASSWORD : ' + (p.GMAIL_APP_PASSWORD ? 'défini' : 'ABSENT') + '\nBREVO_API_KEY : ' + (p.BREVO_API_KEY ? 'défini' : 'absent') + '\nSHOP_EMAIL : ' + (p.SHOP_EMAIL ? 'défini' : 'absent')); }
    else if (a === 'stats-reset') { if (confirm('Remettre les statistiques à zéro ? Les commandes restent enregistrées ; seuls les compteurs repartent de maintenant.')) { const { error } = await sb.from('settings').upsert({ key: 'stats_reset_at', value: new Date().toISOString() }); if (error) throw error; adminPage(); } }
    else if (a === 'stats-clear') { const { error } = await sb.from('settings').delete().eq('key', 'stats_reset_at'); if (error) throw error; adminPage(); }
    else if (a === 'resend') { const r = await team({ action: 'resend', id: b.dataset.id }, '/api/notify'); alert(r.ok ? 'E-mail envoyé.' : 'Échec : ' + (r.mail?.error || '')); adminPage(); }
    else if (a === 'purge-orders' || a === 'purge-audit') { const d = parseInt($(a === 'purge-orders' ? '#po' : '#pa').value, 10); if (confirm('Suppression DÉFINITIVE. Continuer ?')) { const { data, error } = await sb.rpc(a === 'purge-orders' ? 'purge_orders' : 'purge_audit', { days: d }); if (error) throw error; alert(data + ' ligne(s) supprimée(s).'); AD.tab = 'maint'; adminPage(); } }
    else if (a === 'purge-photos') {
      const { data: fl, error } = await sb.storage.from('products').list('', { limit: 1000 }); if (error) throw error;
      const used = new Set(AD.prods.flatMap(p => p.images || []).map(u => u.split('/').pop())), old = (fl || []).filter(f => f.name !== '.emptyFolderPlaceholder' && !used.has(f.name)).map(f => f.name);
      if (!old.length) return alert('Aucune photo inutilisée.');
      if (confirm(old.length + ' photo(s) inutilisée(s) seront supprimées. Continuer ?')) { const r = await sb.storage.from('products').remove(old); if (r.error) throw r.error; alert('Photos supprimées : ' + old.length); }
    }
    else if (a === 'csv') {
      const H = ['N°','Date','Nom','Téléphone','WhatsApp','E-mail','Pays','Région','Adresse','Articles','Livraison','Total','Statut'];
      const L = AD.orders.map(o => [o.order_no, o.created_at, o.name, o.phone, o.whatsapp, o.email, o.country, o.region, o.address, (o.items || []).map(i => `${i.qty}x ${i.name} ${i.color} ${i.size}`).join(' | '), o.shipping, o.total, SL[o.status]].map(cell).join(';'));
      const u = URL.createObjectURL(new Blob(['\ufeff' + [H.map(cell).join(';'), ...L].join('\n')], { type: 'text/csv' })), x = document.createElement('a'); x.href = u; x.download = 'commandes.csv'; x.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    }
    else if (a === 'chpw') { const p = prompt('Nouveau mot de passe (' + PWMSG + ')'); if (p) { if (!strong(p)) return alert('Mot de passe trop faible : ' + PWMSG); const { error } = await sb.auth.updateUser({ password: p }); alert(error ? error.message : 'Mot de passe modifié.'); } }
    else if (a === 'tm-del') { if (confirm('Supprimer ce compte ?')) { await team({ action: 'delete', id: b.dataset.id }); adminPage(); } }
    else if (a === 'tm-2fa') { if (confirm('Réinitialiser la double authentification de ce compte ?')) { await team({ action: 'reset2fa', id: b.dataset.id }); alert('Fait.'); } }
    else if (a === 'tm-pw') { const p = prompt('Nouveau mot de passe provisoire (' + PWMSG + ')'); if (p) { if (!strong(p)) return alert('Mot de passe trop faible.'); await team({ action: 'password', id: b.dataset.id, password: p }); alert('Mot de passe modifié.'); } }
  } catch (x) { alert(x.message || 'Erreur'); }
};
document.addEventListener('change', async e => {
  const x = e.target;
  try {
    if (x.dataset.os) {
      if (!x.value) return; const o = AD.orders.find(o => o.id === x.dataset.os);
      if (!confirm(`Passer la commande ${o.order_no} à « ${SL[x.value]} » ?\nLe client sera prévenu par e-mail. Cette étape est irréversible.`)) return adminRender();
      const r = await team({ action: 'status', id: o.id, status: x.value }, '/api/notify');
      alert('Statut mis à jour.\n' + (r.mail?.ok ? 'E-mail envoyé au client.' : 'E-mail NON envoyé : ' + (r.mail?.error || 'erreur'))); adminPage();
    }
    else if (x.dataset.zt) { const [k, n] = x.dataset.z.split('|'), v = x.dataset.zt === 'active' ? { active: x.checked } : { fee: Math.max(0, parseInt(x.value, 10) || 0) };
      const { error } = await sb.from('zones').update(v).eq('kind', k).eq('name', n); if (error) throw error; Object.assign(AD.zones.find(z => z.kind === k && z.name === n), v); await load(); }
    else if (x.id === 'oq') { AD.q = x.value.trim().toLowerCase(); adminRender(); $('#oq')?.focus(); }
    else if (x.id === 'of2') { AD.st = x.value; adminRender(); }
  } catch (err) { alert(err.message || 'Erreur'); adminPage(); }
});
window.adminSubmit = async function (f) {
  const er = $('#er'); if (er) er.innerHTML = '';
  const fail = m => { if ($('#er')) $('#er').innerHTML = `<p class="msg">${esc(m)}</p>`; };
  if (f.id === 'lg') {
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    if (error) { await new Promise(r => setTimeout(r, 1200)); return loginView('Identifiants incorrects.'); } return adminPage();
  }
  if (f.id === 'mf') {
    const { data: l } = await sb.auth.mfa.listFactors(), fid = AD.factor || l?.totp?.[0]?.id;
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fid, code: f.code.value.trim() });
    if (error) return fail('Code incorrect ou expiré.'); AD.factor = null; return adminPage();
  }
  if (f.id === 'tf') {
    try { if (!strong(f.password.value)) return fail('Mot de passe : ' + PWMSG); await team({ action: 'create', email: f.email.value, password: f.password.value }); adminPage(); } catch (x) { fail(x.message); } return;
  }
  if (f.id !== 'pf') return;
  try {
    const files = [...f.files.files]; if (files.length > 3) throw new Error('3 photos maximum.');
    let images = null;
    if (files.length) {
      images = [];
      for (const file of files) {
        if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2e6) throw new Error('Photo invalide (JPG/PNG/WEBP, 2 Mo max).');
        const path = crypto.randomUUID() + '.' + file.type.split('/')[1];
        const { error } = await sb.storage.from('products').upload(path, file, { contentType: file.type });
        if (error) throw error; images.push(sb.storage.from('products').getPublicUrl(path).data.publicUrl);
      }
    }
    const row = { name: f.name.value.trim(), description: f.description.value, description_en: f.description_en.value, type: f.type.value, material: f.material.value, gender: f.gender.value,
      price: parseInt(f.price.value, 10), stock: parseInt(f.stock.value, 10), colors: list(f.colors.value), sizes: list(f.sizes.value), gift: f.gift.checked, active: f.active.checked };
    if (images) row.images = images;
    const { error } = await (AD.edit ? sb.from('products').update(row).eq('id', AD.edit) : sb.from('products').insert(row)); if (error) throw error;
    $('#modal').hidden = true; await load(); adminPage();
  } catch (x) { fail(x.message || 'Erreur'); }
};
