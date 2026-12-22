'use strict';
/* Pages juridiques et d'information. Les crochets [ ... ] sont à compléter par le propriétaire. {{email}} et {{wa}} viennent de config.js. */
const PG = {
fr: {
 mentions: { t: 'Mentions légales', h: `
  <h2>Éditeur du site</h2><p><b>Atelier Bogne</b>, atelier de création de bracelets fondé en 2016 au Cameroun.<br>Responsable de la publication : [Nom et prénom du responsable]<br>Statut : [entreprise individuelle / société – forme juridique]<br>Adresse : [adresse complète, ville, Cameroun]<br>N° RCCM : [à compléter] · N° contribuable (NIU) : [à compléter]<br>Contact : <a href="mailto:{{email}}">{{email}}</a> · WhatsApp +{{wa}}</p>
  <h2>Hébergement et services techniques</h2><p>Site hébergé par Vercel Inc. (vercel.com). Base de données et fichiers : Supabase (supabase.com). Envoi des e-mails : Brevo (brevo.com).</p>
  <h2>Propriété intellectuelle</h2><p>Les textes, photographies, logo, créations et le nom « Atelier Bogne » sont protégés. Toute reproduction ou extraction automatisée (copie, aspiration, entraînement d'outils d'intelligence artificielle) sans autorisation écrite est interdite.</p>
  <h2>Responsabilité</h2><p>Nous nous efforçons de fournir des informations exactes. Les couleurs des photos peuvent légèrement différer des produits réels. Les prix affichés en devises étrangères sont indicatifs ; le prix de référence est en FCFA.</p>
  <h2>Droit applicable</h2><p>Le présent site est soumis au droit camerounais. En cas de litige, une solution amiable sera recherchée avant toute action devant les tribunaux compétents de [ville].</p>` },
 cgv: { t: 'Conditions générales de vente', h: `
  <h2>1. Objet</h2><p>Les présentes conditions régissent les ventes de bracelets réalisées par Atelier Bogne via ce site.</p>
  <h2>2. Produits et prix</h2><p>Les prix sont en francs CFA (FCFA), hors frais de livraison. Les autres devises affichées (USD, CAD, EUR, FCFA CEMAC/UEMOA) sont des conversions indicatives. Les articles sont proposés dans la limite des stocks disponibles ; les couleurs et tailles proposées sont celles de la fiche produit.</p>
  <h2>3. Commande</h2><p>La commande est enregistrée après validation du formulaire et reçoit un numéro, communiqué par e-mail. Atelier Bogne peut refuser ou annuler une commande en cas d'erreur manifeste de prix, de rupture ou d'adresse injoignable ; le client en est informé. Tous les champs du formulaire doivent être exacts.</p>
  <h2>4. Paiement</h2><p>Aucun paiement n'est demandé en ligne sur ce site. Le règlement s'effectue selon les modalités convenues avec le service client lors de la confirmation (par exemple : [paiement à la livraison, Mobile Money, virement]). La commande est préparée après confirmation par le service client.</p>
  <h2>5. Livraison</h2><p>Voir la page « Livraison et retours » : frais selon la zone, délais indicatifs communiqués à la confirmation. Le client est informé de l'avancement de sa commande par e-mail (confirmée, expédiée, livrée).</p>
  <h2>6. Retours et échanges</h2><p>[À adapter] Retour ou échange possible sous [7] jours après réception, pour un article non porté, dans son état d'origine. Les frais de retour sont à la charge du client, sauf article défectueux ou erreur de notre part. Les créations sur mesure ne sont ni reprises ni échangées.</p>
  <h2>7. Garantie</h2><p>Un article défectueux à la réception doit nous être signalé sous [48 h] avec une photo, par WhatsApp ou e-mail ; nous le réparerons, l'échangerons ou le rembourserons.</p>
  <h2>8. Données personnelles</h2><p>Voir la page « Confidentialité et cookies ».</p>
  <h2>9. Litiges</h2><p>Droit camerounais. Réclamation préalable auprès du service client : <a href="mailto:{{email}}">{{email}}</a>.</p>` },
 privacy: { t: 'Confidentialité et cookies', h: `
  <h2>Données collectées</h2><p>Lors d'une commande : nom, téléphone, numéro WhatsApp, e-mail, pays, région et adresse de livraison, ainsi que le contenu de la commande. Nous ne collectons aucune donnée bancaire.</p>
  <h2>Finalités</h2><p>Traiter et livrer la commande, vous informer de son avancement (e-mail), répondre à vos demandes et respecter nos obligations légales et comptables. Aucune publicité, aucun profilage, aucune vente de données.</p>
  <h2>Destinataires et sous-traitants</h2><p>Équipe d'Atelier Bogne ; Supabase (stockage des données), Vercel (hébergement), Brevo (envoi des e-mails). Ces prestataires peuvent traiter les données hors du Cameroun.</p>
  <h2>Durée de conservation</h2><p>Les commandes sont conservées le temps nécessaire à leur traitement et à nos obligations comptables, puis supprimées ou anonymisées ([durée à définir, ex. 3 ans]).</p>
  <h2>Vos droits</h2><p>Accès, rectification, suppression, opposition : écrivez à <a href="mailto:{{email}}">{{email}}</a> ou par WhatsApp (+{{wa}}). Nous répondons dans un délai raisonnable.</p>
  <h2>Cookies et stockage local</h2><p>Le site n'utilise <b>aucun cookie publicitaire ni de mesure d'audience</b>. Il enregistre uniquement dans votre navigateur, pour son fonctionnement, votre panier, votre langue et votre devise. La zone d'administration utilise une session sécurisée réservée à l'équipe.</p>
  <h2>Sécurité</h2><p>Connexion chiffrée (HTTPS), accès administrateur protégé par double authentification, contrôles côté serveur, journal d'activité.</p>` },
 delivery: { t: 'Livraison et retours', h: `
  <h2>Zones et frais de livraison</h2><p>Les frais sont ajoutés automatiquement au total selon le pays et la région choisis lors de la commande.</p>
  <h2>Délais</h2><p>Les délais dépendent de la destination ; ils vous sont indiqués lors de la confirmation de votre commande par notre service client. Vous recevez un e-mail à chaque étape : confirmée, expédiée, livrée.</p>
  <h2>Réception</h2><p>Merci de vérifier le colis à la réception et de nous signaler tout problème sous [48 h] (photo à l'appui) par WhatsApp +{{wa}} ou à <a href="mailto:{{email}}">{{email}}</a>.</p>
  <h2>Retours</h2><p>Voir l'article 6 des conditions générales de vente.</p>` }
},
en: {
 mentions: { t: 'Legal notice', h: `
  <h2>Publisher</h2><p><b>Atelier Bogne</b>, bracelet workshop founded in 2016 in Cameroon.<br>Publication manager: [name]<br>Legal status: [status]<br>Address: [full address, city, Cameroon]<br>Trade register (RCCM): [to complete] · Tax ID (NIU): [to complete]<br>Contact: <a href="mailto:{{email}}">{{email}}</a> · WhatsApp +{{wa}}</p>
  <h2>Hosting and services</h2><p>Hosted by Vercel Inc. Database and files: Supabase. E-mails: Brevo.</p>
  <h2>Intellectual property</h2><p>Texts, photos, logo and the name “Atelier Bogne” are protected. Any reproduction or automated extraction (scraping, AI training) without written permission is prohibited.</p>
  <h2>Liability and governing law</h2><p>Photos may differ slightly from the real products. Prices in foreign currencies are indicative; the reference price is in FCFA. Cameroonian law applies; courts of [city].</p>` },
 cgv: { t: 'Terms of sale', h: `
  <h2>Products and prices</h2><p>Prices are in CFA francs (FCFA), excluding delivery. Other currencies are indicative conversions. Items are sold while stocks last.</p>
  <h2>Orders</h2><p>An order is registered once the form is submitted and receives a number sent by e-mail. We may refuse or cancel an order in case of obvious price error, stock-out or unreachable address; you will be informed.</p>
  <h2>Payment</h2><p>No online payment is requested on this site. Payment is arranged with customer service at confirmation (e.g. [cash on delivery, Mobile Money, transfer]).</p>
  <h2>Delivery, returns and warranty</h2><p>See “Delivery and returns”. [To adapt] Returns within [7] days for unworn items in original condition, return costs borne by the customer unless the item is defective. Custom pieces are not returnable. Defects must be reported within [48 h] with a photo.</p>
  <h2>Disputes</h2><p>Cameroonian law. Please contact <a href="mailto:{{email}}">{{email}}</a> first.</p>` },
 privacy: { t: 'Privacy and cookies', h: `
  <h2>Data we collect</h2><p>When ordering: name, phone, WhatsApp number, e-mail, country, region, delivery address and order content. No bank data.</p>
  <h2>Use</h2><p>To process and deliver your order, keep you informed by e-mail, answer your requests and meet legal obligations. No advertising, profiling or sale of data.</p>
  <h2>Processors and retention</h2><p>Supabase (storage), Vercel (hosting), Brevo (e-mails), possibly outside Cameroon. Orders are kept as long as needed for processing and accounting ([period to define]), then deleted or anonymised.</p>
  <h2>Your rights</h2><p>Access, correction, deletion, objection: write to <a href="mailto:{{email}}">{{email}}</a> or WhatsApp +{{wa}}.</p>
  <h2>Cookies</h2><p>No advertising or analytics cookies. Only your cart, language and currency are saved in your browser so the site works.</p>` },
 delivery: { t: 'Delivery and returns', h: `
  <h2>Zones and fees</h2><p>Fees are added automatically according to the country and region chosen at checkout.</p>
  <h2>Lead times and tracking</h2><p>Lead times depend on the destination and are given by customer service at confirmation. You receive an e-mail at each step: confirmed, shipped, delivered.</p>
  <h2>On receipt</h2><p>Please check your parcel and report any problem within [48 h] with a photo, via WhatsApp +{{wa}} or <a href="mailto:{{email}}">{{email}}</a>. Returns: see the terms of sale.</p>` }
}
};
