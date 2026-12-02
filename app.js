/* Diário do Box — app.js
   Sem config: modo demonstração (salva só no aparelho).
   Com config do Supabase: login por conta, sincronização e funcionamento offline. */
{
const CFG = window.APP_CONFIG || {};
const CLOUD = !!(CFG.supabaseUrl && CFG.supabaseKey);
const MOVS = ["Back squat","Front squat","Overhead squat","Deadlift","Sumo deadlift","Clean","Power clean","Squat clean","Hang clean","Clean & jerk","Snatch","Power snatch","Squat snatch","Hang snatch","Push press","Push jerk","Split jerk","Strict press","Bench press","Thruster","Wall ball","Kettlebell swing","Pull-up","Chest-to-bar","Toes-to-bar","Bar muscle-up","Ring muscle-up","Handstand push-up","Handstand walk","Double unders","Pistol","Rope climb","Burpee","Box jump","Row (cal)","Bike (cal)"];
const BENCH = ["Fran","Grace","Isabel","Cindy","Murph","Helen","Diane","Elizabeth","Annie","Jackie","Karen","DT","Nancy","Chelsea","Angie","Barbara","Fight Gone Bad"];
const QC = ["", "#c92a2a", "#e8590c", "#e0a800", "#1c4fd8", "#2b9a48"];
const QL = ["", "Precisa de muito ajuste", "Com falhas importantes", "Ok, dá pra melhorar", "Boa execução", "Perfeita"];
const TITLES = {inicio:"Início", registrar:"Registrar", evolucao:"Evolução", metas:"Metas", historico:"Histórico"};
const DOW = ["S","T","Q","Q","S","S","D"];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const today = () => iso(new Date());
const fmtD = s => { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); };
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const num = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
const kg = n => num(n) + ' kg';
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const dec = n => n.toFixed(1).replace('.', ',');
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const monday = d => { d = new Date(d + 'T12:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); };

/* ================= dados e sincronização ================= */
let sb = null, me = null, rows = {}, queue = [], LK = 'dbox-demo';
const sessions = () => Object.values(rows).filter(r => r.kind === 'session').map(r => r.data);
const goals = () => Object.values(rows).filter(r => r.kind === 'goal').map(r => r.data).sort((a, b) => (a.created || '') < (b.created || '') ? -1 : 1);
function persist() { try { localStorage.setItem(LK, JSON.stringify({rows, queue})); } catch (e) {} }
function restore() { try { const j = JSON.parse(localStorage.getItem(LK) || '{}'); rows = j.rows || {}; queue = j.queue || []; } catch (e) { rows = {}; queue = []; } }

async function save(kind, data) {
  rows[data.id] = {id: data.id, kind, data, updated_at: new Date().toISOString()};
  if (CLOUD) queue.push({t: 'up', id: data.id});
  persist(); renderAll(); flush();
}
async function remove(id) {
  delete rows[id];
  if (CLOUD) { queue = queue.filter(q => q.id !== id); queue.push({t: 'del', id}); }
  persist(); renderAll(); flush();
}
let flushing = false;
async function flush() {
  if (!CLOUD || !sb || !me || flushing) return setSync();
  if (!navigator.onLine) return setSync();
  flushing = true;
  try {
    while (queue.length) {
      const q = queue[0];
      let err;
      if (q.t === 'up') {
        const r = rows[q.id];
        if (r) ({error: err} = await sb.from('entries').upsert({id: r.id, kind: r.kind, data: r.data, updated_at: r.updated_at}));
      } else ({error: err} = await sb.from('entries').delete().eq('id', q.id));
      if (err) { syncErr = err.message; break; }
      syncErr = ''; queue.shift(); persist();
    }
  } catch (e) { syncErr = 'sem conexão'; }
  flushing = false; setSync();
}
async function pull() {
  if (!sb || !me || !navigator.onLine) return;
  const all = [];
  for (let i = 0; ; i += 1000) {
    const {data, error} = await sb.from('entries').select('id,kind,data,updated_at').order('id').range(i, i + 999);
    if (error) { syncErr = error.message; setSync(); return; }
    all.push(...data); if (data.length < 1000) break;
  }
  const pend = new Set(queue.map(q => q.id)), next = {};
  for (const r of all) next[r.id] = r;
  for (const id of pend) { if (rows[id]) next[id] = rows[id]; else delete next[id]; }
  rows = next; persist(); renderAll(); setSync();
}
let syncErr = '';
function setSync() {
  const el = $('#sync'), t = el.querySelector('span');
  el.className = 'sync';
  if (!CLOUD) { t.textContent = 'Demo'; return; }
  if (syncErr && navigator.onLine) { el.classList.add('err'); t.textContent = 'Erro'; el.title = syncErr; return; }
  if (queue.length) { el.classList.add('wait'); t.textContent = navigator.onLine ? 'Enviando' : 'Offline'; return; }
  el.classList.add('ok'); t.textContent = 'Salvo';
}
addEventListener('online', () => { flush().then(pull); });
addEventListener('offline', setSync);

/* ================= login ================= */
let aMode = 'in';
function loadLib() {
  return new Promise((ok, no) => {
    if (window.supabase) return ok();
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    s.onload = ok; s.onerror = no; document.head.append(s);
  });
}
function showAuth(mode) {
  aMode = mode || 'in';
  document.body.classList.add('authmode'); $('#auth').hidden = false;
  const m = {in: ['Entrar', 'Criar conta', 'Seus treinos, cargas e metas, salvos na sua conta.'], up: ['Criar conta', 'Já tenho conta', 'Crie sua conta. Cada pessoa vê só os próprios treinos.'], reset: ['Enviar link', 'Voltar', 'Vamos mandar um link para você criar uma nova senha.'], newpw: ['Salvar nova senha', 'Voltar', 'Digite sua nova senha.']}[aMode];
  $('#a-go').textContent = m[0]; $('#a-switch').textContent = m[1]; $('#a-sub').textContent = m[2];
  $('#a-pw-w').hidden = aMode === 'reset'; $('#a-pw').required = aMode !== 'reset';
  $('#a-email').closest('form').querySelector('label').hidden = aMode === 'newpw'; $('#a-email').hidden = aMode === 'newpw'; $('#a-email').required = aMode !== 'newpw';
  $('#a-pw').autocomplete = aMode === 'in' ? 'current-password' : 'new-password';
  $('#a-forgot').hidden = aMode !== 'in'; $('#a-msg').textContent = ''; $('#a-msg').className = 'msg';
}
function hideAuth() { document.body.classList.remove('authmode'); $('#auth').hidden = true; }
$('#a-switch').onclick = () => showAuth(aMode === 'in' ? 'up' : 'in');
$('#a-forgot').onclick = () => showAuth('reset');
$('#af').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#a-email').value.trim(), password = $('#a-pw').value, msg = $('#a-msg');
  const say = (t, ok) => { msg.textContent = t; msg.className = 'msg ' + (ok ? 'ok' : 'err'); };
  $('#a-go').disabled = true;
  try {
    if (aMode === 'in') { const {error} = await sb.auth.signInWithPassword({email, password}); if (error) say(error.message.includes('Invalid') ? 'Email ou senha incorretos.' : error.message.includes('confirm') ? 'Confirme seu email antes de entrar (veja sua caixa de entrada).' : error.message); }
    else if (aMode === 'up') { const {data, error} = await sb.auth.signUp({email, password, options: {emailRedirectTo: location.origin + location.pathname}}); if (error) say(error.message); else if (!data.session) say('Conta criada! Confirme pelo link que mandamos no seu email e depois entre.', true); }
    else if (aMode === 'reset') { const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if (error) say(error.message); else say('Pronto! Abra o link no email neste aparelho.', true); }
    else if (aMode === 'newpw') { const {error} = await sb.auth.updateUser({password}); if (error) say(error.message); else { say('Senha alterada.', true); hideAuth(); } }
  } catch (err) { say('Sem conexão. Tente de novo quando tiver internet.'); }
  $('#a-go').disabled = false;
});
async function start(session) {
  me = session.user; LK = 'dbox-' + me.id;
  restore(); hideAuth(); renderAll(); setSync();
  await flush(); await pull();
}
async function boot() {
  resetForm(); route();
  if (!CLOUD) { LK = 'dbox-demo'; restore(); setSync(); renderAll(); return; }
  try { await loadLib(); } catch (e) {
    // offline e sem a biblioteca: mostra o que já está no aparelho
    const last = localStorage.getItem('dbox-last'); if (last) { LK = 'dbox-' + last; restore(); renderAll(); syncErr = ''; setSync(); return; }
    document.body.classList.add('authmode'); $('#auth').hidden = false; $('#a-msg').textContent = 'Sem conexão. Abra o app com internet na primeira vez.'; $('#a-msg').className = 'msg err'; return;
  }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') { showAuth('newpw'); return; }
    if (ev === 'SIGNED_IN' && session && (!me || me.id !== session.user.id)) { try { localStorage.setItem('dbox-last', session.user.id); } catch (e) {} start(session); }
    if (ev === 'SIGNED_OUT') { me = null; rows = {}; queue = []; renderAll(); showAuth('in'); }
  });
  const {data: {session}} = await sb.auth.getSession();
  if (session) { try { localStorage.setItem('dbox-last', session.user.id); } catch (e) {} if (!me) start(session); } else showAuth('in');
}

/* ================= cálculos ================= */
const sorted = () => sessions().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created || 0) - (b.created || 0));
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function liftsOf(mov) { const o = []; for (const s of sorted()) for (const l of s.lifts || []) if (same(l.mov, mov)) o.push({...l, date: s.date, sid: s.id}); return o; }
function bestOf(mov, exclude) { let b = 0; for (const s of sessions()) { if (s.id === exclude) continue; for (const l of s.lifts || []) if (same(l.mov, mov) && +l.kg > b) b = +l.kg; } return b; }
function allMovs() { const c = {}; for (const s of sessions()) for (const l of s.lifts || []) { const k = l.mov.trim(); if (!k) continue; const f = Object.keys(c).find(x => same(x, k)) || k; c[f] = (c[f] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
function prEvents() { const best = {}, ev = []; for (const s of sorted()) for (const l of s.lifts || []) { if (!(l.kg > 0)) continue; const k = l.mov.toLowerCase(); if (best[k] && l.kg > best[k]) ev.push({mov: l.mov, kg: l.kg, prev: best[k], date: s.date, sid: s.id}); if (!best[k] || l.kg > best[k]) best[k] = l.kg; } return ev; }
function weekStreak() { const wk = new Set(sessions().map(s => monday(s.date))); let d = monday(today()), n = 0; if (!wk.has(d)) d = iso(new Date(new Date(d + 'T12:00') - 7 * 864e5)); while (wk.has(d)) { n++; d = iso(new Date(new Date(d + 'T12:00') - 7 * 864e5)); } return n; }
const parseTime = r => { const m = /^\s*(\d{1,3}):([0-5]\d)\s*$/.exec(r || ''); return m ? +m[1] * 60 + +m[2] : null; };

function insights() {
  const out = [], ss = sorted();
  if (ss.length < 3) return [{c: '', t: 'Ainda poucos treinos', p: 'Com 3 ou 4 treinos registrados os padrões começam a aparecer. Dê sempre a nota de técnica: é ela que diz quando subir a carga.'}];
  const n14 = ss.filter(s => days(s.date, today()) <= 14 && days(s.date, today()) >= 0).length;
  if (n14 < 4) out.push({c: 'yel', t: `${n14} treino${n14 === 1 ? '' : 's'} nas últimas 2 semanas`, p: 'Evolução vem de constância. Plano: fixe 3 dias por semana na agenda e trate como compromisso.'});
  for (const m of allMovs()) {
    const ls = liftsOf(m); if (ls.length < 2) continue;
    const qs = ls.slice(-3).map(l => l.q).filter(Boolean), kgs = ls.filter(l => l.kg > 0);
    const rising = kgs.length >= 2 && kgs.at(-1).kg > kgs.at(-2).kg;
    const b = kgs.length ? Math.max(...kgs.map(l => l.kg)) : 0, bd = kgs.find(l => l.kg === b)?.date;
    if (qs.length && avg(qs) <= 2.5 && rising) out.push({c: 'warn', t: `${m}: carga subindo, técnica caindo`, p: 'Risco de lesão e de travar a evolução. Plano: volte 10 a 15% da carga nas próximas 2 ou 3 sessões e foque na posição que o coach corrigiu.'});
    else if (qs.length && avg(qs) <= 2.5) out.push({c: 'warn', t: `${m}: técnica precisa de atenção`, p: 'Nota baixa nos últimos registros. Plano: drills com carga leve, peça um ajuste específico ao coach e grave um vídeo para comparar.'});
    else if (qs.length >= 2 && avg(qs) >= 4 && bd && days(bd, today()) >= 21) out.push({c: 'go', t: `${m}: técnica sólida, hora de subir`, p: `Técnica boa e seu melhor (${kg(b)}) é de ${fmtD(bd)}. Plano: no próximo treino de força, teste +2,5 kg mantendo a mesma qualidade.`});
    else if (kgs.length >= 4 && bd && days(bd, today()) >= 45) out.push({c: 'yel', t: `${m}: sem PR há ${days(bd, today())} dias`, p: 'Estagnou. Plano: mude o estímulo por 3 ou 4 semanas (pausas, tempo controlado, mais volume entre 70 e 80%) e teste de novo.'});
  }
  const pain = ss.slice(-5).filter(s => s.feel?.pain).length;
  if (pain >= 2) out.push({c: 'warn', t: `Desconforto em ${pain} dos últimos 5 treinos`, p: 'Não ignore. Plano: conte ao coach e, se continuar, procure um fisioterapeuta antes de aumentar carga.'});
  const bad = ss.filter(s => s.feel?.sleep && s.feel.sleep <= 2 && s.feel.energy), good = ss.filter(s => s.feel?.sleep >= 4 && s.feel.energy);
  if (bad.length >= 2 && good.length >= 2) { const a = avg(bad.map(s => s.feel.energy)), g = avg(good.map(s => s.feel.energy)); if (g - a >= 0.8) out.push({c: '', t: 'O sono pesa no seu treino', p: `Energia média ${dec(a)} quando dorme mal e ${dec(g)} quando dorme bem. Plano: em noites ruins, prefira técnica e volume leve em vez de buscar PR.`}); }
  if (!out.length) out.push({c: 'go', t: 'Tudo nos trilhos', p: `${n14} treinos nas últimas 2 semanas e nenhum alerta de técnica ou dor. Mantenha a rotina e cuide da recuperação.`});
  const rank = {warn: 0, yel: 1, '': 2, go: 3};
  return out.sort((a, b) => rank[a.c] - rank[b.c]);
}

/* ================= início ================= */
function renderHome() {
  const ss = sorted(), mon = monday(today()), wk = [];
  for (let i = 0; i < 7; i++) { const d = iso(new Date(new Date(mon + 'T12:00').getTime() + i * 864e5)); wk.push({d, y: ss.some(s => s.date === d), t: d === today()}); }
  const n = wk.filter(w => w.y).length, st = weekStreak(), todayS = ss.filter(s => s.date === today()).at(-1);
  const ins = insights()[0], gs = goals().filter(g => !goalState(g).done).slice(0, 2), prs = prEvents().slice(-3).reverse(), last = ss.at(-1);
  $('#v-inicio').innerHTML = `
  <div class="hero">
    <div class="s">Esta semana</div>
    <div style="display:flex;align-items:baseline;gap:10px"><span class="k">${n}</span><span class="s">treino${n === 1 ? '' : 's'}${st > 1 ? ` · ${st} semanas seguidas` : ''}</span></div>
    <div class="wk">${wk.map((w, i) => `<div class="${w.y ? 'y' : ''} ${w.t ? 't' : ''}">${DOW[i]}<b>${+w.d.slice(8)}</b></div>`).join('')}</div>
    <button class="cta" data-go="${todayS ? 'edit:' + esc(todayS.id) : 'registrar'}">${todayS ? 'Treino de hoje registrado · editar' : 'Registrar treino de hoje'}</button>
  </div>
  ${ss.length ? `<div class="card"><h2>Foco agora <a href="#evolucao">Ver evolução</a></h2><div class="ins ${ins.c}"><b>${esc(ins.t)}</b><p>${esc(ins.p)}</p></div></div>` : `<div class="card empty"><b>Bem-vindo ao seu diário</b>Registre o primeiro treino no botão vermelho. Em poucos treinos o app começa a mostrar sua evolução e onde focar.</div>`}
  ${gs.length ? `<div class="card"><h2>Metas <a href="#metas">Todas</a></h2>${gs.map(goalHTML).join('')}</div>` : ss.length ? `<div class="card"><h2>Metas</h2><p class="mut sm" style="margin:0 0 10px">Ter um alvo claro ajuda a manter o foco.</p><button class="sec" data-go="metas-new">Criar uma meta</button></div>` : ''}
  ${prs.length ? `<div class="card"><h2>Últimos recordes</h2>${prs.map(p => `<div class="li"><div class="ic" style="background:var(--yel);color:#111">PR</div><div class="tx"><b>${esc(p.mov)}</b><span class="xs mut">${fmtD(p.date)} · antes ${kg(p.prev)}</span></div><div class="v">${kg(p.kg)}</div></div>`).join('')}</div>` : ''}
  ${last ? `<div class="card"><h2>Último treino <a href="#historico">Histórico</a></h2>${summary(last)}</div>` : ''}`;
}
function summary(s) {
  const w = s.wod || {};
  return `<div class="sm"><b class="cond" style="font-size:19px">${fmtD(s.date)}</b>
  ${(s.lifts || []).map(l => `<div><i class="dot" style="background:${QC[l.q] || '#999'}"></i>${esc(l.mov)} <span class="mut">${l.sets && l.reps ? esc(l.sets + '×' + l.reps) : l.reps ? esc(l.reps + ' reps') : ''}${l.kg ? ' · ' + kg(l.kg) : ''}</span></div>`).join('')}
  ${w.name || w.res ? `<div style="margin-top:4px"><b>${esc(w.name || 'WOD')}</b> <span class="mut">${esc(w.res)}${w.rx ? ' · ' + esc(w.rx) : ''}</span></div>` : ''}</div>`;
}

/* ================= registrar ================= */
let editing = null;
const scale = (el) => { el.innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}">${i}</button>`).join(''); };
['#s-energy', '#s-sleep', '#s-fatigue'].forEach(s => scale($(s)));
const val = el => el.querySelector('.on')?.dataset.v || '';
const pick = (el, v) => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(v) === b.dataset.v));
document.addEventListener('click', e => {
  const b = e.target.closest('.scale button, .seg button'); if (!b) return;
  const p = b.parentElement, was = b.classList.contains('on'), toggle = p.classList.contains('scale') || p.id === 'w-rx';
  p.querySelectorAll('button').forEach(x => x.classList.remove('on'));
  if (!(toggle && was)) b.classList.add('on');
  buzz(8);
  if (p.id === 'e-tab') evoTab(b.dataset.v);
});
function stepper(cls, v, step, mode) {
  return `<div class="step"><button type="button" data-d="-${step}" aria-label="Menos">−</button><input class="${cls}" type="number" inputmode="${mode}" step="${step === 1 ? 1 : 0.5}" min="0" value="${esc(v)}" placeholder="0"><button type="button" data-d="${step}" aria-label="Mais">+</button></div>`;
}
function addMov(l = {}) {
  const d = document.createElement('div'); d.className = 'mov';
  d.innerHTML = `<div class="hd"><input class="m-mov" list="movlist" placeholder="Movimento" value="${esc(l.mov)}" aria-label="Movimento"><button type="button" class="x" aria-label="Remover movimento">×</button></div>
  <div class="trio" style="margin-top:10px"><div><div class="lbl" style="margin-top:0">Séries</div>${stepper('m-sets', l.sets || '', 1, 'numeric')}</div><div><div class="lbl" style="margin-top:0">Reps</div>${stepper('m-reps', l.reps || '', 1, 'numeric')}</div><div><div class="lbl" style="margin-top:0">Carga (kg)</div>${stepper('m-kg', l.kg || '', 2.5, 'decimal')}</div></div>
  <div class="hint m-best"></div>
  <div class="lbl">Técnica</div><div class="qs">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-q="${i}" style="--c:${QC[i]}">${i}</button>`).join('')}</div><div class="ql"></div>
  <input class="m-note" placeholder="Nota técnica (ex: quadril subiu antes do peito)" value="${esc(l.note)}" aria-label="Nota técnica" style="margin-top:6px">`;
  const setQ = q => { d.querySelectorAll('.qs button').forEach(b => { const on = +b.dataset.q === q; b.classList.toggle('on', on); b.style.background = on ? QC[q] : ''; }); d.dataset.q = q || ''; d.querySelector('.ql').textContent = q ? QL[q] : '1 = precisa de muito ajuste · 5 = perfeita'; };
  setQ(l.q || 0);
  d.querySelector('.qs').onclick = e => { const b = e.target.closest('button'); if (!b) return; buzz(8); setQ(+d.dataset.q === +b.dataset.q ? 0 : +b.dataset.q); };
  d.querySelectorAll('.step button').forEach(b => b.onclick = () => { const i = b.parentElement.querySelector('input'); i.value = Math.max(0, Math.round(((+i.value || 0) + +b.dataset.d) * 10) / 10) || ''; buzz(6); hint(); });
  const hint = () => { const m = d.querySelector('.m-mov').value.trim(), h = d.querySelector('.m-best'); if (!m) { h.innerHTML = ''; return; } const ls = liftsOf(m).filter(x => x.sid !== editing?.id), b = bestOf(m, editing?.id), last = ls.at(-1), cur = +d.querySelector('.m-kg').value || 0;
    h.innerHTML = ls.length ? `Último: <b>${last.sets && last.reps ? esc(last.sets + '×' + last.reps) : ''}${last.kg ? ' @ ' + kg(last.kg) : ''}</b> em ${fmtD(last.date)}${b ? ` · Melhor: <b>${kg(b)}</b>` : ''}${cur > b && b ? ' · <b style="color:var(--red)">vai ser PR!</b>' : ''}` : 'Primeiro registro deste movimento.'; };
  d.querySelector('.m-mov').addEventListener('change', () => { const m = d.querySelector('.m-mov').value.trim(), last = liftsOf(m).at(-1); if (last && !d.querySelector('.m-kg').value) { d.querySelector('.m-sets').value = last.sets || ''; d.querySelector('.m-reps').value = last.reps || ''; d.querySelector('.m-kg').value = last.kg || ''; } hint(); });
  d.querySelector('.m-kg').addEventListener('input', hint);
  d.querySelector('.x').onclick = () => { d.remove(); renderQuick(); };
  $('#movs').append(d); hint(); renderQuick();
  return d;
}
function renderQuick() {
  const used = new Set($$('.m-mov').map(i => i.value.trim().toLowerCase()));
  const list = [...new Set([...allMovs(), "Back squat", "Deadlift", "Clean", "Snatch", "Push press", "Front squat", "Pull-up"])].filter(m => !used.has(m.toLowerCase())).slice(0, 10);
  $('#quick').innerHTML = list.map(m => `<button type="button" class="chip" data-m="${esc(m)}">${esc(m)}</button>`).join('') + `<button type="button" class="chip add" data-m="">+ Outro</button>`;
}
$('#quick').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; buzz(8); const m = b.dataset.m, last = m ? liftsOf(m).at(-1) : null; const d = addMov(last ? {mov: m, sets: last.sets, reps: last.reps, kg: last.kg} : {mov: m}); if (!m) d.querySelector('.m-mov').focus(); };
$('#w-name').addEventListener('input', wodPrev);
function wodPrev() { const n = $('#w-name').value.trim(), ps = n ? sorted().filter(s => s.id !== editing?.id && s.wod?.name && same(s.wod.name, n)) : []; const p = ps.at(-1);
  $('#w-prev').innerHTML = p ? `<div class="prev">Última vez (${fmtD(p.date)}): <b>${esc(p.wod.res || '—')}</b>${p.wod.rx ? ' · ' + esc(p.wod.rx) : ''}${ps.length > 1 ? ` · feito ${ps.length}×` : ''}</div>` : ''; if (p && p.wod.fmt) pick($('#w-fmt'), p.wod.fmt); }
function resetForm() {
  editing = null; $('#f').reset(); $('#f-date').value = today(); $('#movs').innerHTML = ''; $('#w-prev').innerHTML = '';
  $$('#f .scale button, #w-rx button').forEach(b => b.classList.remove('on')); pick($('#w-fmt'), 'For time');
  $('#ftitle').textContent = 'Treino de hoje'; $('#save').textContent = 'Salvar treino'; $('#cancel').hidden = true; renderQuick();
}
function editSession(s) {
  resetForm(); editing = s; $('#ftitle').textContent = 'Editar treino'; $('#save').textContent = 'Salvar alterações'; $('#cancel').hidden = false;
  $('#f-date').value = s.date; (s.lifts || []).forEach(addMov);
  const w = s.wod || {}; $('#w-name').value = w.name || ''; pick($('#w-fmt'), w.fmt || 'For time'); $('#w-res').value = w.res || ''; $('#w-desc').value = w.desc || ''; pick($('#w-rx'), w.rx || '');
  const f = s.feel || {}; pick($('#s-energy'), f.energy || ''); pick($('#s-sleep'), f.sleep || ''); pick($('#s-fatigue'), f.fatigue || ''); $('#s-pain').value = f.pain || ''; $('#s-notes').value = s.notes || '';
  wodPrev(); go('registrar');
}
$('#cancel').onclick = () => { resetForm(); go('historico'); };
$('#f').addEventListener('submit', async e => {
  e.preventDefault();
  const lifts = $$('.mov').map(d => ({mov: d.querySelector('.m-mov').value.trim(), sets: +d.querySelector('.m-sets').value || 0, reps: +d.querySelector('.m-reps').value || 0, kg: +d.querySelector('.m-kg').value || 0, q: +d.dataset.q || 0, note: d.querySelector('.m-note').value.trim()})).filter(l => l.mov);
  const wod = {name: $('#w-name').value.trim(), fmt: val($('#w-fmt')), res: $('#w-res').value.trim(), rx: val($('#w-rx')), desc: $('#w-desc').value.trim()};
  if (!lifts.length && !wod.name && !wod.res) { toast('Adicione um movimento ou o resultado do WOD.'); return; }
  const id = editing?.id || uid('s');
  const prs = lifts.filter(l => { const b = bestOf(l.mov, id); return l.kg > 0 && b > 0 && l.kg > b; }).map(l => ({mov: l.mov, kg: l.kg, prev: bestOf(l.mov, id)}));
  const s = {id, created: editing?.created || Date.now(), date: $('#f-date').value || today(), lifts, wod,
    feel: {energy: +val($('#s-energy')) || 0, sleep: +val($('#s-sleep')) || 0, fatigue: +val($('#s-fatigue')) || 0, pain: $('#s-pain').value.trim()}, notes: $('#s-notes').value.trim()};
  const wasEdit = !!editing;
  await save('session', s); resetForm(); buzz([20, 40, 20]);
  go(wasEdit ? 'historico' : 'inicio'); await new Promise(r => setTimeout(r, 60));
  if (prs.length) sheet(`<div class="xs mut" style="font-weight:700">NOVO RECORDE</div><div class="big">${kg(prs[0].kg)}</div><h2>${esc(prs[0].mov)}</h2><p class="mut">Seu melhor era ${kg(prs[0].prev)}. Mais ${kg(prs[0].kg - prs[0].prev)}!${prs.length > 1 ? ' Também: ' + esc(prs.slice(1).map(p => p.mov + ' ' + kg(p.kg)).join(', ')) + '.' : ''}</p><div class="btns"><button class="pri" data-close>Boa!</button></div>`);
  else toast(wasEdit ? 'Treino atualizado.' : 'Treino salvo. Bom trabalho!');
});

/* ================= evolução ================= */
let eMov = null, eTab = 'cargas';
function evoTab(t) { eTab = t; ['cargas', 'wods', 'corpo'].forEach(x => $('#e-' + x).hidden = x !== t); if (t === 'cargas') drawE(); }
function renderEvo() {
  const ms = allMovs(); if (!ms.some(m => m === eMov)) eMov = ms[0] || null;
  $('#e-movs').innerHTML = ms.length ? ms.map(m => `<button type="button" class="chip ${m === eMov ? 'on' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('') : '<span class="mut sm">Registre cargas para ver sua evolução.</span>';
  const byDay = {}; if (eMov) for (const l of liftsOf(eMov)) if (!byDay[l.date] || l.kg > byDay[l.date].kg) byDay[l.date] = l;
  E.pts = Object.values(byDay).filter(p => p.kg > 0).sort((a, b) => a.date < b.date ? -1 : 1);
  const p = E.pts;
  if (p.length) {
    const best = Math.max(...p.map(x => x.kg)), last = p.at(-1), old = p.filter(x => days(x.date, today()) >= 90), base = old.length ? old.at(-1).kg : p[0].kg, qs = liftsOf(eMov).slice(-5).map(l => l.q).filter(Boolean), dlt = best - base;
    $('#e-stats').innerHTML = `<div class="stat"><b>${kg(best)}</b><span>Melhor carga</span></div><div class="stat"><b>${kg(last.kg)}</b><span>Último (${fmtD(last.date)})</span></div><div class="stat"><b style="color:${dlt > 0 ? 'var(--grn)' : 'inherit'}">${dlt >= 0 ? '+' : ''}${kg(dlt)}</b><span>${old.length ? 'Em 90 dias' : 'Desde o 1º registro'}</span></div><div class="stat"><b>${qs.length ? dec(avg(qs)) : '—'}</b><span>Técnica média (últ. 5)</span></div>`;
  } else $('#e-stats').innerHTML = '';
  drawE();
  const rowsPR = allMovs().map(m => { const ls = liftsOf(m).filter(l => l.kg > 0); if (!ls.length) return null; const b = ls.reduce((a, l) => l.kg > a.kg ? l : a); const e = Math.max(0, ...ls.filter(l => l.reps > 0 && l.reps <= 10).map(l => l.kg * (1 + (l.reps - 1) / 30))); return {m, b, e}; }).filter(Boolean);
  $('#prs').innerHTML = rowsPR.length ? `<table><thead><tr><th>Movimento</th><th class="n">Melhor</th><th class="n">1RM est.</th></tr></thead><tbody>${rowsPR.map(x => `<tr><td><b>${esc(x.m)}</b><div class="xs mut">${x.b.reps ? esc(x.b.reps) + ' reps · ' : ''}${fmtD(x.b.date)}</div></td><td class="n">${kg(x.b.kg)}</td><td class="n">${x.e ? kg(x.e) : '—'}</td></tr>`).join('')}</tbody></table>` : '<p class="mut sm">Nenhuma carga registrada ainda.</p>';
  // WODs
  const wm = {}; for (const s of sorted()) { const n = s.wod?.name?.trim(); if (!n) continue; const k = Object.keys(wm).find(x => same(x, n)) || n; (wm[k] = wm[k] || []).push(s); }
  const wl = Object.entries(wm).sort((a, b) => b[1].length - a[1].length);
  $('#wods').innerHTML = wl.length ? wl.map(([n, ss]) => { const ts = ss.map(s => s.wod.fmt === 'For time' ? parseTime(s.wod.res) : null), valid = ts.filter(t => t != null), best = valid.length ? Math.min(...valid) : null;
    return `<div class="li" style="align-items:flex-start"><div class="ic">${esc(n.slice(0, 2).toUpperCase())}</div><div class="tx"><b>${esc(n)}</b><span class="xs mut">${ss.length}× · ${esc(ss.at(-1).wod.fmt || '')}</span><div class="sm" style="margin-top:4px">${ss.slice(-4).reverse().map(s => `<div>${fmtD(s.date)}: <b>${esc(s.wod.res || '—')}</b> <span class="mut">${esc(s.wod.rx || '')}</span></div>`).join('')}</div></div>${best != null ? `<div class="v" title="Melhor tempo">${Math.floor(best / 60)}:${String(best % 60).padStart(2, '0')}</div>` : ''}</div>`; }).join('') : '<p class="mut sm">Dê nome aos WODs (ex: Fran) para comparar quando repetir.</p>';
  // corpo
  const now = today(), wk = []; for (let i = 7; i >= 0; i--) { const start = iso(new Date(new Date(monday(now) + 'T12:00') - i * 7 * 864e5)), end = iso(new Date(new Date(start + 'T12:00').getTime() + 6 * 864e5)); wk.push({n: sessions().filter(s => s.date >= start && s.date <= end).length, l: i === 0 ? 'atual' : fmtD(start).slice(0, 5)}); }
  const mx = Math.max(3, ...wk.map(w => w.n));
  $('#weeks').innerHTML = wk.map((w, i) => `<div class="${i === 7 ? 'cur' : ''}" style="height:${Math.max(4, w.n / mx * 100)}%" title="${w.n} treinos"></div>`).join('');
  $('#wl').innerHTML = wk.map(w => `<span><b style="color:var(--ink)">${w.n}</b><br>${w.l}</span>`).join('');
  const r = sorted().slice(-10), fe = k => { const a = r.map(s => s.feel?.[k]).filter(Boolean); return a.length ? dec(avg(a)) : '—'; };
  $('#feel').innerHTML = `<div class="stat"><b>${fe('energy')}</b><span>Energia</span></div><div class="stat"><b>${fe('sleep')}</b><span>Sono</span></div><div class="stat"><b>${fe('fatigue')}</b><span>Cansaço</span></div><div class="stat"><b>${r.filter(s => s.feel?.pain).length}</b><span>Treinos com dor</span></div>`;
  const pains = sorted().filter(s => s.feel?.pain).slice(-4).reverse();
  $('#pains').innerHTML = pains.length ? `<div class="lbl">Desconfortos recentes</div>${pains.map(s => `<div class="sm"><span class="mut">${fmtD(s.date)}</span> ${esc(s.feel.pain)}</div>`).join('')}` : '';
  $('#ins').innerHTML = insights().map(i => `<div class="ins ${i.c}"><b>${esc(i.t)}</b><p>${esc(i.p)}</p></div>`).join('');
}
$('#e-movs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; eMov = b.dataset.m; renderEvo(); };
const E = {pts: []};
function drawE() {
  const s = $('#e-svg'), W = s.clientWidth, H = s.clientHeight, p = E.pts; if (!W) return;
  if (!p.length) { s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="15">Sem cargas registradas</text>`; return; }
  const L = 36, R = 14, T = 12, B = 26, ks = p.map(x => x.kg);
  let lo = Math.max(0, Math.floor((Math.min(...ks) - 5) / 5) * 5), hi = Math.ceil((Math.max(...ks) + 2.5) / 5) * 5; if (hi <= lo) hi = lo + 10;
  const x = i => p.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (p.length - 1), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const step = Math.max(5, Math.ceil((hi - lo) / 4 / 5) * 5); let g = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e03131" stop-opacity=".25"/><stop offset="1" stop-color="#e03131" stop-opacity="0"/></linearGradient></defs>`;
  for (let v = lo; v <= hi; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".1"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".55">${v}</text>`;
  const pts = p.map((q, i) => x(i) + ',' + y(q.kg)).join(' ');
  if (p.length > 1) g += `<polygon fill="url(#ga)" points="${x(0)},${H - B} ${pts} ${x(p.length - 1)},${H - B}"/><polyline fill="none" stroke="#e03131" stroke-width="2.5" stroke-linejoin="round" points="${pts}"/>`;
  g += p.map((q, i) => `<circle cx="${x(i)}" cy="${y(q.kg)}" r="6" fill="${QC[q.q] || '#8a8f98'}" stroke="var(--card)" stroke-width="2.5"><title>${esc(fmtD(q.date))}: ${esc(num(q.kg))} kg</title></circle>`).join('');
  const every = Math.ceil(p.length / (W < 520 ? 3 : 6));
  g += p.map((q, i) => (i % every === 0 || i === p.length - 1) && !(i !== p.length - 1 && p.length - 1 - i < every / 2) ? `<text x="${x(i)}" y="${H - 6}" text-anchor="${p.length > 1 && i === p.length - 1 ? 'end' : p.length > 1 && i === 0 ? 'start' : 'middle'}" font-size="12" fill="currentColor" opacity=".55">${fmtD(q.date).slice(0, 5)}</text>` : '').join('');
  s.innerHTML = g;
}
const ro = new ResizeObserver(drawE); ro.observe($('#e-svg'));

/* ================= metas ================= */
function goalState(g) {
  if (g.kind === 'carga') { const b = bestOf(g.mov); return {b, pct: Math.min(100, b / g.kg * 100), done: b >= g.kg}; }
  return {pct: g.done ? 100 : 0, done: !!g.done};
}
function goalHTML(g) {
  const st = goalState(g), late = g.due && !st.done && days(today(), g.due) < 0, left = g.due && !st.done ? days(today(), g.due) : null;
  const info = g.kind === 'carga' ? (st.done ? `Batida! Seu melhor: ${kg(st.b)}` : `${st.b ? 'Melhor ' + kg(st.b) : 'Sem registro ainda'} · faltam ${kg(Math.max(0, g.kg - st.b))}`) : (st.done ? 'Conquistada!' : 'Marque quando conseguir');
  return `<div class="goal"><div class="t"><div><b>${esc(g.mov)}</b>${g.kind === 'carga' ? ` <span class="cond" style="font-size:18px;color:var(--mut)">${kg(g.kg)}</span>` : ''}</div><button class="more" data-gm="${esc(g.id)}" aria-label="Opções da meta">⋯</button></div>
  <div class="pb"><i class="${st.done ? 'done' : ''}" style="width:${Math.max(st.pct, 2)}%"></i></div>
  <div class="xs mut">${esc(info)}${g.due ? ` · ${late ? '<b style="color:var(--red)">prazo vencido</b>' : st.done ? 'prazo ' + fmtD(g.due) : left + ' dias restantes'}` : ''}</div></div>`;
}
function renderGoals() {
  const gs = goals(), open = gs.filter(g => !goalState(g).done), done = gs.filter(g => goalState(g).done);
  $('#goals').innerHTML = gs.length ? (open.length ? `<h2>Em andamento</h2>${open.map(goalHTML).join('')}` : '') + (done.length ? `<h2 style="margin-top:${open.length ? 18 : 0}px">Conquistadas</h2>${done.map(goalHTML).join('')}` : '') : '<div class="empty"><b>Nenhuma meta ainda</b>Ex: Back squat 120 kg até junho, ou o primeiro muscle-up.</div>';
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-gm]'); if (!m) return;
  const g = goals().find(x => x.id === m.dataset.gm); if (!g) return;
  sheet(`<h2>${esc(g.mov)}</h2><p class="mut" style="margin:0">${g.kind === 'carga' ? 'Meta de carga: ' + kg(g.kg) : 'Meta de habilidade'}</p><div class="btns">${g.kind === 'habilidade' ? `<button class="pri" data-ga="toggle">${g.done ? 'Marcar como não conquistada' : 'Consegui!'}</button>` : ''}<button class="sec" data-ga="edit">Editar</button><button class="sec danger" data-ga="del">Apagar meta</button><button class="sec" data-close>Fechar</button></div>`, async a => {
    if (a === 'toggle') { await save('goal', {...g, done: !g.done}); if (!g.done) { buzz([30, 50, 30]); toast('Conquista registrada!'); } }
    if (a === 'edit') return goalForm(g);
    if (a === 'del') { await remove(g.id); toast('Meta apagada.'); }
  });
});
function goalForm(g = {}) {
  const k0 = g.kind || 'carga';
  sheet(`<h2>${g.id ? 'Editar meta' : 'Nova meta'}</h2><form id="gf"><div class="seg" id="g-kind" style="margin-top:8px"><button type="button" data-v="carga" class="${k0 === 'carga' ? 'on' : ''}">Carga</button><button type="button" data-v="habilidade" class="${k0 === 'habilidade' ? 'on' : ''}">Habilidade</button></div>
  <label for="g-mov">Movimento ou habilidade</label><input id="g-mov" list="movlist" required value="${esc(g.mov)}" placeholder="Ex: Back squat, primeiro muscle-up">
  <div class="two"><div id="g-kgw" ${k0 === 'carga' ? '' : 'hidden'}><label for="g-kg">Carga alvo (kg)</label><input id="g-kg" type="number" inputmode="decimal" step="0.5" min="0" value="${esc(g.kg || '')}"></div><div><label for="g-date">Prazo (opcional)</label><input id="g-date" type="date" value="${esc(g.due || '')}"></div></div>
  <div class="hint" id="g-hint"></div><div class="btns"><button class="pri">Salvar meta</button><button type="button" class="sec" data-close>Cancelar</button></div></form>`);
  const hint = () => { const m = $('#g-mov').value.trim(), b = m ? bestOf(m) : 0; $('#g-hint').innerHTML = b && val($('#g-kind')) === 'carga' ? `Seu melhor hoje: <b>${kg(b)}</b>` : ''; };
  $('#g-mov').addEventListener('input', hint); hint();
  $('#g-kind').addEventListener('click', () => setTimeout(() => { $('#g-kgw').hidden = val($('#g-kind')) !== 'carga'; hint(); }));
  $('#gf').addEventListener('submit', async e => {
    e.preventDefault(); const kind = val($('#g-kind')) || 'carga', t = +$('#g-kg').value;
    if (kind === 'carga' && !t) { toast('Informe a carga alvo.'); return; }
    await save('goal', {id: g.id || uid('g'), kind, mov: $('#g-mov').value.trim(), kg: kind === 'carga' ? t : 0, due: $('#g-date').value, done: kind === 'habilidade' ? !!g.done : false, created: g.created || today()});
    closeSheet(); toast(g.id ? 'Meta atualizada.' : 'Meta criada. Vamos nessa!');
  });
}
$('#g-new').onclick = () => goalForm();

/* ================= histórico ================= */
let open = null;
function renderHist() {
  const q = $('#h-q').value.trim().toLowerCase(), prIds = new Set(prEvents().map(p => p.sid));
  const ss = sorted().reverse().filter(s => !q || JSON.stringify(s).toLowerCase().includes(q));
  let lastM = '', h = '';
  for (const s of ss) {
    let m = new Date(s.date + 'T12:00').toLocaleDateString('pt-BR', {month: 'long', year: 'numeric'}); m = m[0].toUpperCase() + m.slice(1);
    if (m !== lastM) { h += `<div class="mon">${esc(m)}</div>`; lastM = m; }
    const w = s.wod || {}, f = s.feel || {}, isO = open === s.id;
    const wd = new Date(s.date + 'T12:00').toLocaleDateString('pt-BR', {weekday: 'short'}).replace('.', '');
    h += `<div class="hc" role="button" tabindex="0" data-h="${esc(s.id)}"><div class="t"><span class="d">${fmtD(s.date).slice(0, 5)} <span class="mut" style="font-size:15px;font-weight:600">${esc(wd)}</span></span><span class="xs mut">${f.energy ? 'energia ' + f.energy + '/5' : ''}</span></div>
      <div>${prIds.has(s.id) ? '<span class="tag pr">PR</span>' : ''}${(s.lifts || []).map(l => `<span class="tag"><i class="dot" style="background:${QC[l.q] || '#999'}"></i>${esc(l.mov)}${l.kg ? ' ' + num(l.kg) : ''}</span>`).join('')}${w.name || w.res ? `<span class="tag">${esc(w.name || 'WOD')}${w.res ? ' · ' + esc(w.res) : ''}</span>` : ''}${f.pain ? '<span class="tag" style="color:var(--red)">dor</span>' : ''}</div>
      ${isO ? `<div class="det">${(s.lifts || []).map(l => `<div><b>${esc(l.mov)}</b> ${l.sets && l.reps ? esc(l.sets + '×' + l.reps) : l.reps ? esc(l.reps + ' reps') : ''}${l.kg ? ' @ ' + kg(l.kg) : ''}${l.q ? ` <span class="mut">· técnica ${l.q}/5</span>` : ''}${l.note ? `<div class="xs mut">${esc(l.note)}</div>` : ''}</div>`).join('')}
        ${w.name || w.res ? `<div style="margin-top:6px"><b>${esc(w.name || 'WOD')}</b> <span class="mut">${esc(w.fmt || '')}${w.rx ? ' · ' + esc(w.rx) : ''}</span> ${esc(w.res)}${w.desc ? `<div class="xs mut">${esc(w.desc)}</div>` : ''}</div>` : ''}
        ${f.energy || f.sleep || f.fatigue ? `<div class="xs mut" style="margin-top:6px">Energia ${f.energy || '—'} · Sono ${f.sleep || '—'} · Cansaço ${f.fatigue || '—'}</div>` : ''}
        ${f.pain ? `<div class="sm" style="color:var(--red)">Desconforto: ${esc(f.pain)}</div>` : ''}${s.notes ? `<div class="sm mut" style="margin-top:4px">${esc(s.notes)}</div>` : ''}
        <div class="acts"><button type="button" class="sec" data-he="${esc(s.id)}">Editar</button><button type="button" class="sec" data-hd="${esc(s.id)}" style="color:var(--red)">Apagar</button></div></div>` : ''}</div>`;
  }
  $('#hist').innerHTML = h || `<div class="empty"><b>${q ? 'Nada encontrado' : 'Nenhum treino ainda'}</b>${q ? 'Tente outra palavra.' : 'Seus treinos aparecem aqui.'}</div>`;
}
$('#h-q').oninput = renderHist;
$('#hist').addEventListener('click', e => {
  const ed = e.target.closest('[data-he]'), d = e.target.closest('[data-hd]');
  if (ed) { const s = sessions().find(x => x.id === ed.dataset.he); if (s) editSession(s); return; }
  if (d) { const id = d.dataset.hd; sheet(`<h2>Apagar este treino?</h2><p class="mut">Não dá para desfazer.</p><div class="btns"><button class="sec danger" data-ga="del">Apagar</button><button class="sec" data-close>Cancelar</button></div>`, async a => { if (a === 'del') { await remove(id); toast('Treino apagado.'); } }); return; }
  const c = e.target.closest('[data-h]'); if (c) { open = open === c.dataset.h ? null : c.dataset.h; renderHist(); }
});

/* ================= conta ================= */
$('#acct').onclick = () => {
  const n = sessions().length;
  sheet(`<h2>${CLOUD ? 'Sua conta' : 'Modo demonstração'}</h2><p class="mut" style="margin:0">${CLOUD && me ? esc(me.email) : 'Os dados ficam só neste aparelho. Configure o Supabase para salvar na nuvem.'}</p>
  <p class="sm">${n} treino${n === 1 ? '' : 's'} · ${goals().length} meta${goals().length === 1 ? '' : 's'}${CLOUD ? ` · ${queue.length ? queue.length + ' alteração(ões) aguardando internet' : 'tudo sincronizado'}` : ''}</p>
  <div class="btns"><button class="sec" data-ga="export">Exportar backup (JSON)</button>${CLOUD && me ? '<button class="sec" data-ga="out">Sair da conta</button>' : ''}<button class="sec" data-close>Fechar</button></div>`, async a => {
    if (a === 'export') { const blob = new Blob([JSON.stringify({exportado: new Date().toISOString(), sessions: sessions(), goals: goals()}, null, 2)], {type: 'application/json'}); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = 'diario-box-' + today() + '.json'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); return true; }
    if (a === 'out') { if (queue.length && !confirmOut) { confirmOut = true; toast('Há alterações não enviadas. Toque de novo para sair mesmo assim.'); return true; } confirmOut = false; await sb.auth.signOut(); try { localStorage.removeItem(LK); localStorage.removeItem('dbox-last'); } catch (e) {} }
  });
};
let confirmOut = false;

/* ================= casca ================= */
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3000); }
let sheetCb = null;
function sheet(html, cb) { $('#sheet-c').innerHTML = html; sheetCb = cb || null; $('#scrim').classList.add('on'); $('#sheet').classList.add('on'); setTimeout(() => $('#sheet').querySelector('input,button')?.focus({preventScroll: true}), 260); }
function closeSheet() { $('#scrim').classList.remove('on'); $('#sheet').classList.remove('on'); sheetCb = null; }
$('#scrim').onclick = closeSheet;
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
$('#sheet').addEventListener('click', async e => {
  if (e.target.closest('[data-close]')) return closeSheet();
  const a = e.target.closest('[data-ga]'); if (!a || !sheetCb) return;
  const cb = sheetCb, keep = await cb(a.dataset.ga); if (!keep && sheetCb === cb) closeSheet();
});
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (!g) return; const v = g.dataset.go;
  if (v.startsWith('edit:')) { const s = sessions().find(x => x.id === v.slice(5)); if (s) editSession(s); }
  else if (v === 'metas-new') { go('metas'); setTimeout(() => goalForm(), 60); } else go(v);
});
$('#hist').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-h]')) e.target.click(); });
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }
function route() {
  const v = (location.hash || '#inicio').slice(1), ok = TITLES[v] ? v : 'inicio';
  $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + ok)); $$('nav a').forEach(a => a.classList.toggle('on', a.dataset.v === ok));
  $('#title').textContent = ok === 'registrar' && editing ? 'Editar treino' : TITLES[ok]; closeSheet(); scrollTo(0, 0);
  if (ok === 'evolucao') requestAnimationFrame(drawE);
}
addEventListener('hashchange', route);
function renderAll() {
  $('#acct').textContent = (me?.email || 'D')[0].toUpperCase();
  $('#movlist').innerHTML = [...new Set([...allMovs(), ...MOVS])].map(m => `<option value="${esc(m)}">`).join('');
  $('#wodlist').innerHTML = [...new Set([...sorted().map(s => s.wod?.name).filter(Boolean), ...BENCH])].map(m => `<option value="${esc(m)}">`).join('');
  renderHome(); renderEvo(); renderGoals(); renderHist(); renderQuick();
}
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
}
