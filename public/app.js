import {
  bytesToHex,
  exportRedactedBundle,
  generateSigningKeypair,
  publicKeyFingerprint,
  sealEvidenceLeaves,
  signManifest,
  verifyBundleOffline,
} from '/assets/protocol.js';

const I18N = {
  en: {
    brandTag: "Prove what happened. Hide what isn't theirs.",
    networkOnDemand: 'Testnet configured · live chain checks on demand',
    hostedReadOnly: 'Hosted demo · read-only · new cases and Testnet actions disabled',
    networkOffline: 'Local server offline',
    uploadTooLarge: 'Image exceeds the 8 MiB upload limit.',
    tabDemo: '1. Live Demo & Tamper Lab',
    tabCreate: '2. Seal New Evidence',
    tabCases: '3. Cases & Counter-Sign',
    tabVerify: '4. Independent Verifier',
    heroKicker: 'PRIVATE EVIDENCE · SELECTIVE PROOF',
    heroTitle: 'Prove the handover. Keep the rest private.',
    heroSub: 'Choose which photo tiles and agreement details to reveal. The browser checks each shared fragment and rejects a changed pixel or field.',
    heroStepSeal: 'Seal evidence',
    heroStepReveal: 'Reveal selected parts',
    heroStepVerify: 'Verify the commitment',
    btnExportRedacted: 'Export Redacted .veilproof.json',
    btnRedactPrivate: 'Hide Private Info (Face + IIN + Card)',
    btnRevealAll: 'Reveal All',
    photoEvidenceTitle: 'Visual Evidence (4×4 Salted Tiles)',
    photoEvidenceHint: 'Click any tile to redact or disclose. Switch Ghost Compare to overlay the move-out scuff.',
    modeTiles: 'Redact Tiles',
    modeGhost: 'Ghost Compare',
    ghostLabel: 'Before ↔ After Opacity:',
    ghostUploadLbl: 'Optional: Upload your own "After" photo to compare',
    ghostNote: 'New dark scuff appears on Tile [2,1] and Tile [1,2] — comparing directly against the sealed move-in photo.',
    fieldsTitle: 'Agreement Clauses & Deposit',
    fieldsHint: 'Each field has an independent 256-bit salt so hidden values cannot be brute-forced.',
    attackTitle: 'Tamper & Attack Simulator',
    attackHint: 'Test what happens if either party lies or edits 1 byte after sealing:',
    atkPixel: 'Tamper Tile [2,1] (1 pixel)',
    atkAmount: 'Alter Deposit (180k → 50k)',
    atkSig: 'Forge Party B Signature',
    atkReset: 'Restore Authentic Bundle',
    verdictTitle: 'Cryptographic Verdict',
    createTitle: 'Seal New Evidence & Deal Terms',
    createSub: 'Photos are sliced and salted inside your browser before sealing. Choose live Zcash Testnet (per-case isolated ZIP-32 address) or instant SIMULATED sandbox.',
    presetRental: 'Preset: Rental Handover',
    presetResale: 'Preset: Used Phone / Car',
    presetWitness: 'Preset: Incident Witness',
    step1Title: '1. Case Details & Photo',
    lblCategory: 'Category',
    lblTitle: 'Case Title',
    lblPartyA: 'Your Name / Role (Party A)',
    lblGrid: 'Tile Grid',
    lblPhoto: 'Upload Evidence Photo (PNG / JPG / WebP)',
    photoDefaultNote: 'Leave empty to use a generated sample condition photo, or upload any real photo from your device.',
    step2Title: '2. Structured Fields & Zcash Anchor',
    btnAddField: '+ Add Field',
    lblAnchorMode: 'Anchor Mode',
    lblDepositZat: 'Anchor / Deposit Amount (TAZ)',
    btnSealCreate: 'Sign (Ed25519) & Seal Evidence',
    casesTitle: 'Sealed Cases & Counter-Signing',
    casesSub: 'Party B reviews and counter-signs with their own browser Ed25519 key, pays the ZIP-321 request from any shielded Zcash wallet, or syncs live against testnet.zec.rocks.',
    btnRefresh: 'Refresh List',
    caseListTitle: 'Saved Cases',
    selectCasePrompt: 'Select a case on the left to counter-sign, inspect ZIP-321 QR, sync Zcash Testnet, or redact & export.',
    verifyTitle: 'Independent Bundle & Zcash Verifier',
    verifySub: 'Drop any .veilproof.json file below. Cryptographic Merkle + Ed25519 checks run 100% locally in your browser without trusting our server.',
    dropTitle: '1. Load Proof Bundle (.veilproof.json)',
    dropPrompt: 'Drop .veilproof.json here or choose a file',
    btnLoadDemoVerify: 'Load Demo Bundle',
    btnVerifyClient: 'Verify Locally in Browser',
    btnVerifyChain: 'Verify Anchor on Zcash Testnet',
    verifyReportTitle: '2. Verification Report',
    verifyEmpty: 'Load a bundle to inspect its Merkle reconstruction, signatures, redacted regions, and Zcash anchor status.',
    boundsTitle: 'Honest Security Model: What Zcash Proves vs. What It Cannot Prove',
    boundsDoesTitle: 'Guaranteed by Cryptography & Zcash',
    boundsNotTitle: 'Explicit Limitations & Trust Assumptions',
    bound1: 'Proof of existence & integrity: Disclosed photo tiles and text fields existed unchanged at or before the Zcash block timestamp.',
    bound2: 'Selective redaction safety: Every leaf carries an independent 256-bit salt. Hidden tiles/fields reveal only a 32-byte digest—brute-forcing small values ("Yes", "180,000") is infeasible.',
    bound3: 'Shielded transaction privacy: Public observers cannot read shielded memo contents. A case viewing-key scan can reveal all outputs available to that key; do not disclose it as a one-case key. The local server also receives case data.',
    bound4: 'Not physical truth: A timestamp cannot prove a camera wasn’t pointed at an edited screen or staged scene before sealing—that is why mutual Ed25519 counter-signing matters.',
    bound5: 'Hidden context risk: Redacting part of a contract could hide exceptions; the verifier always flags the exact hidden percentage and layout positions.',
    bound6: 'Testnet & light client: Built for Zcash Testnet (unaudited). Browser chain checks ask testnet.zec.rocks; run npm run verify against your own node for full trustlessness.',
  },
  ru: {
    brandTag: 'Докажи суть дела. Скрой всё лишнее.',
    networkOnDemand: 'Testnet настроен · проверка сети по запросу',
    hostedReadOnly: 'Демо на хостинге · только просмотр · создание кейсов и Testnet отключены',
    networkOffline: 'Локальный сервер недоступен',
    uploadTooLarge: 'Размер изображения превышает лимит 8 МиБ.',
    tabDemo: '1. Живое демо и симулятор атак',
    tabCreate: '2. Запечатать доказательство',
    tabCases: '3. Сделки и подпись сторон',
    tabVerify: '4. Независимый проверщик',
    heroKicker: 'ПРИВАТНЫЕ ДАННЫЕ · ВЫБОРОЧНОЕ ДОКАЗАТЕЛЬСТВО',
    heroTitle: 'Докажите состояние квартиры. Сохраните остальное в тайне.',
    heroSub: 'Выберите, какие фрагменты фото и условия договора показать. Браузер проверит каждый открытый фрагмент и отклонит изменённый пиксель или поле.',
    heroStepSeal: 'Запечатать данные',
    heroStepReveal: 'Открыть выбранное',
    heroStepVerify: 'Проверить фиксацию',
    btnExportRedacted: 'Скачать скрытый .veilproof.json',
    btnRedactPrivate: 'Скрыть личное (лицо + ИИН + карта)',
    btnRevealAll: 'Показать всё',
    photoEvidenceTitle: 'Фотофиксация (сетка 4×4 с солью)',
    photoEvidenceHint: 'Кликните по любому квадрату, чтобы скрыть/открыть его. Или включите режим «Призрак» для сравнения ДО/ПОСЛЕ.',
    modeTiles: 'Скрытие зон',
    modeGhost: 'Режим «Призрак»',
    ghostLabel: 'Наложение ДО ↔ ПОСЛЕ:',
    ghostUploadLbl: 'Опционально: загрузите своё фото «ПОСЛЕ» для сравнения',
    ghostNote: 'На фото ПОСЛЕ видна новая царапина в квадрате [2,1] и [1,2] прямо поверх запечатанного снимка ДО.',
    fieldsTitle: 'Условия договора и залог',
    fieldsHint: 'Каждое поле защищено случайной 256-битной солью — скрытые значения нельзя подобрать перебором.',
    attackTitle: 'Симулятор подделки (проверка защиты)',
    attackHint: 'Проверьте, что произойдёт, если сторона подменит 1 байт после запечатывания:',
    atkPixel: 'Подделать квадрат [2,1] (1 пиксель)',
    atkAmount: 'Изменить залог (180к → 50к)',
    atkSig: 'Подделать подпись стороны B',
    atkReset: 'Восстановить оригинал',
    verdictTitle: 'Крипто-вердикт',
    createTitle: 'Запечатать новое доказательство',
    createSub: 'Фото нарезается и солится прямо в браузере. Выберите реальный Zcash Testnet (отдельный ZIP-32 адрес сделки) или мгновенную песочницу SIMULATED.',
    presetRental: 'Шаблон: Аренда и залог',
    presetResale: 'Шаблон: Б/У телефон / авто',
    presetWitness: 'Шаблон: Фиксация инцидента',
    step1Title: '1. Описание и фото',
    lblCategory: 'Категория',
    lblTitle: 'Название кейса',
    lblPartyA: 'Ваше имя / роль (Сторона A)',
    lblGrid: 'Сетка нарезки',
    lblPhoto: 'Загрузить фото (PNG / JPG / WebP)',
    photoDefaultNote: 'Оставьте пустым для демо-снимка или загрузите любое реальное фото с устройства.',
    step2Title: '2. Поля договора и якорь Zcash',
    btnAddField: '+ Добавить поле',
    lblAnchorMode: 'Режим якорения',
    lblDepositZat: 'Сумма якоря / залога (TAZ)',
    btnSealCreate: 'Подписать (Ed25519) и запечатать',
    casesTitle: 'Сохранённые сделки и встречная подпись',
    casesSub: 'Вторая сторона проверяет условия, ставит встречную Ed25519-подпись, оплачивает ZIP-321 ссылку из кошелька или синхронизируется с testnet.zec.rocks.',
    btnRefresh: 'Обновить список',
    caseListTitle: 'Список кейсов',
    selectCasePrompt: 'Выберите кейс слева для встречной подписи, QR-кода ZIP-321, проверки блока Zcash или скрытого экспорта.',
    verifyTitle: 'Независимый проверщик бандла и блокчейна',
    verifySub: 'Загрузите любой файл .veilproof.json. Проверка Merkle-дерева и подписей работает локально в браузере без доверия нашему серверу.',
    dropTitle: '1. Загрузить файл .veilproof.json',
    dropPrompt: 'Перетащите .veilproof.json или выберите файл',
    btnLoadDemoVerify: 'Загрузить демо-бандл',
    btnVerifyClient: 'Проверить локально в браузере',
    btnVerifyChain: 'Сверить якорь в Zcash Testnet',
    verifyReportTitle: '2. Отчёт проверки',
    verifyEmpty: 'Загрузите бандл, чтобы проверить дерево, подписи, скрытые области и запись в Zcash.',
    boundsTitle: 'Честная модель угроз: что доказывает Zcash и чего он не гарантирует',
    boundsDoesTitle: 'Что доказано криптографией и Zcash',
    boundsNotTitle: 'Честные ограничения и допущения',
    bound1: 'Время и целостность: открытые фрагменты фото и текста не менялись с момента блока Zcash.',
    bound2: 'Безопасность скрытия: 256-битная соль на каждый фрагмент защищает скрытые поля («Да», «180 000») от перебора.',
    bound3: 'Приватность shielded-транзакций: посторонние не могут прочитать их memo. Проверка по ключу просмотра кейса может раскрыть все выходы, доступные этому ключу, поэтому не считайте его ключом только одного кейса. Локальный сервер также получает данные кейса.',
    bound4: 'Не доказывает физическую правду: блокчейн не видит, не сфотографирован ли экран с подделкой до печати — поэтому важна встречная подпись сторон.',
    bound5: 'Риск вырванного контекста: в скрытых строках могут быть исключения — проверщик всегда предупреждает о проценте скрытого текста.',
    bound6: 'Testnet и лёгкий клиент: проверка в браузере обращается к testnet.zec.rocks; для полной независимости запустите npm run verify со своей нодой.',
  },
  kk: {
    brandTag: 'Істі дәлелде. Артық жеке деректі жасыр.',
    networkOnDemand: 'Testnet бапталған · желі сұрау бойынша тексеріледі',
    hostedReadOnly: 'Хостингтегі демо · тек көру · жаңа істер мен Testnet өшірулі',
    networkOffline: 'Жергілікті сервер қолжетімсіз',
    uploadTooLarge: 'Сурет көлемі 8 МиБ шегінен асады.',
    tabDemo: '1. Тірі демо және шабуыл тесті',
    tabCreate: '2. Жаңа дәлелді мөрлеу',
    tabCases: '3. Мәмілелер және қарсы қол',
    tabVerify: '4. Тәуелсіз тексеруші',
    heroKicker: 'ЖЕКЕ ДЕРЕК · ТАҢДАУЛЫ ДӘЛЕЛ',
    heroTitle: 'Пәтер күйін дәлелдеңіз. Қалғанын құпия сақтаңыз.',
    heroSub: 'Фото бөліктері мен келісім шарттарының қайсын көрсететініңізді таңдаңыз. Браузер ашылған әр бөлікті тексеріп, өзгерген пиксельді не өрісті қабылдамайды.',
    heroStepSeal: 'Дәлелді мөрлеу',
    heroStepReveal: 'Таңдалғанын ашу',
    heroStepVerify: 'Бекітуді тексеру',
    btnExportRedacted: 'Жасырын .veilproof.json жүктеу',
    btnRedactPrivate: 'Жеке деректі жасыру (Бет + ЖСН + Карта)',
    btnRevealAll: 'Бәрін көрсету',
    photoEvidenceTitle: 'Фото дәлел (4×4 тұздалған тор)',
    photoEvidenceHint: 'Торшаны жасыру/ашу үшін басыңыз. ДЕЙІН/КЕЙІН салыстыру үшін «Елес» режимін қосыңыз.',
    modeTiles: 'Аймақты жасыру',
    modeGhost: '«Елес» салыстыру',
    ghostLabel: 'ДЕЙІН ↔ КЕЙІН қабаты:',
    ghostUploadLbl: 'Қосымша: салыстыру үшін өз «КЕЙІН» фотоңызды жүктеңіз',
    ghostNote: '[2,1] және [1,2] торшаларында жаңа сызат мөрленген суреттің үстінен анық көрінеді.',
    fieldsTitle: 'Шарт тармақтары және кепілақы',
    fieldsHint: 'Әр өрісте тәуелсіз 256-биттік тұз бар — жасырылған мәнді іріктеп табу мүмкін емес.',
    attackTitle: 'Қолдан өзгерту симуляторы',
    attackHint: 'Мөрленгеннен кейін 1 байт өзгертілсе не болатынын тексеріңіз:',
    atkPixel: '[2,1] торшасын бұрмалау (1 пикс.)',
    atkAmount: 'Кепілақыны өзгерту (180к → 50к)',
    atkSig: 'B тарапының қолын жасандыру',
    atkReset: 'Түпнұсқаны қалпына келтіру',
    verdictTitle: 'Криптографиялық шешім',
    createTitle: 'Жаңа дәлел мен шартты мөрлеу',
    createSub: 'Фото браузер ішінде бөлініп, тұздалады. Нақты Zcash Testnet (бөлек ZIP-32 мекенжай) немесе лездік SIMULATED құмсалғышын таңдаңыз.',
    presetRental: 'Үлгі: Пәтер жалдау',
    presetResale: 'Үлгі: Қолданылған телефон / көлік',
    presetWitness: 'Үлгі: Оқиға куәгері',
    step1Title: '1. Мәліметтер және фото',
    lblCategory: 'Санат',
    lblTitle: 'Іс атауы',
    lblPartyA: 'Атыңыз / рөліңіз (A тарапы)',
    lblGrid: 'Тор өлшемі',
    lblPhoto: 'Фото жүктеу (PNG / JPG / WebP)',
    photoDefaultNote: 'Демо суретті қолдану үшін бос қалдырыңыз немесе өз фотоңызды жүктеңіз.',
    step2Title: '2. Шарт өрістері және Zcash зәкірі',
    btnAddField: '+ Өріс қосу',
    lblAnchorMode: 'Зәкірлеу режимі',
    lblDepositZat: 'Зәкір / кепілақы сомасы (TAZ)',
    btnSealCreate: 'Қол қою (Ed25519) және мөрлеу',
    casesTitle: 'Сақталған істер және қарсы қол қою',
    casesSub: 'Екінші тарап шарттарды тексеріп Ed25519 қарсы қолын қояды, ZIP-321 арқылы төлейді немесе testnet.zec.rocks арқылы тексереді.',
    btnRefresh: 'Тізімді жаңарту',
    caseListTitle: 'Істер тізімі',
    selectCasePrompt: 'Қарсы қол қою, ZIP-321 QR көру немесе Zcash тексеру үшін сол жақтан істі таңдаңыз.',
    verifyTitle: 'Тәуелсіз .veilproof.json және Zcash тексерушісі',
    verifySub: 'Кез келген .veilproof.json файлын салыңыз. Merkle және Ed25519 тексерісі серверге сенбей-ақ браузерде орындалады.',
    dropTitle: '1. Файлды жүктеу (.veilproof.json)',
    dropPrompt: '.veilproof.json файлын сүйреп әкеліңіз не таңдаңыз',
    btnLoadDemoVerify: 'Демо файлды жүктеу',
    btnVerifyClient: 'Браузерде тексеру',
    btnVerifyChain: 'Zcash Testnet-тен тексеру',
    verifyReportTitle: '2. Тексеру есебі',
    verifyEmpty: 'Құрылымды, қолдарды, жасырылған аймақтарды және Zcash жазбасын тексеру үшін файл жүктеңіз.',
    boundsTitle: 'Шынайы қауіпсіздік моделі: Zcash нені дәлелдейді және нені дәлелдемейді',
    boundsDoesTitle: 'Криптография мен Zcash кепілдіктері',
    boundsNotTitle: 'Шектеулер мен сенім шарттары',
    bound1: 'Болу уақыты мен бүтіндік: ашық фото бөліктері мен өрістер Zcash блогы сәтінде өзгеріссіз болғаны дәлелденеді.',
    bound2: 'Жасыру қауіпсіздігі: әр бөліктің 256-биттік тұзы бар — шағын мәндерді іріктеу мүмкін емес.',
    bound3: 'Shielded транзакциялар құпиясы: сырттан бақылаушылар memo мазмұнын оқи алмайды. Істің қарау кілті сол кілтке қолжетімді барлық шығысты ашуы мүмкін; оны тек бір іске арналған кілт деп таратпаңыз. Жергілікті сервер де іс деректерін қабылдайды.',
    bound4: 'Физикалық шындық емес: блокчейн камера алдындағы көріністің шынайылығын тексермейді — сондықтан екі тараптың қарсы қолы маңызды.',
    bound5: 'Мәнмәтін тәуекелі: жасырын жолдарда ерекше шарттар қалуы мүмкін — тексеруші жасырын пайызды әрдайым ескертеді.',
    bound6: 'Testnet және жеңіл клиент: браузер тексеруі testnet.zec.rocks-қа сүйенеді; толық тәуелсіздік үшін npm run verify қолданыңыз.',
  },
};

let currentLang = 'en';
let demoState = null; // { originalBundle, workingBundle, afterPngBase64, redactedFields: Set, redactedTiles: Set, tamperedLeaf: number|null, tamperedRole: string|null, suggestedRedactFields, suggestedRedactTiles }
let activeCaseId = null;
let loadedVerifyBundle = null;

function $(id) {
  return document.getElementById(id);
}

function applyLang(lang) {
  currentLang = lang;
  const dict = I18N[lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  const pill = $('net-pill');
  const networkText = $('net-pill-text');
  if (pill?.dataset.state && networkText) {
    networkText.textContent = pill.dataset.state === 'configured' ? dict.networkOnDemand : dict.networkOffline;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cloneJson(v) {
  return JSON.parse(JSON.stringify(v));
}

async function compositeTilesToDataUrl(bundle) {
  const c = document.createElement('canvas');
  c.width = bundle.imageWidth || 320;
  c.height = bundle.imageHeight || 240;
  const ctx = c.getContext('2d');
  for (const t of bundle.tiles) {
    if (t.redacted || !t.dataBase64) continue;
    await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, t.x, t.y, t.width, t.height);
        resolve();
      };
      img.onerror = resolve;
      img.src = `data:${t.mimeType};base64,${t.dataBase64}`;
    });
  }
  return c.toDataURL('image/png');
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- NETWORK STATUS ----------
async function checkHealth() {
  const pill = $('net-pill');
  const txt = $('net-pill-text');
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const health = await res.json();
    pill.dataset.state = health.readOnly ? 'readonly' : 'configured';
    pill.className = 'pill pill-muted';
    const translations = I18N[currentLang] || I18N.en;
    txt.textContent = health.readOnly ? translations.hostedReadOnly : translations.networkOnDemand;
    document.querySelectorAll('.tab-btn[data-tab="create"], .tab-btn[data-tab="cases"]').forEach((button) => {
      button.disabled = Boolean(health.readOnly);
    });
  } catch {
    pill.dataset.state = 'offline';
    pill.className = 'pill pill-muted';
    txt.textContent = (I18N[currentLang] || I18N.en).networkOffline;
  }
}

// ---------- TAB 1: LIVE DEMO & TAMPER LAB ----------
async function loadDemo() {
  try {
    const res = await fetch('/api/demo');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    demoState = {
      originalBundle: data.bundle,
      workingBundle: cloneJson(data.bundle),
      afterPngBase64: data.afterPngBase64,
      suggestedRedactFields: data.suggestedRedactFields || [],
      suggestedRedactTiles: data.suggestedRedactTiles || [],
      redactedFields: new Set(data.suggestedRedactFields || []),
      redactedTiles: new Set(data.suggestedRedactTiles || []),
      tamperedLeaf: null,
      tamperedSig: false,
    };
    $('ghost-before-img').src = `data:image/png;base64,${data.beforePngBase64}`;
    $('ghost-after-img').src = `data:image/png;base64,${data.afterPngBase64}`;
    $('demo-loading').hidden = true;
    $('demo-workspace').hidden = false;
    renderDemo();
  } catch (err) {
    $('demo-loading').hidden = true;
    $('demo-error').hidden = false;
    $('demo-error').textContent = `Failed to load demo: ${err.message}`;
  }
}

function currentExportedDemoBundle() {
  return exportRedactedBundle({
    bundle: demoState.workingBundle,
    redactFieldIndices: demoState.redactedFields,
    redactTileIndices: demoState.redactedTiles,
  });
}

function renderDemo() {
  if (!demoState) return;
  const bundleToVerify = currentExportedDemoBundle();
  const report = verifyBundleOffline(bundleToVerify);
  const badIndices = new Set(report.merkle.mismatches.map((m) => m.index));

  const modeBadge = $('demo-mode-badge');
  if (bundleToVerify.zcash.mode === 'simulated') {
    modeBadge.className = 'badge badge-sim';
    modeBadge.textContent = 'SIMULATED SANDBOX';
  } else if (report.chain.status === 'anchored') {
    modeBadge.className = 'badge badge-ok';
    modeBadge.textContent = `ZCASH TESTNET #${bundleToVerify.zcash.minedHeight}`;
  } else {
    modeBadge.className = 'badge badge-warn';
    modeBadge.textContent = 'ZCASH TESTNET (PENDING ANCHOR)';
  }
  const heroH1 = document.querySelector('#tab-demo h1');
  if (heroH1 && demoState.customTitle) {
    heroH1.textContent = demoState.customTitle;
  }

  // Render tiles
  const grid = $('demo-tile-grid');
  const firstTile = bundleToVerify.tiles[0];
  grid.style.gridTemplateColumns = `repeat(${firstTile ? firstTile.cols : 4}, 1fr)`;
  grid.replaceChildren();
  for (const tile of bundleToVerify.tiles) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile-cell';
    btn.dataset.coord = `[${tile.row},${tile.col}]`;
    const isRedacted = tile.redacted;
    const isTampered = badIndices.has(tile.index);
    if (isRedacted) btn.classList.add('redacted');
    if (isTampered) btn.classList.add('tampered');

    if (isRedacted) {
      const mask = document.createElement('div');
      mask.className = 'tile-mask';
      mask.innerHTML = `<span>HIDDEN [${tile.row},${tile.col}]</span><span style="opacity:.7">salt withheld</span>`;
      btn.appendChild(mask);
    } else {
      const img = document.createElement('img');
      img.src = `data:${tile.mimeType};base64,${tile.dataBase64}`;
      img.alt = `Tile ${tile.row},${tile.col}`;
      btn.appendChild(img);
    }
    btn.addEventListener('click', () => {
      if (demoState.redactedTiles.has(tile.index)) demoState.redactedTiles.delete(tile.index);
      else demoState.redactedTiles.add(tile.index);
      renderDemo();
    });
    grid.appendChild(btn);
  }

  // Render fields
  const fList = $('demo-fields-list');
  fList.replaceChildren();
  for (const field of bundleToVerify.fields) {
    const row = document.createElement('div');
    row.className = 'field-item';
    if (field.redacted) row.classList.add('redacted');
    if (badIndices.has(field.index)) row.classList.add('tampered');

    const meta = document.createElement('div');
    meta.className = 'field-meta';
    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = field.label;
    const val = document.createElement('div');
    val.className = 'field-value';
    if (field.redacted) {
      val.innerHTML = `<span class="field-hidden-pill">REDACTED (${field.hiddenLength} chars · 256-bit salt withheld)</span>`;
    } else {
      val.textContent = field.value;
    }
    meta.append(lbl, val);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn btn-ghost small-btn';
    toggle.textContent = field.redacted ? 'Reveal' : 'Hide';
    toggle.addEventListener('click', () => {
      if (demoState.redactedFields.has(field.index)) demoState.redactedFields.delete(field.index);
      else demoState.redactedFields.add(field.index);
      renderDemo();
    });

    row.append(meta, toggle);
    fList.appendChild(row);
  }

  // Render verdict
  const badge = $('demo-verdict-badge');
  badge.className = `badge ${report.overallValid ? 'badge-ok' : 'badge-bad'}`;
  badge.textContent = report.overallValid ? 'VERIFIED' : 'TAMPERED / REJECTED';

  const vBody = $('demo-verdict-body');
  const mismatchHtml = report.merkle.mismatches.length
    ? `<div class="alert-box alert-bad"><strong>Integrity failure:</strong><br/>${report.merkle.mismatches
        .map((m) => `• ${escapeHtml(m.label)}: ${escapeHtml(m.reason)}`)
        .join('<br/>')}</div>`
    : '';
  const sigBadHtml =
    !report.signatures.partyAValid || !report.signatures.partyBValid
      ? `<div class="alert-box alert-bad"><strong>Signature check failed:</strong> Party A=${report.signatures.partyAValid}, Party B=${report.signatures.partyBValid}</div>`
      : '';
  const ctxHtml = report.merkle.contextWarning
    ? `<div class="alert-box alert-warn">${escapeHtml(report.merkle.contextWarning)}</div>`
    : '';
  const chainBanner =
    report.chain.status === 'simulated'
      ? `<div class="alert-box alert-sim"><strong>SIMULATED SANDBOX:</strong> Instant browser/local commitment. Create a Testnet case in Tab 2 to anchor on Zcash Testnet.</div>`
      : `<div class="alert-box alert-ok">${escapeHtml(report.chain.note)}</div>`;

  vBody.innerHTML = `
    ${mismatchHtml}
    ${sigBadHtml}
    ${ctxHtml}
    ${chainBanner}
    <div class="stat-row"><span class="stat-k">Disclosed Fragments</span><span class="stat-v">${report.merkle.disclosedCount} / ${report.merkle.totalLeaves} (${report.merkle.redactedCount} hidden)</span></div>
    <div class="stat-row"><span class="stat-k">Counter-signed (Ed25519)</span><span class="stat-v">${report.signatures.counterSigned ? 'Party A ✓ + Party B ✓' : 'Incomplete / Invalid'}</span></div>
    <div class="stat-row"><span class="stat-k">Anchored Root</span><span class="stat-v"><code>${escapeHtml(report.merkle.expectedRootHex.slice(0, 20))}…</code></span></div>
    <div class="stat-row"><span class="stat-k">Recomputed Root</span><span class="stat-v"><code>${escapeHtml((report.merkle.computedRootHex || 'err').slice(0, 20))}…</code></span></div>
    <div class="stat-row"><span class="stat-k">Shielded Memo</span><span class="stat-v"><code>${escapeHtml(bundleToVerify.zcash.expectedMemo.slice(0, 38))}…</code></span></div>
  `;
}

// ---------- TAB 2: SEAL NEW EVIDENCE ----------
const PRESETS = {
  rental: {
    category: 'rental',
    title: 'Astana Apt 402 Move-In & Deposit',
    partyA: 'Landlord (A. Kassymov)',
    fields: [
      { key: 'property', label: 'Property Address', value: 'Dostyk St 18, Apt 402', sensitive: false },
      { key: 'deposit', label: 'Refundable Deposit', value: '180,000 KZT (0.01 TAZ)', sensitive: false },
      { key: 'tenant_iin', label: 'Tenant IIN (Private)', value: '990412350814', sensitive: true },
      { key: 'card', label: 'Refund Card (Private)', value: 'Kaspi *4821', sensitive: true },
    ],
  },
  resale: {
    category: 'resale',
    title: 'Used iPhone 15 Pro 256GB Handover',
    partyA: 'Seller (M. Serik)',
    fields: [
      { key: 'device', label: 'Device & Storage', value: 'iPhone 15 Pro 256GB Natural Titanium', sensitive: false },
      { key: 'price', label: 'Paid Amount', value: '390,000 KZT', sensitive: false },
      { key: 'battery', label: 'Battery Health / Screen', value: '94% health, zero screen cracks', sensitive: false },
      { key: 'imei', label: 'Serial / IMEI (Private)', value: '358492104829104', sensitive: true },
    ],
  },
  witness: {
    category: 'witness',
    title: 'Incident & Damage Witness Record',
    partyA: 'Witness (Anonymous Key)',
    fields: [
      { key: 'location', label: 'General District', value: 'Almaty, Bostandyk District', sensitive: false },
      { key: 'incident', label: 'Observed Event', value: 'Water leak damaged ceiling & hallway floor', sensitive: false },
      { key: 'witness_phone', label: 'Reporter Phone (Private)', value: '+7 707 222 0199', sensitive: true },
    ],
  },
};

function drawDefaultConditionCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ece6da';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#475569';
  ctx.fillRect(22, 18, 110, 110);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(28, 24, 46, 98);
  ctx.fillRect(80, 24, 46, 98);
  ctx.fillStyle = '#9a7248';
  ctx.fillRect(0, 155, canvas.width, 14);
  ctx.fillStyle = '#d6d3cb';
  ctx.fillRect(0, 169, canvas.width, 71);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(220, 182, 74, 42);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(228, 190, 16, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(250, 192, 36, 5);
  ctx.fillRect(250, 202, 26, 5);
}

function addCreateFieldRow(f = { key: '', label: '', value: '', sensitive: false }) {
  const wrap = $('create-fields-container');
  const row = document.createElement('div');
  row.className = 'create-field-row';
  row.innerHTML = `
    <input type="text" class="cf-label" placeholder="Field label" value="${escapeHtml(f.label)}" required />
    <input type="text" class="cf-value" placeholder="Value" value="${escapeHtml(f.value)}" required />
    <label class="small" style="display:flex;align-items:center;gap:4px;white-space:nowrap;">
      <input type="checkbox" class="cf-sens" ${f.sensitive ? 'checked' : ''} /> Private
    </label>
    <button type="button" class="btn btn-ghost small-btn cf-del">✕</button>
  `;
  row.querySelector('.cf-del').addEventListener('click', () => row.remove());
  wrap.appendChild(row);
}

function applyPreset(name) {
  const p = PRESETS[name] || PRESETS.rental;
  $('in-category').value = p.category;
  $('in-title').value = p.title;
  $('in-party-a').value = p.partyA;
  const wrap = $('create-fields-container');
  wrap.replaceChildren();
  p.fields.forEach(addCreateFieldRow);
}

async function sliceCanvasToTiles(canvas, gridN, imageId = 'primary-photo') {
  const tiles = [];
  const baseW = Math.floor(canvas.width / gridN);
  const baseH = Math.floor(canvas.height / gridN);
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');

  for (let row = 0; row < gridN; row++) {
    for (let col = 0; col < gridN; col++) {
      const x = col * baseW;
      const y = row * baseH;
      const w = col === gridN - 1 ? canvas.width - x : baseW;
      const h = row === gridN - 1 ? canvas.height - y : baseH;
      off.width = w;
      off.height = h;
      offCtx.clearRect(0, 0, w, h);
      offCtx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
      const blob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
      const buf = new Uint8Array(await blob.arrayBuffer());
      tiles.push({
        imageId,
        row,
        col,
        rows: gridN,
        cols: gridN,
        x,
        y,
        width: w,
        height: h,
        mimeType: 'image/png',
        bytes: buf,
      });
    }
  }
  return tiles;
}

function zecToZatString(zecStr) {
  const clean = zecStr.trim();
  if (!/^\d+(\.\d{1,8})?$/.test(clean)) throw new Error('Invalid TAZ amount');
  const [whole, frac = ''] = clean.split('.');
  const zat = BigInt(whole) * 100_000_000n + BigInt(frac.padEnd(8, '0'));
  return zat.toString();
}

async function handleCreateSubmit(e) {
  e.preventDefault();
  const statusEl = $('create-status');
  const resEl = $('create-result');
  statusEl.hidden = false;
  statusEl.className = 'state-box';
  statusEl.textContent = 'Slicing image tiles, salting with 256-bit CSPRNG, and signing with browser Ed25519 key…';
  resEl.hidden = true;

  try {
    const gridN = Number($('in-grid').value || '4');
    const canvas = $('create-preview-canvas');
    const tilesInput = await sliceCanvasToTiles(canvas, gridN);

    const fieldInputs = [];
    document.querySelectorAll('#create-fields-container .create-field-row').forEach((row, i) => {
      const label = row.querySelector('.cf-label').value.trim();
      const value = row.querySelector('.cf-value').value.trim();
      const sensitiveDefault = row.querySelector('.cf-sens').checked;
      if (label && value) {
        fieldInputs.push({ key: `field_${i}`, label, value, sensitiveDefault });
      }
    });
    if (fieldInputs.length === 0) throw new Error('Add at least one field');

    const sealed = sealEvidenceLeaves({ fields: fieldInputs, tiles: tilesInput });
    const caseId = `VS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const category = $('in-category').value;
    const title = $('in-title').value.trim();
    const partyALabel = $('in-party-a').value.trim();
    const createdAt = new Date().toISOString();
    const anchorMode = $('in-anchor-mode').value;
    const expectedAmountZat = zecToZatString($('in-amount-zec').value);

    // Party A Ed25519 key stays in browser localStorage (never sent to server!)
    const keyA = generateSigningKeypair();
    localStorage.setItem(`veilseal_key_${caseId}_a`, JSON.stringify(keyA));

    const partyASignature = signManifest({
      caseId,
      category,
      merkleRootHex: sealed.merkleRootHex,
      createdAt,
      role: 'party_a',
      label: partyALabel,
      privateKeyHex: keyA.privateKeyHex,
    });

    if (anchorMode === 'testnet') {
      statusEl.textContent = 'Deriving isolated ZIP-32 sub-account on Zcash Testnet…';
    }

    const resp = await fetch('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caseId,
        category,
        title,
        createdAt,
        imageWidth: canvas.width,
        imageHeight: canvas.height,
        fields: sealed.fields,
        tiles: sealed.tiles,
        partyASignature,
        anchorMode,
        expectedAmountZat,
      }),
    });
    const out = await resp.json();
    if (!resp.ok) throw new Error(out.error || `HTTP ${resp.status}`);

    statusEl.hidden = true;
    resEl.hidden = false;
    resEl.innerHTML = `
      <div class="alert-box ${anchorMode === 'simulated' ? 'alert-sim' : 'alert-ok'}">
        <strong>Sealed!</strong> Case <code>${escapeHtml(out.caseId)}</code> (${anchorMode.toUpperCase()})
      </div>
      <p class="small" style="margin:8px 0;">Merkle Root: <code>${escapeHtml(out.bundle.merkleRootHex)}</code></p>
      <p class="small" style="margin:8px 0;">Case Zcash Address: <code>${escapeHtml(out.bundle.zcash.caseAddress)}</code></p>
      <button type="button" class="btn btn-primary" id="btn-open-created-case">Open in Cases &amp; Counter-Sign →</button>
    `;
    resEl.querySelector('#btn-open-created-case').addEventListener('click', () => {
      activeCaseId = out.caseId;
      switchTab('cases');
      loadCases();
    });
    await loadCases();
  } catch (err) {
    statusEl.className = 'state-box state-error';
    statusEl.textContent = `Failed: ${err.message}`;
  }
}

// ---------- TAB 3: CASES & COUNTER-SIGN ----------
async function loadCases() {
  const list = $('cases-list');
  list.innerHTML = '<div class="state-box">Loading cases…</div>';
  try {
    const res = await fetch('/api/cases');
    const data = await res.json();
    list.replaceChildren();
    if (!data.cases.length) {
      list.innerHTML = '<div class="state-box">No cases yet. Create one in Tab 2!</div>';
      return;
    }
    for (const c of data.cases) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `case-item ${c.caseId === activeCaseId ? 'active' : ''}`;
      const badgeCls =
        c.chainStatus === 'anchored' ? 'badge-ok' : c.mode === 'simulated' ? 'badge-sim' : 'badge-warn';
      btn.innerHTML = `
        <div class="case-item-top">
          <strong>${escapeHtml(c.title)}</strong>
          <span class="badge ${badgeCls}">${escapeHtml(c.chainStatus)}</span>
        </div>
        <div class="muted small"><code>${escapeHtml(c.caseId)}</code> · ${c.counterSigned ? 'Counter-signed ✓' : 'Awaiting Party B'}</div>
      `;
      btn.addEventListener('click', () => selectCase(c.caseId));
      list.appendChild(btn);
    }
    if (activeCaseId) await selectCase(activeCaseId);
  } catch (err) {
    list.innerHTML = `<div class="state-box state-error">Error: ${escapeHtml(err.message)}</div>`;
  }
}

async function selectCase(caseId) {
  activeCaseId = caseId;
  const body = $('case-detail-body');
  const empty = $('case-detail-empty');
  empty.hidden = true;
  body.hidden = false;
  body.innerHTML = '<div class="state-box">Loading case details…</div>';

  try {
    const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    const b = data.bundle;
    const r = data.report;

    const explorerLink =
      b.zcash.txid && b.zcash.mode === 'testnet'
        ? `<a href="https://testnet.zecblock.com/tx/${encodeURIComponent(b.zcash.txid)}" target="_blank" rel="noopener">Open in ZecBlock Explorer ↗</a>`
        : '';

    body.innerHTML = `
      <div class="card-head">
        <div>
          <h2>${escapeHtml(b.title)}</h2>
          <p class="muted small">Case <code>${escapeHtml(b.caseId)}</code> · Root <code>${escapeHtml(b.merkleRootHex.slice(0, 20))}…</code></p>
        </div>
        <span class="badge ${b.zcash.mode === 'simulated' ? 'badge-sim' : r.chain.status === 'anchored' ? 'badge-ok' : 'badge-warn'}">${escapeHtml(r.chain.status.toUpperCase())}</span>
      </div>

      <div class="stat-row"><span class="stat-k">Party A Signature</span><span class="stat-v">${r.signatures.partyAValid ? 'Valid ✓' : 'Missing'}</span></div>
      <div class="stat-row"><span class="stat-k">Party B Counter-Sign</span><span class="stat-v">${r.signatures.partyBValid ? 'Counter-signed ✓' : 'Pending Party B'}</span></div>
      <div class="stat-row"><span class="stat-k">Isolated Case Address</span><span class="stat-v"><code>${escapeHtml(b.zcash.caseAddress)}</code></span></div>
      <div class="stat-row"><span class="stat-k">Case Viewing Key (UFVK)</span><span class="stat-v"><code>${escapeHtml(b.zcash.caseViewingKey.slice(0, 32))}…</code></span></div>
      <div class="stat-row"><span class="stat-k">Zcash TXID</span><span class="stat-v">${b.zcash.txid ? `<code>${escapeHtml(b.zcash.txid)}</code> ${explorerLink}` : 'Not anchored yet'}</span></div>
      ${b.zcash.minedHeight !== null ? `<div class="stat-row"><span class="stat-k">Mined Block</span><span class="stat-v">#${b.zcash.minedHeight} (${b.zcash.confirmations ?? 0} confs)</span></div>` : ''}

      ${
        !r.signatures.partyBValid
          ? `<div class="attack-box">
              <h3>Party B Counter-Signature</h3>
              <div class="two-col" style="margin-top:8px;">
                <input type="text" id="cs-party-b-label" value="Counterparty (Party B)" />
                <button type="button" class="btn btn-primary" id="btn-countersign">Sign as Party B (Ed25519)</button>
              </div>
            </div>`
          : ''
      }

      ${
        data.zip321Uri && b.zcash.mode === 'testnet'
          ? `<div class="qr-wrap">
              ${data.qrDataUrl ? `<img src="${data.qrDataUrl}" alt="ZIP-321 QR" />` : ''}
              <div style="flex:1;min-width:220px;">
                <strong>ZIP-321 Shielded Payment Request (Testnet)</strong>
                <p class="muted small" style="margin:4px 0;">Pay from Zingo / Zkool / Ywallet to anchor &amp; fund this case mailbox, or broadcast from local relay:</p>
                <code style="display:block;max-height:70px;overflow:auto;">${escapeHtml(data.zip321Uri)}</code>
                <div class="verify-actions">
                  <button type="button" class="btn btn-secondary" id="btn-broadcast-relay">Broadcast via Local Relay</button>
                  <button type="button" class="btn btn-primary" id="btn-sync-chain">Sync &amp; Verify on Zcash Testnet</button>
                </div>
              </div>
            </div>`
          : ''
      }

      <div id="case-action-status" class="state-box" hidden style="margin-top:10px;"></div>

      <div class="verify-actions" style="margin-top:14px;">
        <button type="button" class="btn btn-primary" id="btn-case-open-lab">Open in Redact &amp; Ghost Lab</button>
        <button type="button" class="btn btn-ghost" id="btn-case-export-full">Download Full Bundle</button>
        <button type="button" class="btn btn-ghost" id="btn-case-export-redacted">Download Redacted Bundle (Sensitive Hidden)</button>
        <button type="button" class="btn btn-ghost" id="btn-case-send-verifier">Open in Verifier →</button>
      </div>
    `;

    const actStatus = body.querySelector('#case-action-status');
    const csBtn = body.querySelector('#btn-countersign');
    if (csBtn) {
      csBtn.addEventListener('click', async () => {
        actStatus.hidden = false;
        actStatus.className = 'state-box';
        actStatus.textContent = 'Generating Party B Ed25519 key in browser and counter-signing manifest…';
        try {
          const label = body.querySelector('#cs-party-b-label').value.trim() || 'Party B';
          const keyB = generateSigningKeypair();
          localStorage.setItem(`veilseal_key_${b.caseId}_b`, JSON.stringify(keyB));
          const sigB = signManifest({
            caseId: b.caseId,
            category: b.category,
            merkleRootHex: b.merkleRootHex,
            createdAt: b.createdAt,
            role: 'party_b',
            label,
            privateKeyHex: keyB.privateKeyHex,
          });
          const r2 = await fetch(`/api/cases/${encodeURIComponent(b.caseId)}/countersign`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ partyBSignature: sigB }),
          });
          const out = await r2.json();
          if (!r2.ok) throw new Error(out.error || `HTTP ${r2.status}`);
          await loadCases();
        } catch (err) {
          actStatus.className = 'state-box state-error';
          actStatus.textContent = err.message;
        }
      });
    }

    const relayBtn = body.querySelector('#btn-broadcast-relay');
    if (relayBtn) {
      relayBtn.addEventListener('click', async () => {
        actStatus.hidden = false;
        actStatus.className = 'state-box';
        actStatus.textContent = 'Syncing local testnet relay wallet and proving shielded transaction…';
        try {
          const r2 = await fetch(`/api/cases/${encodeURIComponent(b.caseId)}/broadcast-relay`, { method: 'POST' });
          const out = await r2.json();
          if (!r2.ok) {
            throw new Error(
              out.relayAddress
                ? `${out.error}. Send TAZ to relay ${out.relayAddress} or scan the ZIP-321 QR from your wallet.`
                : out.error,
            );
          }
          actStatus.className = 'alert-box alert-ok';
          actStatus.textContent = `Broadcasted! txid: ${out.txid}. Wait ~75s for a block, then click Sync & Verify.`;
          await selectCase(b.caseId);
        } catch (err) {
          actStatus.className = 'state-box state-error';
          actStatus.textContent = err.message;
        }
      });
    }

    const syncBtn = body.querySelector('#btn-sync-chain');
    if (syncBtn) {
      syncBtn.addEventListener('click', async () => {
        actStatus.hidden = false;
        actStatus.className = 'state-box';
        actStatus.textContent = 'Scanning testnet.zec.rocks with case viewing key…';
        try {
          const r2 = await fetch(`/api/cases/${encodeURIComponent(b.caseId)}/sync-chain`, { method: 'POST' });
          const out = await r2.json();
          if (!r2.ok) {
            throw new Error(
              out.status === 'underpaid'
                ? `UNDERPAYMENT REJECTED: received ${out.receivedZat} zat, expected >= ${out.expectedZat} zat.`
                : out.error || `HTTP ${r2.status}`,
            );
          }
          actStatus.className = out.status === 'anchored' ? 'alert-box alert-ok' : 'alert-box alert-warn';
          actStatus.textContent =
            out.status === 'anchored'
              ? `Confirmed in block #${out.bundle.zcash.minedHeight} (tip #${out.tipHeight}).`
              : `No confirmed matching memo yet at tip #${out.tipHeight} (scanned ${out.scannedRecords ?? 0} outputs).`;
          await loadCases();
        } catch (err) {
          actStatus.className = 'state-box state-error';
          actStatus.textContent = err.message;
        }
      });
    }

    body.querySelector('#btn-case-open-lab').addEventListener('click', async () => {
      const sensFields = new Set(b.fields.filter((f) => f.sensitiveDefault).map((f) => f.index));
      const beforeComposite = await compositeTilesToDataUrl(b);
      demoState = {
        originalBundle: cloneJson(b),
        workingBundle: cloneJson(b),
        customTitle: b.title,
        afterPngBase64: data.afterPngBase64 || null,
        suggestedRedactFields: Array.from(sensFields),
        suggestedRedactTiles: [],
        redactedFields: sensFields,
        redactedTiles: new Set(),
      };
      $('ghost-before-img').src = beforeComposite;
      $('ghost-after-img').src = data.afterPngBase64
        ? `data:image/png;base64,${data.afterPngBase64}`
        : beforeComposite;
      switchTab('demo');
      renderDemo();
    });
    body.querySelector('#btn-case-export-full').addEventListener('click', () => {
      downloadJson(`${b.caseId}-full.veilproof.json`, b);
    });
    body.querySelector('#btn-case-export-redacted').addEventListener('click', () => {
      const sensIdx = new Set(b.fields.filter((f) => f.sensitiveDefault).map((f) => f.index));
      const red = exportRedactedBundle({ bundle: b, redactFieldIndices: sensIdx });
      downloadJson(`${b.caseId}-redacted.veilproof.json`, red);
    });
    body.querySelector('#btn-case-send-verifier').addEventListener('click', () => {
      $('verify-json-text').value = JSON.stringify(b, null, 2);
      switchTab('verify');
      runLocalVerifier();
    });
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
  }
}

// ---------- TAB 4: INDEPENDENT VERIFIER ----------
function runLocalVerifier() {
  const outEl = $('verify-output');
  const badge = $('verify-badge');
  try {
    const raw = JSON.parse($('verify-json-text').value);
    loadedVerifyBundle = raw;
    const report = verifyBundleOffline(raw);
    const badIdx = new Set(report.merkle.mismatches.map((m) => m.index));

    badge.className = `badge ${report.overallValid ? 'badge-ok' : 'badge-bad'}`;
    badge.textContent = report.overallValid ? 'CRYPTO VERIFIED' : 'REJECTED';

    const gridCols = raw.tiles[0]?.cols || 4;
    const tilesHtml = raw.tiles
      .map((t) => {
        const cls = ['tile-cell', t.redacted ? 'redacted' : '', badIdx.has(t.index) ? 'tampered' : '']
          .filter(Boolean)
          .join(' ');
        return t.redacted
          ? `<div class="${cls}" data-coord="[${t.row},${t.col}]"><div class="tile-mask">HIDDEN [${t.row},${t.col}]</div></div>`
          : `<div class="${cls}" data-coord="[${t.row},${t.col}]"><img src="data:${escapeHtml(t.mimeType)};base64,${escapeHtml(t.dataBase64)}" alt="tile"/></div>`;
      })
      .join('');

    const fieldsHtml = raw.fields
      .map(
        (f) => `
      <div class="field-item ${f.redacted ? 'redacted' : ''} ${badIdx.has(f.index) ? 'tampered' : ''}">
        <div class="field-meta">
          <div class="field-label">${escapeHtml(f.label)}</div>
          <div class="field-value">${
            f.redacted
              ? `<span class="field-hidden-pill">REDACTED (${f.hiddenLength} chars)</span>`
              : escapeHtml(f.value)
          }</div>
        </div>
      </div>`,
      )
      .join('');

    outEl.innerHTML = `
      <div class="alert-box ${report.chain.status === 'simulated' ? 'alert-sim' : report.chain.status === 'anchored' ? 'alert-ok' : 'alert-warn'}">
        ${escapeHtml(report.chain.note)}
      </div>
      ${report.merkle.contextWarning ? `<div class="alert-box alert-warn" style="margin-top:8px;">${escapeHtml(report.merkle.contextWarning)}</div>` : ''}
      ${report.merkle.mismatches.length ? `<div class="alert-box alert-bad" style="margin-top:8px;">${report.merkle.mismatches.map((m) => `• ${escapeHtml(m.label)}: ${escapeHtml(m.reason)}`).join('<br/>')}</div>` : ''}
      <div class="stat-row"><span class="stat-k">Disclosed</span><span class="stat-v">${report.merkle.disclosedCount}/${report.merkle.totalLeaves}</span></div>
      <div class="stat-row"><span class="stat-k">Signatures</span><span class="stat-v">Party A=${report.signatures.partyAValid ? '✓' : '✕'}, Party B=${report.signatures.partyBValid ? '✓' : '✕'}</span></div>
      <div class="stat-row"><span class="stat-k">Root</span><span class="stat-v"><code>${escapeHtml(report.merkle.expectedRootHex)}</code></span></div>
      <div class="tile-grid" style="grid-template-columns:repeat(${gridCols}, 1fr);margin:12px 0;">${tilesHtml}</div>
      <div class="fields-list">${fieldsHtml}</div>
      <div id="chain-verify-result" style="margin-top:12px;"></div>
    `;
  } catch (err) {
    badge.className = 'badge badge-bad';
    badge.textContent = 'INVALID JSON';
    outEl.innerHTML = `<div class="state-box state-error">Parse or verification error: ${escapeHtml(err.message)}</div>`;
  }
}

async function runLiveChainVerify() {
  if (!loadedVerifyBundle) runLocalVerifier();
  const b = loadedVerifyBundle;
  if (!b) return;
  const target = $('chain-verify-result') || $('verify-output');
  if (b.zcash.mode === 'simulated') {
    target.innerHTML = `<div class="alert-box alert-sim">This bundle is marked <strong>SIMULATED</strong>. It has no Zcash blockchain transaction to verify.</div>`;
    return;
  }
  target.innerHTML = `<div class="state-box">Querying testnet.zec.rocks directly with isolated case UFVK…</div>`;
  try {
    const res = await fetch('/api/verify-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ufvk: b.zcash.caseViewingKey,
        fromHeight: Math.max(1, b.zcash.birthdayHeight),
        expectedMemo: b.zcash.expectedMemo,
        expectedAmountZat: b.zcash.expectedAmountZat,
        txid: b.zcash.txid || undefined,
        network: b.zcash.mode,
      }),
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || `HTTP ${res.status}`);
    if (out.verified && out.matchedRecord) {
      target.innerHTML = `<div class="alert-box alert-ok">
        <strong>VERIFIED ON ZCASH TESTNET!</strong><br/>
        Block #${out.matchedRecord.minedHeight} (${out.matchedRecord.confirmations} confs) · Amount: ${out.matchedRecord.amountZat} zat<br/>
        txid: <code>${escapeHtml(out.matchedRecord.txid)}</code>
      </div>`;
    } else if (out.underpaid) {
      target.innerHTML = `<div class="alert-box alert-bad"><strong>REJECTED:</strong> Matching memo found on chain, but amount was below expected deposit!</div>`;
    } else {
      target.innerHTML = `<div class="alert-box alert-warn">No confirmed matching memo found at tip #${out.tipHeight} (scanned ${out.totalRecordsForViewingKey} outputs for this viewing key).</div>`;
    }
  } catch (err) {
    target.innerHTML = `<div class="state-box state-error">Chain check failed: ${escapeHtml(err.message)}</div>`;
  }
}

// ---------- NAVIGATION & BOOT ----------
function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.lang-btn').forEach((btn) =>
    btn.addEventListener('click', () => applyLang(btn.dataset.lang)),
  );
  document.querySelectorAll('.tab-btn').forEach((btn) =>
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
      if (btn.dataset.tab === 'cases') loadCases();
    }),
  );

  // Demo controls
  $('view-tiles-btn').addEventListener('click', () => {
    $('view-tiles-btn').classList.add('active');
    $('view-ghost-btn').classList.remove('active');
    $('demo-tile-stage').hidden = false;
    $('demo-ghost-stage').hidden = true;
  });
  $('view-ghost-btn').addEventListener('click', () => {
    $('view-ghost-btn').classList.add('active');
    $('view-tiles-btn').classList.remove('active');
    $('demo-tile-stage').hidden = true;
    $('demo-ghost-stage').hidden = false;
  });
  $('ghost-slider').addEventListener('input', (e) => {
    const val = e.target.value;
    $('ghost-after-img').style.opacity = String(Number(val) / 100);
    $('ghost-pct').textContent = `${val}%`;
  });
  $('ghost-after-upload').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    $('ghost-after-img').src = url;
  });
  $('btn-apply-suggested').addEventListener('click', () => {
    if (!demoState) return;
    demoState.redactedFields = new Set(demoState.suggestedRedactFields);
    demoState.redactedTiles = new Set(demoState.suggestedRedactTiles);
    renderDemo();
  });
  $('btn-reveal-all').addEventListener('click', () => {
    if (!demoState) return;
    demoState.redactedFields.clear();
    demoState.redactedTiles.clear();
    renderDemo();
  });
  $('btn-export-demo').addEventListener('click', () => {
    if (!demoState) return;
    downloadJson('veilseal-demo-redacted.veilproof.json', currentExportedDemoBundle());
  });

  // Attacks
  $('atk-pixel').addEventListener('click', () => {
    if (!demoState) return;
    const tile = demoState.workingBundle.tiles.find((t) => t.row === 2 && t.col === 1);
    if (tile && !tile.redacted) {
      demoState.redactedTiles.delete(tile.index);
      tile.dataBase64 = btoa('TAMPERED_BYTES_' + tile.dataBase64.slice(12, 48));
      renderDemo();
    }
  });
  $('atk-amount').addEventListener('click', () => {
    if (!demoState) return;
    const f = demoState.workingBundle.fields.find((x) => x.key === 'deposit');
    if (f) {
      demoState.redactedFields.delete(f.index);
      f.value = '50,000 KZT (FORGED)';
      renderDemo();
    }
  });
  $('atk-sig').addEventListener('click', () => {
    if (!demoState) return;
    const sigB = demoState.workingBundle.signatures.find((s) => s.role === 'party_b');
    if (sigB) {
      sigB.signatureHex = 'ff' + sigB.signatureHex.slice(2);
      renderDemo();
    }
  });
  $('atk-reset').addEventListener('click', () => {
    if (!demoState) return;
    demoState.workingBundle = cloneJson(demoState.originalBundle);
    renderDemo();
  });

  // Create form
  const canvas = $('create-preview-canvas');
  drawDefaultConditionCanvas(canvas);
  applyPreset('rental');
  document.querySelectorAll('[data-preset]').forEach((b) =>
    b.addEventListener('click', () => applyPreset(b.dataset.preset)),
  );
  $('btn-add-field').addEventListener('click', () => addCreateFieldRow());
  $('in-photo').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      const statusEl = $('create-status');
      statusEl.hidden = false;
      statusEl.className = 'state-box state-error';
      statusEl.textContent = (I18N[currentLang] || I18N.en).uploadTooLarge;
      e.target.value = '';
      return;
    }
    const img = new Image();
    img.onload = () => {
      const maxW = 480;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.max(120, Math.round(img.width * scale));
      canvas.height = Math.max(90, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });
  $('create-form').addEventListener('submit', handleCreateSubmit);

  // Cases
  $('btn-refresh-cases').addEventListener('click', loadCases);

  // Verifier
  $('verify-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('verify-json-text').value = await file.text();
    runLocalVerifier();
  });
  $('btn-load-demo-in-verifier').addEventListener('click', () => {
    if (!demoState) return;
    $('verify-json-text').value = JSON.stringify(currentExportedDemoBundle(), null, 2);
    runLocalVerifier();
  });
  $('btn-run-browser-verify').addEventListener('click', runLocalVerifier);
  $('btn-run-chain-verify').addEventListener('click', runLiveChainVerify);

  checkHealth();
  loadDemo();
  loadCases();
});
