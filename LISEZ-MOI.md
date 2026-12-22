# Atelier Bogne – Guide

## 🔄 MISE À JOUR v3 (la plus récente) – pas à pas
1. **Supabase → SQL Editor → New query** : copiez TOUT `supabase/update_v3.sql`, collez, **Run** (« Success »).
2. **GitHub** : remplacez/ajoutez les fichiers du zip : `index.html`, `css/style.css`, `js/app.js`, `js/admin.js`, **`js/pages.js` (nouveau)**, `api/order.js`, **`api/notify.js` (nouveau)**, **`api/_mail.js` (nouveau)**. Commit changes.
3. **Vercel** : attendez la fin du déploiement (ou Redeploy). Vérifiez les variables `BREVO_API_KEY`, `SHOP_EMAIL`, `SHOP_WHATSAPP`, `SITE_URL`.
4. **Si les e-mails ne partent pas** (le site affiche maintenant la vraie cause : onglet Commandes → « ⚠ … » + bouton « Renvoyer l'e-mail ») :
   - **Brevo → Senders, domains & dedicated IPs → Senders** : l'adresse `SHOP_EMAIL` doit être **validée** (statut vert).
   - **Brevo → Security → Authorised IPs** : désactivez le blocage des adresses inconnues (Vercel change d'adresse IP, sinon Brevo refuse).
   - La clé doit être une **clé API** (SMTP & API → API keys), pas la clé SMTP.
   - Vérifiez les **spams**. Avec une adresse @gmail.com comme expéditeur, les messages arrivent souvent en spam : l'idéal est une adresse sur votre propre domaine, authentifiée dans Brevo.
5. Testez : commande test → onglet Commandes → changez le statut → le client reçoit un e-mail.

**Nouveautés v3** : en-tête épuré (FR/EN, devise, panier avec compteur) · « Espace privé » dans le pied de page · pied de page complet + pages Mentions légales, CGV, Confidentialité/cookies, Livraison et retours (**complétez les textes entre crochets [ ]** et faites-les relire par un juriste) · le client est prévenu par e-mail à chaque changement de statut · un statut ne peut qu'avancer d'un cran (nouvelle → confirmée → expédiée → livrée ; annulation possible avant la livraison) et c'est imposé par la base de données, donc valable pour tous les comptes · bouton « Réinitialiser les statistiques » (les commandes ne sont pas supprimées) · onglet **Maintenance** (nettoyage des anciennes commandes terminées, du journal, des photos inutilisées).

---


## ⚠️ À faire en premier : sécurité de vos secrets
L'ancienne version de ce fichier contenait votre mot de passe de base de données. **Changez-le maintenant** : Supabase → Project Settings → Database → *Reset database password*. N'écrivez jamais un mot de passe ou une clé secrète dans un fichier du site ni dans GitHub. Seules les clés « publishable/anon » vont dans `js/config.js`.

---
## A. MISE À JOUR de votre site existant (pas à pas)

**Étape 1 – Base de données (Supabase)**
1. supabase.com → votre projet → **SQL Editor → New query**.
2. Ouvrez `supabase/update_v2.sql` (Bloc-notes), copiez TOUT, collez dans Supabase, cliquez **Run**. Il doit afficher « Success ». Il est relançable sans danger.
   Il crée : rôles propriétaire/gestionnaire, journal d'activité, zones de livraison (pays/régions activables), droits d'accès, et **rend la double authentification obligatoire**. Votre compte actuel devient *propriétaire*.
3. **Authentication → Sign In / Providers → Multi-Factor** (ou *Authentication → MFA*) : vérifiez que **TOTP** est activé (*Enroll* et *Verify* sur « Enabled »).

**Étape 2 – Remplacer les fichiers sur GitHub**
1. Dézippez `atelier-bogne.zip`. Votre fichier `js/config.js` contient déjà vos clés : vérifiez-le (url, anon, whatsapp, e-mail).
2. GitHub → votre dépôt → pour chaque dossier (`api`, `css`, `js`, `js/vendor`, racine) : **Add file → Upload files**, glissez les nouveaux fichiers, **Commit changes**. Les nouveaux fichiers : `api/admin-users.js`, `api/blocked.js`, `js/vendor/supabase.js`. Vous pouvez supprimer l'ancien dossier `supabase/schema.sql` (remplacé par `schema_complet.sql`).
3. Contrôle : le fichier `vercel.json` doit contenir votre adresse Supabase `hhbzlhwlkhczzakxrpmp.supabase.co` (déjà fait).

**Étape 3 – Variables Vercel**
Vercel → votre projet → **Settings → Environment Variables**. Vérifiez/ajoutez :
| Nom | Valeur |
|---|---|
| `SUPABASE_URL` | https://hhbzlhwlkhczzakxrpmp.supabase.co |
| `SUPABASE_SERVICE_KEY` | clé **secret / service_role** (Project Settings → API Keys) |
| `SITE_URL` | l'adresse exacte de votre site, ex. `https://atelier-bogne.vercel.app` (sans « / » final) |
| `BREVO_API_KEY`, `SHOP_EMAIL`, `SHOP_WHATSAPP` | comme avant |
| `IP_SALT` (optionnel) | une phrase aléatoire longue |
Puis **Deployments → ⋯ → Redeploy** (obligatoire après un changement de variable).
*Si la création de comptes de gestion échoue avec la nouvelle clé « sb_secret », utilisez à la place la clé « service_role » (onglet *Legacy API keys*).*

**Étape 4 – Première connexion avec double authentification**
1. Site → pied de page → **Espace privé** → e-mail + mot de passe.
2. Un QR code s'affiche : scannez-le avec **Google Authenticator / Microsoft Authenticator / Authy**, entrez le code à 6 chiffres. **Notez la clé de secours affichée sous le QR code** et gardez-la hors ligne.
3. Aux connexions suivantes, le code à 6 chiffres sera demandé.

**Étape 5 – Créer un compte de gestion**
Espace privé → onglet **Équipe** → e-mail + mot de passe provisoire (12 caractères, majuscule, minuscule, chiffre) → Créer. Le gestionnaire se connecte, puis active sa propre double authentification. Vous pouvez à tout moment réinitialiser son mot de passe/2FA ou supprimer son compte.

**Étape 6 – Pays et régions de livraison**
Onglet **Livraison** : décochez un pays ou une région pour le retirer du formulaire de commande ; modifiez les frais si besoin.

**Étape 7 – Test final**
Passez une commande test sur le site (formulaire : pays d'abord → indicatif ajouté automatiquement, région seulement pour le Cameroun). Vérifiez l'e-mail reçu et la commande dans l'onglet **Commandes**. Si une erreur s'affiche : Vercel → **Logs** (cherchez « order » ou « orders insert »), et envoyez-moi le message.

**Option anti-robots renforcée (gratuit)** : Cloudflare Turnstile (dash.cloudflare.com → Turnstile). Mettez la clé de site dans `js/config.js` (`turnstile`) et la clé secrète dans Vercel (`TURNSTILE_SECRET`). Activez aussi Vercel → **Firewall → Bot Protection** ; en cas d'attaque, **Attack Challenge Mode**.

---
## B. Nouvelle installation (si vous repartez de zéro)
1. Supabase : nouveau projet → SQL Editor → collez `supabase/schema_complet.sql` → Run.
2. Authentication → Users → Add user (cochez *Auto confirm*), puis désactivez les inscriptions publiques.
3. Rendez ce compte propriétaire : `insert into admins (user_id, email, role) select id, email, 'owner' from auth.users where email = 'VOTRE_EMAIL';`
4. Suivez ensuite A – étapes 2 à 7 (GitHub, Vercel, variables, connexion).

## Ce qui protège le site
- **Double authentification obligatoire**, imposée par la base de données (pas seulement par l'écran) ; déconnexion après 15 min d'inactivité ; journal d'activité.
- Prix, frais, stock, pays/régions et indicatifs **recalculés côté serveur** ; le public ne peut ni lire ni écrire les commandes.
- Bibliothèque Supabase hébergée sur votre site (aucun script tiers), CSP stricte, HTTPS forcé, anti-clickjacking, limite de 5 commandes/10 min/IP, piège anti-robot, chronomètre anti-script, protection injection (XSS) et formules Excel (CSV).
- Robots d'IA et outils de copie (GPTBot, ClaudeBot, CCBot, curl…) reçoivent un refus. Les robots malveillants peuvent se déguiser : aucune protection n'est absolue, d'où les couches multiples.
- Bonnes habitudes : mots de passe uniques et longs, 2FA aussi sur GitHub/Vercel/Supabase, ne jamais partager la clé secrète.
