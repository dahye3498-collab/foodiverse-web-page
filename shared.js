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

function reportMeta(r) {
  const meta = make('div', 'insight-meta', '');
  meta.append(make('span', 'insight-date', r.date), make('span', 'insight-category', r.category));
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
  }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => closeModal(m.id.replace('modal-', '')));
  }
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
  </div>
</div>`);

function openReport(r, opener) {
  const en = isEnglish();
  const title = make('h2', 'report-title', en ? r.titleEn : r.title);
  title.id = 'reportTitle';
  const text = make('div', 'report-text', '');
  text.append(...parseReport(en ? r.excerptEn : r.excerpt).map(b => make(b.tag, b.className || '', b.text)));
  const content = document.getElementById('reportContent');
  content.replaceChildren(reportMeta(r), title, text);
  lastFocus = opener;
  openModal('insight');
  content.scrollTop = 0;
  content.focus();
}
