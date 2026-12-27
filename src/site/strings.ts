// Every word on the website, in its three languages. Same keys, same order.
// The Arabic is standard Arabic; the example questions are Derja.

export const langs = ['en', 'fr', 'ar'] as const;
export type Lang = (typeof langs)[number];
export const langNames: Record<Lang, string> = { en: 'English', fr: 'Français', ar: 'العربية' };

export const toolIds = ['trains', 'weather', 'rates'] as const;
export type ToolId = (typeof toolIds)[number];
export const toolNames: Record<ToolId, string> = { rates: 'tunisia_exchange_rate', weather: 'tunisia_weather', trains: 'tunisia_trains' };

interface Tool {
  name: string;
  /** One line for the home page. */
  short: string;
  /** How fresh the data is, in a word or two. */
  status: string;
  covers: string;
  about: string;
  source: string;
  kind: string;
  limits: string[];
  /** What each input means, in the order of the schema. */
  inputs: [name: string, meaning: string][];
  asks: string[];
}

export interface Strings {
  title: string;
  description: string;
  skip: string;
  menu: string;
  theme: string;
  nav: { setup: string; demo: string; tools: string; docs: string };
  /** The end of the headline is in the accent colour. */
  h1: [start: string, accent: string];
  intro: string;
  facts: string[];
  metrics: { lookups: string; stations: string; currencies: string };
  setup: {
    pick: string; change: string; coding: string; chat: string; copy: string; copyPrompt: string; copied: string; paste: string; selected: string; select: string;
    guide: string; tested: string; untested: string; prompt: string; hand: string; address: string; ask: string; question: string;
    steps: Record<'claude' | 'chatgpt' | 'command' | 'vscode' | 'cursor' | 'other', string>;
    other: string;
  };
  demo: {
    title: string; intro: string; edit: string; amount: string; currency: string; toTnd: string; fromTnd: string; direction: string; place: string; from: string; to: string; date: string;
    /** The question in the speech bubble. {name} is the value of that field. */
    asks: { rates: string; ratesBack: string; weather: string; trains: string };
    check: string; checking: string; saved: string; live: string; failed: string; answered: string; rateNote: string; weatherNote: string; trainNote: string;
    rate: string; now: string; wind: string; rain: string; noTrain: string; nextTrain: string; more: string; nextDay: string; departs: string; arrives: string; duration: string; train: string;
  };
  tools: { title: string; intro: string; list: Record<ToolId, Tool> };
  derja: { title: string; intro: string; forms: Record<'arabizi' | 'derja' | 'msa' | 'fr' | 'en', string>; trap: string; traps: [id: string, why: string][]; status: string; link: string };
  faq: { title: string; list: [question: string, answer: string][] };
  docs: {
    title: string; start: string; onPage: string; intro: string; check: string; checkText: string; trouble: string; troubleText: string; own: string; ownText: string; learn: string; learnText: string; repo: string; guide: string;
    asks: string; inputs: string; input: string; meaning: string; needed: string; optional: string; required: string; example: string; exampleText: string; source: string; limits: string; setup: string;
  };
  footer: { independent: string; project: string; use: string; data: string; code: string; issues: string; questions: string; guide: string; licence: string; made: string; unofficial: string; home: string };
  missing: { title: string; text: string };
  sky: Record<string, string>;
}

export const strings: Record<Lang, Strings> = {
  en: {
    title: 'TunisiaData: everyday Tunisia for your AI',
    description: 'Dinar rates, weather and train times for any AI assistant that speaks MCP. Ask in Derja, Arabic, French or English. Free, with no account.',
    skip: 'Skip to content',
    menu: 'Menu',
    theme: 'Switch between light and dark',
    nav: { setup: 'Install', demo: 'Demo', tools: 'Lookups', docs: 'Docs' },
    h1: ['Everyday Tunisia for your AI.', 'Ask in Derja.'],
    intro: 'Dinar rates, weather and trains, in Derja, Arabic, French or English. Every answer names its source and its limits.',
    facts: ['Read-only', 'No account or key', 'Free', 'MIT, open source'],
    metrics: { lookups: 'lookups ready to use', stations: 'train stations', currencies: 'currencies' },
    setup: {
      pick: 'Choose your app', change: 'Change', coding: 'Coding agents', chat: 'Chat apps', copy: 'Copy', copyPrompt: 'Copy prompt', copied: 'Copied', paste: 'Now paste it into your agent.', selected: 'Selected', select: 'Now copy it with your device.',
      guide: 'Official guide', tested: 'Connection tested', untested: 'Not tested yet', prompt: 'Install prompt', hand: 'Set it up by hand', address: 'Server address', ask: 'Once connected, ask:', question: '9addech el euro lyoum?',
      steps: {
        claude: 'In Claude, open Connectors, choose Add custom connector and paste this address.',
        chatgpt: 'In ChatGPT on the web, open Plugins, choose Add custom MCP server and paste this address. Your workspace must allow it.',
        command: 'Run this in your terminal.',
        vscode: 'Open the Command Palette, choose MCP: Add Server, then HTTP, and paste this address.',
        cursor: 'Add this to ~/.cursor/mcp.json. If you already have servers there, add only the inner entry.',
        other: 'Add this address as a remote MCP server. It uses Streamable HTTP and needs no key.',
      },
      other: 'Another app',
    },
    demo: {
      title: 'Tunisian questions, answered', intro: 'Start with a recorded example, or check the source now. You can change the question and spell towns your way: Sfax, صفاقس or sfa9es.', edit: 'Change the question',
      amount: 'Amount', currency: 'Currency', direction: 'Convert', toTnd: 'into dinars', fromTnd: 'from dinars', place: 'Town', from: 'From', to: 'To', date: 'Date',
      asks: { rates: 'How much is {amount} {currency} in dinars?', ratesBack: 'How much is {amount} dinars in {currency}?', weather: 'What’s the weather in {place}?', trains: 'Which trains go from {from} to {to} on {date}?' },
      check: 'Check now', checking: 'Checking…', saved: 'Recorded example', live: 'Checked just now', failed: 'Could not check right now.', answered: 'The server answered:',
      rateNote: 'Reference rate between banks. A bank or exchange office gives you its own rate.',
      weatherNote: 'A forecast from weather models, not an official warning.',
      trainNote: 'Printed winter timetable, without delays. Check with the station before an important trip.',
      rate: 'Rate', now: 'Now', wind: 'wind', rain: 'rain', noTrain: 'No direct train left on this day.', nextTrain: 'Next one:', more: 'more later that day', nextDay: 'next day', departs: 'Departs', arrives: 'Arrives', duration: 'Time', train: 'Train',
    },
    tools: {
      title: 'What your AI can look up', intro: 'Three lookups for now. Each one says where its facts come from and what it can’t tell you.',
      list: {
        rates: {
          name: 'Dinar rates', short: 'Between the dinar and 20 currencies, today or on a past day.',
          status: 'published', covers: 'Working days, since 2004',
          about: 'Converts between the Tunisian dinar and a foreign currency, at the reference rate of the Central Bank of Tunisia. Rates go back to 23 December 2004, or later for some currencies.',
          source: 'Banque Centrale de Tunisie, through Frankfurter', kind: 'Published on working days',
          limits: ['It is a reference rate between banks. Banks and exchange offices set their own, and may add fees.', 'When no rate was published that day, you get the last one before it, with its date.'],
          inputs: [['currency', 'The foreign currency, such as EUR or USD'], ['amount', 'How much to convert. 1 if left out'], ['direction', 'to_tnd: the amount is foreign money. from_tnd: the amount is in dinars'], ['date', 'A past day. The latest rate if left out']],
          asks: ['3andi 250 dollar, 9addech ya3mlou bel dinar?', 'What was the euro worth on 14 January 2011?'],
        },
        weather: {
          name: 'Weather', short: 'Now and up to 7 days ahead, for any town in Tunisia.',
          status: 'forecast', covers: 'All of Tunisia, 7 days',
          about: 'Gives the current weather and a forecast for a town in Tunisia: temperature, rain and wind. It knows the usual spellings of 31 towns and searches for the others.',
          source: 'Open-Meteo.com', kind: 'Forecast, updated through the day',
          limits: ['The figures come from weather models, the current weather included. For official warnings, see meteo.tn.', 'Only towns in Tunisia.'],
          inputs: [['place', 'A town, in Latin letters, Arabic or Arabizi'], ['days', 'How many days, from 1 to 7, starting today. 3 if left out']],
          asks: ['nhez m3aya s7aba ghodwa fi beja?', 'Is it windy today in Kélibia?'],
        },
        trains: {
          name: 'Trains', short: 'Direct SNCFT trains: main lines, Tunis suburbs and the Sahel metro.',
          status: 'timetable', covers: 'Until 30 June 2027',
          about: 'Finds the next direct trains between two stations. It knows weekday, weekend and public holiday services.',
          source: 'SNCFT timetables, transcribed by Thniya', kind: 'Printed timetable, valid until 30 June 2027',
          limits: ['No delays, cancellations or fares.', 'Direct trains only: it does not plan a change.', 'No Tunis light metro, TGM, buses or louages.', 'There is no Ramadan timetable. On those dates the answer warns you.'],
          inputs: [['from', 'Departure town or station'], ['to', 'Arrival town or station'], ['date', 'Day of travel. Today if left out'], ['after', 'Earliest departure, as HH:MM'], ['limit', 'How many trains, from 1 to 20. 5 if left out']],
          asks: ['famma train men tounes l sfa9es lyoum ba3d el khamsa mta3 la3chiya?', 'Are there trains on Sunday from Tunis to Bizerte?'],
        },
      },
    },
    derja: {
      title: 'Does AI understand Derja?', intro: 'We are testing it. The same 32 questions are asked in five forms, so any difference in the score comes from the language.',
      forms: { arabizi: 'Derja, Arabizi', derja: 'Derja, Arabic letters', msa: 'Standard Arabic', fr: 'French', en: 'English' },
      trap: 'In Derja, سحابة is an umbrella. In standard Arabic, it is a cloud.',
      traps: [['rate-melyoun', '“Melyoun” counts millimes. It means 1,000 dinars, not a million.'], ['none-louage-price', 'No lookup covers louage prices. The right move is to say so, and call nothing.']],
      status: 'The questions are ready. No AI model has been scored yet.', link: 'See all 32 questions',
    },
    faq: {
      title: 'Questions',
      list: [
        ['Is it free?', 'Yes. There is no account and no key. Your AI app may have its own price.'],
        ['Are the train times live?', 'No. They come from the printed timetable. SNCFT’s delays are not included.'],
        ['Why does my bank give me another rate?', 'This is the reference rate between banks. A bank or exchange office sets its own rate and may add a fee.'],
        ['What about the metro, TGM, buses and louages?', 'Not yet. We only add data we can name a source for.'],
        ['What do you see of my conversation?', 'Only what your AI sends to a lookup, such as a town or an amount. We keep no database of it. Our host, Cloudflare, keeps technical logs for a short time.'],
        ['Is this an official service?', 'No. It is an independent open-source project, not linked to the government, the central bank or SNCFT.'],
      ],
    },
    docs: {
      start: 'Get started', onPage: 'On this page',
      title: 'Set up TunisiaData', intro: 'You need an AI app that accepts remote MCP servers. MCP is the standard that lets AI apps use outside tools.',
      check: 'Check that it works', checkText: 'Start a new chat and ask this. The answer should name the Central Bank of Tunisia.',
      trouble: 'If it fails', troubleText: 'Start a new chat first, because most apps load tools only then. If a source is down, the answer says so. Adding the server a second time will not help.',
      own: 'Run it on your computer', ownText: 'You can also run the whole server yourself. The steps are on GitHub.', learn: 'See how it works', learnText: 'New to MCP? The guide follows one question through the code, with exercises.', repo: 'Open the repository', guide: 'Read the guide',
      asks: 'You can ask', inputs: 'Inputs', input: 'Input', meaning: 'Meaning', needed: 'Needed?', optional: 'optional', required: 'required', example: 'Example', exampleText: 'A real call and its answer, saved on 27 December 2026.', source: 'Source', limits: 'Limits', setup: 'Install',
    },
    footer: { independent: 'Independent project. Questions go to the data providers, so leave out private details.', project: 'Project', use: 'Use', data: 'Data', code: 'Source on GitHub', issues: 'Issues', questions: 'Test questions', guide: 'How it works', licence: 'MIT licence. The train data is ODbL.', made: 'Made for Tunisia', unofficial: 'Not affiliated with the Tunisian government.', home: 'Home' },
    missing: { title: 'This page doesn’t exist', text: 'The address may be mistyped, or the page has moved.' },
    sky: {},
  },

  fr: {
    title: 'TunisiaData : la Tunisie au quotidien pour votre IA',
    description: 'Cours du dinar, météo et horaires des trains pour tout assistant IA compatible MCP. Demandez en derja, en arabe, en français ou en anglais. Gratuit et sans compte.',
    skip: 'Aller au contenu',
    menu: 'Menu',
    theme: 'Passer du clair au sombre',
    nav: { setup: 'Installer', demo: 'Démo', tools: 'Recherches', docs: 'Docs' },
    h1: ['La Tunisie au quotidien pour votre IA.', 'Demandez en derja.'],
    intro: 'Cours du dinar, météo et trains, en derja, en arabe, en français ou en anglais. Chaque réponse cite sa source et ses limites.',
    facts: ['Lecture seule', 'Sans compte ni clé', 'Gratuit', 'MIT, code ouvert'],
    metrics: { lookups: 'recherches disponibles', stations: 'gares', currencies: 'devises' },
    setup: {
      pick: 'Choisissez votre application', change: 'Changer', coding: 'Agents de code', chat: 'Applications de chat', copy: 'Copier', copyPrompt: 'Copier le prompt', copied: 'Copié', paste: 'Collez-le maintenant dans votre agent.', selected: 'Sélectionné', select: 'Copiez maintenant avec votre appareil.',
      guide: 'Guide officiel', tested: 'Connexion testée', untested: 'Pas encore testé', prompt: 'Prompt d’installation', hand: 'Installer à la main', address: 'Adresse du serveur', ask: 'Une fois connecté, demandez :', question: 'L’euro est à combien aujourd’hui ?',
      steps: {
        claude: 'Dans Claude, ouvrez les connecteurs, choisissez d’ajouter un connecteur personnalisé et collez cette adresse.',
        chatgpt: 'Dans ChatGPT sur le web, ouvrez les plugins, choisissez d’ajouter un serveur MCP personnalisé et collez cette adresse. Votre espace de travail doit l’autoriser.',
        command: 'Lancez cette commande dans votre terminal.',
        vscode: 'Ouvrez la palette de commandes, choisissez MCP: Add Server, puis HTTP, et collez cette adresse.',
        cursor: 'Ajoutez ceci à ~/.cursor/mcp.json. Si vous y avez déjà des serveurs, ajoutez seulement l’entrée intérieure.',
        other: 'Ajoutez cette adresse comme serveur MCP distant. Il utilise Streamable HTTP et ne demande aucune clé.',
      },
      other: 'Une autre application',
    },
    demo: {
      title: 'Des questions tunisiennes, des réponses', intro: 'Partez d’un exemple enregistré, ou vérifiez la source maintenant. Vous pouvez changer la question et écrire les villes à votre façon : Sfax, صفاقس ou sfa9es.', edit: 'Changer la question',
      amount: 'Montant', currency: 'Devise', direction: 'Convertir', toTnd: 'en dinars', fromTnd: 'depuis des dinars', place: 'Ville', from: 'De', to: 'À', date: 'Date',
      asks: { rates: '{amount} {currency}, ça fait combien en dinars ?', ratesBack: '{amount} dinars, ça fait combien en {currency} ?', weather: 'Quel temps fait-il à {place} ?', trains: 'Quels trains vont de {from} à {to} le {date} ?' },
      check: 'Vérifier', checking: 'Vérification…', saved: 'Exemple enregistré', live: 'Vérifié à l’instant', failed: 'Vérification impossible pour le moment.', answered: 'Le serveur a répondu :',
      rateNote: 'Cours de référence entre banques. Une banque ou un bureau de change applique son propre cours.',
      weatherNote: 'Prévision issue de modèles météo, pas une alerte officielle.',
      trainNote: 'Horaires d’hiver imprimés, sans les retards. Vérifiez à la gare avant un trajet important.',
      rate: 'Cours', now: 'Maintenant', wind: 'vent', rain: 'pluie', noTrain: 'Plus de train direct ce jour-là.', nextTrain: 'Le prochain :', more: 'autres plus tard ce jour-là', nextDay: 'le lendemain', departs: 'Départ', arrives: 'Arrivée', duration: 'Durée', train: 'Train',
    },
    tools: {
      title: 'Ce que votre IA peut chercher', intro: 'Trois recherches pour l’instant. Chacune dit d’où viennent ses informations et ce qu’elle ne sait pas.',
      list: {
        rates: {
          name: 'Cours du dinar', short: 'Entre le dinar et 20 devises, aujourd’hui ou à une date passée.',
          status: 'publié', covers: 'Jours ouvrés, depuis 2004',
          about: 'Convertit entre le dinar tunisien et une devise, au cours de référence de la Banque Centrale de Tunisie. Les cours remontent au 23 décembre 2004, ou plus tard pour certaines devises.',
          source: 'Banque Centrale de Tunisie, via Frankfurter', kind: 'Publié les jours ouvrés',
          limits: ['C’est un cours de référence entre banques. Les banques et bureaux de change fixent le leur, parfois avec des frais.', 'Si aucun cours n’a été publié ce jour-là, vous recevez le précédent, avec sa date.'],
          inputs: [['currency', 'La devise étrangère, comme EUR ou USD'], ['amount', 'Le montant à convertir. 1 par défaut'], ['direction', 'to_tnd : le montant est en devise. from_tnd : le montant est en dinars'], ['date', 'Un jour passé. Le dernier cours par défaut']],
          asks: ['J’ai 250 dollars, ça fait combien en dinars ?', '9addech kan el euro nhar 14 janvier 2011?'],
        },
        weather: {
          name: 'Météo', short: 'Maintenant et jusqu’à 7 jours, pour toute ville de Tunisie.',
          status: 'prévision', covers: 'Toute la Tunisie, 7 jours',
          about: 'Donne le temps actuel et les prévisions pour une ville de Tunisie : température, pluie et vent. Il connaît les orthographes courantes de 31 villes et cherche les autres.',
          source: 'Open-Meteo.com', kind: 'Prévision, mise à jour dans la journée',
          limits: ['Les chiffres viennent de modèles météo, y compris le temps actuel. Pour les alertes officielles, voir meteo.tn.', 'Uniquement les villes de Tunisie.'],
          inputs: [['place', 'Une ville, en lettres latines, en arabe ou en arabizi'], ['days', 'Le nombre de jours, de 1 à 7, à partir d’aujourd’hui. 3 par défaut']],
          asks: ['Je prends un parapluie demain à Béja ?', 'famma ri7 lyoum fi 9libya?'],
        },
        trains: {
          name: 'Trains', short: 'Trains SNCFT directs : grandes lignes, banlieue de Tunis et métro du Sahel.',
          status: 'horaires', covers: 'Jusqu’au 30 juin 2027',
          about: 'Trouve les prochains trains directs entre deux gares. Il connaît les services de semaine, de week-end et de jour férié.',
          source: 'Horaires SNCFT, transcrits par Thniya', kind: 'Horaires imprimés, valables jusqu’au 30 juin 2027',
          limits: ['Ni retards, ni suppressions, ni tarifs.', 'Trains directs seulement : il ne calcule pas de correspondance.', 'Ni métro léger de Tunis, ni TGM, ni bus, ni louages.', 'Il n’y a pas d’horaires de Ramadan. À ces dates, la réponse vous prévient.'],
          inputs: [['from', 'Ville ou gare de départ'], ['to', 'Ville ou gare d’arrivée'], ['date', 'Jour du trajet. Aujourd’hui par défaut'], ['after', 'Départ au plus tôt, au format HH:MM'], ['limit', 'Le nombre de trains, de 1 à 20. 5 par défaut']],
          asks: ['Il y a un train de Tunis à Sfax aujourd’hui après 17 h ?', 'nhar la7ad famma trainet men tounes l benzart?'],
        },
      },
    },
    derja: {
      title: 'L’IA comprend-elle la derja ?', intro: 'Nous la testons. Les mêmes 32 questions sont posées sous cinq formes : toute différence de score vient donc de la langue.',
      forms: { arabizi: 'Derja, arabizi', derja: 'Derja, lettres arabes', msa: 'Arabe standard', fr: 'Français', en: 'Anglais' },
      trap: 'En derja, سحابة est un parapluie. En arabe standard, c’est un nuage.',
      traps: [['rate-melyoun', '« Melyoun » compte en millimes. C’est 1 000 dinars, pas un million.'], ['none-louage-price', 'Aucune recherche ne couvre le prix des louages. Il faut le dire, et ne rien appeler.']],
      status: 'Les questions sont prêtes. Aucun modèle d’IA n’a encore été noté.', link: 'Voir les 32 questions',
    },
    faq: {
      title: 'Questions',
      list: [
        ['Est-ce gratuit ?', 'Oui. Il n’y a ni compte ni clé. Votre application IA peut avoir son propre prix.'],
        ['Les horaires des trains sont-ils en temps réel ?', 'Non. Ils viennent des horaires imprimés. Les retards de la SNCFT n’y sont pas.'],
        ['Pourquoi ma banque donne-t-elle un autre cours ?', 'Il s’agit du cours de référence entre banques. Une banque ou un bureau de change fixe le sien et peut ajouter des frais.'],
        ['Et le métro, le TGM, les bus et les louages ?', 'Pas encore. Nous n’ajoutons que des données dont nous pouvons citer la source.'],
        ['Que voyez-vous de ma conversation ?', 'Seulement ce que votre IA envoie à une recherche, comme une ville ou un montant. Nous n’en gardons aucune base de données. Notre hébergeur, Cloudflare, garde des journaux techniques pendant une courte durée.'],
        ['Est-ce un service officiel ?', 'Non. C’est un projet indépendant à code ouvert, sans lien avec l’État, la banque centrale ou la SNCFT.'],
      ],
    },
    docs: {
      start: 'Commencer', onPage: 'Sur cette page',
      title: 'Installer TunisiaData', intro: 'Il vous faut une application IA qui accepte les serveurs MCP distants. MCP est le standard qui permet aux applications IA d’utiliser des outils extérieurs.',
      check: 'Vérifier que ça marche', checkText: 'Ouvrez une nouvelle discussion et posez cette question. La réponse doit citer la Banque Centrale de Tunisie.',
      trouble: 'Si ça ne marche pas', troubleText: 'Ouvrez d’abord une nouvelle discussion, car la plupart des applications chargent les outils à ce moment-là. Si une source est en panne, la réponse le dit. Ajouter le serveur une deuxième fois n’aide pas.',
      own: 'Le lancer sur votre ordinateur', ownText: 'Vous pouvez aussi faire tourner tout le serveur vous-même. Les étapes sont sur GitHub.', learn: 'Voir comment ça marche', learnText: 'Vous découvrez MCP ? Le guide, en anglais, suit une question à travers le code, avec des exercices.', repo: 'Ouvrir le dépôt', guide: 'Lire le guide',
      asks: 'Vous pouvez demander', inputs: 'Paramètres', input: 'Paramètre', meaning: 'Signification', needed: 'Requis ?', optional: 'facultatif', required: 'requis', example: 'Exemple', exampleText: 'Un appel réel et sa réponse, enregistrés le 27 décembre 2026.', source: 'Source', limits: 'Limites', setup: 'Installer',
    },
    footer: { independent: 'Projet indépendant. Les questions partent vers les fournisseurs de données : n’y mettez rien de privé.', project: 'Projet', use: 'Utiliser', data: 'Données', code: 'Code sur GitHub', issues: 'Problèmes', questions: 'Questions de test', guide: 'Comment ça marche', licence: 'Licence MIT. Les données des trains sont sous ODbL.', made: 'Fait pour la Tunisie', unofficial: 'Sans lien avec l’État tunisien.', home: 'Accueil' },
    missing: { title: 'Cette page n’existe pas', text: 'L’adresse est peut-être mal écrite, ou la page a changé de place.' },
    sky: {
      'clear sky': 'ciel dégagé', 'mainly clear': 'plutôt dégagé', 'partly cloudy': 'partiellement nuageux', overcast: 'couvert', fog: 'brouillard', 'freezing fog': 'brouillard givrant',
      'light drizzle': 'bruine légère', drizzle: 'bruine', 'heavy drizzle': 'forte bruine', 'light freezing drizzle': 'légère bruine verglaçante', 'freezing drizzle': 'bruine verglaçante',
      'light rain': 'pluie légère', rain: 'pluie', 'heavy rain': 'forte pluie', 'light freezing rain': 'légère pluie verglaçante', 'freezing rain': 'pluie verglaçante',
      'light snow': 'neige légère', snow: 'neige', 'heavy snow': 'forte neige', 'snow grains': 'neige en grains', 'light showers': 'averses légères', showers: 'averses', 'violent showers': 'violentes averses',
      'light snow showers': 'légères averses de neige', 'snow showers': 'averses de neige', thunderstorm: 'orage', 'thunderstorm with hail': 'orage avec grêle', 'thunderstorm with heavy hail': 'orage avec forte grêle',
    },
  },

  ar: {
    title: 'TunisiaData: الحياة اليومية في تونس لمساعدك الذكي',
    description: 'أسعار الدينار والطقس ومواعيد القطارات لكل مساعد ذكي يدعم MCP. اسأل بالدارجة أو العربية أو الفرنسية أو الإنجليزية. مجاني ودون حساب.',
    skip: 'انتقل إلى المحتوى',
    menu: 'القائمة',
    theme: 'التبديل بين الفاتح والداكن',
    nav: { setup: 'التركيب', demo: 'تجربة', tools: 'الخدمات', docs: 'الدليل' },
    h1: ['الحياة اليومية في تونس لمساعدك الذكي.', 'اسأله بالدارجة.'],
    intro: 'أسعار الدينار والطقس والقطارات، بالدارجة أو العربية أو الفرنسية أو الإنجليزية. كل إجابة تذكر مصدرها وحدودها.',
    facts: ['للقراءة فقط', 'دون حساب أو مفتاح', 'مجاني', 'MIT، مفتوح المصدر'],
    metrics: { lookups: 'خدمات جاهزة', stations: 'محطة قطار', currencies: 'عملة' },
    setup: {
      pick: 'اختر تطبيقك', change: 'تغيير', coding: 'مساعدو البرمجة', chat: 'تطبيقات المحادثة', copy: 'نسخ', copyPrompt: 'نسخ النص', copied: 'تم النسخ', paste: 'ألصقه الآن في مساعدك.', selected: 'تم التحديد', select: 'انسخه الآن من جهازك.',
      guide: 'الدليل الرسمي', tested: 'تم اختبار الاتصال', untested: 'لم يُختبر بعد', prompt: 'نص التركيب', hand: 'التركيب يدويًا', address: 'عنوان الخادم', ask: 'بعد الاتصال، اسأل:', question: 'قداش اليورو اليوم؟',
      steps: {
        claude: 'في Claude، افتح الموصلات (Connectors)، واختر إضافة موصل مخصص، ثم ألصق هذا العنوان.',
        chatgpt: 'في ChatGPT على الويب، افتح الإضافات (Plugins)، واختر إضافة خادم MCP مخصص، ثم ألصق هذا العنوان. يجب أن تسمح مساحة عملك بذلك.',
        command: 'نفّذ هذا الأمر في الطرفية.',
        vscode: 'افتح لوحة الأوامر، واختر MCP: Add Server ثم HTTP، ثم ألصق هذا العنوان.',
        cursor: 'أضف هذا إلى ‎~/.cursor/mcp.json. إن كانت لديك خوادم أخرى فيه، فأضف المدخل الداخلي فقط.',
        other: 'أضف هذا العنوان كخادم MCP بعيد. يستعمل Streamable HTTP ولا يحتاج إلى مفتاح.',
      },
      other: 'تطبيق آخر',
    },
    demo: {
      title: 'أسئلة تونسية وإجاباتها', intro: 'ابدأ بمثال محفوظ، أو تحقق من المصدر الآن. يمكنك تغيير السؤال وكتابة المدن كما تشاء: صفاقس أو Sfax أو sfa9es.', edit: 'غيّر السؤال',
      amount: 'المبلغ', currency: 'العملة', direction: 'التحويل', toTnd: 'إلى الدينار', fromTnd: 'من الدينار', place: 'المدينة', from: 'من', to: 'إلى', date: 'التاريخ',
      asks: { rates: 'كم يساوي {amount} {currency} بالدينار؟', ratesBack: 'كم يساوي {amount} دينار بعملة {currency}؟', weather: 'كيف الطقس في {place}؟', trains: 'ما القطارات من {from} إلى {to} يوم {date}؟' },
      check: 'تحقق الآن', checking: 'جارٍ التحقق…', saved: 'مثال محفوظ', live: 'تم التحقق الآن', failed: 'تعذر التحقق حاليًا.', answered: 'أجاب الخادم:',
      rateNote: 'سعر مرجعي بين البنوك. لكل بنك أو مكتب صرف سعره الخاص.',
      weatherNote: 'توقعات من نماذج جوية، وليست تحذيرًا رسميًا.',
      trainNote: 'جدول الشتاء المطبوع، دون التأخيرات. تأكد من المحطة قبل رحلة مهمة.',
      rate: 'السعر', now: 'الآن', wind: 'الرياح', rain: 'المطر', noTrain: 'لم يبق قطار مباشر في هذا اليوم.', nextTrain: 'القطار التالي:', more: 'قطارات أخرى لاحقًا في اليوم نفسه', nextDay: 'اليوم التالي', departs: 'الانطلاق', arrives: 'الوصول', duration: 'المدة', train: 'القطار',
    },
    tools: {
      title: 'ما يمكن لمساعدك أن يبحث عنه', intro: 'ثلاث خدمات حاليًا. تذكر كل واحدة مصدر معلوماتها وما لا تعرفه.',
      list: {
        rates: {
          name: 'أسعار الدينار', short: 'بين الدينار و20 عملة، اليوم أو في يوم سابق.',
          status: 'منشور', covers: 'أيام العمل، منذ 2004',
          about: 'تحوّل بين الدينار التونسي وعملة أجنبية بالسعر المرجعي للبنك المركزي التونسي. تعود الأسعار إلى 23 ديسمبر 2004، أو إلى تاريخ لاحق لبعض العملات.',
          source: 'البنك المركزي التونسي، عبر Frankfurter', kind: 'تُنشر في أيام العمل',
          limits: ['هذا سعر مرجعي بين البنوك. تحدد البنوك ومكاتب الصرف أسعارها، وقد تضيف رسومًا.', 'إن لم يُنشر سعر في ذلك اليوم، تحصل على آخر سعر قبله مع تاريخه.'],
          inputs: [['currency', 'العملة الأجنبية، مثل EUR أو USD'], ['amount', 'المبلغ المراد تحويله. 1 إن لم يُذكر'], ['direction', '‏to_tnd: المبلغ بالعملة الأجنبية. from_tnd: المبلغ بالدينار'], ['date', 'يوم سابق. آخر سعر إن لم يُذكر']],
          asks: ['عندي 250 دولار، قداش يعملو بالدينار؟', 'كم كان سعر اليورو يوم 14 يناير 2011؟'],
        },
        weather: {
          name: 'الطقس', short: 'الآن وحتى 7 أيام، لأي مدينة في تونس.',
          status: 'توقعات', covers: 'كل تونس، 7 أيام',
          about: 'تعطي الطقس الحالي والتوقعات لمدينة في تونس: الحرارة والمطر والرياح. تعرف الكتابات الشائعة لـ31 مدينة وتبحث عن غيرها.',
          source: 'Open-Meteo.com', kind: 'توقعات تُحدَّث خلال اليوم',
          limits: ['الأرقام من نماذج جوية، بما فيها الطقس الحالي. للتحذيرات الرسمية، انظر meteo.tn.', 'مدن تونس فقط.'],
          inputs: [['place', 'مدينة، بحروف لاتينية أو عربية أو بالعربيزي'], ['days', 'عدد الأيام من 1 إلى 7، بدءًا من اليوم. 3 إن لم يُذكر']],
          asks: ['نهز معايا سحابة غدوة في باجة؟', 'هل توجد رياح اليوم في قليبية؟'],
        },
        trains: {
          name: 'القطارات', short: 'قطارات الشركة الوطنية المباشرة: الخطوط الكبرى وضواحي تونس ومترو الساحل.',
          status: 'جدول', covers: 'حتى 30 جوان 2027',
          about: 'تجد القطارات المباشرة القادمة بين محطتين. تعرف مواعيد أيام الأسبوع ونهايته والعطل الرسمية.',
          source: 'جداول SNCFT، نقلها مشروع Thniya', kind: 'جدول مطبوع، صالح حتى 30 جوان 2027',
          limits: ['دون تأخيرات أو إلغاءات أو أسعار تذاكر.', 'القطارات المباشرة فقط، دون تغيير القطار.', 'لا تشمل مترو تونس الخفيف وTGM والحافلات واللواج.', 'لا يوجد جدول لرمضان. تنبهك الإجابة في تلك التواريخ.'],
          inputs: [['from', 'مدينة أو محطة الانطلاق'], ['to', 'مدينة أو محطة الوصول'], ['date', 'يوم السفر. اليوم إن لم يُذكر'], ['after', 'أبكر وقت للانطلاق، بصيغة HH:MM'], ['limit', 'عدد القطارات من 1 إلى 20. 5 إن لم يُذكر']],
          asks: ['فما تران من تونس لصفاقس اليوم بعد الخمسة متاع العشية؟', 'هل توجد قطارات يوم الأحد من تونس العاصمة إلى بنزرت؟'],
        },
      },
    },
    derja: {
      title: 'هل يفهم الذكاء الاصطناعي الدارجة؟', intro: 'نحن نختبره. تُطرح الأسئلة نفسها، وعددها 32، بخمس صيغ، فيكون كل فرق في النتيجة سببه اللغة.',
      forms: { arabizi: 'الدارجة بالعربيزي', derja: 'الدارجة بحروف عربية', msa: 'العربية الفصحى', fr: 'الفرنسية', en: 'الإنجليزية' },
      trap: 'السحابة في الدارجة هي المظلة، وفي الفصحى هي الغيمة.',
      traps: [['rate-melyoun', '«المليون» هنا بالمليمات، أي 1000 دينار وليس مليون دينار.'], ['none-louage-price', 'لا توجد خدمة تعرف أسعار اللواج. الصواب أن يقول ذلك ولا يستدعي شيئًا.']],
      status: 'الأسئلة جاهزة. لم يُقيَّم أي نموذج بعد.', link: 'شاهد الأسئلة كلها',
    },
    faq: {
      title: 'أسئلة',
      list: [
        ['هل هو مجاني؟', 'نعم. لا حساب ولا مفتاح. قد يكون لتطبيقك الذكي سعره الخاص.'],
        ['هل مواعيد القطارات مباشرة؟', 'لا. هي من الجدول المطبوع، ولا تشمل التأخيرات.'],
        ['لماذا يعطيني البنك سعرًا آخر؟', 'هذا هو السعر المرجعي بين البنوك. يحدد كل بنك أو مكتب صرف سعره وقد يضيف رسومًا.'],
        ['وماذا عن المترو وTGM والحافلات واللواج؟', 'ليس بعد. لا نضيف إلا بيانات نستطيع ذكر مصدرها.'],
        ['ماذا ترون من محادثتي؟', 'فقط ما يرسله مساعدك إلى الخدمة، مثل مدينة أو مبلغ. لا نحتفظ به في قاعدة بيانات. يحتفظ مستضيفنا Cloudflare بسجلات تقنية لمدة قصيرة.'],
        ['هل هذه خدمة رسمية؟', 'لا. هذا مشروع مستقل مفتوح المصدر، لا صلة له بالدولة أو البنك المركزي أو SNCFT.'],
      ],
    },
    docs: {
      start: 'البداية', onPage: 'في هذه الصفحة',
      title: 'تركيب TunisiaData', intro: 'تحتاج إلى تطبيق ذكي يقبل خوادم MCP البعيدة. وMCP هو المعيار الذي يتيح للتطبيقات الذكية استعمال أدوات خارجية.',
      check: 'تأكد من أنه يعمل', checkText: 'ابدأ محادثة جديدة واطرح هذا السؤال. يجب أن تذكر الإجابة البنك المركزي التونسي.',
      trouble: 'إن لم يعمل', troubleText: 'ابدأ محادثة جديدة أولًا، لأن معظم التطبيقات تحمّل الأدوات عندها. إن تعطل مصدر، فستقول الإجابة ذلك. إضافة الخادم مرة ثانية لن تفيد.',
      own: 'شغّله على حاسوبك', ownText: 'يمكنك أيضًا تشغيل الخادم كله بنفسك. الخطوات على GitHub.', learn: 'اعرف كيف يعمل', learnText: 'هل MCP جديد عليك؟ يتتبع الدليل، بالإنجليزية، سؤالًا واحدًا عبر الشيفرة مع تمارين.', repo: 'افتح المستودع', guide: 'اقرأ الدليل',
      asks: 'يمكنك أن تسأل', inputs: 'المدخلات', input: 'المدخل', meaning: 'المعنى', needed: 'مطلوب؟', optional: 'اختياري', required: 'مطلوب', example: 'مثال', exampleText: 'استدعاء حقيقي وإجابته، حُفظا يوم 27 ديسمبر 2026.', source: 'المصدر', limits: 'الحدود', setup: 'التركيب',
    },
    footer: { independent: 'مشروع مستقل. تُرسل الأسئلة إلى مزوّدي البيانات، فلا تضع فيها معلومات خاصة.', project: 'المشروع', use: 'الاستعمال', data: 'البيانات', code: 'الشيفرة على GitHub', issues: 'المشاكل', questions: 'أسئلة الاختبار', guide: 'كيف يعمل', licence: 'رخصة MIT. بيانات القطارات برخصة ODbL.', made: 'صُنع من أجل تونس', unofficial: 'لا صلة له بالدولة التونسية.', home: 'الرئيسية' },
    missing: { title: 'هذه الصفحة غير موجودة', text: 'ربما كُتب العنوان خطأ، أو نُقلت الصفحة.' },
    sky: {
      'clear sky': 'سماء صافية', 'mainly clear': 'صافٍ غالبًا', 'partly cloudy': 'غائم جزئيًا', overcast: 'غائم', fog: 'ضباب', 'freezing fog': 'ضباب متجمد',
      'light drizzle': 'رذاذ خفيف', drizzle: 'رذاذ', 'heavy drizzle': 'رذاذ كثيف', 'light freezing drizzle': 'رذاذ متجمد خفيف', 'freezing drizzle': 'رذاذ متجمد',
      'light rain': 'مطر خفيف', rain: 'مطر', 'heavy rain': 'مطر غزير', 'light freezing rain': 'مطر متجمد خفيف', 'freezing rain': 'مطر متجمد',
      'light snow': 'ثلج خفيف', snow: 'ثلج', 'heavy snow': 'ثلج كثيف', 'snow grains': 'حبيبات ثلج', 'light showers': 'زخات خفيفة', showers: 'زخات', 'violent showers': 'زخات عنيفة',
      'light snow showers': 'زخات ثلج خفيفة', 'snow showers': 'زخات ثلج', thunderstorm: 'عاصفة رعدية', 'thunderstorm with hail': 'عاصفة رعدية مع برد', 'thunderstorm with heavy hail': 'عاصفة رعدية مع برد كثيف',
    },
  },
};
