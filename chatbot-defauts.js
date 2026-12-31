/* =========================================================
   Chatbot du site : valeurs de départ et listes de classement.
   Partagé par le serveur (api/chat.js) et le tableau de bord (chatbot.js).
   Taoufik change ces valeurs dans Croissance → Chatbot, pas ici.
   ========================================================= */
const CHATBOT = {
  // Réponses possibles : elles servent de boutons ET de classement.
  LISTES: {
    besoin: ['Appels manqués', 'Soumissions et factures', 'Suivis et relances', 'Maintenance', 'Gestion de projets', 'Courriels et administration', 'Chatbot pour le site', 'Autre'],
    secteur: ['Construction / services', 'Usine / maintenance', 'Transport / logistique', 'Commerce / services professionnels', 'Autre'],
    employes: ['1 à 5', '6 à 20', '21 à 50', '51 et plus'],
    urgence: ['Le plus vite possible', 'D’ici 3 mois', 'Je m’informe'],
    copie: ['Oui, ça m’intéresse', 'Peut-être plus tard', 'Non merci']
  },
  LIBELLES: { besoin: 'Besoin', secteur: 'Secteur', employes: 'Employés', urgence: 'Échéance', heures: 'Heures perdues', outils: 'Outils actuels', copie: 'Copie du chatbot' },
  DEFAUT: {
    nom: 'Assistant Stony',
    accueil: 'Bonjour! Je suis l’assistant virtuel de Stony Automation. Qu’est-ce qui vous fait perdre le plus de temps en ce moment?',
    suggestions: ['On manque des appels', 'Trop de soumissions à la main', 'Suivi de la maintenance', 'Que faites-vous exactement?'],
    invitation: 'Une tâche vous fait perdre du temps? Je peux vous dire si elle s’automatise.',
    inviter: true,
    grimaces: true,
    fin: 'Merci {prenom}! Taoufik vous rappelle dans un délai de 24 h ouvrables.',
    mode: 'ia',
    modele: 'gpt-6-astra', // réponses courtes en 6 à 8 s chez Yonsepo ; gpt-5.6-sol dépassait 28 s (30 déc. 2026)
    consignes: '',
    services: [
      { nom: 'Diagnostic d’automatisation', texte: 'On repère vos tâches répétitives, on chiffre les heures perdues et vous recevez un rapport écrit. Le premier appel de 30 minutes est gratuit et sans engagement.', actif: true },
      { nom: 'Réponse aux appels manqués', texte: 'Chaque appel manqué reçoit une réponse en quelques secondes : besoin noté, rendez-vous proposé.', actif: true },
      { nom: 'Automatisation des tâches', texte: 'Soumissions, factures, relances et rappels faits automatiquement, branchés sur vos outils actuels.', actif: true },
      { nom: 'Outils sur mesure', texte: 'Gestion de projets et de chantiers, tableaux de bord : un outil simple quand Excel ne suffit plus.', actif: true },
      { nom: 'Stony Maint', texte: 'Logiciel de maintenance en français : bons de travail, entretien préventif, pièces, assistant qui répond à partir de vos manuels.', actif: true },
      { nom: 'Chatbot pour votre site', texte: 'Un assistant animé comme celui-ci sur le site du client : il répond aux visiteurs, pose les bonnes questions et classe les demandes reçues.', actif: true }
    ],
    questions: [
      { cle: 'besoin', texte: 'Qu’est-ce que vous aimeriez régler en premier?', actif: true },
      { cle: 'secteur', texte: 'Vous travaillez dans quel secteur?', actif: true },
      { cle: 'employes', texte: 'Combien de personnes travaillent dans l’entreprise?', actif: true },
      { cle: 'heures', texte: 'À peu près combien d’heures par semaine cette tâche vous prend-elle?', actif: true },
      { cle: 'outils', texte: 'Quels outils utilisez-vous aujourd’hui (Excel, papier, logiciel)?', actif: false },
      { cle: 'urgence', texte: 'Vous aimeriez que ce soit réglé quand?', actif: true },
      { cle: 'copie', texte: 'Et moi, vous m’aimez bien? Voulez-vous une copie de moi sur votre site?', actif: true }
    ],
    limites: { parJour: 200, parConversation: 25, conservation: 90 }
  },
  // Complète des réglages partiels avec les valeurs de départ et borne tout.
  // P : autre chatbot bâti sur le même modèle (voir calvoi-defauts.js).
  fusionner(c, P = CHATBOT) {
    const D = P.DEFAUT, x = c && typeof c === 'object' ? c : {};
    const txt = (v, d, n) => (typeof v === 'string' ? v : d).slice(0, n);
    const num = (v, d, min, max) => { const n = Math.round(Number(v)); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
    const l = x.limites || {}, Q = Array.isArray(x.questions) ? x.questions : [];
    return {
      nom: txt(x.nom, D.nom, 40).trim() || D.nom,
      accueil: txt(x.accueil, D.accueil, 400).trim() || D.accueil,
      suggestions: (Array.isArray(x.suggestions) ? x.suggestions : D.suggestions).map(s => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 4),
      invitation: txt(x.invitation, D.invitation, 160).trim(),
      inviter: typeof x.inviter === 'boolean' ? x.inviter : D.inviter,
      grimaces: typeof x.grimaces === 'boolean' ? x.grimaces : D.grimaces,
      fin: txt(x.fin, D.fin, 300).trim() || D.fin,
      mode: x.mode === 'guide' ? 'guide' : 'ia',
      modele: txt(x.modele, D.modele, 100).trim(),
      consignes: txt(x.consignes, '', 4000),
      services: (Array.isArray(x.services) ? x.services : D.services).slice(0, 12).map(s => ({ nom: txt(s && s.nom, '', 80), texte: txt(s && s.texte, '', 500), actif: !s || s.actif !== false })),
      questions: D.questions.map(q => { const p = Q.find(y => y && y.cle === q.cle) || q; return { cle: q.cle, texte: txt(p.texte, q.texte, 200).trim() || q.texte, actif: p.actif !== false }; }),
      limites: {
        parJour: num(l.parJour, D.limites.parJour, 0, 2000),
        parConversation: num(l.parConversation, D.limites.parConversation, 5, 60),
        conservation: num(l.conservation, D.limites.conservation, 7, 90) // la politique de confidentialité annonce 90 jours au plus
      }
    };
  }
};
if (typeof module !== 'undefined') module.exports = CHATBOT;
