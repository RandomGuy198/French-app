
// === DATA (inlined at build time via Vite) ===
import vocabularyData from './data/vocabulary.json';
import courseChaptersData from './data/course-chapters.json';
import audioMap from './data/audio-map.json';
import { findBestFrenchVoice } from './lib/voice.js';

// === XSS SANITIZATION ===
function sanitizeHTML(str) {
  if (str == null) return '';
  var div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

// === SAFE LOCAL STORAGE ===
var _storageWarnShown = false;
function safeSetLocalStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch(e) {
    if (!_storageWarnShown) {
      _storageWarnShown = true;
      showToast('Storage full — some progress may not save', 'warn');
    }
  }
}
function safeGetLocalStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch(e) {
    return null;
  }
}
function safeParseJSON(str, fallback) {
  try {
    return JSON.parse(str);
  } catch(e) {
    return fallback;
  }
}
function showToast(message, type) {
  var toast = document.createElement('div');
  toast.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);padding:12px 20px;border-radius:12px;font-size:0.85rem;font-weight:600;z-index:9999;color:white;box-shadow:0 4px 12px rgba(0,0,0,0.15);transition:opacity 0.3s;max-width:90vw;text-align:center;';
  if (type === 'warn') { toast.style.background = '#f59e0b'; }
  else if (type === 'error') { toast.style.background = '#ef4444'; }
  else { toast.style.background = '#10b981'; }
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(function() { toast.style.opacity = '0'; }, 2500);
  setTimeout(function() { toast.remove(); }, 3000);
}

// === GLOBAL ERROR HANDLER ===
var errorLog = [];
function logError(source, msg, line, stack) {
  var entry = { time: new Date().toISOString(), source: source, msg: String(msg), line: line || 0, stack: stack || '' };
  errorLog.push(entry);
  if (errorLog.length > 100) errorLog = errorLog.slice(-100);
  safeSetLocalStorage('errorLog', JSON.stringify(errorLog));
}
var savedErrorLog = safeGetLocalStorage('errorLog');
if (savedErrorLog) errorLog = safeParseJSON(savedErrorLog, []);
window.onerror = function(msg, url, line, col, err) {
  logError('window.onerror', msg, line, err && err.stack);
  return false;
};
window.addEventListener('unhandledrejection', function(e) {
  logError('unhandledrejection', e.reason ? e.reason.message || String(e.reason) : 'Unknown', 0, '');
});
// === AUDIO FEEDBACK ===
var _audioCtx = null;
function getAudioCtx() {
  if (!_audioCtx) try { _audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  return _audioCtx;
}
function playCorrectSound() {
  try {
    var ctx = getAudioCtx(); if (!ctx) return;
    var osc = ctx.createOscillator(); var gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'sine'; osc.frequency.setValueAtTime(523, ctx.currentTime);
    osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
    osc.frequency.setValueAtTime(784, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4);
  } catch(e) {}
}
function playWrongSound() {
  try {
    var ctx = getAudioCtx(); if (!ctx) return;
    var osc = ctx.createOscillator(); var gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'square'; osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.setValueAtTime(150, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.3);
  } catch(e) {}
}
// === VOCABULARY DATA ===
let VOCABULARY = [];


// === APP STATE ===
let vocab = [];
let filteredVocab = [];
let currentIdx = 0;
let currentCategory = "All";

// === DOM HELPERS ===
const $ = id => document.getElementById(id);

// === WORD IMAGES (Unsplash API - free stock photos) ===
const imageCache = {};
const UNSPLASH_KEY = '-uDM4QQrwC-1cJ3Nt0sDMQzaDstPx0P5mtkGRiML1lM';

function updateAllImageElements(word, url) {
  document.querySelectorAll('[data-word]').forEach(el => {
    if (el.dataset.word === word) {
      el.innerHTML = '<img src="' + url + '" alt="' + word + '" loading="lazy" onerror="imgFallback(this)">';
    }
  });
}

async function fetchImage(keyword, word) {
  if (imageCache[keyword] !== undefined) return imageCache[keyword];
  try {
    const res = await fetch('https://api.unsplash.com/search/photos?query=' + encodeURIComponent(keyword) + '&per_page=1&client_id=' + UNSPLASH_KEY);
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const url = data.results[0].urls.small;
      imageCache[keyword] = url;
      updateAllImageElements(word, url);
      return url;
    }
  } catch (e) {}
  imageCache[keyword] = '';
  return '';
}

function prefetchImagesForWords(words) {
  return Promise.all(words.map(w => {
    const word = w.word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[^a-z]/gi, '');
    const meaning = w.meaning.split('/')[0].split(' (')[0].trim().toLowerCase();
    const M = getKeywordMap();
    const kw = M[word] || M[meaning];
    if (!kw || imageCache[kw] !== undefined) return Promise.resolve();
    return fetchImage(kw, w.word);
  }));
}

function getKeywordMap() {
  return {
    // Greetings & Politeness
    'bonjour':'sunrise greeting','bonsoir':'sunset evening','merci':'thank you gratitude',
    'salut':'wave hello friend','aurevoir':'goodbye departure','excusezmoi':'apology pardon',
    'bonnenuit':'sleep goodnight','bonnejournee':'sunshine day','bonappetit':'meal eating',
    'demander':'question asking','pardonner':'forgive pardon',
    // Family
    'famille':'family together portrait','mere':'mother woman','pere':'father man',
    'frere':'brothers siblings','soeur':'sisters family','enfant':'child happy kids',
    'bebe':'baby newborn infant','grandmere':'grandmother elderly','grandpere':'grandfather wise',
    'oncle':'uncle family','tante':'aunt family','cousin':'cousin relatives',
    'epoux':'married couple wedding','epouse':'bride wedding','fils':'son boy',
    'fille':'daughter girl','parents':'parents family together',
    // Body
    'tete':'head brain','oeil':'eye closeup vision','yeux':'eyes face closeup',
    'oreille':'ear listening','nez':'nose face','bouche':'mouth speaking smile',
    'dent':'tooth smile dentist','dents':'teeth smile','langue':'tongue speaking',
    'cheveux':'hair hairstyle','visage':'face portrait','main':'hand reaching grasp',
    'mains':'hands working craft','bras':'arm strength muscle',
    'jambe':'leg walking running','jambes':'legs running stride',
    'pied':'foot shoe step','pieds':'feet walking barefoot',
    'dos':'back posture','ventre':'stomach belly',
    'coeur':'heart love red','cerveau':'brain thinking neuroscience',
    'sang':'blood red','peau':'skin texture hand',
    'genou':'knee bend','coude':'elbow arm','epaule':'shoulder strength',
    'doigt':'finger pointing touch',
    'gorge':'throat singing','front':'forehead brow face','joue':'cheek blush face',
    // Food & Drink
    'pain':'bread bakery baguette','fromage':'cheese board tasting',
    'vin':'wine glass red','cafe':'coffee cup espresso','the':'tea cup hot',
    'lait':'milk glass white','beurre':'butter cooking','sucre':'sugar cubes sweet',
    'sel':'salt shaker cooking','eau':'water glass bottle fresh',
    'jus':'juice orange fresh','biere':'beer glass drink',
    'chocolat':'chocolate bar sweet','gateau':'cake birthday celebration',
    'pomme':'apple fruit red','banane':'banana tropical fruit',
    'orange':'orange fruit citrus','fraise':'strawberry red fresh',
    'carotte':'carrot orange vegetable','tomate':'tomato red fresh',
    'salad':'salad fresh bowl greens','salade':'salad fresh bowl greens',
    'poulet':'chicken roast cooked','boeuf':'beef steak meat',
    'porc':'pork meat cut','agneau':'lamb meat dinner',
    'crepe':'crepe thin pancake','croissant':'croissant bakery breakfast',
    'baguette':'baguette bread french','confiture':'jam preserve spread',
    'miel':'honey golden jar','huile':'oil olive bottle',
    'herbe':'herb green fresh','sauce':'sauce cooking pan',
    'riz':'rice bowl grain','pate':'pasta italian noodles',
    'soupe':'soup bowl warm','pizza':'pizza slice italian',
    'sandwich':'sandwich deli lunch','omelette':'egg omelette pan cooking',
    'bonbon':'candy colorful sweets','nourriture':'food feast table',
    'repas':'meal dining table','petitdejeuner':'breakfast morning table',
    'cuisiner':'cooking kitchen chef','manger':'eating meal fork',
    'boire':'drinking glass cup','frire':'frying pan cooking',
    // Kitchen & Restaurant
    'cuisine':'kitchen modern cooking','four':'oven baking kitchen',
    'assiette':'plate dining table','verre':'glass drinking cup',
    'tasse':'cup coffee tea','fourchette':'fork dining table',
    'couteau':'knife kitchen sharp','cuillere':'spoon soup eating',
    'casserole':'pot cooking stove','frigo':'refrigerator kitchen',
    'restaurant':'restaurant dining ambiance','serveur':'waiter restaurant serving',
    'addition':'bill check restaurant','commande':'order menu restaurant',
    'table':'table dining chairs','chaise':'chair seating furniture',
    // Transport & Places
    'maison':'house home exterior','appartement':'apartment building',
    'chambre':'bedroom cozy bed','salon':'livingroom sofa couch',
    'jardin':'garden flowers plants','garage':'garage car door',
    'voiture':'car driving road','bus':'bus city transit',
    'train':'train railway station','avion':'airplane sky flying',
    'bateau':'boat water sailing','velo':'bicycle cycling road',
    'moto':'motorcycle road helmet','taxi':'taxi cab city street',
    'metro':'subway underground station','camion':'truck highway road',
    'gare':'train station platform','aeroport':'airport terminal plane',
    'route':'road highway driving','pont':'bridge river architecture',
    'autoroute':'motorway highway','billet':'ticket travel boarding',
    'valise':'suitcase luggage travel','passeport':'passport travel document',
    'voyage':'travel adventure map','gauche':'left arrow direction',
    'droite':'right arrow direction','rue':'street city buildings',
    'parc':'park green trees bench','ville':'city skyline urban',
    'plage':'beach sand ocean','montagne':'mountain peak snow',
    'foret':'forest trees woods','lac':'lake calm water reflection',
    'mer':'sea ocean waves','ocean':'ocean deep blue',
    'champ':'field harvest farm','cascade':'waterfall water nature',
    // School & Education
    'ecole':'school building education','universite':'university campus',
    'classe':'classroom desks students','professeur':'teacher classroom board',
    'eleve':'student studying desk','cahier':'notebook writing study',
    'stylo':'pen writing ink','crayon':'pencil drawing sketch',
    'papier':'paper white sheet','livre':'book reading pages',
    'bibliotheque':'library books shelves','tableau':'blackboard chalk teaching',
    'apprendre':'learning reading book','etudier':'studying desk books',
    'lire':'reading book pages','ecrire':'writing pen hand',
    // Nature
    'arbre':'tree nature green','fleur':'flower bloom colorful',
    'plante':'plant green leaf','feuille':'leaf green autumn',
    'etoile':'star night sky','lune':'moon night crescent',
    'soleil':'sun sunshine bright','ciel':'sky blue clouds',
    'nuage':'cloud sky white','pluie':'rain raindrops window',
    'neige':'snow winter cold','vent':'wind trees blowing',
    'orage':'storm lightning dark','printemps':'spring blossom flowers',
    'ete':'summer beach sunshine','automne':'autumn fall leaves orange',
    'hiver':'winter snow cold',
    // Animals
    'chien':'dog puppy pet','chat':'cat kitten pet',
    'oiseau':'bird flying sky','poisson':'fish aquarium ocean',
    'cheval':'horse riding field','vache':'cow farm milk',
    'cochon':'pig farm pink','mouton':'sheep wool field',
    'canard':'duck pond water','lapin':'rabbit bunny garden',
    'souris':'mouse small rodent','lion':'lion safari savanna',
    'tigre':'tiger jungle stripes','ours':'bear forest brown',
    'loup':'wolf forest night','renard':'fox forest orange',
    'singe':'monkey jungle tree','elephant':'elephant safari trunk',
    'baleine':'whale ocean marine','dauphin':'dolphin ocean jumping',
    'tortue':'turtle sea shell','cygne':'swan lake graceful',
    'hibou':'owl night wisdom',
    // Clothing
    'chemise':'shirt clothing collar','pantalon':'pants jeans clothing',
    'robe':'dress fashion woman','jupe':'skirt fashion woman',
    'veste':'jacket style coat','manteau':'coat winter warm',
    'chapeau':'hat fashion brim','echarpe':'scarf winter warm neck',
    'chaussures':'shoes pair feet','bottes':'boots leather winter',
    'pull':'sweater knit warm','costume':'suit formal business',
    'lunettes':'glasses reading eyes','montre':'watch wrist time',
    'sac':'bag handbag carry',
    // Emotions
    'heureux':'happy smile joy','triste':'sad tears crying',
    'colere':'angry red face','peur':'scared fear face',
    'amour':'love heart romance','joie':'joy celebrate dancing',
    'espoir':'hope light sunrise','courage':'courage brave strength',
    'calme':'calm peaceful zen','fatigue':'tired yawning sleepy',
    'force':'strength muscle power',
    // Weather
    'temperature':'thermometer temperature hot',
    'chaud':'hot sun summer','froid':'cold winter snow ice',
    'brume':'mist fog morning','eclair':'lightning flash night',
    'arcenciel':'rainbow colorful sky',
    // Time
    'jour':'day sunrise morning','nuit':'night stars moon',
    'matin':'morning dawn sunrise','soir':'evening sunset',
    'heure':'hour clock face','temps':'time clock hours',
    'aujourd':'today morning sun','hier':'yesterday sunset past',
    'demain':'tomorrow sunrise future','maintenant':'now clock urgent',
    'toujours':'always forever infinite','jamais':'never empty void',
    // Technology
    'telephone':'phone mobile smartphone','ordinateur':'computer laptop desk',
    'internet':'internet globe network','email':'email inbox message',
    'video':'video play screen','photo':'photo camera picture',
    'camera':'camera lens photograph','musique':'music headphones notes',
    'film':'movie cinema screen','television':'television tv screen',
    'message':'message text chat bubble','wifi':'wifi signal wireless',
    'ecran':'screen display monitor','clavier':'keyboard typing computer',
    'casque':'headphones music audio','micro':'microphone recording voice',
    // Sports
    'football':'soccer ball stadium','basketball':'basketball hoop court',
    'tennis':'tennis racket court','natation':'swimming pool water',
    'course':'running track athlete','danse':'dancing music party',
    'chant':'singing microphone stage','sport':'sports athlete fitness',
    'match':'match game competition','victoire':'victory trophy celebration',
    'medaille':'medal gold champion','yoga':'yoga meditation peaceful',
    'surf':'surfing ocean wave','ski':'skiing snow mountain',
    // Professions
    'medecin':'doctor hospital stethoscope','infirmier':'nurse hospital care',
    'avocat':'lawyer court books','ingenieur':'engineer blueprint design',
    'pilote':'pilot airplane cockpit','pompier':'firefighter fire truck',
    'boulanger':'baker bread bakery','cuisinier':'chef kitchen cooking',
    'peintre':'painter canvas art','musicien':'musician instrument concert',
    'acteur':'actor stage theater','photographe':'photographer camera lens',
    'scientifique':'scientist laboratory flask','artiste':'artist canvas paint',
    'ecrivain':'writer pen book manuscript','jardinier':'gardener plants garden',
    // Materials & Colors
    'bois':'wood timber forest','metal':'metal steel industrial',
    'cuir':'leather brown belt','or':'gold jewelry shining',
    'rouge':'red color paint','bleu':'blue color ocean',
    'vert':'green color forest','jaune':'yellow color sunshine',
    'noir':'black dark night','blanc':'white snow clean',
    'rose':'pink flower soft','violet':'purple lavender flower',
    // Abstract
    'vie':'life journey sunset','monde':'world globe earth',
    'liberte':'freedom bird flying','beaute':'beauty flower nature',
    'succes':'success achievement trophy','histoire':'history ancient ruins',
    'tradition':'tradition festival celebration','fete':'party celebration confetti',
    'cadeau':'gift wrapped present',
    'facile':'easy simple straightforward','difficile':'difficult puzzle hard',
    'rapide':'fast lightning speed','lent':'slow turtle steady',
    'fort':'strong muscle power','grand':'big tall large',
    'petit':'small tiny miniature','nouveau':'new fresh shiny',
    'vieux':'old vintage antique','jeune':'young fresh youth',
    'propre':'clean sparkling fresh','sale':'dirty messy mud',
    // Household
    'lit':'bed bedroom sleeping','canape':'sofa couch living room',
    'lampe':'lamp light glow','bougie':'candle flame light',
    'miroir':'mirror reflection','tapis':'carpet rug floor',
    // Actions
    'aller':'walking go feet','venir':'coming arriving approaching',
    'partir':'leaving departure waving','arriver':'arriving destination welcome',
    'sortir':'exiting leaving door','entrer':'entering doorway inside',
    'ouvrir':'opening door unlock','fermer':'closing door lock',
    'chercher':'searching looking magnifying','trouver':'finding discovery found',
    'penser':'thinking thought bubble','vouloir':'wanting wishing star',
    'voir':'seeing eye vision look','jouer':'playing game fun',
    'dormir':'sleeping bed pillow','marcher':'walking feet path',
    'courir':'running track athlete','nager':'swimming pool water',
    'conduire':'driving car road','voyager':'traveling map luggage',
    'nettoyer':'cleaning broom sweep','laver':'washing water soap',
    'construire':'building construction blocks','dessiner':'drawing sketching pencil',
    'peindre':'painting canvas brush','chanter':'singing microphone music',
    'rire':'laughing smiling joy','pleurer':'crying tears sad',
    'sourire':'smiling happy face','comprendre':'understanding lightbulb idea',
    'attendre':'waiting clock patient','choisir':'choosing selecting option',
    'preparer':'preparing setting up',
    'abeille':'bee flower honey',
    'ail':'garlic cloves',
    'ane':'donkey farm ears',
    'architecte':'architect blueprint building design',
    'armoire':'wardrobe closet doors bedroom',
    'ascenseur':'elevator doors button',
    'banque':'bank building money finance',
    'boisson':'drink beverage glass',
    'bol':'bowl ceramic soup',
    'boucher':'butcher meat shop apron',
    'boulangerie':'bakery bread shop window',
    'boulevard':'boulevard wide street trees',
    'bracelet':'bracelet jewelry wrist',
    'branche':'tree branch leaves bark',
    'bureau':'desk office workspace',
    'caisse':'cash register checkout counter',
    'canicule':'heatwave sun hot summer',
    'carnet':'notebook spiral paper',
    'carre':'square shape geometry',
    'catalogue':'catalog brochure pages',
    'cercle':'circle geometric shape',
    'chauffeur':'driver steering wheel car',
    'cheville':'ankle foot',
    'chevreuil':'deer forest brown',
    'cinema':'cinema movie theater marquee',
    'coeur':'heart love red',
    'coiffeur':'hairdresser scissors salon',
    'commode':'dresser furniture drawers',
    'comptable':'accountant calculator office',
    'corbeau':'crow bird black',
    'cou':'neck throat',
    'cours':'lesson class lecture room',
    'couvert':'place setting fork knife plate',
    'couverture':'blanket cozy warm bed',
    'creme':'cream dairy',
    'crepes':'crepes thin pancake french',
    'dessert':'dessert cake sweet',
    'devoir':'homework notebook studying',
    'dictionnaire':'dictionary book reference',
    'eglise':'church steeple architecture',
    'entree':'appetizer starter plate',
    'epices':'spices jars colorful cooking',
    'etiquette':'price tag label',
    'evier':'kitchen sink faucet water',
    'examen':'exam test paper classroom',
    'fichier':'file cabinet folders office',
    'fleuve':'river wide water landscape',
    'fontaine':'fountain water stone public',
    'fourmi':'ant colony insect',
    'fromageblanc':'cottage cheese white',
    'fruit':'fruit basket',
    'garcon':'waiter restaurant serving',
    'gomme':'eraser pink pencil',
    'grele':'hail ice storm',
    'grenouille':'frog pond green',
    'gris':'gray color neutral',
    'hopital':'hospital building entrance',
    'hotel':'hotel building lobby entrance',
    'ile':'island ocean tropical',
    'immeuble':'apartment building facade',
    'infirmiere':'nurse hospital uniform',
    'insecte':'insect bug closeup',
    'journaliste':'journalist camera microphone press',
    'lecon':'lesson teaching whiteboard',
    'legume':'vegetables fresh',
    'livreur':'delivery person package truck',
    'magasin':'store shop window display',
    'mairie':'town hall building government',
    'marche':'market stall fresh produce',
    'marron':'brown color earth',
    'mayonnaise':'mayonnaise sauce jar',
    'mecanicien':'mechanic car workshop tools',
    'medicament':'medicine pills pharmacy',
    'menton':'chin face profile',
    'menu':'restaurant menu card',
    'menuisier':'carpenter wood workshop tools',
    'meuble':'furniture living room',
    'moustique':'mosquito insect',
    'musee':'museum art gallery building',
    'oignon':'onion vegetable',
    'ongle':'fingernail hand',
    'oreiller':'pillow bed sleeping',
    'ovale':'oval shape smooth',
    'panier':'shopping basket handle',
    'pansement':'bandage first aid',
    'papillon':'butterfly wings colorful',
    'perroquet':'parrot colorful tropical',
    'pharmacie':'pharmacy green cross medicine',
    'pierre':'stone rock pebble',
    'pigeon':'pigeon bird urban',
    'plat':'plate food dish served',
    'poele':'frying pan cooking stove',
    'poitrine':'chest torso',
    'policier':'police officer uniform badge',
    'pommedeterre':'potato vegetable',
    'poste':'post office mail letter',
    'poubelle':'trash can garbage bin',
    'poule':'hen chicken coop',
    'prix':'price tag label store',
    'quartier':'neighborhood street buildings',
    'refrigerateur':'refrigerator kitchen appliance',
    'regle':'ruler straightedge measuring',
    'riviere':'river flowing water stones',
    'rond':'circle round shape',
    'ruisseau':'stream creek water rocks',
    'serpent':'snake reptile',
    'serveuse':'waitress serving tray restaurant',
    'supermarche':'supermarket shopping aisle',
    'tailleur':'tailor measuring tape fabric',
    'tempete':'storm clouds dark sky',
    'terre':'earth soil ground',
    'theatre':'theater stage curtain red',
    'tiroir':'drawer furniture open',
    'triangle':'triangle shape three sides',
    'trousse':'pencil case school supplies',
    'vaccin':'vaccine syringe medical',
    'vaisselle':'dishes plates clean kitchen',
    'vallee':'valley mountains green',
    'veterinaire':'veterinarian animal clinic',
    'viande':'meat steak',
    'vinaigre':'vinegar bottle kitchen',
    'moutarde':'mustard jar condiment',
    'boucherie':'butcher shop meat display',
    'lievre':'hare rabbit wild',
  };
}

function getWordImage(w) {
  const word = w.word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[^a-z]/gi, '');
  const meaning = w.meaning.split('/')[0].split(' (')[0].trim().toLowerCase();
  const M = getKeywordMap();
  const kw = M[word] || M[meaning];
  if (!kw) return '';
  if (imageCache[kw] !== undefined) return imageCache[kw];
  fetchImage(kw, w.word);
  return '';
}
function getCategoryIcon(cat) {
  const icons = {
    'Greetings': '👋', 'Numbers': '🔢', 'Colors': '🎨', 'Food': '🍽️',
    'Family': '👨‍👩‍👧', 'Body': '🫀', 'Clothing': '👕', 'House': '🏠',
    'Travel': '✈️', 'Time': '⏰', 'Weather': '🌤️', 'Animals': '🐾',
    'Nature': '🌿', 'Emotions': '😊', 'Verbs': '⚡', 'Adjectives': '📝',
    'Question Words': '❓', 'Prepositions': '📍', 'Conjunctions': '🔗',
    'Phrases': '💬', 'Transport': '🚗', 'Shopping': '🛒', 'Work': '💼',
    'Education': '📚', 'Health': '💊', 'Technology': '💻', 'Sports': '⚽',
    'Music': '🎵', 'Art': '🎨', 'Science': '🔬', 'Politics': '🏛️',
    'Religion': '🙏', 'Culture': '🎭', 'Legal': '⚖️', 'Economy': '💰'
  };
  return icons[cat] || '📚';
}

function show(el) { el.style.display = ''; }
function hide(el) { el.style.display = 'none'; }
function showBlock(el) { el.style.display = 'block'; }
function showFlex(el) { el.style.display = 'flex'; }

// === CATEGORIES + RENDER ===
function scrollCategories(dir) {
  var bar = $('categoriesBar');
  var scrollAmount = 150;
  bar.scrollBy({ left: dir * scrollAmount, behavior: 'smooth' });
}

function renderCategories() {
  const cats = [...new Set(VOCABULARY.map(v => v.category))];
  const bar = $('categoriesBar');
  bar.innerHTML = '<button class="pill active" data-cat="All">📚 All</button>';
  cats.forEach(c => {
    bar.innerHTML += `<button class="pill" data-cat="${c}">${getCategoryIcon(c)} ${c}</button>`;
  });
  bar.querySelectorAll('.pill').forEach(p => {
    p.onclick = () => {
      bar.querySelectorAll('.pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      currentCategory = p.dataset.cat;
      filterWords();
      currentIdx = 0;
      renderWord();
    };
  });
}

function filterWords() {
  if (currentCategory === 'All') {
    filteredVocab = [...VOCABULARY];
  } else {
    filteredVocab = VOCABULARY.filter(v => v.category === currentCategory);
  }
  $('wordCounter').textContent = `Word ${currentIdx + 1} of ${filteredVocab.length}`;
}

function renderWord() {
  if (!filteredVocab.length) return;
  const w = filteredVocab[currentIdx];
  recordWordStudied(w.word);
  $('catBadge').textContent = getCategoryIcon(w.category) + ' ' + w.category;
  $('wordMain').textContent = w.word;
  $('wordIpa').textContent = w.ipa;
  $('wordMeaning').textContent = w.meaning;
  // Image
  const imgUrl = getWordImage(w);
  const imgEl = $('wordImage');
  imgEl.dataset.word = w.word;
  imgEl.style.display = 'block';
  imgEl.className = 'word-image';
  imgEl.innerHTML = '';
  if (imgUrl) {
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = w.word;
    img.loading = 'lazy';
    img.onerror = function() { imgFallback(this); };
    imgEl.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'img-loading';
    ph.textContent = '🔍 Loading image...';
    imgEl.appendChild(ph);
  }
  if (w.note) {
    show($('wordNote'));
    $('wordNote').textContent = w.note;
  } else {
    hide($('wordNote'));
  }
  // Examples
  const exList = $('examplesList');
  if (w.examples && w.examples.length) {
    show($('examplesSection'));
    exList.innerHTML = '';
    w.examples.forEach(function(ex) {
      const row = document.createElement('div');
      row.className = 'example-item';
      row.style.cursor = 'pointer';
      row.dataset.speak = ex;
      row.innerHTML = '<span style="display:flex;align-items:center;gap:8px"><span style="font-size:1.1em">▶</span><span></span></span>';
      row.querySelector('span:last-child').textContent = ex;
      row.onclick = function() { speakWord(this.dataset.speak); };
      exList.appendChild(row);
    });
  } else {
    hide($('examplesSection'));
  }
  // Progress
  const pct = ((currentIdx + 1) / filteredVocab.length) * 100;
  $('mainProgress').style.width = pct + '%';
  $('wordCounter').textContent = `Word ${currentIdx + 1} of ${filteredVocab.length}`;
  // Nav buttons
  $('btnPrev').disabled = currentIdx === 0;
  $('btnNext').disabled = currentIdx >= filteredVocab.length - 1;
  // Re-trigger animations
  const card = $('wordCard');
  card.classList.remove('animating-left', 'animating-right');
  card.offsetHeight; // reflow
  var lastIdx = window._lastWordIdx !== undefined ? window._lastWordIdx : currentIdx;
  if (currentIdx > lastIdx) {
    card.classList.add('animating-left');
  } else if (currentIdx < lastIdx) {
    card.classList.add('animating-right');
  }
  window._lastWordIdx = currentIdx;
  // Audio only on explicit button press
}

// === TTS: Android native TTS → Web Speech API fallback ===
var _ttsId = 0;
var _ttsCb = {};
var androidReady = !!(window.AndroidTTS && window.AndroidTTS.isReady && window.AndroidTTS.isReady());

// Called by Java when TTS init completes (solves timing issue)
window._onAndroidTTSReady = function() {
  androidReady = true;
  console.log('[TTS] Android TTS bridge ready');
};
window._onAndroidTTSStart = function(id) {
  var c = _ttsCb[id]; if (c && c.start) c.start();
};
window._onAndroidTTSDone = function(id) {
  var c = _ttsCb[id]; if (c && c.done) c.done(); delete _ttsCb[id];
};
window._onAndroidTTSFail = function(id) {
  var c = _ttsCb[id]; if (c && c.fail) c.fail(); delete _ttsCb[id];
};

function speak(text, opts) {
  opts = opts || {};
  stopAudio();
  var id = 't' + (++_ttsId);
  var btn = opts.btn || null;
  if (btn) btn.classList.add('playing');
  var cleanup = function() { if (btn) btn.classList.remove('playing'); };

  // Small delay to ensure previous audio is fully stopped
  setTimeout(function() {
    // Re-check bridge each call (may become ready after page load)
    androidReady = !!(window.AndroidTTS && window.AndroidTTS.isReady && window.AndroidTTS.isReady());

    if (androidReady) {
      _ttsCb[id] = {
        start: function() {},
        done: cleanup,
        fail: function() { _webSpeak(text, cleanup); }
      };
      try {
        window.AndroidTTS.speak(text, id);
        return;
      } catch(e) {
        console.warn('[TTS] Android speak failed, falling back:', e);
      }
    }
    _webSpeak(text, cleanup);
  }, 50);
}

function stopAudio() {
  if (window.currentAudio) {
    try { window.currentAudio.pause(); } catch(e) {}
    window.currentAudio = null;
  }
  _ttsPlaying = false;
  _ttsQueue = [];
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

function _webSpeak(text, onEnd) {
  // Google TTS (gtx client) for French pronunciation
  // Edge TTS requires HTTP headers browser WebSocket can't send
  _googleTTSSpeak(text, onEnd);
}

// Google Translate TTS (gtx client - best available free quality)
var _ttsQueue = [];
var _ttsPlaying = false;

function _ttsRate() {
  var el = $('voiceRate');
  var rate = el && el.value ? parseFloat(el.value) : NaN;
  if (!(rate >= 0.5 && rate <= 1.2)) rate = 1.0;
  return rate;
}

function _googleTTSSpeak(text, onEnd) {
  if (!text) { if (onEnd) onEnd(); return; }

  if (_ttsPlaying) {
    _ttsQueue.push({ text: text, onEnd: onEnd });
    return;
  }

  _ttsPlaying = true;
  var url = audioMap[text] || ('https://translate.google.com/translate_tts?ie=UTF-8&q=' +
    encodeURIComponent(text) + '&tl=fr&client=gtx');

  if (window.currentAudio) {
    try { window.currentAudio.pause(); } catch(e) {}
  }

  var audio = new Audio();
  audio.referrerPolicy = 'no-referrer';
  audio.src = url;
  window.currentAudio = audio;

  try {
    var rate = _ttsRate();
    if (Math.abs(rate - 1.0) > 0.05) audio.playbackRate = rate;
  } catch(e) {}

  audio.onended = function() {
    window.currentAudio = null;
    _ttsPlaying = false;
    _drainTTSQueue();
    if (onEnd) onEnd();
  };
  var fallback = function() {
    window.currentAudio = null;
    _ttsPlaying = false;
    _drainTTSQueue();
    showToast('Using device voice (online audio unavailable)', 'warn');
    _ttsFallbackWebSpeech(text, onEnd);
  };
  audio.onerror = fallback;

  var p = audio.play();
  if (p) p.catch(fallback);
}

function _drainTTSQueue() {
  if (_ttsQueue.length === 0) return;
  var next = _ttsQueue.shift();
  _googleTTSSpeak(next.text, next.onEnd);
}

function _ttsFallbackWebSpeech(text, onEnd) {
  // Web Speech API as last resort
  if (!('speechSynthesis' in window)) { if (onEnd) onEnd(); return; }
  window.speechSynthesis.cancel();
  var utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'fr-FR';
  try { utt.rate = _ttsRate(); } catch(e) { utt.rate = 1.0; }
  utt.pitch = 1.0;
  if (window._bestFrVoice) utt.voice = window._bestFrVoice;
  else if (window._frVoice) utt.voice = window._frVoice;
  utt.onend = function() { if (onEnd) onEnd(); };
  utt.onerror = function() { if (onEnd) onEnd(); };
  window.speechSynthesis.speak(utt);
}

function speakWord(text) {
  var t = text || (filteredVocab[currentIdx] ? filteredVocab[currentIdx].word : '');
  var btn = $('audioBtn');
  if (btn) btn.classList.add('playing');
  speak(t, { btn: btn });
}

// === VOICE SETTINGS ===
let voicesLoaded = false;
function initVoices() {
  if (voicesLoaded) return;
  if (typeof speechSynthesis === 'undefined') { voicesLoaded = true; return; }
  const voices = speechSynthesis.getVoices();
  const select = $('voiceSelect');
  if (!select) { voicesLoaded = true; return; }
  select.innerHTML = '';
  const frVoices = voices.filter(v => v.lang.startsWith('fr'));

  // Find the best French voice
  window._bestFrVoice = findBestFrenchVoice(voices);

  if (frVoices.length) {
    frVoices.forEach((v, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `${v.name} (${v.lang})`;
      // Mark the best voice
      if (window._bestFrVoice && v.name === window._bestFrVoice.name) {
        opt.textContent += ' ★';
        opt.selected = true;
      }
      select.appendChild(opt);
    });
    if (!window._frVoice) {
      window._frVoice = window._bestFrVoice || frVoices[0];
    }
    select.onchange = () => {
      window._frVoice = frVoices[parseInt(select.value)];
    };
  } else {
    const opt = document.createElement('option');
    opt.textContent = 'Default (no French voice found)';
    select.appendChild(opt);
  }
  voicesLoaded = true;

  // Log available French voices for debugging
  console.log('[TTS] Available French voices:', frVoices.map(v => v.name + ' (' + v.lang + ')'));
  console.log('[TTS] Best voice:', window._bestFrVoice ? window._bestFrVoice.name : 'None');
}
function ensureVoices() {
  if (typeof speechSynthesis === 'undefined') return;
  initVoices();
  // Some engines (Chromium) populate voices asynchronously — always re-run
  // when voices actually arrive, not just once.
  speechSynthesis.onvoiceschanged = function() {
    voicesLoaded = false;
    initVoices();
  };
}
if (typeof speechSynthesis !== 'undefined') {
  ensureVoices();
}

if ($('voiceRate')) {
  $('voiceRate').oninput = () => {
    $('rateVal').textContent = $('voiceRate').value;
  };
}
if ($('voiceToggle')) {
  $('voiceToggle').onclick = () => {
    const panel = $('voicePanel');
    panel.classList.toggle('open');
    $('voiceArrow').textContent = panel.classList.contains('open') ? '▼' : '▶';
  };
}

// === NAVIGATION ===
if ($('btnPrev')) {
  $('btnPrev').onclick = () => {
    if (currentIdx > 0) {
      currentIdx--;
      renderWord();
    }
  };
}
if ($('btnNext')) {
  $('btnNext').onclick = () => {
    if (currentIdx < filteredVocab.length - 1) {
      currentIdx++;
      renderWord();
    }
  };
}
if ($('audioBtn')) $('audioBtn').onclick = function() { speakWord(filteredVocab[currentIdx] ? filteredVocab[currentIdx].word : ''); };
if ($('btnQuiz')) $('btnQuiz').onclick = openQuiz;
if ($('btnFlashcards')) $('btnFlashcards').onclick = openFlashcards;
if ($('btnWordBoard')) $('btnWordBoard').onclick = openWordBoard;
if ($('btnDash')) $('btnDash').onclick = openDashboard;
if ($('btnCourse')) $('btnCourse').onclick = openCourse;
if ($('btnAddWord')) $('btnAddWord').onclick = openAddOverlay;


// Hamburger menu toggle
function toggleHamburger() {
  var btn = document.getElementById('hamburgerBtn');
  var dd = document.getElementById('hamburgerDropdown');
  btn.classList.toggle('open');
  dd.classList.toggle('show');
}
// Close hamburger when clicking outside
document.addEventListener('click', function(e) {
  var btn = document.getElementById('hamburgerBtn');
  var dd = document.getElementById('hamburgerDropdown');
  if (btn && dd && !btn.contains(e.target) && !dd.contains(e.target)) {
    btn.classList.remove('open');
    dd.classList.remove('show');
  }
});

// Image fallback: hide on error
function imgFallback(el) {
  el.onerror = null;
  el.style.display = 'none';
}

// === KEYBOARD SHORTCUTS ===
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault();
      if (currentIdx > 0) { currentIdx--; renderWord(); }
      break;
    case 'ArrowRight':
      e.preventDefault();
      if (currentIdx < filteredVocab.length - 1) { currentIdx++; renderWord(); }
      break;
    case ' ':
      e.preventDefault();
      speakWord();
      break;
    case 'f':
    case 'F':
      openFlashcards();
      break;
    case 'q':
    case 'Q':
      openQuiz();
      break;
    case 'a':
    case 'A':
      if (!$('addOverlay').classList.contains('active')) {
        openAddOverlay();
      }
      break;
    case 'Escape':
      if ($('addOverlay').classList.contains('active')) {
        closeAddOverlay();
      }
      break;
  }
});

// === QUIZ ===
let quizState = null;

function openQuiz() {
  $('quizOverlay').classList.add('active');
  document.body.classList.add('overlay-open');
  show($('quizStart')); hide($('quizActive')); hide($('quizEnd'));
  trapFocus($('quizOverlay'));
}

function closeQuiz() {
  $('quizOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
  quizState = null;
  releaseFocus($('quizOverlay'));
}

if ($('quizClose')) $('quizClose').onclick = closeQuiz;

document.querySelectorAll('.quiz-type-card').forEach(card => {
  card.onclick = () => startQuiz(card.dataset.type);
});

function startQuiz(type) {
  const shuffled = shuffle([...VOCABULARY]).slice(0, 10);
  quizState = {
    type,
    words: shuffled,
    idx: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    answered: false,
    results: []
  };
  hide($('quizStart')); show($('quizActive')); hide($('quizEnd'));
  prefetchImagesForWords(shuffled).then(() => renderQuizQuestion());
}

function renderQuizQuestion() {
  const q = quizState;
  if (q.idx >= q.words.length) { endQuiz(); return; }
  const w = q.words[q.idx];
  q.answered = false;
  $('qCount').textContent = q.idx + 1 + ' of ' + q.words.length;
  $('qScore').textContent = 'Score: ' + q.score + '/' + q.words.length;
  $('qStreak').textContent = q.streak > 1 ? '🔥 ' + q.streak : '';
  $('qProgress').style.width = ((q.idx / q.words.length) * 100) + '%';
  $('qFeedback').textContent = '';
  $('qFeedback').className = 'quiz-feedback';
  showBlock($('qHint'));

  function quizImgHTML(w) {
    var imgUrl = getWordImage(w);
    if (!imgUrl) return '';
    var wrap = document.createElement('div');
    wrap.className = 'quiz-prompt-img';
    wrap.dataset.word = w.word;
    var img = document.createElement('img');
    img.src = imgUrl;
    img.alt = w.word;
    img.loading = 'lazy';
    img.onerror = function() { imgFallback(this); };
    wrap.appendChild(img);
    return wrap.outerHTML;
  }

  function quizPlayBtn(text, label, isEnglish) {
    var btn = document.createElement('button');
    btn.className = 'quiz-play-btn';
    btn.textContent = label;
    btn.dataset.speak = text;
    btn.dataset.english = isEnglish ? '1' : '0';
    btn.onclick = function() {
      if (this.dataset.english === '1') speakEnglish(this.dataset.speak);
      else speakWord(this.dataset.speak);
    };
    return btn.outerHTML;
  }

  if (q.type === 'listen') {
    $('qPrompt').innerHTML = '';
    var lbl = document.createElement('div');
    lbl.className = 'label';
    lbl.textContent = 'Listen & Type';
    $('qPrompt').appendChild(lbl);
    if (getWordImage(w)) $('qPrompt').insertAdjacentHTML('beforeend', quizImgHTML(w));
    $('qPrompt').insertAdjacentHTML('beforeend', quizPlayBtn(w.word, '🎧', false));
    var ipa = document.createElement('div');
    ipa.className = 'ipa';
    ipa.style.marginTop = '12px';
    ipa.textContent = w.ipa;
    $('qPrompt').appendChild(ipa);
    var mean = document.createElement('div');
    mean.style.cssText = 'font-size:0.8rem;color:var(--gray-400);margin-top:4px';
    mean.textContent = w.meaning;
    $('qPrompt').appendChild(mean);

    $('qInputArea').innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'quiz-input-wrap';
    var inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'quiz-input';
    inp.id = 'quizInput';
    inp.placeholder = 'Type the French word...';
    inp.autocomplete = 'off';
    inp.autocapitalize = 'off';
    inp.autocorrect = 'off';
    inp.spellcheck = false;
    wrap.appendChild(inp);
    var sub = document.createElement('button');
    sub.className = 'quiz-submit';
    sub.textContent = 'Check';
    sub.onclick = checkListenAnswer;
    wrap.appendChild(sub);
    $('qInputArea').appendChild(wrap);
    inp.addEventListener('keydown', function(e) { if (e.key === 'Enter') checkListenAnswer(); });
    setTimeout(function() { inp.focus(); }, 100);

  } else if (q.type === 'fr2en') {
    $('qPrompt').innerHTML = '';
    var lbl2 = document.createElement('div');
    lbl2.className = 'label';
    lbl2.textContent = getCategoryIcon(w.category) + ' Translate to English';
    $('qPrompt').appendChild(lbl2);
    if (getWordImage(w)) $('qPrompt').insertAdjacentHTML('beforeend', quizImgHTML(w));
    $('qPrompt').insertAdjacentHTML('beforeend', quizPlayBtn(w.word, '🔊', false));
    var wd = document.createElement('div');
    wd.className = 'word';
    wd.textContent = w.word;
    $('qPrompt').appendChild(wd);
    var ipa2 = document.createElement('div');
    ipa2.className = 'ipa';
    ipa2.textContent = w.ipa;
    $('qPrompt').appendChild(ipa2);
    renderMCOptions(w, 'fr2en');

  } else if (q.type === 'en2fr') {
    $('qPrompt').innerHTML = '';
    var lbl3 = document.createElement('div');
    lbl3.className = 'label';
    lbl3.textContent = getCategoryIcon(w.category) + ' Translate to French';
    $('qPrompt').appendChild(lbl3);
    if (getWordImage(w)) $('qPrompt').insertAdjacentHTML('beforeend', quizImgHTML(w));
    var wd2 = document.createElement('div');
    wd2.className = 'word';
    wd2.textContent = w.meaning;
    $('qPrompt').appendChild(wd2);
    renderMCOptions(w, 'en2fr');

  } else if (q.type === 'mc') {
    var dir = Math.random() < 0.5 ? 'fr2en' : 'en2fr';
    $('qPrompt').innerHTML = '';
    var lbl4 = document.createElement('div');
    lbl4.className = 'label';
    lbl4.textContent = getCategoryIcon(w.category) + ' Multiple Choice';
    $('qPrompt').appendChild(lbl4);
    if (getWordImage(w)) $('qPrompt').insertAdjacentHTML('beforeend', quizImgHTML(w));
    if (dir === 'fr2en') {
      $('qPrompt').insertAdjacentHTML('beforeend', quizPlayBtn(w.word, '🔊', false));
      var wd3 = document.createElement('div');
      wd3.className = 'word';
      wd3.textContent = w.word;
      $('qPrompt').appendChild(wd3);
      var ipa3 = document.createElement('div');
      ipa3.className = 'ipa';
      ipa3.textContent = w.ipa;
      $('qPrompt').appendChild(ipa3);
    } else {
      $('qPrompt').insertAdjacentHTML('beforeend', quizPlayBtn(w.meaning, '🔊', true));
      var wd4 = document.createElement('div');
      wd4.className = 'word';
      wd4.textContent = w.meaning;
      $('qPrompt').appendChild(wd4);
    }
    renderMCOptions(w, dir);
  }
}

function speakEnglish(text) {
  // Speak English text using Web Speech API
  if (!('speechSynthesis' in window)) return;
  var utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'en-US';
  try { utt.rate = parseFloat($('voiceRate').value) || 0.90; } catch(e) { utt.rate = 0.90; }
  window.speechSynthesis.speak(utt);
}

function renderMCOptions(correct, dir) {
  var pool = VOCABULARY.filter(function(v) { return v.word !== correct.word; });
  var wrong = shuffle(pool).slice(0, 3);
  var options = shuffle([correct].concat(shuffle(wrong)));
  prefetchImagesForWords(options);
  var container = document.createElement('div');
  container.className = 'mc-options';
  options.forEach(function(o) {
    var label = dir === 'fr2en' ? o.meaning : o.word;
    var val = dir === 'fr2en' ? o.meaning : o.word;
    var correctVal = correct[dir === 'fr2en' ? 'meaning' : 'word'];
    var img = getWordImage(o);
    var btn = document.createElement('button');
    btn.className = 'mc-option';
    btn.dataset.val = val;
    btn.onclick = function() { checkMC(this, correctVal); };
    if (img) {
      var imgWrap = document.createElement('span');
      imgWrap.className = 'mc-option-img';
      imgWrap.dataset.word = o.word;
      var imgEl = document.createElement('img');
      imgEl.src = img;
      imgEl.alt = o.word;
      imgEl.loading = 'lazy';
      imgEl.onerror = function() { imgFallback(this); };
      imgWrap.appendChild(imgEl);
      btn.appendChild(imgWrap);
    }
    var txt = document.createElement('span');
    txt.className = 'mc-option-text';
    txt.textContent = label;
    btn.appendChild(txt);
    var playBtn = document.createElement('span');
    playBtn.className = 'mc-play-btn';
    playBtn.textContent = '🔊';
    playBtn.onclick = function(e) {
      e.stopPropagation();
      if (dir === 'fr2en') speakWord(o.word);
      else speakEnglish(o.meaning);
    };
    btn.appendChild(playBtn);
    container.appendChild(btn);
  });
  $('qInputArea').innerHTML = '';
  $('qInputArea').appendChild(container);
}

function checkMC(btn, correctVal) {
  if (quizState.answered) return;
  quizState.answered = true;
  const val = btn.dataset.val;
  const correct = val === correctVal;
  btn.classList.add(correct ? 'correct' : 'wrong');
  // Highlight correct answer
  document.querySelectorAll('.mc-option').forEach(b => {
    b.disabled = true;
    if (b.dataset.val === correctVal) b.classList.add('correct');
  });
  recordAnswer(correct);
}

function checkListenAnswer() {
  if (quizState.answered) return;
  const w = quizState.words[quizState.idx];
  const inp = $('quizInput');
  const ans = inp.value.trim().toLowerCase();
  const correct = ans === w.word.toLowerCase();
  quizState.answered = true;
  inp.classList.add(correct ? 'correct' : 'wrong');
  inp.disabled = true;
  recordAnswer(correct);
  if (!correct) {
    $('qFeedback').innerHTML = `Correct: <strong>${w.word}</strong>`;
    $('qFeedback').className = 'quiz-feedback wrong';
  }
}

function recordAnswer(correct) {
  const q = quizState;
  const w = q.words[q.idx];
  q.results.push({ word: w, correct });
  if (correct) {
    q.score++;
    q.streak++;
    if (q.streak > q.maxStreak) q.maxStreak = q.streak;
    $('qFeedback').textContent = '✅ Correct!';
    $('qFeedback').className = 'quiz-feedback correct';
    if (q.streak >= 3) fireConfetti();
  } else {
    q.streak = 0;
    $('qFeedback').className = 'quiz-feedback wrong';
  }
  hide($('qHint'));
  showBlock($('qFeedback'));
  // Always show next button
  showBlock($('qInputArea'));
  if (!document.getElementById('quizNextBtn')) {
    const nextBtn = document.createElement('button');
    nextBtn.id = 'quizNextBtn';
    nextBtn.className = 'quiz-next-btn';
    nextBtn.textContent = 'Next →';
    nextBtn.onclick = () => {
      quizState.idx++;
      renderQuizQuestion();
    };
    $('qInputArea').after(nextBtn);
  }
  $('qProgress').style.width = (((q.idx + 1) / q.words.length) * 100) + '%';
  $('qScore').textContent = `Score: ${q.score}/${q.words.length}`;
  $('qStreak').textContent = q.streak > 1 ? `🔥 ${q.streak}` : '';
}

function endQuiz() {
  hide($('quizActive')); show($('quizEnd'));
  var q = quizState;
  var pct = Math.round((q.score / q.words.length) * 100);
  var wrong = q.results.filter(function(r) { return !r.correct; });
  recordQuizScore(q.score, q.words.length, q.type);
  updateStats();
  $('quizEnd').innerHTML = '';
  var big = document.createElement('div');
  big.className = 'score-big';
  big.textContent = q.score + '/' + q.words.length;
  $('quizEnd').appendChild(big);
  var lbl = document.createElement('div');
  lbl.className = 'score-label';
  lbl.textContent = 'correct answers';
  $('quizEnd').appendChild(lbl);
  var pctEl = document.createElement('div');
  pctEl.className = 'score-pct ' + (pct >= 80 ? 'great' : pct >= 50 ? 'ok' : 'bad');
  pctEl.textContent = pct + '%';
  $('quizEnd').appendChild(pctEl);
  var streak = document.createElement('p');
  streak.style.cssText = 'color:var(--gray-400);margin-bottom:24px';
  streak.textContent = '🔥 Max streak: ' + q.maxStreak;
  $('quizEnd').appendChild(streak);
  if (wrong.length) {
    var rl = document.createElement('div');
    rl.className = 'review-list';
    var rlh = document.createElement('h4');
    rlh.textContent = 'Review these words:';
    rl.appendChild(rlh);
    wrong.forEach(function(r) {
      var ri = document.createElement('div');
      ri.className = 'review-item';
      var fr = document.createElement('span');
      fr.className = 'fr';
      fr.textContent = r.word.word;
      var en = document.createElement('span');
      en.className = 'en';
      en.textContent = r.word.meaning;
      ri.appendChild(fr);
      ri.appendChild(en);
      rl.appendChild(ri);
    });
    $('quizEnd').appendChild(rl);
  }
  var acts = document.createElement('div');
  acts.className = 'actions';
  var retryBtn = document.createElement('button');
  retryBtn.className = 'btn btn-primary';
  retryBtn.textContent = '🔄 Try Again';
  retryBtn.onclick = function() { startQuiz(q.type); };
  var doneBtn = document.createElement('button');
  doneBtn.className = 'btn btn-outline';
  doneBtn.textContent = '✓ Done';
  doneBtn.onclick = closeQuiz;
  acts.appendChild(retryBtn);
  acts.appendChild(doneBtn);
  $('quizEnd').appendChild(acts);
  if (pct >= 80) fireConfetti();
}

// === SOUND EFFECTS ===
function playSound(type) {
  if (!('AudioContext' in window || 'webkitAudioContext' in window)) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.value = 0.1;
    if (type === 'correct') {
      osc.frequency.value = 523;
      osc.type = 'sine';
      osc.start();
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.stop(ctx.currentTime + 0.3);
    } else if (type === 'wrong') {
      osc.frequency.value = 200;
      osc.type = 'sawtooth';
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {}
}

// === CONFETTI ===
function fireConfetti() {
  const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff6b9d', '#c9b1ff'];
  for (let i = 0; i < 50; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.top = '-10px';
    el.style.width = (Math.random() * 10 + 5) + 'px';
    el.style.height = (Math.random() * 10 + 5) + 'px';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    el.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
    el.style.setProperty('--dy', (window.innerHeight + 50) + 'px');
    el.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
    el.style.setProperty('--dur', (Math.random() * 0.5 + 0.5) + 's');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

// === WORD BOARD ===
function openWordBoard() {
  $('wbOverlay').classList.add('active');
  document.body.classList.add('overlay-open');
  renderWordBoard();
  trapFocus($('wbOverlay'));
}

function closeWordBoard() {
  $('wbOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
  releaseFocus($('wbOverlay'));
}

if ($('btnWordBoard')) $('btnWordBoard').onclick = openWordBoard;
if ($('wbClose')) $('wbClose').onclick = closeWordBoard;

if ($('wbSearch')) $('wbSearch').oninput = () => renderWordBoard($('wbSearch').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

function renderWordBoard(search) {
  var byCategory = {};
  var norm = function(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  VOCABULARY.forEach(function(w) {
    if (search && !norm(w.word).includes(search) && !norm(w.meaning).includes(search)) return;
    if (!byCategory[w.category]) byCategory[w.category] = [];
    byCategory[w.category].push(w);
  });
  $('wbBody').innerHTML = '';
  var found = false;
  Object.keys(byCategory).forEach(function(cat) {
    found = true;
    var catDiv = document.createElement('div');
    catDiv.className = 'wb-category';
    var catH = document.createElement('h3');
    catH.textContent = cat;
    catDiv.appendChild(catH);
    var wordsDiv = document.createElement('div');
    wordsDiv.className = 'wb-words';
    byCategory[cat].forEach(function(w) {
      var span = document.createElement('span');
      span.className = 'wb-word';
      span.textContent = w.word;
      span.dataset.word = w.word;
      span.onclick = function() { goToWord(this.dataset.word); };
      wordsDiv.appendChild(span);
    });
    catDiv.appendChild(wordsDiv);
    $('wbBody').appendChild(catDiv);
  });
  if (!found) {
    var p = document.createElement('p');
    p.style.cssText = 'text-align:center;color:var(--gray-400);padding:40px';
    p.textContent = 'No words found';
    $('wbBody').appendChild(p);
  }
}

function goToWord(word) {
  const idx = filteredVocab.findIndex(v => v.word === word);
  if (idx !== -1) {
    currentIdx = idx;
    renderWord();
    closeWordBoard();
    if ($('dashOverlay').classList.contains('active')) closeDashboard();
    if ($('analyticsOverlay').classList.contains('active')) closeAnalytics();
    if ($('settingsOverlay').classList.contains('active')) closeSettings();
    if ($('addOverlay').classList.contains('active')) closeAddOverlay();
  } else {
    // Switch to All category and find
    currentCategory = 'All';
    filterWords();
    const newIdx = filteredVocab.findIndex(v => v.word === word);
    if (newIdx !== -1) {
      currentIdx = newIdx;
      renderWord();
    }
    closeWordBoard();
    if ($('dashOverlay').classList.contains('active')) closeDashboard();
    if ($('analyticsOverlay').classList.contains('active')) closeAnalytics();
    if ($('settingsOverlay').classList.contains('active')) closeSettings();
    if ($('addOverlay').classList.contains('active')) closeAddOverlay();
  }
}

// === UTILITIES ===
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function dateDiffDays(a, b) {
  return Math.round((new Date(a) - new Date(b)) / 86400000);
}

// === SRS / FLASHCARD DATA ===
let srsData = {};

function saveSRS() {
  safeSetLocalStorage('srsData', JSON.stringify(srsData));
}
function loadSRS() {
  var d = safeGetLocalStorage('srsData');
  if (d) srsData = safeParseJSON(d, {});
}

// SM-2 algorithm
function sm2(card, quality) {
  const q = quality;
  let { ef, interval, rep } = card;
  if (q < 3) {
    rep = 0;
    interval = 1;
  } else {
    if (rep === 0) interval = 1;
    else if (rep === 1) interval = 6;
    else interval = Math.round(interval * ef);
    rep++;
  }
  ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (ef < 1.3) ef = 1.3;
  const mastered = interval >= 30;
  return {
    ef: Math.round(ef * 100) / 100,
    interval, rep,
    nextReview: daysFromNow(interval),
    lastReview: todayStr(),
    reviewCount: (card.reviewCount || 0) + 1,
    mastered
  };
}

function getSRS(word) {
  if (!srsData[word]) {
    srsData[word] = {
      ef: 2.5, interval: 0, rep: 0,
      nextReview: todayStr(), lastReview: null,
      reviewCount: 0, mastered: false
    };
  }
  return srsData[word];
}

function getDueCount() {
  const today = todayStr();
  return VOCABULARY.filter(w => {
    const s = getSRS(w.word);
    return !s.mastered && s.nextReview <= today;
  }).length;
}

function getNewCount() {
  return VOCABULARY.filter(w => !srsData[w.word] || srsData[w.word].reviewCount === 0).length;
}

function getMasteredCount() {
  return Object.values(srsData).filter(s => s.mastered).length;
}

function getOverdueCount() {
  const today = todayStr();
  return VOCABULARY.filter(w => {
    const s = getSRS(w.word);
    return !s.mastered && s.lastReview && s.nextReview < today;
  }).length;
}

function buildFCQueue() {
  const today = todayStr();
  const overdue = [], dueToday = [], newCards = [];
  VOCABULARY.forEach(w => {
    const s = getSRS(w.word);
    if (s.reviewCount === 0 || !s.lastReview) newCards.push(w);
    else if (s.nextReview < today) overdue.push(w);
    else if (s.nextReview === today) dueToday.push(w);
  });
  return [...shuffle(overdue), ...shuffle(dueToday), ...shuffle(newCards)];
}

// === FLASHCARD UI ===
let fcSession = { queue: [], idx: 0, studied: 0, correct: 0, word: '' };

function openFlashcards() {
  $('flashcardOverlay').classList.add('active');
  document.body.classList.add('overlay-open');
  show($('fcStart')); hide($('fcActive')); hide($('fcEnd'));
  renderFCOverview();
  trapFocus($('flashcardOverlay'));
}

function closeFlashcards() {
  $('flashcardOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
  releaseFocus($('flashcardOverlay'));
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

if ($('btnFlashcards')) $('btnFlashcards').onclick = openFlashcards;
if ($('fcClose')) $('fcClose').onclick = closeFlashcards;
if ($('btnStartReview')) $('btnStartReview').onclick = startFCReview;

function renderFCOverview() {
  const total = VOCABULARY.length;
  const due = getDueCount();
  const newCount = getNewCount();
  const overdue = getOverdueCount();
  const mastered = getMasteredCount();

  let html = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:320px;margin:0 auto">`;
  html += `<div style="background:var(--gray-100);border-radius:var(--radius-sm);padding:16px;text-align:center"><div style="font-size:1.8rem;font-weight:800;color:var(--navy)">${total}</div><div style="font-size:0.8rem;color:var(--gray-400)">Total Words</div></div>`;
  html += `<div style="background:var(--green-bg);border-radius:var(--radius-sm);padding:16px;text-align:center"><div style="font-size:1.8rem;font-weight:800;color:var(--green)">${mastered}</div><div style="font-size:0.8rem;color:var(--gray-400)">Mastered</div></div>`;
  html += `<div style="background:var(--blue-bg);border-radius:var(--radius-sm);padding:16px;text-align:center"><div style="font-size:1.8rem;font-weight:800;color:var(--blue)">${due}</div><div style="font-size:0.8rem;color:var(--gray-400)">Due Today</div></div>`;
  html += `<div style="background:var(--red-bg);border-radius:var(--radius-sm);padding:16px;text-align:center"><div style="font-size:1.8rem;font-weight:800;color:var(--red)">${overdue}</div><div style="font-size:0.8rem;color:var(--gray-400)">Overdue</div></div>`;
  html += `</div>`;
  html += `<p style="margin-top:16px;font-size:0.85rem;color:var(--gray-400)">${newCount} new words available</p>`;
  $('fcOverview').innerHTML = html;

  const btn = $('btnStartReview');
  if (due + newCount === 0) {
    btn.textContent = '✅ All caught up!';
    btn.disabled = true;
    btn.style.opacity = '0.5';
  } else {
    btn.textContent = `▶ Start Review (${Math.min(due + newCount, 20)} cards)`;
    btn.disabled = false;
    btn.style.opacity = '1';
  }
}

function startFCReview() {
  const queue = buildFCQueue().slice(0, 20);
  if (!queue.length) return;
  fcSession = { queue, idx: 0, studied: 0, correct: 0, word: '' };
  hide($('fcStart')); show($('fcActive')); hide($('fcEnd'));
  prefetchImagesForWords(queue).then(() => renderFCQuestion());
}

function renderFCQuestion() {
  var queue = fcSession.queue;
  var idx = fcSession.idx;
  if (idx >= queue.length) { endFCReview(); return; }
  var w = queue[idx];
  fcSession.word = w.word;
  var card = getSRS(w.word);

  $('fcCount').textContent = 'Card ' + (idx + 1) + ' of ' + queue.length;
  $('fcScore').textContent = fcSession.studied > 0 ? Math.round(fcSession.correct / fcSession.studied * 100) + '% accuracy' : '';
  $('fcProgress').style.width = (idx / queue.length * 100) + '%';

  var qType = Math.floor(Math.random() * 2);
  var frontHTML, backHTML;
  var examplesHTML = '';
  if (w.examples && w.examples.length) {
    var exDiv = document.createElement('div');
    exDiv.className = 'fc-examples';
    var exTitle = document.createElement('div');
    exTitle.className = 'fc-examples-title';
    exTitle.textContent = 'Examples';
    exDiv.appendChild(exTitle);
    w.examples.forEach(function(ex) {
      var exRow = document.createElement('div');
      exRow.className = 'fc-example';
      exRow.style.cursor = 'pointer';
      exRow.dataset.speak = ex;
      exRow.onclick = function(e) {
        e.stopPropagation();
        speakWord(this.dataset.speak);
      };
      var sp = document.createElement('span');
      sp.style.cssText = 'display:flex;align-items:center;gap:8px';
      var arrow = document.createElement('span');
      arrow.style.fontSize = '1.1em';
      arrow.textContent = '▶';
      var exText = document.createElement('span');
      exText.textContent = ex;
      sp.appendChild(arrow);
      sp.appendChild(exText);
      exRow.appendChild(sp);
      exDiv.appendChild(exRow);
    });
    examplesHTML = exDiv.outerHTML;
  }
  var categoryIcon = getCategoryIcon(w.category);
  if (qType === 0) {
    var _fcImg0 = getWordImage(w);
    var frontParts0 = [];
    frontParts0.push('<div class="fc-cat">' + sanitizeHTML(categoryIcon + ' ' + w.category) + '</div>');
    if (_fcImg0) {
      frontParts0.push('<div class="fc-img" data-word="' + sanitizeHTML(w.word) + '"><img src="' + sanitizeHTML(_fcImg0) + '" alt="' + sanitizeHTML(w.word) + '" loading="lazy" onerror="imgFallback(this)"></div>');
    }
    frontParts0.push('<div class="fc-word">' + sanitizeHTML(w.word) + '</div>');
    frontParts0.push('<div class="fc-ipa">' + sanitizeHTML(w.ipa) + '</div>');
    frontParts0.push('<div class="fc-hint">What does this mean?</div>');
    frontHTML = frontParts0.join('');
    backHTML = '<div class="fc-meaning">' + sanitizeHTML(w.meaning) + '</div><div class="fc-note">' + sanitizeHTML(w.note || '') + '</div>' + examplesHTML;
  } else {
    var _fcImg1 = getWordImage(w);
    var frontParts1 = [];
    frontParts1.push('<div class="fc-cat">' + sanitizeHTML(categoryIcon + ' ' + w.category) + '</div>');
    if (_fcImg1) {
      frontParts1.push('<div class="fc-img" data-word="' + sanitizeHTML(w.word) + '"><img src="' + sanitizeHTML(_fcImg1) + '" alt="' + sanitizeHTML(w.meaning) + '" loading="lazy" onerror="imgFallback(this)"></div>');
    }
    frontParts1.push('<div class="fc-word" style="font-size:1.4rem">' + sanitizeHTML(w.meaning) + '</div>');
    frontParts1.push('<div class="fc-hint">How do you say this in French?</div>');
    frontHTML = frontParts1.join('');
    backHTML = '<div class="fc-meaning">' + sanitizeHTML(w.word) + '</div><div class="fc-ipa">' + sanitizeHTML(w.ipa) + '</div><div class="fc-note">' + sanitizeHTML(w.note || '') + '</div>' + examplesHTML;
  }

  var pGood = sm2(Object.assign({}, card), 3);
  var pEasy = sm2(Object.assign({}, card), 4);
  var pPerfect = sm2(Object.assign({}, card), 5);
  $('fcGoodInterval').textContent = pGood.interval >= 30 ? Math.round(pGood.interval / 30) + 'mo' : pGood.interval + 'd';
  $('fcEasyInterval').textContent = pEasy.interval >= 30 ? Math.round(pEasy.interval / 30) + 'mo' : pEasy.interval + 'd';
  $('fcPerfectInterval').textContent = pPerfect.interval >= 30 ? Math.round(pPerfect.interval / 30) + 'mo' : pPerfect.interval + 'd';

  $('fcCardArea').innerHTML = '';
  var cardContainer = document.createElement('div');
  cardContainer.className = 'fc-card-container';
  cardContainer.id = 'fcCardContainer';
  var cardInner = document.createElement('div');
  cardInner.className = 'fc-card-inner';
  cardInner.id = 'fcCardInner';
  var front = document.createElement('div');
  front.className = 'fc-face fc-front';
  front.innerHTML = frontHTML;
  var back = document.createElement('div');
  back.className = 'fc-face fc-back';
  back.innerHTML = backHTML;
  cardInner.appendChild(front);
  cardInner.appendChild(back);
  cardContainer.appendChild(cardInner);
  $('fcCardArea').appendChild(cardContainer);
  var speakBtn = document.createElement('button');
  speakBtn.className = 'fc-speak-btn';
  speakBtn.id = 'fcSpeakBtn';
  speakBtn.title = 'Listen to pronunciation';
  speakBtn.textContent = '🔊';
  $('fcCardArea').appendChild(speakBtn);

  $('fcRatingBar').style.display = 'none';
  updateFCStats();

  var container = $('fcCardContainer');
  container.onclick = function() { flipFCCard(); };

  var touchStartY = 0;
  container.addEventListener('touchstart', function(e) { touchStartY = e.touches[0].clientY; }, { passive: true });
  container.addEventListener('touchend', function(e) {
    var dy = touchStartY - e.changedTouches[0].clientY;
    var inner = $('fcCardInner');
    if (!inner.classList.contains('flipped')) {
      if (dy > 50) flipFCCard();
    } else {
      if (dy > 50) rateFCCard(3);
      else if (dy < -50) rateFCCard(0);
    }
  }, { passive: true });
}

function flipFCCard() {
  const inner = $('fcCardInner');
  if (!inner) return;
  inner.classList.toggle('flipped');
  $('fcRatingBar').style.display = inner.classList.contains('flipped') ? '' : 'none';
}

function rateFCCard(quality) {
  const w = fcSession.queue[fcSession.idx];
  const card = getSRS(w.word);
  const updated = sm2(card, quality);
  srsData[w.word] = updated;
  saveSRS();
  updateStats();
  fcSession.studied++;
  if (quality >= 3) { fcSession.correct++; addXP(GAMIFICATION.XP_PER_FLASHCARD); }
  fcSession.idx++;
  setTimeout(() => {
    renderFCQuestion();
  }, 200);
}

function updateFCStats() {
  const { studied, correct } = fcSession;
  $('fcSessionStats').innerHTML = studied > 0
    ? `Studied: <span>${studied}</span> · Correct: <span>${correct}</span> · Accuracy: <span>${Math.round(correct / studied * 100)}%</span>`
    : 'Tap the card to flip it';
}

if ($('fcRatingBar')) $('fcRatingBar').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-q]');
  if (btn) rateFCCard(parseInt(btn.dataset.q));
});

document.addEventListener('click', (e) => {
  if (e.target.id === 'fcSpeakBtn' || e.target.closest('#fcSpeakBtn')) {
    if (fcSession.idx < fcSession.queue.length) {
      speakWord(fcSession.queue[fcSession.idx].word);
    }
  }
});

function endFCReview() {
  hide($('fcActive')); show($('fcEnd'));
  var studied = fcSession.studied;
  var correct = fcSession.correct;
  var pct = studied > 0 ? Math.round(correct / studied * 100) : 0;
  var mastered = getMasteredCount();
  $('fcEnd').innerHTML = '';
  var big = document.createElement('div');
  big.className = 'score-big';
  big.textContent = correct + '/' + studied;
  $('fcEnd').appendChild(big);
  var lbl = document.createElement('div');
  lbl.className = 'score-label';
  lbl.textContent = 'cards correct';
  $('fcEnd').appendChild(lbl);
  var pctEl = document.createElement('div');
  pctEl.className = 'score-pct ' + (pct >= 80 ? 'great' : pct >= 50 ? 'ok' : 'bad');
  pctEl.textContent = pct + '%';
  $('fcEnd').appendChild(pctEl);
  var p1 = document.createElement('p');
  p1.style.cssText = 'color:var(--gray-400);margin-bottom:8px';
  p1.textContent = '🎉 ' + mastered + ' words mastered total!';
  $('fcEnd').appendChild(p1);
  var p2 = document.createElement('p');
  p2.style.cssText = 'color:var(--gray-400);margin-bottom:24px;font-size:0.85rem';
  p2.textContent = 'Cards are scheduled using SM-2 spaced repetition. Come back tomorrow for your next review!';
  $('fcEnd').appendChild(p2);
  var acts = document.createElement('div');
  acts.className = 'actions';
  var retryBtn = document.createElement('button');
  retryBtn.className = 'btn btn-primary';
  retryBtn.id = 'fcRetryBtn';
  retryBtn.textContent = '🔄 Review More';
  retryBtn.onclick = function() { hide($('fcEnd')); show($('fcStart')); renderFCOverview(); };
  var doneBtn = document.createElement('button');
  doneBtn.className = 'btn btn-outline';
  doneBtn.id = 'fcDoneBtn';
  doneBtn.style.color = 'var(--gray-600)';
  doneBtn.textContent = '✓ Done';
  doneBtn.onclick = closeFlashcards;
  acts.appendChild(retryBtn);
  acts.appendChild(doneBtn);
  $('fcEnd').appendChild(acts);
}

// === PROGRESS SAVING ===
let progress = {
  quizScores: [],
  streak: 0,
  lastStudyDate: null,
  wordsStudied: {},
  totalStudyDays: 0
};

function saveProgress() {
  safeSetLocalStorage('frenchProgress', JSON.stringify(progress));
}

function loadProgress() {
  var d = safeGetLocalStorage('frenchProgress');
  if (d) progress = safeParseJSON(d, progress);
  // Update streak
  const today = todayStr();
  if (progress.lastStudyDate) {
    const diff = dateDiffDays(today, progress.lastStudyDate);
    if (diff > 1) progress.streak = 0;
    else if (diff === 1) progress.streak++;
  }
}

function recordQuizScore(score, total, type) {
  progress.quizScores.push({
    score, total, type,
    date: todayStr(),
    pct: Math.round((score / total) * 100)
  });
  if (progress.quizScores.length > 50) progress.quizScores = progress.quizScores.slice(-50);
  progress.lastStudyDate = todayStr();
  saveProgress();
}

function recordWordStudied(word) {
  if (!progress.wordsStudied[word]) {
    progress.wordsStudied[word] = { count: 0, lastSeen: null };
  }
  progress.wordsStudied[word].count++;
  progress.wordsStudied[word].lastSeen = todayStr();
  progress.lastStudyDate = todayStr();
  if (Object.keys(progress.wordsStudied).length % 5 === 0) saveProgress();
}

function getStreak() { return progress.streak; }
function getQuizHistory() { return progress.quizScores.slice(-10).reverse(); }
function getWordsStudiedCount() { return Object.keys(progress.wordsStudied).length; }

function updateStats() {
  $('statStreak').textContent = getStreak();
  $('statWords').textContent = getWordsStudiedCount();
  $('statQuizzes').textContent = progress.quizScores.length;
  $('statMastered').textContent = getMasteredCount();
}

// === ADD WORD FEATURE ===
var _addTranslateDebounce = null;

function loadCustomWords() {
  var saved = safeParseJSON(safeGetLocalStorage('customFrenchWords') || '[]', []);
  saved.forEach(function(w) { VOCABULARY.push(w); });
}

function saveCustomWord(wordObj) {
  var saved = safeParseJSON(safeGetLocalStorage('customFrenchWords') || '[]', []);
  saved.push(wordObj);
  safeSetLocalStorage('customFrenchWords', JSON.stringify(saved));
}

function getAllVocab() { return VOCABULARY; }

function getAllCategories() {
  return [...new Set(VOCABULARY.map(function(v) { return v.category; }))];
}

function translateFRtoEN(text) {
  return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=en&dt=t&q=' + encodeURIComponent(text))
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data && data[0] && data[0][0] && data[0][0][0]) return data[0][0][0];
      return '';
    })
    .catch(function() { return ''; });
}

function translateENtoFR(text) {
  return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=' + encodeURIComponent(text))
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data && data[0] && data[0][0] && data[0][0][0]) return data[0][0][0];
      return '';
    })
    .catch(function() { return ''; });
}

function generateExampleSentence(word) {
  // Simple example templates
  var templates = [
    'C\'est ' + word + '.',
    'J\'aime ' + word + '.',
    'Le ' + word + ' est bien.',
    'Tu connais ' + word + ' ?',
    word + ' est important.'
  ];
  return templates[Math.floor(Math.random() * templates.length)];
}

function isDuplicateWord(word) {
  var lower = word.trim().toLowerCase();
  return VOCABULARY.some(function(v) {
    return v.word.trim().toLowerCase() === lower;
  });
}

function buildAddOverlay() {
  var cats = getAllCategories();
  var container = $('addCategoryOptions');
  container.innerHTML = '';
  // Add "My Words" as default custom category, plus all existing
  var allCats = cats.indexOf('My Words') === -1 ? ['My Words'].concat(cats) : cats;
  allCats.forEach(function(c, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-opt' + (c === 'My Words' || i === 0 ? ' selected' : '');
    btn.textContent = getCategoryIcon(c) + ' ' + c;
    btn.onclick = function() {
      container.querySelectorAll('.cat-opt').forEach(function(b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
    };
    container.appendChild(btn);
  });
}

function openAddOverlay() {
  $('addOverlay').classList.add('active');
  $('addWordInput').value = '';
  $('addMeaningInput').value = '';
  $('addNoteInput').value = '';
  $('addMeaningInput').placeholder = 'Auto-translated, or type your own';
  $('addMeaningInput').readOnly = false;
  $('autoMeaningBadge').style.display = 'none';
  $('addExistingHint').style.display = 'none';
  $('addStatus').textContent = '';
  $('addStatus').className = '';
  $('addBtn').disabled = false;
  buildAddOverlay();
  trapFocus($('addOverlay'));
  setTimeout(function() { $('addWordInput').focus(); }, 300);
}

function closeAddOverlay() {
  $('addOverlay').classList.remove('active');
  releaseFocus($('addOverlay'));
  _addTranslateDebounce = null;
}

function handleAddWordInput() {
  var val = $('addWordInput').value.trim();
  if (!val) {
    $('addMeaningInput').value = '';
    $('addMeaningInput').placeholder = 'Auto-translated, or type your own';
    $('autoMeaningBadge').style.display = 'none';
    $('addExistingHint').style.display = 'none';
    return;
  }

  // Check duplicate
  if (isDuplicateWord(val)) {
    $('addExistingHint').style.display = 'block';
  } else {
    $('addExistingHint').style.display = 'none';
  }

  // Debounce auto-translate
  clearTimeout(_addTranslateDebounce);
  _addTranslateDebounce = setTimeout(function() {
    $('addMeaningInput').readOnly = true;
    $('addMeaningInput').value = '';
    $('addMeaningInput').placeholder = 'Translating...';
    $('addMeaningInput').classList.add('add-translating');

    translateFRtoEN(val).then(function(meaning) {
      $('addMeaningInput').classList.remove('add-translating');
      if (meaning) {
        $('addMeaningInput').value = meaning;
        $('addMeaningInput').readOnly = false;
        $('autoMeaningBadge').style.display = 'inline-flex';
        $('addMeaningInput').placeholder = 'Auto-translated, or type your own';
      } else {
        $('addMeaningInput').readOnly = false;
        $('addMeaningInput').placeholder = 'Translation failed — type manually';
      }
    }).catch(function() {
      $('addMeaningInput').classList.remove('add-translating');
      $('addMeaningInput').readOnly = false;
      $('addMeaningInput').placeholder = 'Translation failed — type manually';
    });
  }, 600);
}

function handleAddWord() {
  var word = $('addWordInput').value.trim();
  var meaning = $('addMeaningInput').value.trim();
  var note = $('addNoteInput').value.trim();

  if (!word) {
    $('addStatus').textContent = 'Enter a word or sentence first.';
    $('addStatus').className = 'error';
    return;
  }

  if (!meaning) {
    $('addStatus').textContent = 'Enter the English meaning.';
    $('addStatus').className = 'error';
    return;
  }

  if (isDuplicateWord(word)) {
    $('addStatus').textContent = 'This word already exists!';
    $('addStatus').className = 'error';
    return;
  }

  // Get selected category
  var selectedCat = 'My Words';
  var selBtn = $('addCategoryOptions').querySelector('.cat-opt.selected');
  if (selBtn) {
    var txt = selBtn.textContent.trim();
    // Remove emoji prefix
    selectedCat = txt.replace(/^[^\s]+\s/, '');
  }

  // Auto-generate examples
  var example1 = generateExampleSentence(word);
  var example2 = 'Cela m\'aide à apprendre ' + word + '.';

  var newWord = {
    word: word,
    ipa: '/.../', // placeholder — user can learn pronunciation via audio
    category: selectedCat,
    meaning: meaning,
    examples: [example1, example2],
    note: note || 'User-added word'
  };

  // Add to VOCABULARY and persist
  VOCABULARY.push(newWord);
  saveCustomWord(newWord);

  // Refresh everything
  filterWords();
  renderCategories();
  // Navigate to the new word
  var newIdx = VOCABULARY.indexOf(newWord);
  currentCategory = 'All';
  filterWords();
  currentIdx = filteredVocab.indexOf(newWord);
  if (currentIdx === -1) currentIdx = 0;
  renderWord();
  updateStats();

  // Re-select "All" category
  var allPill = $('categoriesBar').querySelector('.pill[data-cat="All"]');
  if (allPill) {
    $('categoriesBar').querySelectorAll('.pill').forEach(function(p) { p.classList.remove('active'); });
    allPill.classList.add('active');
  }

  $('addStatus').textContent = 'Added! Playing pronunciation...';
  $('addStatus').className = 'success';
  $('addBtn').disabled = true;

  // No auto-play - user presses play button

  // Close after brief delay
  setTimeout(function() { closeAddOverlay(); }, 1800);
}

// Wire up Add Word overlay
function initAddWordFeature() {
  if ($('btnAddWord')) $('btnAddWord').onclick = openAddOverlay;
  if ($('addOverlayClose')) $('addOverlayClose').onclick = closeAddOverlay;
  if ($('addOverlay')) $('addOverlay').onclick = function(e) {
    if (e.target === $('addOverlay')) closeAddOverlay();
  };
  if ($('addWordInput')) $('addWordInput').oninput = handleAddWordInput;
  if ($('addBtn')) $('addBtn').onclick = handleAddWord;
}

// === DATA LOADER ===
async function loadData() {
  try {
    VOCABULARY = Array.isArray(vocabularyData) ? vocabularyData : [];
  } catch(e) {
    console.error("Failed to load vocabulary:", e);
  }
  try {
    COURSE_CHAPTERS = Array.isArray(courseChaptersData) ? courseChaptersData : [];
  } catch(e) {
    console.error("Failed to load course chapters:", e);
  }
}

// === FOCUS TRAPPING ===
var _focusedBeforeOverlay = null;
function trapFocus(overlayEl) {
  _focusedBeforeOverlay = document.activeElement;
  var focusable = overlayEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (focusable.length) focusable[0].focus();
  overlayEl._trapHandler = function(e) {
    if (e.key !== 'Tab') return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey) { if (document.activeElement === first) { last.focus(); e.preventDefault(); } }
    else { if (document.activeElement === last) { first.focus(); e.preventDefault(); } }
  };
  overlayEl.addEventListener('keydown', overlayEl._trapHandler);
}
function releaseFocus(overlayEl) {
  if (overlayEl && overlayEl._trapHandler) {
    overlayEl.removeEventListener('keydown', overlayEl._trapHandler);
    overlayEl._trapHandler = null;
  }
  if (_focusedBeforeOverlay) { _focusedBeforeOverlay.focus(); _focusedBeforeOverlay = null; }
}

// === EVENT DELEGATION ===
document.addEventListener('click', function(e) {
  var el = e.target.closest('[data-action]');
  if (el) {
    var action = el.dataset.action;
    if (action === 'open-dashboard') { openDashboard(); toggleHamburger(); }
    else if (action === 'open-course') { openCourse(); toggleHamburger(); }
    else if (action === 'open-flashcards') { openFlashcards(); toggleHamburger(); }
    else if (action === 'open-word-board') { openWordBoard(); toggleHamburger(); }
    else if (action === 'open-quiz') { openQuiz(); toggleHamburger(); }
    else if (action === 'open-analytics') { openAnalytics(); toggleHamburger(); }
    else if (action === 'open-add-word') { openAddOverlay(); toggleHamburger(); }
    else if (action === 'open-settings') { openSettings(); toggleHamburger(); }
    else if (action === 'close-course') { closeCourse(); }
    else if (action === 'close-analytics') { closeAnalytics(); }
    else if (action === 'close-settings') { closeSettings(); }
    else if (action === 'close-dashboard') { closeDashboard(); }
    return;
  }
  if (e.target.id === 'hamburgerBtn' || e.target.closest('#hamburgerBtn')) { toggleHamburger(); return; }
  if (e.target.id === 'catScrollLeft' || e.target.closest('#catScrollLeft')) { scrollCategories(-1); return; }
  if (e.target.id === 'catScrollRight' || e.target.closest('#catScrollRight')) { scrollCategories(1); return; }
  var levelPill = e.target.closest('.course-level-pill');
  if (levelPill) { courseFilterLevel(levelPill.dataset.level); return; }
});

// === INIT ===
var _bootStarted = false;
function _boot() {
  if (_bootStarted) return;
  _bootStarted = true;
  loadData().then(function() {
  try {
    loadCustomWords();
    loadSRS();
    loadProgress();
    filterWords();
    renderCategories();
    renderWord();
    updateStats();
    initAddWordFeature();
  } catch(e) {
    console.error('Init failed:', e);
    var el = document.getElementById('main') || document.querySelector('.main');
    if (el) {
      el.innerHTML = '';
      var errDiv = document.createElement('div');
      errDiv.style.cssText = 'padding:40px;text-align:center;font-family:sans-serif';
      var errH = document.createElement('h2');
      errH.textContent = 'App failed to start';
      var errP = document.createElement('p');
      errP.style.cssText = 'color:#666;margin:12px 0';
      errP.textContent = e.message || 'Unknown error';
      var errHint = document.createElement('p');
      errHint.style.cssText = 'color:#999;font-size:0.85rem';
      errHint.textContent = 'Try refreshing or using Chrome.';
      errDiv.appendChild(errH);
      errDiv.appendChild(errP);
      errDiv.appendChild(errHint);
      el.appendChild(errDiv);
    }
  }
  });
}
export function initApp() {
  _boot();
}
// Self-boot fallback for direct module usage (also covered by main.js -> initApp).
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _boot);
} else {
  _boot();
}

// === COURSE MODULE (additive, does not touch existing code) ===
let COURSE_CHAPTERS = [];
let courseState = { view: 'list', level: 'all', currentChapter: 0 };

function openCourse() {
  var ov = document.getElementById('courseOverlay');
  if (ov) { ov.classList.add('active'); ov.style.display = 'flex'; }
  courseRenderList();
}
function closeCourse() {
  var ov = document.getElementById('courseOverlay');
  if (ov) { ov.classList.remove('active'); ov.style.display = 'none'; }
}
function courseFilterLevel(lvl) {
  courseState.level = lvl;
  document.querySelectorAll('.course-level-pill').forEach(function(p) {
    p.classList.toggle('active', p.getAttribute('data-level') === lvl);
  });
  if (courseState.view === 'list') courseRenderList();
}
function courseRenderList() {
  courseState.view = 'list';
  document.getElementById('courseHeaderTitle').textContent = 'French Course (A0→A2)';
  var filtered = courseState.level === 'all' ? COURSE_CHAPTERS : COURSE_CHAPTERS.filter(function(c) { return c.level === courseState.level; });
  var body = document.getElementById('courseBody');
  body.innerHTML = '';
  var listDiv = document.createElement('div');
  listDiv.className = 'course-chapter-list';
  filtered.forEach(function(ch) {
    var realIdx = COURSE_CHAPTERS.indexOf(ch);
    var item = document.createElement('div');
    item.className = 'course-chapter-item';
    item.dataset.idx = realIdx;
    item.onclick = function() { courseShowChapter(parseInt(this.dataset.idx)); };
    var numDiv = document.createElement('div');
    numDiv.className = 'course-chapter-num';
    numDiv.textContent = ch.id;
    var infoDiv = document.createElement('div');
    infoDiv.className = 'course-chapter-info';
    var titleDiv = document.createElement('div');
    titleDiv.className = 'course-chapter-title';
    titleDiv.textContent = ch.title;
    infoDiv.appendChild(titleDiv);
    if (ch.description) {
      var descDiv = document.createElement('div');
      descDiv.className = 'course-chapter-desc';
      descDiv.textContent = ch.description;
      infoDiv.appendChild(descDiv);
    }
    var badge = document.createElement('span');
    badge.className = 'course-level-badge cl-' + ch.level.toLowerCase();
    badge.textContent = ch.level;
    item.appendChild(numDiv);
    item.appendChild(infoDiv);
    item.appendChild(badge);
    listDiv.appendChild(item);
  });
  body.appendChild(listDiv);
}
function courseShowChapter(idx) {
  courseState.view = 'lesson';
  courseState.currentChapter = idx;
  var ch = COURSE_CHAPTERS[idx];
  document.getElementById('courseHeaderTitle').textContent = 'Ch' + ch.id + ': ' + ch.title.substring(0, 40);
  var body = document.getElementById('courseBody');
  body.innerHTML = '';
  var viewDiv = document.createElement('div');
  viewDiv.className = 'course-lesson-view';
  var headerDiv = document.createElement('div');
  headerDiv.className = 'course-lesson-header';
  var backBtn = document.createElement('button');
  backBtn.className = 'course-back-btn';
  backBtn.textContent = '‹';
  backBtn.onclick = courseRenderList;
  var titleDiv = document.createElement('div');
  titleDiv.className = 'course-lesson-title';
  titleDiv.textContent = ch.title;
  var badge = document.createElement('span');
  badge.className = 'course-level-badge cl-' + ch.level.toLowerCase();
  badge.textContent = ch.level;
  headerDiv.appendChild(backBtn);
  headerDiv.appendChild(titleDiv);
  headerDiv.appendChild(badge);
  var contentDiv = document.createElement('div');
  contentDiv.className = 'course-lesson-content';
  ch.sections.forEach(function(s) {
    if (s.html) {
      var wrapper = document.createElement('div');
      wrapper.innerHTML = s.html;
      contentDiv.appendChild(wrapper);
    }
  });
  var navDiv = document.createElement('div');
  navDiv.className = 'course-lesson-nav';
  var prevBtn = document.createElement('button');
  prevBtn.className = 'course-nav-btn';
  prevBtn.textContent = '‹ Previous';
  prevBtn.disabled = idx === 0;
  if (!prevBtn.disabled) prevBtn.onclick = function() { courseShowChapter(Math.max(0, idx - 1)); };
  var progressText = document.createElement('span');
  progressText.className = 'course-progress-text';
  progressText.textContent = (idx + 1) + ' / ' + COURSE_CHAPTERS.length;
  var nextBtn = document.createElement('button');
  nextBtn.className = 'course-nav-btn';
  nextBtn.textContent = 'Next ›';
  nextBtn.disabled = idx === COURSE_CHAPTERS.length - 1;
  if (!nextBtn.disabled) nextBtn.onclick = function() { courseShowChapter(Math.min(COURSE_CHAPTERS.length - 1, idx + 1)); };
  navDiv.appendChild(prevBtn);
  navDiv.appendChild(progressText);
  navDiv.appendChild(nextBtn);
  viewDiv.appendChild(headerDiv);
  viewDiv.appendChild(contentDiv);
  viewDiv.appendChild(navDiv);
  body.appendChild(viewDiv);
  body.scrollTop = 0;
  courseAddAudio();
}
// Close on backdrop click
document.addEventListener('DOMContentLoaded', function() {
  var ov = document.getElementById('courseOverlay');
  if (ov) {
    ov.addEventListener('click', function(e) {
      if (e.target === ov) closeCourse();
    });
  }
});


// Course-specific speak that manages its own visual state
function courseSpeak(text, onEnd) {
  stopAudio();
  setTimeout(function() {
    androidReady = !!(window.AndroidTTS && window.AndroidTTS.isReady && window.AndroidTTS.isReady());
    if (androidReady) {
      var id = 'c' + (++_ttsId);
      _ttsCb[id] = { start: function(){}, done: function(){ if(onEnd) onEnd(); }, fail: function(){ _courseWebSpeak(text, onEnd); } };
      try { window.AndroidTTS.speak(text, id); return; } catch(e) {}
    }
    _courseWebSpeak(text, onEnd);
  }, 50);
}
function _courseWebSpeak(text, onEnd) {
  var url = audioMap[text] || ('https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(text) + '&tl=fr&client=gtx');
  if (window.currentAudio) { try { window.currentAudio.pause(); } catch(e) {} }
  var audio = new Audio();
  audio.referrerPolicy = 'no-referrer';
  audio.src = url;
  window.currentAudio = audio;
  try {
    var rate = parseFloat(document.getElementById('voiceRate') ? document.getElementById('voiceRate').value : 1.0) || 1.0;
    if (Math.abs(rate - 1.0) > 0.05) audio.playbackRate = rate;
  } catch(e) {}
  var fallback = function() {
    window.currentAudio = null;
    if (onEnd) onEnd();
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        var utt = new SpeechSynthesisUtterance(text);
        utt.lang = 'fr-FR';
        utt.rate = _ttsRate();
        if (window._bestFrVoice) utt.voice = window._bestFrVoice;
        window.speechSynthesis.speak(utt);
      } catch(e) {}
    }
  };
  audio.onended = function() { window.currentAudio = null; if (onEnd) onEnd(); };
  audio.onerror = fallback;
  var p = audio.play();
  if (p) p.catch(fallback);
}
// === COURSE AUDIO (additive) ===
function courseAddAudio() {
  var body = document.getElementById('courseBody');
  if (!body) return;

  // A) Add play buttons to French words in <em> tags inside lesson content
  var ems = body.querySelectorAll('.course-lesson-content em, .course-lesson-content strong');
  for (var i = 0; i < ems.length; i++) {
    var el = ems[i];
    var text = el.textContent.trim();
    // Only add button if it looks like a French word/phrase (not parenthetical English)
    if (!text || text.length < 2 || text.match(/^[()\d\s.,:;!?-]+$/) || el.querySelector('.course-audio-btn')) continue;
    // Skip if parent already has a play button
    var btn = document.createElement('button');
    btn.className = 'course-audio-btn';
    btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M19.07 4.93a10 10 0 010 14.14"/><path d="M15.54 8.46a5 5 0 010 7.07"/></svg>';
    btn.title = 'Listen: ' + text;
    btn.setAttribute('data-speak', text);
    btn.onclick = function(e) {
      e.stopPropagation();
      var txt = this.getAttribute('data-speak');
      speak(txt, { btn: this });
    };
    el.appendChild(btn);
  }

  // B) Make table rows clickable to play the French sentence
  var rows = body.querySelectorAll('.course-lesson-content tr');
  for (var j = 0; j < rows.length; j++) {
    var row = rows[j];
    if (row.querySelector('th') || row.getAttribute('data-audio-bound')) continue;
    // Skip header rows
    var cells = row.querySelectorAll('td');
    if (cells.length === 0) continue;
    row.setAttribute('data-audio-bound', '1');
    // Find the most French-looking cell (longest non-English-dominant text)
    var bestText = '';
    for (var k = 0; k < cells.length; k++) {
      var t = cells[k].textContent.trim();
      if (t.length > bestText.length && !t.match(/^[\d\s.,:;!?()\-]+$/)) bestText = t;
    }
    if (bestText && bestText.length >= 2) {
      row.classList.add('course-sentence-row');
      row.setAttribute('data-speak', bestText);
      row.onclick = function(e) {
        // Don't trigger if clicking a play button inside
        if (e.target.classList && e.target.classList.contains('course-audio-btn')) return;
        var txt = this.getAttribute('data-speak');
        // Remove playing class from all rows first
        var all = document.querySelectorAll('.course-sentence-row.playing');
        for (var m = 0; m < all.length; m++) all[m].classList.remove('playing');
        this.classList.add('playing');
        var self = this;
        courseSpeak(txt, function() { self.classList.remove('playing'); });
      };
    }
  }

  // C) Make list items with French content clickable
  var lis = body.querySelectorAll('.course-lesson-content li');
  for (var n = 0; n < lis.length; n++) {
    var li = lis[n];
    if (li.getAttribute('data-audio-bound')) continue;
    var liText = li.textContent.trim();
    // Only for items that look like sentences or have French content
    if (liText.length < 3 || li.querySelector('.course-audio-btn') || li.querySelector('.course-sentence-row')) continue;
    // Check if item contains French-looking content (has accented chars or common French words)
    if (liText.match(/[éèêëàâäùûüôöîïçœæ]/i) || liText.match(/\b(je|tu|il|elle|nous|vous|ils|elles|est|sont|avoir|faire|aller|dire|pouvoir|vouloir|devoir|savoir|parler|manger|boire)\b/i)) {
      li.setAttribute('data-audio-bound', '1');
      li.classList.add('course-sentence-row');
      li.setAttribute('data-speak', liText);
      li.onclick = function(e) {
        if (e.target.classList && e.target.classList.contains('course-audio-btn')) return;
        var txt = this.getAttribute('data-speak');
        var all = document.querySelectorAll('.course-sentence-row.playing');
        for (var m = 0; m < all.length; m++) all[m].classList.remove('playing');
        this.classList.add('playing');
        var self = this;
        courseSpeak(txt, function() { self.classList.remove('playing'); });
      };
    }
  }
}


// === GAMIFICATION ENGINE ===
const GAMIFICATION = {
  XP_PER_CORRECT: 10,
  XP_PER_FLASHCARD: 5,
  XP_PER_LESSON: 25,
  XP_PER_QUIZ_PERFECT: 50,
  XP_PER_STREAK: 15,
  LEVEL_XP: [0,50,150,300,500,800,1200,1800,2500,3500,5000,7000,10000,14000,20000]
};

let gamState = {
  xp: 0,
  level: 1,
  gems: 0,
  dailyXP: 0,
  dailyGoal: 20,
  dailyQuestsDone: [false,false,false],
  wordsStudiedToday: 0,
  questsCompleted: 0,
  achievements: []
};

function loadGamState() {
  var d = safeGetLocalStorage('gamState');
  if (d) {
    var parsed = safeParseJSON(d, null);
    if (parsed) {
      Object.assign(gamState, parsed);
      var today = todayStr();
      if (gamState._lastDay !== today) {
        gamState.dailyXP = 0;
        gamState.wordsStudiedToday = 0;
        gamState.dailyQuestsDone = [false,false,false];
        gamState._lastDay = today;
      }
    }
  }
  gamState.dailyGoal = getSettings().dailyGoal;
}

function saveGamState() {
  gamState._lastDay = todayStr();
  safeSetLocalStorage('gamState', JSON.stringify(gamState));
}

function addXP(amount) {
  gamState.xp += amount;
  gamState.dailyXP += amount;
  const oldLevel = gamState.level;
  gamState.level = getLevelForXP(gamState.xp);
  if (gamState.level > oldLevel) showLevelUp(gamState.level);
  saveGamState();
  updateHeaderBadges();
  showXPFloat(amount);
  checkDailyGoal();
}

function getLevelForXP(xp) {
  for (let i = GAMIFICATION.LEVEL_XP.length - 1; i >= 0; i--) {
    if (xp >= GAMIFICATION.LEVEL_XP[i]) return i + 1;
  }
  return 1;
}

function getXPForNextLevel() {
  const lvl = gamState.level;
  if (lvl >= GAMIFICATION.LEVEL_XP.length) return Infinity;
  return GAMIFICATION.LEVEL_XP[lvl];
}

function getXPProgress() {
  const lvl = gamState.level;
  const current = gamState.xp - (GAMIFICATION.LEVEL_XP[lvl-1] || 0);
  const needed = (GAMIFICATION.LEVEL_XP[lvl] || getXPForNextLevel()) - (GAMIFICATION.LEVEL_XP[lvl-1] || 0);
  return needed > 0 ? Math.min(current / needed, 1) : 1;
}

function showLevelUp(level) {
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6)';
  div.innerHTML = '<div style="text-align:center;color:white;animation:scaleIn 0.5s var(--ease-spring)"><div style="font-size:4rem">🎉</div><div style="font-size:1.5rem;font-weight:800;margin:8px 0">Level '+level+'!</div><div style="opacity:0.7">You are getting better every day</div></div>';
  div.onclick = () => div.remove();
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 3000);
}

function showXPFloat(amount) {
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = '+' + amount + ' XP';
  el.style.right = '20px';
  el.style.top = '60px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

// === WORD OF THE DAY ===
function getWordOfTheDay() {
  const day = new Date().getDate();
  return VOCABULARY[day % VOCABULARY.length];
}

// === DAILY QUESTS ===
function getDailyQuests() {
  return [
    { title: 'Review 10 flashcards', icon: 'qz', target: 10, current: Math.min(gamState.wordsStudiedToday, 10), color: 'var(--blue)' },
    { title: 'Complete 1 quiz', icon: 'fc', target: 1, current: gamState.dailyQuestsDone[1] ? 1 : 0, color: 'var(--green)' },
    { title: 'Learn 5 new words', icon: 'wr', target: 5, current: Math.min(getTodayNewWords(), 5), color: 'var(--amber)' }
  ];
}

function getTodayNewWords() {
  const today = todayStr();
  return Object.keys(progress.wordsStudied || {}).filter(k => {
    const w = progress.wordsStudied[k];
    return w && w.lastSeen === today && (!srsData[k] || srsData[k].reviewCount <= 1);
  }).length;
}

function checkDailyGoal() {
  if (gamState.dailyXP >= gamState.dailyGoal && !gamState.achievements.includes('daily_goal_' + todayStr())) {
    gamState.achievements.push('daily_goal_' + todayStr());
    gamState.gems += 5;
    saveGamState();
  }
  checkQuests();
}

function checkQuests() {
  const quests = getDailyQuests();
  quests.forEach((q, i) => {
    if (q.current >= q.target && !gamState.dailyQuestsDone[i]) {
      gamState.dailyQuestsDone[i] = true;
      gamState.questsCompleted++;
      gamState.gems += 2;
      saveGamState();
    }
  });
}


// === DASHBOARD ===
function openDashboard() {
  loadGamState();
  var ov = $('dashOverlay');
  ov.classList.add('active');
  document.body.classList.add('overlay-open');
  renderDashboard();
  trapFocus(ov);
}

function closeDashboard() {
  $('dashOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
  releaseFocus($('dashOverlay'));
}

function renderDashboard() {
  // Greeting
  const h = new Date().getHours();
  const greet = h < 12 ? 'Bonjour!' : h < 18 ? 'Bon apr\u00e8s-midi!' : 'Bonsoir!';
  $('dashGreeting').textContent = greet;
  $('dashName').textContent = getSettings().name || 'French Learner';

  // Stats
  const mastered = getMasteredCount();
  const due = getDueCount();
  $('dashXP').textContent = gamState.xp;
  $('dashWords').textContent = Object.keys(progress.wordsStudied || {}).length;
  $('dashMastered').textContent = mastered;
  $('dashDue').textContent = due;
  $('dashLevel').textContent = 'Lv ' + gamState.level;
  $('dashStreakNum').textContent = progress.streak || 0;
  $('dashStreakBadge').className = 'streak-badge' + (progress.streak ? '' : ' zero');

  // Daily goal ring
  const pct = Math.min(gamState.dailyXP / gamState.dailyGoal, 1);
  const circumference = 2 * Math.PI * 52;
  $('dashGoalRing').style.strokeDashoffset = circumference * (1 - pct);
  $('dashGoalRing').style.stroke = pct >= 1 ? 'var(--green)' : 'var(--blue)';
  $('dashGoalText').textContent = gamState.dailyXP + ' / ' + gamState.dailyGoal + ' XP today';

  // Word of the Day
  const wotd = getWordOfTheDay();
  $('dashWodFr').textContent = wotd.word;
  $('dashWodIpa').textContent = wotd.ipa || '';
  $('dashWodEn').textContent = wotd.meaning;
  const ex = (wotd.examples && wotd.examples[0]) ? wotd.examples[0] : '';
  $('dashWodEx').textContent = ex ? 'e.g. "' + ex + '"' : '';

  // Quests
  const quests = getDailyQuests();
  let qhtml = '';
  quests.forEach((q, i) => {
    const done = gamState.dailyQuestsDone[i];
    const pctq = Math.min(q.current / q.target, 1);
    qhtml += '<div class="dash-quest"><div class="dash-quest-icon ' + q.icon + '">' + (done ? '\u2713' : ['\u{1F4DD}','\u2753','\u{1F4DA}'][i]) + '</div><div class="dash-quest-text"><div class="dash-quest-title">' + q.title + (done ? ' \u2714' : '') + '</div><div class="dash-quest-bar"><div class="dash-quest-fill" style="width:' + (pctq*100) + '%;background:' + q.color + '"></div></div></div></div>';
  });
  $('dashQuests').innerHTML = qhtml;

  // CTA button
  $('dashStartBtn').textContent = due > 0 ? 'Start Review (' + due + ' due)' : 'Start Learning';
}

function renderHeaderBadges() {
  // Add level + streak to existing header if not present
  if ($('headerLevel')) return; // already added
  const hdr = document.querySelector('.header') || document.querySelector('header') || document.querySelector('[class*=header]');
  if (!hdr) return;
  const badge = document.createElement('div');
  badge.id = 'headerLevel';
  badge.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:4px';
  badge.innerHTML = '<span class="level-badge" id="hdrLevel">Lv 1</span><span class="streak-badge" id="hdrStreak"><span class="streak-flame">\u{1F525}</span> <span id="hdrStreakN">0</span></span>';
  hdr.appendChild(badge);
}

function updateHeaderBadges() {
  if ($('hdrLevel')) $('hdrLevel').textContent = 'Lv ' + gamState.level;
  if ($('hdrStreakN')) $('hdrStreakN').textContent = progress.streak || 0;
}

// === ANALYTICS ===
function openAnalytics() {
  $('analyticsOverlay').classList.add('active');
  document.body.classList.add('overlay-open');
  renderAnalytics();
  trapFocus($('analyticsOverlay'));
}

function closeAnalytics() {
  $('analyticsOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
  releaseFocus($('analyticsOverlay'));
}

function renderAnalytics() {
  // Heatmap
  const grid = $('heatmapGrid');
  grid.innerHTML = '';
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0,10);
    const studied = (progress.wordsStudied && Object.values(progress.wordsStudied).filter(w => w.lastSeen === ds).length) || 0;
    let level = '';
    if (studied >= 20) level = 'l4';
    else if (studied >= 10) level = 'l3';
    else if (studied >= 5) level = 'l2';
    else if (studied >= 1) level = 'l1';
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell' + (level ? ' ' + level : '');
    cell.title = ds + ': ' + studied + ' words';
    grid.appendChild(cell);
  }

  // Stats
  const studied = Object.keys(progress.wordsStudied || {}).length;
  const mastered = getMasteredCount();
  const totalReviews = Object.values(srsData).reduce((s,v) => s + (v.reviewCount||0), 0);
  $('anTotalStudied').textContent = studied;
  $('anMastered').textContent = mastered;
  $('anAvgAccuracy').textContent = progress.quizScores && progress.quizScores.length > 0 ? Math.round(progress.quizScores.reduce((s,q) => s + q.pct, 0) / progress.quizScores.length) + '%' : '0%';
  $('anLongestStreak').textContent = progress.streak || 0;
  $('anTotalXP').textContent = gamState.xp;
  $('anTotalReviews').textContent = totalReviews;

  // CEFR progress
  const levels = ['A0','A1','A2','B1','B2'];
  let chtml = '';
  levels.forEach(l => {
    const total = VOCABULARY.filter(w => w.cefr === l).length;
    const learned = VOCABULARY.filter(w => w.cefr === l && progress.wordsStudied && progress.wordsStudied[w.word]).length;
    const pct = total > 0 ? Math.round(learned / total * 100) : 0;
    chtml += '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:0.8rem"><span>' + l + '</span><span style="color:var(--gray-400)">' + learned + '/' + total + '</span></div><div class="cefr-bar"><div class="cefr-fill" style="width:' + pct + '%"></div></div></div>';
  });
  $('anCEFR').innerHTML = chtml;
}

// === SETTINGS ===
function openSettings() {
  $('settingsOverlay').classList.add('active');
  document.body.classList.add('overlay-open');
  const s = getSettings();
  $('settingDailyGoal').value = s.dailyGoal || 20;
  $('settingNewCards').value = s.newCardsPerDay || 20;
  $('settingTTSRate').value = s.ttsRate || 1.0;
  $('settingName').value = s.name || 'French Learner';
  const dm = $('settingDarkMode');
  dm.className = 'settings-toggle' + (s.darkMode ? ' on' : '');
}

function closeSettings() {
  $('settingsOverlay').classList.remove('active');
  document.body.classList.remove('overlay-open');
}

function getSettings() {
  var d = safeGetLocalStorage('appSettings');
  if (d) {
    var parsed = safeParseJSON(d, null);
    if (parsed) return parsed;
  }
  return { dailyGoal: 20, newCardsPerDay: 20, ttsRate: 1.0, name: 'French Learner', darkMode: false };
}

function saveSettings(s) {
  safeSetLocalStorage('appSettings', JSON.stringify(s));
}

function applyDarkMode(on) {
  document.documentElement.classList.toggle('dark', on);
  const s = getSettings();
  s.darkMode = on;
  saveSettings(s);
}

// Settings event handlers
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(function() {
    const s = getSettings();
    if (s.darkMode) applyDarkMode(true);

    if ($('settingDarkMode')) $('settingDarkMode').onclick = function() {
      this.classList.toggle('on');
      applyDarkMode(this.classList.contains('on'));
    };
    if ($('settingDailyGoal')) $('settingDailyGoal').onchange = function() {
      const s = getSettings(); s.dailyGoal = parseInt(this.value) || 20; saveSettings(s);
      gamState.dailyGoal = s.dailyGoal; saveGamState();
    };
    if ($('settingNewCards')) $('settingNewCards').onchange = function() {
      const s = getSettings(); s.newCardsPerDay = parseInt(this.value) || 20; saveSettings(s);
    };
    if ($('settingTTSRate')) $('settingTTSRate').onchange = function() {
      const s = getSettings(); s.ttsRate = parseFloat(this.value); saveSettings(s);
      if ($('voiceRate')) {
        $('voiceRate').value = String(s.ttsRate);
        if ($('rateVal')) $('rateVal').textContent = String(s.ttsRate);
      }
    };
    if ($('voiceRate')) $('voiceRate').onchange = function() {
      const s = getSettings(); s.ttsRate = parseFloat(this.value); saveSettings(s);
      if ($('settingTTSRate')) $('settingTTSRate').value = String(s.ttsRate);
    };
    if ($('settingName')) $('settingName').onchange = function() {
      const s = getSettings(); s.name = this.value; saveSettings(s);
    };
    if ($('settingReset')) $('settingReset').onclick = function() {
      if (confirm('Reset ALL progress? This cannot be undone.')) {
        ['srsData', 'frenchProgress', 'gamState', 'appSettings', 'customFrenchWords', 'errorLog'].forEach(function(k) { localStorage.removeItem(k); });
        location.reload();
      }
    };
    if ($('settingsClose')) $('settingsClose').onclick = closeSettings;
    if ($('settingsOverlay')) $('settingsOverlay').onclick = function(e) { if (e.target === this) closeSettings(); };
    if ($('analyticsClose')) $('analyticsClose').onclick = closeAnalytics;
    if ($('dashStartBtn')) $('dashStartBtn').onclick = function() { closeDashboard(); openFlashcards(); };
    if ($('dashReviewBtn')) $('dashReviewBtn').onclick = function() { closeDashboard(); openFlashcards(); };
    if ($('dashQuizBtn')) $('dashQuizBtn').onclick = function() { closeDashboard(); openQuiz(); };
    if ($('dashWodSpeak')) $('dashWodSpeak').onclick = function() { var w = getWordOfTheDay(); speakWord(w.word); };

    renderHeaderBadges();
    updateHeaderBadges();
    loadGamState();
  }, 100);
});

