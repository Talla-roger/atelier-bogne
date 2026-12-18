'use strict';
/* Espace privé administrateur (la sécurité réelle est assurée par Supabase RLS, pas par ce fichier) */
let AD = { tab: 'dash', prods: [], orders: [], edit: null };
const STAT = ['new','confirmed','shipped','delivered','cancelled'];
const TYPES = ['bras','cheviliere','pour_rien'], GENS = ['femme','homme','enfant'];
const opt = (arr, cur, lab) => arr.map(v => `<option value="${v}" ${v===cur?'selected':''}>${esc(lab ? lab(v) : v)}</option>`).join('');

window.adminPage = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginView();
  const { data: ok } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!ok) { await sb.auth.signOut(); return loginView('Ce compte n\'est pas administrateur.'); }
  const [p, o] = await Promise.all([sb.from('products').select('*').order('created_at', { ascending: false }), sb.from('orders').select('*').order('created_at', { ascending: false }).limit(200)]);
  AD.prods = p.data || []; AD.orders = o.data || []; adminRender();
};
function loginView(msg) {
  $('#app').innerHTML = `<div class="wrap" style="max-width:420px"><h1>${t('admin')}</h1>${msg?`<p class="msg">${esc(msg)}</p>`:''}
  <form id="lg"><div class="fld"><label>${t('email')}<input name="email" type="email" required autocomplete="username"></label></div>
  <div class="fld"><label>Mot de passe<input name="password" type="password" required autocomplete="current-password"></label></div><button class="btn">Connexion</button></form></div>`;
}
function adminRender() {
  const tab = AD.tab, n = AD.orders.filter(o => o.status === 'new').length;
  const rev = AD.orders.filter(o => o.status !== 'cancelled').reduce((a, o) => a + o.total, 0);
  let body = '';
  if (tab === 'dash') body = `<div class="kpi"><div><b>${AD.prods.length}</b>Annonces</div><div><b>${AD.prods.filter(p=>p.stock<3).length}</b>Stock bas (&lt;3)</div><div><b>${n}</b>Nouvelles commandes</div><div><b>${esc(fmt(rev))}</b>Chiffre d'affaires</div></div>`;
  if (tab === 'prod') body = `<button class="btn" data-a="ap-new">+ Nouvelle annonce</button><div class="tw"><table><thead><tr><th>Nom</th><th>Type</th><th>Matière</th><th>Prix</th><th>Stock</th><th>Active</th><th></th></tr></thead><tbody>${AD.prods.map(p=>`<tr><td>${esc(p.name)}</td><td>${t('type_'+p.type)}</td><td>${t('mat_'+p.material)}</td><td>${fmt(p.price)}</td><td>${p.stock}</td><td>${p.active?'✓':'–'}</td><td><button class="btn alt sm" data-a="ap-edit" data-id="${esc(p.id)}">Modifier</button> <button class="btn alt sm" data-a="ap-del" data-id="${esc(p.id)}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>`;
  if (tab === 'ord') body = `<div class="tw"><table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Contact</th><th>Livraison</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead><tbody>${AD.orders.map(o=>`<tr><td>${esc(o.order_no)}</td><td>${esc(new Date(o.created_at).toLocaleString())}</td><td>${esc(o.name)}</td>
   <td>${esc(o.phone)}<br><a href="https://wa.me/${esc(String(o.whatsapp).replace(/\D/g,''))}" rel="noopener">WhatsApp</a><br>${esc(o.email)}</td><td>${esc(o.country)} ${esc(o.region||'')}<br>${esc(o.address)}</td>
   <td>${(o.items||[]).map(i=>`${esc(i.qty)}× ${esc(i.name)} ${esc(i.color||'')} ${esc(i.size||'')}`).join('<br>')}</td><td>${fmt(o.total)}</td>
   <td><select data-os="${esc(o.id)}">${opt(STAT, o.status)}</select></td></tr>`).join('')}</tbody></table></div>`;
  $('#app').innerHTML = `<div class="wrap"><div class="tabs"><button class="btn ${tab==='dash'?'':'alt'}" data-a="at-dash">Tableau de bord</button><button class="btn ${tab==='prod'?'':'alt'}" data-a="at-prod">Annonces</button><button class="btn ${tab==='ord'?'':'alt'}" data-a="at-ord">Commandes ${n?`(${n})`:''}</button><button class="btn alt" data-a="logout">Déconnexion</button></div>${body}</div>`;
}
function prodForm(p) {
  p = p || { name:'', description:'', description_en:'', type:'bras', material:'fil', price:0, gender:'femme', gift:false, colors:[], sizes:[], stock:0, images:[], active:true };
  AD.edit = p.id || null; const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="box"><h2>${p.id?'Modifier':'Nouvelle'} annonce</h2><form id="pf">
  <div class="fld"><label>Nom<input name="name" required maxlength="120" value="${esc(p.name)}"></label></div>
  <div class="fld"><label>Description (FR)<textarea name="description" rows="3" maxlength="2000">${esc(p.description)}</textarea></label></div>
  <div class="fld"><label>Description (EN)<textarea name="description_en" rows="3" maxlength="2000">${esc(p.description_en)}</textarea></label></div>
  <div class="fld"><label>Type<select name="type">${opt(TYPES,p.type,v=>t('type_'+v))}</select></label></div>
  <div class="fld"><label>Matière<select name="material">${opt(MATS,p.material,v=>t('mat_'+v))}</select></label></div>
  <div class="fld"><label>Genre<select name="gender">${opt(GENS,p.gender,v=>t('gen_'+v))}</select></label></div>
  <div class="fld"><label>Prix en FCFA<input name="price" type="number" min="0" step="1" required value="${p.price}"></label></div>
  <div class="fld"><label>Stock<input name="stock" type="number" min="0" step="1" required value="${p.stock}"></label></div>
  <div class="fld"><label>Couleurs (séparées par des virgules)<input name="colors" value="${esc((p.colors||[]).join(', '))}"></label></div>
  <div class="fld"><label>Tailles (séparées par des virgules)<input name="sizes" value="${esc((p.sizes||[]).join(', '))}"></label></div>
  <label><input type="checkbox" name="gift" ${p.gift?'checked':''}> Idéal cadeau</label><br><label><input type="checkbox" name="active" ${p.active?'checked':''}> Annonce visible</label>
  <div class="fld"><label>Photos (max 3, 2 Mo chacune)${p.id?' – laisser vide pour garder les actuelles':''}<input name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div><div id="er"></div>
  <div class="row"><button class="btn">Enregistrer</button><button class="btn alt" type="button" data-a="close">Fermer</button></div></form></div>`;
}
const list = s => s.split(',').map(x => x.trim()).filter(Boolean).slice(0, 20);
window.adminClick = async function (a, b) {
  if (a.startsWith('at-')) { AD.tab = a.slice(3); adminRender(); }
  else if (a === 'logout') { await sb.auth.signOut(); loginView(); }
  else if (a === 'ap-new') prodForm();
  else if (a === 'ap-edit') prodForm(AD.prods.find(p => p.id === b.dataset.id));
  else if (a === 'ap-del') { if (confirm('Supprimer cette annonce ?')) { await sb.from('products').delete().eq('id', b.dataset.id); await load(); adminPage(); } }
};
document.addEventListener('change', async e => {
  if (e.target.dataset.os) { await sb.from('orders').update({ status: e.target.value }).eq('id', e.target.dataset.os); }
});
window.adminSubmit = async function (f) {
  if (f.id === 'lg') {
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value, password: f.password.value });
    return error ? loginView('Identifiants incorrects.') : adminPage();
  }
  if (f.id !== 'pf') return;
  const er = $('#er'); er.innerHTML = '';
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
    const q = AD.edit ? sb.from('products').update(row).eq('id', AD.edit) : sb.from('products').insert(row);
    const { error } = await q; if (error) throw error;
    $('#modal').hidden = true; await load(); adminPage();
  } catch (x) { er.innerHTML = `<p class="msg">${esc(x.message || 'Erreur')}</p>`; }
};
