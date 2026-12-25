// Shared by index.html and reports.html

// KR/EN language toggle
function applyLang(lang) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'ko';
  // Text
  document.querySelectorAll('[data-kr]').forEach(el => {
    const v = el.dataset[lang];
    if (v !== undefined && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
      el.textContent = v;
    }
  });
  // HTML (for nodes with <br>, <em>, <strong>)
  document.querySelectorAll('[data-kr-html]').forEach(el => {
    const v = el.dataset[lang + 'Html'];
    if (v !== undefined) el.innerHTML = v;
  });
  // Option text
  document.querySelectorAll('option[data-kr]').forEach(el => {
    const v = el.dataset[lang];
    if (v !== undefined) el.textContent = v;
  });
  // Placeholders
  document.querySelectorAll('[data-kr-ph]').forEach(el => {
    const v = el.dataset[lang + 'Ph'];
    if (v !== undefined) el.placeholder = v;
  });
  // Toggle button state
  document.querySelectorAll('.nav-lang button').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });
  try { localStorage.setItem('foodiverse_lang', lang); } catch (e) {}
}
document.querySelectorAll('.nav-lang button').forEach(btn => {
  btn.addEventListener('click', () => applyLang(btn.dataset.lang));
});
// Restore preferred language (URL ?lang=en takes priority over saved preference)
(() => {
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  if (urlLang === 'en' || urlLang === 'kr') {
    applyLang(urlLang);
    return;
  }
  let saved = 'kr';
  try { saved = localStorage.getItem('foodiverse_lang') || 'kr'; } catch (e) {}
  if (saved === 'en') applyLang('en');
})();

const isEnglish = () => document.documentElement.lang === 'en';

// Creates an element that switches with the language toggle when `en` is given
function make(tag, className, kr, en) {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = kr;
  if (en !== undefined) { el.dataset.kr = kr; el.dataset.en = en; }
  return el;
}

// Splits a summary into headings ("[제목]" on its own line), paragraphs and the source line
function parseReport(text) {
  const src = '(?:출처|Sources?)\\s*[:：]';
  const m = text.match(new RegExp('\\s*\\((' + src + '[^]*)\\)\\s*$', 'i'))
    || text.match(new RegExp('(?:^|\\n)\\s*(' + src + '[^]*)$', 'i'));
  const body = m ? text.slice(0, m.index) : text;
  const blocks = body.split('\n').map(s => s.trim()).filter(Boolean).map(line => {
    const head = line.match(/^\[([^\[\]]+)\]$/);
    return head ? { tag: 'h3', text: head[1] } : { tag: 'p', text: line };
  });
  if (m) blocks.push({ tag: 'p', text: m[1].trim(), className: 'report-source' });
  return blocks;
}

// Meat topics. A report can belong to several
const TOPICS = [
  ['소고기', 'Beef', /소고기|쇠고기|우육|비육|비프|거세우|생우|생체소|소값|소 (?:도축|사육|가격)|피더|EYCI|와규/],
  ['돼지고기', 'Pork', /돼지|돈육|돈가|번식돈|삼겹/],
  ['가금류', 'Poultry', /닭|가금|육계|브로일러|계육|오리|칠면조/],
];

// Label for one report: the meat named first in the figure's label, else in the title
function reportTopic(r) {
  for (const text of [r.figureLabel || '', r.title]) {
    const first = TOPICS.map(t => [text.search(t[2]), t]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])[0];
    if (first) return first[1];
  }
  return ['시장 전반', 'Market'];
}

function reportMeta(r) {
  const [kr, en] = reportTopic(r);
  const meta = make('div', 'insight-meta', '');
  meta.append(make('span', 'insight-date', r.date), make('span', 'insight-category', kr, en));
  return meta;
}

// Short summary, or the start of the full text when Notion has none
function reportLead(r) {
  const lead = text => (parseReport(text).find(b => b.tag === 'p') || { text }).text;
  return make('p', 'insight-excerpt' + (r.brief ? '' : ' clamp'),
    r.brief || lead(r.excerpt), r.brief ? (r.briefEn || r.brief) : lead(r.excerptEn));
}

// Modal
function openModal(id) {
  document.getElementById('modal-' + id).classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  document.getElementById('modal-' + id).classList.remove('open');
  document.body.style.overflow = '';
  if (id === 'insight') {
    if (lastFocus) lastFocus.focus();
    lastFocus = null;
    document.dispatchEvent(new Event('reportclose'));
    if (history.state?.popup) history.back();
  }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => closeModal(m.id.replace('modal-', '')));
  }
});

// The browser's Back button closes the report popup instead of leaving the page
window.addEventListener('popstate', () => {
  const open = document.getElementById('modal-insight').classList.contains('open');
  if (open && !history.state?.popup) closeModal('insight');
});

// Report popup
let lastFocus = null;
document.body.insertAdjacentHTML('beforeend', `
<div class="modal-overlay" id="modal-insight" role="dialog" aria-modal="true" aria-labelledby="reportTitle" onclick="if(event.target===this)closeModal('insight')">
  <div class="modal-box">
    <div class="modal-header">
      <span class="modal-title">Market Insights</span>
      <button class="modal-close" aria-label="닫기 / Close" onclick="closeModal('insight')">×</button>
    </div>
    <div class="modal-body" tabindex="-1" id="reportContent"></div>
    <div class="report-nav">
      <button type="button" id="reportNewer"></button>
      <button type="button" id="reportOlder"></button>
      <button type="button" id="reportCopy"></button>
    </div>
  </div>
</div>`);

// `list` is what the newer/older buttons step through
function openReport(r, opener, list) {
  const pick = (kr, en) => isEnglish() ? (en || kr) : kr;
  const title = make('h2', 'report-title', pick(r.title, r.titleEn));
  title.id = 'reportTitle';
  const parts = [reportMeta(r), title];
  if (r.figure) {
    const figure = make('div', 'report-figure', '');
    figure.append(make('strong', '', r.figure), make('span', '', pick(r.figureLabel, r.figureLabelEn)));
    parts.push(figure);
  }
  if (r.brief) parts.push(make('p', 'report-lead', pick(r.brief, r.briefEn)));

  const text = make('div', 'report-text', '');
  const toElement = b => make(b.tag, b.className || '', b.text);
  const blocks = parseReport(pick(r.excerpt, r.excerptEn));
  // What it means for Korea comes first, in its own box
  const at = blocks.findIndex(b => b.tag === 'h3' && /한국 시장 영향|Impact on Korea/i.test(b.text));
  if (at >= 0) {
    let end = at + 1;
    while (blocks[end] && blocks[end].tag === 'p' && !blocks[end].className) end++;
    const box = make('div', 'report-impact', '');
    box.append(...blocks.splice(at, end - at).map(toElement));
    text.append(box);
  }
  text.append(...blocks.map(toElement));

  const content = document.getElementById('reportContent');
  content.replaceChildren(...parts, text);
  if (isEnglish()) content.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });

  const index = list.indexOf(r);
  const step = (id, label, to) => {
    const button = document.getElementById(id);
    button.textContent = label;
    button.disabled = !to;
    button.onclick = () => openReport(to, opener, list);
  };
  step('reportNewer', pick('← 최근 글', '← Newer'), list[index - 1]);
  step('reportOlder', pick('지난 글 →', 'Older →'), index < 0 ? undefined : list[index + 1]);
  const copy = document.getElementById('reportCopy');
  copy.hidden = !r.id;
  copy.textContent = pick('링크 복사', 'Copy link');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + '/reports#' + r.id);
      copy.textContent = pick('복사했습니다', 'Copied');
    } catch (e) {
      copy.textContent = pick('복사하지 못했습니다', 'Copy failed');
    }
  };

  // A report opened from its own address has no opener and needs no extra history entry
  if (opener && !history.state?.popup) history.pushState({ popup: true }, '');
  lastFocus = opener;
  openModal('insight');
  content.scrollTop = 0;
  content.focus();
  document.dispatchEvent(new CustomEvent('reportopen', { detail: r }));
}
