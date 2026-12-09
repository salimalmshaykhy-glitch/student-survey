// الاتصال بقاعدة البيانات (Google Apps Script)، مع وضع تجربة عند عدم وجود الرابط.
const DEMO = !CONFIG.API_URL;

async function apiGet(params) {
  const url = CONFIG.API_URL + '?' + new URLSearchParams(params).toString();
  const res = await fetch(url);
  return res.json();
}

async function apiPost(body) {
  // text/plain يتجنب طلب CORS المسبق الذي لا يدعمه Apps Script
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  return res.json();
}

const API = {
  async list() {
    if (DEMO) return { ok: true, students: demoData().students.map(s => ({ name: s.name, cls: s.cls })) };
    return apiGet({ action: 'list' });
  },
  async verify(name, code) {
    if (DEMO) {
      const s = demoData().students.find(x => x.name === name);
      return { ok: !!s && s.code === code, done: false };
    }
    return apiGet({ action: 'verify', name, code });
  },
  async submit(name, code, answers) {
    if (DEMO) return { ok: true, demo: true };
    return apiPost({ action: 'submit', name, code, answers });
  },
  async saveStudents(pass, students) {
    if (DEMO) { demoData().students = students; return { ok: true, demo: true }; }
    return apiPost({ action: 'saveStudents', pass, students });
  },
  async deleteResponse(pass, code) {
    if (DEMO) { const d = demoData(); d.responses = d.responses.filter(r => r.code !== code); return { ok: true }; }
    return apiPost({ action: 'deleteResponse', pass, code });
  },
  async data(pass) {
    if (DEMO) return { ok: true, ...demoData() };
    return apiGet({ action: 'data', pass });
  },
};

// ---------- بيانات وهمية لوضع التجربة فقط ----------
let _demo = null;
function demoData() {
  if (_demo) return _demo;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const first = ['أحمد', 'محمد', 'سالم', 'خالد', 'سعيد', 'علي', 'حمد', 'يوسف', 'عبدالله', 'ناصر', 'مازن', 'هيثم', 'بدر', 'فهد', 'راشد'];
  const last = ['العلوي', 'الحجري', 'المخيني', 'الغيلاني', 'الجعفري', 'العريمي', 'السناني', 'المشرفي', 'الهاشمي', 'البطاشي'];
  const students = [], responses = [];
  for (let i = 0; i < 50; i++) {
    const ability = rnd();
    const s = {
      code: String(1000 + i),
      name: first[i % first.length] + ' ' + last[Math.floor(i / 5) % last.length],
      cls: i < 25 ? 'العاشر/1' : 'العاشر/2',
      g9: +(95 + ability * 4.5 + rnd() * 0.5).toFixed(1),
      eTest: Math.round(55 + ability * 35 + (rnd() - 0.5) * 14),
      interview: Math.round(60 + ability * 25 + (rnd() - 0.5) * 20),
      sem1: +(62 + ability * 30 + (rnd() - 0.5) * 12).toFixed(1),
    };
    students.push(s);
    if (i < 44) {
      const a = {};
      ALL_QS.forEach(q => {
        if (q.type === 'single') a[q.id] = pick(q.options);
        if (q.type === 'scale') a[q.id] = 1 + Math.floor(rnd() * 5);
        if (q.type === 'short') a[q.id] = 'مدرسة ' + pick(['الإيمان', 'بني بوحسن', 'الفلاح', 'النور']);
        if (q.type === 'multi') a[q.id] = q.options.filter(o => o !== OTHER).filter(() => rnd() < 0.35).slice(0, 3);
        if (q.type === 'likert') {
          a[q.id] = {
            before: q.statements.map(() => 1 + Math.floor(rnd() * 4)),
            now: q.statements.map((_, k) => q.reverse.includes(k) ? 1 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 3)),
          };
        }
        if (q.type === 'essay') a[q.id] = 'إجابة تجريبية للسؤال ' + q.n + '.';
      });
      a.h1 = rnd() < 0.8 ? 'نعم' : DAY;
      ALL_QS.forEach(q => { if (q.showIf && a[q.showIf[0]] !== q.showIf[1]) a[q.id] = null; });
      a.q5 = pick(HOURS.slice(0, 2)); a.q11 = pick(HOURS.slice(1));
      responses.push({ time: '2026-12-20T08:00:00', code: s.code, name: s.name, answers: a });
    }
  }
  _demo = { students, responses };
  return _demo;
}
