// إضافات صفحة المعلم: إدخال البيانات، الخروج، طباعة كل التقارير، بطاقات الرموز، العرض التقديمي.

function renderAll() {
  renderCohort();
  renderReportShell();
  renderEntry();
  try { sessionStorage.setItem('tp', $('#pass').value); } catch (e) {}
}

// ---------- الخروج ----------
$('#logout').onclick = () => {
  if (entryDirty && !confirm('لديك تغييرات غير محفوظة في إدخال البيانات. هل تريد الخروج دون حفظ؟')) return;
  try { sessionStorage.removeItem('tp'); } catch (e) {}
  D = null; entryDirty = false;
  $('#pass').value = '';
  ['cohort', 'report', 'entry'].forEach(t => $('#tab-' + t).innerHTML = '');
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  document.querySelector('nav.tabs button[data-tab="cohort"]').click();
};

// ---------- إدخال البيانات ----------
const FIELDS = [
  { k: 'code', label: 'الرمز', w: 80 },
  { k: 'name', label: 'الاسم', w: 220 },
  { k: 'cls', label: 'الصف', w: 100 },
  { k: 'g9', label: 'معدل التاسع', num: true, w: 80 },
  { k: 'eTest', label: 'الاختبار الإلكتروني', num: true, w: 80 },
  { k: 'interview', label: 'المقابلة', num: true, w: 80 },
  { k: 'sem1', label: 'معدل الفصل الأول', num: true, w: 80 },
];
let rows = [], entryDirty = false;

function renderEntry() {
  rows = D.students.map(s => ({ code: s.code, name: s.name, cls: s.cls, g9: s.g9, eTest: s.eTest, interview: s.interview, sem1: s.sem1 }));
  entryDirty = false;
  $('#tab-entry').innerHTML = `
  <section class="card noprint">
    <h2>بيانات الطلاب</h2>
    <p class="note">عدّل أي خانة مباشرة، ثم اضغط «حفظ». ما تحفظه هنا يُكتب في جدول Google نفسه.</p>
    <div class="toolbar">
      <button id="e-save">💾 حفظ في قاعدة البيانات</button>
      <button id="e-add" class="ghost">+ إضافة طالب</button>
      <button id="e-paste-open" class="ghost">📋 لصق من Excel</button>
      <button id="e-codes" class="ghost">🔑 إنشاء رموز للطلاب بلا رمز</button>
      <button id="e-slips" class="ghost">🖨 طباعة بطاقات الرموز</button>
      <span id="e-status" class="note"></span>
    </div>
    <div id="e-paste" class="hidden" style="margin-top:12px">
      <p class="note" style="margin:0 0 6px">انسخ الأعمدة من Excel بهذا الترتيب: <b>الاسم · الصف · معدل التاسع · الاختبار الإلكتروني · المقابلة · معدل الفصل الأول</b> (الرمز اختياري في العمود السابع). إن كان الاسم موجودًا تُحدَّث درجاته، والخانة الفارغة لا تمسح القيمة القديمة.</p>
      <textarea id="e-paste-text" placeholder="الصق هنا…" style="min-height:120px"></textarea>
      <div class="toolbar" style="margin-top:8px"><button id="e-paste-go">إضافة الصفوف</button><button id="e-paste-cancel" class="ghost">إلغاء</button></div>
    </div>
  </section>
  <section class="card noprint">
    <div class="scroll" style="max-height:640px"><table class="data entry" id="e-table"></table></div>
  </section>`;
  drawEntryTable();
  $('#e-add').onclick = () => { rows.push({ code: newCode(), name: '', cls: rows.at(-1)?.cls || '', g9: null, eTest: null, interview: null, sem1: null }); markDirty(); drawEntryTable(true); };
  $('#e-paste-open').onclick = () => $('#e-paste').classList.toggle('hidden');
  $('#e-paste-cancel').onclick = () => $('#e-paste').classList.add('hidden');
  $('#e-paste-go').onclick = pasteRows;
  $('#e-codes').onclick = () => { let n = 0; rows.forEach(r => { if (!String(r.code || '').trim()) { r.code = newCode(); n++; } }); if (n) markDirty(); drawEntryTable(); status(n ? `أُنشئ ${n} رمزًا — اضغط «حفظ»` : 'كل الطلاب لديهم رموز'); };
  $('#e-slips').onclick = printSlips;
  $('#e-save').onclick = saveEntry;
}

function drawEntryTable(focusLast) {
  const resp = new Set(D.responses.map(r => r.code));
  $('#e-table').innerHTML = `<thead><tr><th>#</th>${FIELDS.map(f => `<th>${f.label}</th>`).join('')}<th>أجاب</th><th></th></tr></thead>
  <tbody>${rows.map((r, i) => `<tr data-i="${i}"><td class="note">${i + 1}</td>${FIELDS.map(f =>
    `<td><input data-k="${f.k}" value="${esc(r[f.k] ?? '')}" style="width:${f.w}px" ${f.num ? 'inputmode="decimal"' : ''}></td>`).join('')}
    <td>${resp.has(String(r.code)) ? `✓ <button class="ghost mini" data-reopen="${esc(r.code)}" title="حذف إجابته ليجيب مرة أخرى">إعادة فتح</button>` : ''}</td>
    <td><button class="ghost mini danger" data-del="${i}" title="حذف الطالب">✕</button></td></tr>`).join('')}</tbody>`;
  $('#e-table').querySelectorAll('input').forEach(inp => inp.oninput = () => {
    const i = +inp.closest('tr').dataset.i, f = FIELDS.find(x => x.k === inp.dataset.k);
    const v = inp.value.trim();
    rows[i][f.k] = f.num ? (v === '' ? null : Number(v.replace(',', '.'))) : v;
    inp.classList.toggle('bad', f.num && v !== '' && isNaN(rows[i][f.k]));
    markDirty();
  });
  $('#e-table').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const r = rows[+b.dataset.del];
    if (!confirm(`حذف الطالب «${r.name || 'بدون اسم'}» من القائمة؟`)) return;
    rows.splice(+b.dataset.del, 1); markDirty(); drawEntryTable();
  });
  $('#e-table').querySelectorAll('[data-reopen]').forEach(b => b.onclick = async () => {
    if (!confirm('ستُحذف إجابات هذا الطالب ليتمكن من حل الاستبيان مرة أخرى. متابعة؟')) return;
    b.disabled = true;
    const r = await API.deleteResponse($('#pass').value, b.dataset.reopen);
    if (r.ok) { status('حُذفت إجابته، ويمكنه الآن الإجابة مرة أخرى'); await reloadKeepTab('entry'); }
    else { alert(r.error || 'تعذّر الحذف'); b.disabled = false; }
  });
  if (focusLast) $('#e-table tbody tr:last-child input[data-k="name"]')?.focus();
}

function newCode() {
  const used = new Set(rows.map(r => String(r.code)));
  let c; do { c = String(1000 + Math.floor(Math.random() * 9000)); } while (used.has(c));
  return c;
}
function markDirty() { entryDirty = true; status('تغييرات غير محفوظة'); }
function status(t) { const el = $('#e-status'); if (el) el.textContent = t; }

function pasteRows() {
  const lines = $('#e-paste-text').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let added = 0, updated = 0;
  lines.forEach(line => {
    const c = line.split(line.includes('\t') ? '\t' : ',').map(x => x.trim());
    if (!c[0] || c[0] === 'الاسم') return;
    const num = v => v === undefined || v === '' ? undefined : Number(String(v).replace(',', '.'));
    const vals = { cls: c[1] || undefined, g9: num(c[2]), eTest: num(c[3]), interview: num(c[4]), sem1: num(c[5]) };
    let r = rows.find(x => x.name === c[0]);
    if (r) updated++; else { r = { code: c[6] || newCode(), name: c[0], cls: '', g9: null, eTest: null, interview: null, sem1: null }; rows.push(r); added++; }
    Object.entries(vals).forEach(([k, v]) => { if (v !== undefined && !(typeof v === 'number' && isNaN(v))) r[k] = v; });
    if (c[6]) r.code = c[6];
  });
  $('#e-paste-text').value = ''; $('#e-paste').classList.add('hidden');
  if (added || updated) markDirty();
  drawEntryTable();
  status(`أُضيف ${added} وحُدّث ${updated} — اضغط «حفظ»`);
}

async function saveEntry() {
  const clean = rows.filter(r => String(r.name || '').trim());
  const codes = clean.map(r => String(r.code || '').trim());
  if (codes.some(c => !c)) return alert('بعض الطلاب بلا رمز. اضغط «إنشاء رموز للطلاب بلا رمز» أولًا.');
  const dup = codes.find((c, i) => codes.indexOf(c) !== i);
  if (dup) return alert(`الرمز ${dup} مكرر لأكثر من طالب.`);
  const names = clean.map(r => r.name.trim()), dn = names.find((n, i) => names.indexOf(n) !== i);
  if (dn) return alert(`الاسم «${dn}» مكرر. أضف اسم الأب أو العائلة للتمييز.`);
  if (clean.some(r => FIELDS.some(f => f.num && r[f.k] !== null && isNaN(r[f.k])))) return alert('توجد درجة غير صحيحة (الخانات الحمراء). اكتب أرقامًا فقط.');
  $('#e-save').disabled = true; status('جارٍ الحفظ…');
  try {
    const r = await API.saveStudents($('#pass').value, clean.map(x => ({ ...x, code: String(x.code).trim(), name: x.name.trim(), cls: String(x.cls || '').trim() })));
    if (!r.ok) throw new Error(r.error || 'تعذّر الحفظ');
    entryDirty = false;
    await reloadKeepTab('entry');
    status(`حُفظ ${clean.length} طالبًا ✓`);
  } catch (e) { status(''); alert('لم يتم الحفظ: ' + e.message); }
  finally { const b = $('#e-save'); if (b) b.disabled = false; }
}

async function reloadKeepTab(tab) {
  const r = await API.data($('#pass').value);
  if (!r.ok) return;
  prepare(r); renderAll();
  document.querySelector(`nav.tabs button[data-tab="${tab}"]`).click();
}

window.addEventListener('beforeunload', e => { if (entryDirty) { e.preventDefault(); e.returnValue = ''; } });

// ---------- الطباعة ----------
function printHtml(html, cls) {
  let box = document.getElementById('print-area');
  if (!box) { box = document.createElement('div'); box.id = 'print-area'; document.body.appendChild(box); }
  box.innerHTML = html;
  document.body.classList.add('printing', cls);
  const done = () => { document.body.classList.remove('printing', cls); box.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 150);
}

$('#printall').onclick = () => {
  const list = [...D.students].sort((a, b) => a.cls.localeCompare(b.cls, 'ar') || a.name.localeCompare(b.name, 'ar'));
  const onlyAnswered = confirm('اطبع تقارير الطلاب الذين أجابوا عن الاستبيان فقط؟\n\n«موافق» = الذين أجابوا فقط\n«إلغاء» = كل الطلاب');
  const chosen = onlyAnswered ? list.filter(s => D.byCode[s.code]) : list;
  if (!chosen.length) return alert('لا يوجد طلاب للطباعة.');
  printHtml(chosen.map(s => `<div class="page">${reportHtml(s.code)}</div>`).join(''), 'print-reports');
};

function printSlips() {
  const list = rows.filter(r => r.name && r.code);
  if (!list.length) return alert('لا يوجد طلاب.');
  if (entryDirty && !confirm('توجد تغييرات غير محفوظة، وقد لا تطابق الرموز المطبوعة ما في قاعدة البيانات. هل تريد الطباعة؟')) return;
  const url = location.href.replace(/teacher\.html.*$/, '');
  printHtml(`<div class="slips">${list.map(r => `<div class="slip">
      <div class="s-inst">${esc(CONFIG.INSTITUTE)}</div>
      <div class="s-name">${esc(r.name)}</div><div class="s-cls">${esc(r.cls)}</div>
      <div class="s-code">رمزك: <b>${esc(r.code)}</b></div>
      <div class="s-url">${esc(url)}</div></div>`).join('')}</div>`, 'print-slips');
}

// ---------- العرض التقديمي ----------
const PCT = (n, d) => d ? Math.round(n / d * 100) : 0;

function topOptions(q, answers, k = 3) {
  const c = countsFor(q, answers);
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, k).map(([o, n]) => ({ o, p: PCT(n, answers.length) }));
}

function buildSlides() {
  const S = D.students, answers = D.responses.map(r => r.answers), R = answers.length;
  const sE = spearman(S, 'eTest', 'sem1'), s9 = spearman(S, 'g9', 'sem1'), rg = g9Range();
  const cnt = { same: 0, up: 0, down: 0 }; S.forEach(s => s.status && cnt[s.status]++);
  const withStatus = cnt.same + cnt.up + cnt.down;
  const Q = id => ALL_QS.find(q => q.id === id);
  const bars = (q, ans = answers) => barsHtml(countsFor(q, ans), ans.length);
  const lq = Q('q22');
  const mean = arr => { const v = arr.filter(x => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const beliefs = lq.statements.map((st, k) => {
    const b = mean(answers.map(a => a.q22?.before?.[k])), n = mean(answers.map(a => a.q22?.now?.[k]));
    const rev = lq.reverse.includes(k);
    return { st, b, n, ch: b !== null && n !== null ? (rev ? b - n : n - b) : null, rev };
  });
  const improved = beliefs.filter(x => x.ch > 0.3).length;
  const residents = answers.filter(a => a.h1 === 'نعم');
  const sameLevel = answers.filter(a => a.q20 === Q('q20').options[1]).length;
  const topReason = topOptions(Q('q17'), answers, 1)[0];
  const slides = [];

  slides.push(`<div class="s-title">
      <div class="s-kicker">${esc(CONFIG.INSTITUTE)}</div>
      <h1>نتائج استبيان الطلاب<br>بعد الفصل الأول</h1>
      <p>${R} طالبًا أجابوا من أصل ${D.N}</p></div>`);

  slides.push(`<h2>دفعة من النخبة</h2>
    <div class="s-big3">
      <div><b>${CONFIG.APPLICANTS}</b><span>متقدم تقريبًا</span></div>
      <div><b>${D.N}</b><span>طالبًا قُبلوا</span></div>
      <div><b>${rg ? `<bdi dir="ltr">${fmt(rg[0])}–${fmt(rg[1])}</bdi>` : '—'}</b><span>معدلات الصف التاسع</span></div>
    </div>
    <p class="s-say">كل طالب في هذه الدفعة كان من الأوائل في مدرسته. لذلك فالطالب الذي في منتصف الدفعة هنا يقع تقريبًا ضمن أفضل ${PCT(Math.ceil(D.N / 2), CONFIG.APPLICANTS)}% من جميع المتقدمين.</p>`);

  if (sE.r !== null) slides.push(`<h2>هل حافظ الطلاب على مواقعهم؟</h2>
    <div class="s-split"><div>${scatterSvg(true, 520)}</div>
    <div class="s-side">
      <div class="s-stat"><b>${fmt(sE.r, 2)}</b><span>تطابق ترتيب اختبار القبول الإلكتروني مع ترتيب الفصل الأول (${strength(sE.r)})</span></div>
      <div class="s-legend"><span class="tag same">ثابت ${cnt.same}</span> <span class="tag up">تقدّم ${cnt.up}</span> <span class="tag down">تراجع ${cnt.down}</span></div>
      <p>${PCT(cnt.same, withStatus)}% من الطلاب بقوا قريبين من ترتيبهم في اختبار القبول، وهو اختبار طُبّق على الجميع بمعيار واحد قبل دخول المعهد.</p>
      ${s9.r !== null ? `<p class="s-muted">أما معدلات التاسع فتطابقها ${fmt(s9.r, 2)} فقط، لأنها متقاربة جدًا ولا تميّز بين الطلاب.</p>` : ''}
    </div></div>`);

  if (R) {
    slides.push(`<h2>كيف تغيّرت مذاكرة الطلاب؟</h2><div class="s-split">
      <div><h3>ساعات المذاكرة اليومية</h3>${pairBarsHtml(Q('q11'), Q('q5'), answers)}</div>
      <div><h3>طريقة الاستعداد للاختبار</h3>${pairBarsHtml(Q('q12'), Q('q6'), answers)}</div></div>`);
    slides.push(`<h2>ما الذي وجده الطلاب مختلفًا في المعهد؟</h2>${bars(Q('q13'))}<p class="s-muted">كل طالب اختار 3 أو أقل، والنسب من عدد المجيبين.</p>`);
    slides.push(`<h2>لماذا اختلفت الدرجات بحسب الطلاب أنفسهم؟</h2>${bars(Q('q17'))}`);
    slides.push(`<h2>كيف يرى الطلاب مستواهم؟</h2><div class="s-split">
      <div><h3>${esc(Q('q20').text)}</h3>${bars(Q('q20'))}</div>
      <div><h3>${esc(Q('q15').text)}</h3>${barsHtml((() => { const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; answers.forEach(a => { if (a.q15) c[a.q15]++; }); return c; })(), R)}
      <p class="s-muted">1 = لا أبدًا · 5 = نعم تمامًا</p></div></div>`);
    slides.push(`<h2>آراء الطلاب قبل المعهد والآن</h2>
      <table class="data s-table"><thead><tr><th style="text-align:right">الجملة</th><th>قبل</th><th>الآن</th><th>التحسّن</th></tr></thead><tbody>
      ${beliefs.map(x => `<tr><td class="t">${esc(x.st)}</td><td>${fmt(x.b, 1)}</td><td><b>${fmt(x.n, 1)}</b></td>
        <td style="color:${x.ch > 0 ? 'var(--good)' : x.ch < 0 ? 'var(--bad)' : 'inherit'};font-weight:700">${x.ch === null ? '—' : `<bdi dir="ltr">${(x.ch > 0 ? '+' : '') + fmt(x.ch, 1)}</bdi>`}</td></tr>`).join('')}
      </tbody></table><p class="s-muted">متوسط الموافقة من 5. في الجملتين الثانية والثالثة يكون نقص الموافقة هو التحسّن.</p>`);
    if (residents.length) slides.push(`<h2>السكن الداخلي</h2><div class="s-split">
      <div><h3>${esc(Q('h4').text)}</h3>${bars(Q('h4'), residents)}</div>
      <div><h3>${esc(Q('h8').text)}</h3>${bars(Q('h8'), residents)}</div></div>
      <p class="s-muted">${residents.length} من ${R} مجيبين يسكنون في المعهد.</p>`);
  }

  slides.push(`<h2>الخلاصة</h2><ul class="s-list">
    ${sE.r !== null ? `<li>ترتيب الطلاب في الفصل الأول ${sE.r >= 0.4 ? 'يتطابق' : 'لا يتطابق كثيرًا'} مع ترتيبهم في اختبار القبول (${fmt(sE.r, 2)})، و${PCT(cnt.same, withStatus)}% منهم ثابتون في مواقعهم.</li>` : ''}
    ${rg ? `<li>انخفاض الدرجات لا يعني انخفاض المستوى: الدفعة كلها من المتفوقين (معدلات التاسع من ${fmt(rg[0])} إلى ${fmt(rg[1])})، والتصحيح في المعهد أدق.</li>` : ''}
    ${R && topReason ? `<li>أكثر سبب ذكره الطلاب لاختلاف درجاتهم: «${esc(topReason.o)}» (${topReason.p}%).</li>` : ''}
    ${R ? `<li>${PCT(sameLevel, R)}% من الطلاب يرون أن مستواهم كما هو، وأن الذي تغيّر هو دقة التصحيح وقوة الزملاء.</li>` : ''}
    ${R ? `<li>تحسّنت آراء الطلاب في ${improved} من ${beliefs.length} جمل عن الدراسة والمسؤولية.</li>` : ''}
  </ul>`);
  return slides;
}

let slideIdx = 0, slides = [];
$('#present').onclick = () => {
  slides = buildSlides(); slideIdx = 0;
  let ov = document.getElementById('deck');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'deck';
    ov.innerHTML = `<div class="d-stage"><div class="d-slide"></div></div>
      <div class="d-bar"><button data-d="prev">→</button><span class="d-num"></span><button data-d="next">←</button>
      <button data-d="fs">ملء الشاشة</button><button data-d="close">إغلاق ✕</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('[data-d="prev"]').onclick = () => go(slideIdx - 1);
    ov.querySelector('[data-d="next"]').onclick = () => go(slideIdx + 1);
    ov.querySelector('[data-d="fs"]').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : ov.requestFullscreen(); } catch (e) {} };
    ov.querySelector('[data-d="close"]').onclick = closeDeck;
    ov.querySelector('.d-stage').onclick = e => { if (!e.target.closest('button,a')) go(slideIdx + 1); };
    window.addEventListener('resize', fitDeck);
  }
  ov.classList.add('on'); document.body.style.overflow = 'hidden';
  go(0);
};
function go(i) {
  slideIdx = Math.max(0, Math.min(slides.length - 1, i));
  const ov = document.getElementById('deck');
  ov.querySelector('.d-slide').innerHTML = slides[slideIdx] + `<div class="d-foot">${esc(CONFIG.INSTITUTE)}</div>`;
  ov.querySelector('.d-num').textContent = `${slideIdx + 1} / ${slides.length}`;
  fitDeck();
}
function fitDeck() {
  const st = document.querySelector('#deck .d-stage'), sl = document.querySelector('#deck .d-slide');
  if (!st) return;
  const k = Math.min(st.clientWidth / 1280, st.clientHeight / 720);
  sl.style.transform = `scale(${k})`;
}
function closeDeck() {
  const ov = document.getElementById('deck'); if (!ov) return;
  ov.classList.remove('on'); document.body.style.overflow = '';
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
}
document.addEventListener('keydown', e => {
  const ov = document.getElementById('deck');
  if (!ov || !ov.classList.contains('on')) return;
  if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(slideIdx + 1); }
  if (e.key === 'ArrowRight' || e.key === 'PageUp') { e.preventDefault(); go(slideIdx - 1); }
  if (e.key === 'Escape' && !document.fullscreenElement) closeDeck();
});

// ---------- أنماط الإضافات ----------
document.head.insertAdjacentHTML('beforeend', `<style>
  button.mini { padding: 2px 8px; font-size: 12px; font-weight: 500; }
  button.danger { color: var(--bad); border-color: #e8c4bd; }
  table.entry input { padding: 5px 6px; font-size: 14px; border-radius: 6px; }
  table.entry input.bad { border-color: var(--bad); background: #fdf0ed; }
  table.entry td { padding: 3px 4px; }
  #print-area { display: none; }
  @media print {
    body.printing .wrap, body.printing #deck { display: none !important; }
    body.printing #print-area { display: block; }
    body.print-reports #print-area .page { break-after: page; }
    body.print-reports #print-area .card { border: 0; padding: 0; margin: 0; }
    .slips { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
    .slip { border: 1px dashed #999; padding: 14px 16px; break-inside: avoid; text-align: center; }
    .s-inst { font-size: 11px; color: #666; } .s-name { font-size: 18px; font-weight: 700; margin-top: 4px; }
    .s-cls { color: #666; } .s-code { font-size: 16px; margin-top: 6px; } .s-code b { font-size: 22px; letter-spacing: 3px; }
    .s-url { font-size: 10px; color: #666; direction: ltr; margin-top: 4px; }
  }
  #deck { position: fixed; inset: 0; background: #12211d; z-index: 1000; display: none; flex-direction: column; }
  #deck.on { display: flex; }
  .d-stage { flex: 1; position: relative; overflow: hidden; cursor: pointer; }
  .d-slide { position: absolute; top: 50%; left: 50%; width: 1280px; height: 720px; margin: -360px 0 0 -640px; background: var(--bg);
    border-radius: 10px; padding: 50px 70px 60px; overflow: hidden; transform-origin: center; font-size: 22px; }
  .d-slide h2 { font-size: 40px; color: var(--brand); margin: 0 0 26px; }
  .d-slide h3 { font-size: 22px; margin: 0 0 14px; }
  .d-slide .bars { gap: 12px; } .d-slide .bar { font-size: 20px; grid-template-columns: minmax(220px, 40%) 1fr 64px; }
  .d-slide .bar .track { height: 24px; } .d-slide .bar .n { font-size: 16px !important; } .d-slide .pair-legend { font-size: 18px; }
  .d-foot { position: absolute; bottom: 20px; right: 70px; font-size: 15px; color: var(--muted); }
  .s-title { height: 100%; display: flex; flex-direction: column; justify-content: center; }
  .s-title h1 { font-size: 64px; margin: 10px 0; line-height: 1.3; } .s-title p { font-size: 28px; color: var(--muted); }
  .s-kicker { color: var(--brand); font-size: 26px; font-weight: 700; }
  .s-big3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin: 30px 0; }
  .s-big3 div { background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 26px; text-align: center; }
  .s-big3 b { display: block; font-size: 60px; color: var(--brand); } .s-big3 span { color: var(--muted); }
  .s-say { font-size: 28px; line-height: 1.6; }
  .s-split { display: grid; grid-template-columns: 1fr 1fr; gap: 44px; align-items: start; }
  .s-side p { font-size: 24px; } .s-stat b { font-size: 72px; color: var(--brand); display: block; line-height: 1; } .s-stat span { color: var(--muted); }
  .s-legend { margin: 18px 0; } .s-legend .tag { font-size: 18px; padding: 4px 14px; }
  .s-muted { color: var(--muted); font-size: 18px !important; }
  .s-table { font-size: 20px; } .s-table td, .s-table th { padding: 7px 8px; }
  .s-list { font-size: 28px; line-height: 1.6; padding-right: 30px; } .s-list li { margin-bottom: 14px; }
  .d-bar { display: flex; gap: 10px; justify-content: center; align-items: center; padding: 10px; }
  .d-bar button { background: rgba(255,255,255,.12); color: #fff; font-weight: 500; padding: 8px 16px; }
  .d-num { color: #fff; min-width: 70px; text-align: center; }
  #deck:fullscreen .d-bar { opacity: 0; transition: opacity .3s; } #deck:fullscreen .d-bar:hover { opacity: 1; }
</style>`);

// ---------- الدخول التلقائي ----------
(() => {
  let saved = null; try { saved = sessionStorage.getItem('tp'); } catch (e) {}
  if (DEMO) load();
  else if (saved) { $('#pass').value = saved; load(); }
})();
