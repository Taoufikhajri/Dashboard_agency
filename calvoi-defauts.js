/* =========================================================
   Calvoi : numéro de la démo vocale et chatbot, valeurs de départ.
   Partagé par le serveur (api/chat.js) et le tableau de bord (chatbot.js).
   Taoufik change ces valeurs dans Croissance → Calvoi, pas ici.
   ========================================================= */
const CALVOI = {
  // Réponses possibles : boutons ET classement. LISTES_EN suit le même ordre.
  LISTES: {
    besoin: ['Ne plus manquer d’appels', 'Prendre des rendez-vous', 'Répondre le soir et la fin de semaine', 'Trier les demandes', 'Soulager la réception', 'Autre'],
    secteur: ['Plomberie et chauffage', 'HVAC et toiture', 'Clinique dentaire', 'Paysagement', 'Spa et esthétique', 'Électricité', 'Autre'],
    appels: ['Moins de 20', '20 à 50', '51 à 100', 'Plus de 100'],
    reponse: ['Moi, entre deux clients', 'Un employé', 'La boîte vocale', 'Personne'],
    agenda: ['Google Agenda', 'Outlook', 'Un logiciel de mon métier', 'Papier', 'Aucun'],
    langue: ['Français', 'Anglais', 'Les deux'],
    urgence: ['Le plus vite possible', 'D’ici 3 mois', 'Je m’informe']
  },
  LISTES_EN: {
    besoin: ['Stop missing calls', 'Book appointments', 'Answer evenings and weekends', 'Sort requests', 'Relieve the front desk', 'Other'],
    secteur: ['Plumbing and heating', 'HVAC and roofing', 'Dental clinic', 'Landscaping', 'Spa and beauty', 'Electrical', 'Other'],
    appels: ['Under 20', '20 to 50', '51 to 100', 'Over 100'],
    reponse: ['Me, between customers', 'An employee', 'Voicemail', 'Nobody'],
    agenda: ['Google Calendar', 'Outlook', 'Industry software', 'Paper', 'None'],
    langue: ['French', 'English', 'Both'],
    urgence: ['As soon as possible', 'Within 3 months', 'Just looking']
  },
  LIBELLES: { besoin: 'Besoin', secteur: 'Métier', appels: 'Appels par semaine', reponse: 'Qui répond', agenda: 'Agenda', langue: 'Langue des clients', urgence: 'Échéance', libre1: 'Ta question 1', libre2: 'Ta question 2' },
  LIBRES: [['libre1', 160], ['libre2', 160]], // réponses libres, sans boutons
  DEFAUT: {
    telephone: '+15062345678', // numéro provisoire donné par Taoufik (31 déc. 2026)
    nom: 'Assistant Calvoi',
    accueil: 'Bonjour! Je suis l’assistant virtuel de Calvoi. Vous manquez des appels pendant que vous travaillez?',
    suggestions: ['Oui, trop souvent', 'Je veux une démo', 'Combien ça coûte?', 'Comment ça marche?'],
    invitation: 'Vous manquez des appels? Je peux vous montrer comment Calvoi y répond.',
    inviter: true,
    grimaces: false,
    fin: 'Merci {prenom}! On vous recontacte dans un délai de 24 h ouvrables pour votre démo.',
    mode: 'ia',
    modele: 'gpt-6-astra',
    consignes: '',
    services: [
      { nom: 'Réponse aux appels 24/7', texte: 'Une voix naturelle répond à chaque appel, même le soir et la fin de semaine.', actif: true },
      { nom: 'Prise de rendez-vous', texte: 'Les rendez-vous sont réservés directement dans l’agenda du client.', actif: true },
      { nom: 'Qualification des demandes', texte: 'L’agent note les informations essentielles et trie les demandes.', actif: true },
      { nom: 'Branchement aux outils', texte: 'CRM, Google Agenda, HubSpot et autres. Mise en place en 48 heures, sur le numéro existant.', actif: true },
      { nom: 'Forfaits', texte: 'Starter : 297 $ par mois, 300 minutes. Croissance : 497 $ par mois, 1 000 minutes, avec suivi automatique et intégration CRM. Entreprise : sur mesure. 20 % de moins à l’année.', actif: true }
    ],
    questions: [
      { cle: 'besoin', texte: 'Qu’est-ce que vous aimeriez régler en premier avec vos appels?', actif: true },
      { cle: 'secteur', texte: 'Quel est votre métier?', actif: true },
      { cle: 'appels', texte: 'Combien d’appels recevez-vous à peu près par semaine?', actif: true },
      { cle: 'reponse', texte: 'Qui répond quand vous êtes occupé?', actif: true },
      { cle: 'agenda', texte: 'Où notez-vous vos rendez-vous?', actif: true },
      { cle: 'langue', texte: 'Vos clients appellent en français, en anglais ou les deux?', actif: false },
      { cle: 'urgence', texte: 'Vous aimeriez que ce soit en place quand?', actif: true },
      { cle: 'libre1', texte: 'Écrivez ici votre propre question', actif: false },
      { cle: 'libre2', texte: 'Écrivez ici votre propre question', actif: false }
    ],
    limites: { parJour: 200, parConversation: 25, conservation: 90 },
    en: {
      nom: 'Calvoi Assistant',
      accueil: 'Hi! I’m Calvoi’s virtual assistant. Are you missing calls while you work?',
      suggestions: ['Yes, too often', 'I’d like a demo', 'How much is it?', 'How does it work?'],
      invitation: 'Missing calls? I can show you how Calvoi answers them.',
      fin: 'Thank you {prenom}! We’ll get back to you within one business day about your demo.',
      questions: {
        besoin: 'What would you like to fix first with your calls?', secteur: 'What kind of business do you run?', appels: 'Roughly how many calls do you get per week?',
        reponse: 'Who answers when you’re busy?', agenda: 'Where do you keep your appointments?', langue: 'Do your customers call in French, English or both?',
        urgence: 'When would you like this in place?', libre1: 'Write your own question here', libre2: 'Write your own question here'
      }
    }
  },
  // « 506 234-5678 » → « +15062345678 ». Vide si le numéro est incomplet.
  numero(v) {
    const t = String(v == null ? '' : v).trim(), n = t.replace(/\D/g, '');
    if (n.length === 10) return '+1' + n;
    if (n.length === 11 && n[0] === '1') return '+' + n;
    return t[0] === '+' && n.length >= 8 && n.length <= 15 ? '+' + n : '';
  },
  fusionner(c) {
    const x = c && typeof c === 'object' ? c : {}, D = CALVOI.DEFAUT.en, e = x.en && typeof x.en === 'object' ? x.en : {}, eq = e.questions || {};
    const txt = (v, d, n) => (typeof v === 'string' ? v : d).trim().slice(0, n);
    return {
      ...CALVOI.base.fusionner(x, CALVOI),
      telephone: x.telephone === undefined ? CALVOI.DEFAUT.telephone : CALVOI.numero(x.telephone),
      en: {
        nom: txt(e.nom, D.nom, 40) || D.nom, accueil: txt(e.accueil, D.accueil, 400) || D.accueil,
        suggestions: (Array.isArray(e.suggestions) ? e.suggestions : D.suggestions).map(s => txt(s, '', 60)).filter(Boolean).slice(0, 4),
        invitation: txt(e.invitation, D.invitation, 160), fin: txt(e.fin, D.fin, 300) || D.fin,
        questions: Object.fromEntries(Object.entries(D.questions).map(([k, d]) => [k, txt(eq[k], d, 200) || d]))
      }
    };
  },
  // Les mêmes réglages, avec les textes de la page anglaise.
  anglais(cfg) {
    const { questions, ...textes } = cfg.en;
    return { ...cfg, ...textes, questions: cfg.questions.map(q => ({ ...q, texte: questions[q.cle] })) };
  }
};
CALVOI.base = typeof module !== 'undefined' ? require('./chatbot-defauts.js') : CHATBOT;
if (typeof module !== 'undefined') module.exports = CALVOI;
