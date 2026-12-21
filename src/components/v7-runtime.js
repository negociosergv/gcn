



;


/* ===== GCN · Núcleo compartido de datos, filtros, decisiones y utilidades ===== */
const D = window.GCN_DATA;
const DICT = D.dicts;
const CORTE = (function(){
  if (D && typeof D.corte === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(D.corte)) return D.corte;
  const hasta = window.GCN_V7_FIN && window.GCN_V7_FIN.fin && window.GCN_V7_FIN.fin.periodos && window.GCN_V7_FIN.fin.periodos.mes && window.GCN_V7_FIN.fin.periodos.mes.hasta;
  if (typeof hasta === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) return hasta;
  const serie = window.GCN_V7_FIN && window.GCN_V7_FIN.meta_daily;
  if (Array.isArray(serie) && serie.length && serie[serie.length - 1].fecha) return serie[serie.length - 1].fecha;
  return '';
})();
const REF = CORTE;
const MIN_DATE = '2026-11-01';
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const nf = new Intl.NumberFormat('es-PE');
const fmt = n => nf.format(Math.round(n||0));
const money = (n, cur) => (cur==='USD'?'US$ ':'S/ ') + nf.format(Math.round(n||0));
const pct = (a,b) => b>0 ? (a/b*100) : null;
const fpct = v => v==null ? '—' : (v>=10 ? v.toFixed(0) : v.toFixed(1)).replace('.', ',') + '%';
const esc = s => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function d2date(md){ return '2026-' + md; }
function parseD(s){ const [y,m,d]=s.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)); }
function isoD(dt){ return dt.toISOString().slice(0,10); }
function addDays(s,n){ const d=parseD(s); d.setUTCDate(d.getUTCDate()+n); return isoD(d); }
function daysBetween(a,b){ return Math.round((parseD(b)-parseD(a))/864e5)+1; }
function labelD(s){ const d=parseD(s); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
function rangeDays(a,b){ const out=[]; for(let d=a; d<=b; d=addDays(d,1)) out.push(d); return out; }

const MES_DESDE = CORTE ? CORTE.slice(0, 8) + '01' : '';
const F = { sede:'todas', period:'mes', from:MES_DESDE, to:CORTE, canal:'', fuente:'', agente:'', op:'', distrito:'', prop:'' };
const PERIODO_DESDE = MIN_DATE;
const PERIODS = { hoy:[CORTE, CORTE], '7d':[addDays(CORTE, -6), CORTE], '18d':[MES_DESDE, CORTE], mes:[MES_DESDE, CORTE], todo:[PERIODO_DESDE, CORTE], nov:['2026-11-01','2026-11-30'] };
const PERIOD_LABEL = { hoy:'Hoy · ' + labelD(CORTE), '7d':'Últimos 7 días (' + labelD(addDays(CORTE, -6)) + '–' + labelD(CORTE) + ')', '18d':'Mes · 1–' + labelD(CORTE), mes:'Mes · 1–' + labelD(CORTE), todo:'Todo · ' + labelD(PERIODO_DESDE) + '–' + labelD(CORTE), nov:'Noviembre completo', custom:'Rango personalizado' };
function setPeriod(p){ F.period=p; if(PERIODS[p]){ [F.from,F.to]=PERIODS[p]; } }
function prevRange(){
  if(F.from===MES_DESDE && CORTE && F.to.startsWith(CORTE.slice(0, 7))){
    const day = F.to.slice(8,10);
    return ['2026-11-01', '2026-11-' + day];
  }
  const n=daysBetween(F.from,F.to); const to=addDays(F.from,-1); const from=addDays(to,-(n-1)); return [from,to];
}

function sedeOk(s){ return F.sede==='todas' || (F.sede==='lima'? s===0 : s===1); }
function dimOk(ch, f, a, op, dist, prop){
  if(F.canal && DICT.ch[ch]!==F.canal) return false;
  if(F.fuente && DICT.f[f]!==F.fuente) return false;
  if(F.agente && DICT.a[a]!==F.agente) return false;
  if(F.op){ const o = op<0? null : DICT.op[op]; if(o!==F.op && o!=='Venta/Alquiler') return false; }
  if(F.distrito && DICT.dist[dist]!==F.distrito) return false;
  if(F.prop){ const p = prop<0? null : DICT.prop[prop][1]; if(p!==F.prop) return false; }
  return true;
}
function leadOk(r, from, to){ const d=d2date(r[0]); return d>=from && d<=to && sedeOk(r[1]) && dimOk(r[4],r[3],r[5],r[6],r[7],r[8]); }
function capOk(r, from, to){ const d=d2date(r[0]); return d>=from && d<=to && sedeOk(r[1]) && dimOk(r[3],r[2],r[4],r[5],r[6],r[7]); }
function evOk(e, from, to){ const d=d2date(e[0]); return d>=from && d<=to && sedeOk(e[1]) && dimOk(e[7],-1,e[8],e[6],e[9],e[3]); }

function compute(from=F.from, to=F.to){
  const sales = D.leads.filter(r => r[2]===0 && leadOk(r,from,to));
  const acq = D.leads.filter(r => r[2]===1 && leadOk(r,from,to));
  const caps = D.caps.filter(r => capOk(r,from,to));
  const evs = D.events.filter(e => evOk(e,from,to));
  const bit = (arr,b) => arr.filter(r => r[9]&b).length;
  const leads = { total: sales.length, contesto: bit(sales,1), visita: bit(sales,2), visita_sol: bit(sales,32), reserva: bit(sales,4), venta: bit(sales,8), nocalif: bit(sales,16) };
  const capt = {
    leads: acq.length, calif: bit(acq,1),
    cita: acq.filter(r => (r[9]&2) || (r[9]&4)).length,
    captadas: caps.length, material: caps.filter(c => c[8]).length, activas: caps.filter(c => c[9]).length,
    enMonday: caps.filter(c => c[10]).length, nocalif: bit(acq,16),
  };
  const byCh = {}; sales.forEach(r => { const c = DICT.ch[r[4]]||'Sin fuente'; byCh[c]=(byCh[c]||0)+1; });
  const byChAcq = {}; acq.forEach(r => { const c = DICT.ch[r[4]]||'Sin fuente'; byChAcq[c]=(byChAcq[c]||0)+1; });
  const res = evs.filter(e => e[2]===0), mins = evs.filter(e => e[2]===1), venAll = evs.filter(e => e[2]===2), ven = venAll.filter(e => (DICT.op[e[6]]||'')==='Venta'), alq = venAll.filter(e => (DICT.op[e[6]]||'')==='Alquiler');
  const rmLeads = new Set([...res, ...mins].map(e => e[10] ?? ('p'+e[3]+e[0])));
  const rmByProp = {};
  [...res, ...mins].forEach(e => { const k = e[3]>=0 ? 'p'+e[3] : 'l'+e[10]; if(!(k in rmByProp) || e[2]===1) rmByProp[k]=e; });
  const rmUSD = { n:0, suma:0 }, rmPEN = { n:0, suma:0 }, rmSin = { n:0 };
  Object.values(rmByProp).forEach(e => { if(e[4]==null) rmSin.n++; else if(e[5]==='USD'){ rmUSD.n++; rmUSD.suma+=e[4]; } else if(e[5]==='PEN'){ rmPEN.n++; rmPEN.suma+=e[4]; } else rmSin.n++; });
  const venUSD = { n:0, suma:0 }, venPEN = { n:0, suma:0 };
  ven.forEach(e => { if(e[5]==='USD'){ venUSD.n++; venUSD.suma+=e[4]||0; } else { venPEN.n++; venPEN.suma+=e[4]||0; } });
  const days = rangeDays(from,to);
  const serie = days.map(d => {
    const md = d.slice(5); const lv = sales.filter(r => r[0]===md);
    return { d, leads: lv.length, acq: acq.filter(r => r[0]===md).length, caps: caps.filter(c => c[0]===md).length,
      calif: acq.filter(r => r[0]===md && (r[9]&1)).length, visitas: lv.filter(r => r[9]&2).length,
      rm: [...res,...mins].filter(e => e[0]===md).length, ventas: ven.filter(e => e[0]===md).length };
  });
  const camps = D.campanas.filter(c => F.sede==='todas' || (F.sede==='lima'? c.s===0 : c.s===1));
  const campActivas = camps.filter(c => c.e==='Activa').length;
  const campStandby = camps.filter(c => c.e==='En standby').length;
  const result = { sales, acq, caps, leads, capt, byCh, byChAcq, resN: res.length, minN: mins.length, rmN: rmLeads.size, rmUSD, rmPEN, rmSin,
    venN: ven.length, venUSD, venPEN, serie, days, campActivas, campStandby, campsN: camps.length };
  return applySnapshotSales(result, from, to);
}
function applySnapshotSales(result, from, to){
  const mes = window.GCN_V7_FIN && window.GCN_V7_FIN.fin && window.GCN_V7_FIN.fin.periodos && window.GCN_V7_FIN.fin.periodos.mes;
  if(!mes || typeof mes.ventas_count !== 'number') return result;
  const unfiltered = F.sede==='todas' && !F.canal && !F.fuente && !F.agente && !F.op && !F.distrito && !F.prop;
  const desde = mes.desde || MES_DESDE;
  const hasta = mes.hasta || CORTE;
  if(!unfiltered || from !== desde || to !== hasta) return result;
  result.venN = mes.ventas_count;
  if(typeof mes.ventas_usd === 'number'){
    result.venUSD = { n: mes.ventas_count, suma: mes.ventas_usd };
    result.venPEN = { n: 0, suma: 0 };
  }
  if(typeof mes.leads_pazos_venta === 'number') result.leads.total = mes.leads_pazos_venta;
  if(typeof mes.visitas_realizadas === 'number') result.leads.visita = mes.visitas_realizadas;
  if(typeof mes.visitas_solicitadas === 'number') result.leads.visita_sol = mes.visitas_solicitadas;
  if(typeof mes.reservas_unicas === 'number') result.rmN = mes.reservas_unicas;
  return result;
}
function computePrev(){ const [a,b]=prevRange(); if(a < MIN_DATE) return null; return compute(a,b); }

function optionsFor(){
  const inSede = r => sedeOk(r[1]);
  const L = D.leads.filter(r => inSede(r) && d2date(r[0])>=F.from && d2date(r[0])<=F.to);
  const uniq = (arr) => Array.from(new Set(arr.filter(x => x!=null && x!==''))).sort((a,b)=>a.localeCompare(b,'es'));
  return {
    canales: uniq(D.leads.map(r => DICT.ch[r[4]])),
    fuentes: uniq(L.filter(r => !F.canal || DICT.ch[r[4]]===F.canal).map(r => DICT.f[r[3]])),
    agentes: uniq(L.map(r => r[5]>=0 ? DICT.a[r[5]] : null)),
    distritos: uniq(L.concat(D.caps.filter(inSede)).map(r => { const di = r.length===10 ? r[7] : r[6]; return di>=0 ? DICT.dist[di] : null; })),
    props: uniq(L.concat(D.caps.filter(inSede)).map(r => { const pi = r.length===10 ? r[8] : r[7]; if(pi<0) return null; const p=DICT.prop[pi]; return (F.sede==='todas'|| (F.sede==='lima'?p[0]===0:p[0]===1)) ? p[1] : null; })),
  };
}

const _anim = new WeakMap();
function countTo(el, value){
  if(!el) return;
  const prev = _anim.get(el); if(prev) cancelAnimationFrame(prev.raf);
  const start = prev ? prev.cur : 0; const t0 = performance.now(); const dur = 750;
  const st = { cur:start, raf:0 }; _anim.set(el, st);
  const ease = t => 1 - Math.pow(1-t, 3);
  function step(t){ const k = Math.min(1,(t-t0)/dur); st.cur = start + (value-start)*ease(k);
    el.textContent = fmt(st.cur);
    if(k<1) st.raf = requestAnimationFrame(step); else el.textContent = fmt(value); }
  st.raf = requestAnimationFrame(step);
}
function setText(sel, v){ const el=$(sel); if(el) el.textContent=v; }

function sparkline(values, color='var(--gold)', w=120, h=34){
  if(!values.length) values=[0];
  const max = Math.max(...values, 1), min = Math.min(...values, 0);
  const n = values.length;
  const X = i => n===1 ? w/2 : 2 + i*(w-4)/(n-1);
  const Y = v => h-3 - (v-min)/(max-min||1)*(h-8);
  const pts = values.map((v,i)=>[X(i),Y(v)]);
  const line = pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const area = line + ' L' + pts[pts.length-1][0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
  const id = 'g'+Math.random().toString(36).slice(2,8);
  const last = pts[pts.length-1];
  return '<svg class="spark" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".35"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#'+id+')"/><path class="spark-line" d="'+line+'" fill="none" stroke="'+color+'" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="2.2" fill="'+color+'"/></svg>';
}
function animatePaths(root=document){
  $$('.spark-line, .draw-line', root).forEach(p => { try { const L = p.getTotalLength(); p.style.transition='none'; p.style.strokeDasharray=L; p.style.strokeDashoffset=L; p.getBoundingClientRect(); p.style.transition='stroke-dashoffset 1.1s cubic-bezier(.2,.7,.2,1)'; p.style.strokeDashoffset=0; } catch(e){} });
}

function trendChart(el, serie, opts={}){
  if(!el) return;
  const W = opts.w || 900, H = opts.h || 260, pl = 40, pr = 16, pt = 18, pb = 30;
  const n = serie.length;
  const maxL = Math.max(1, ...serie.map(s => Math.max(s.leads, s.acq)));
  const maxC = Math.max(1, ...serie.map(s => s.caps));
  const iw = W-pl-pr, ih = H-pt-pb;
  const X = i => n===1 ? pl+iw/2 : pl + i*iw/(n-1);
  const Y = v => pt + ih - v/maxL*ih;
  const bw = Math.max(3, Math.min(18, iw/Math.max(n,1)*0.35));
  const line = key => serie.map((s,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(s[key]).toFixed(1)).join(' ');
  const area = line('leads') + ' L'+X(n-1).toFixed(1)+' '+(pt+ih)+' L'+X(0).toFixed(1)+' '+(pt+ih)+' Z';
  const ticks = 4; let grid='';
  for(let t=0;t<=ticks;t++){ const v = maxL*t/ticks; const y=Y(v); grid += '<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" class="grid"/><text x="'+(pl-8)+'" y="'+(y+3).toFixed(1)+'" class="axis" text-anchor="end">'+fmt(v)+'</text>'; }
  const step = Math.ceil(n/9);
  let xl=''; serie.forEach((s,i)=>{ if(i%step===0 || i===n-1) xl += '<text x="'+X(i).toFixed(1)+'" y="'+(H-8)+'" class="axis" text-anchor="middle">'+labelD(s.d)+'</text>'; });
  const bars = serie.map((s,i)=>{ const h = s.caps/maxC*(ih*0.45); return '<rect class="bar-cap" x="'+(X(i)-bw/2).toFixed(1)+'" y="'+(pt+ih-h).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2"><title>'+labelD(s.d)+' · '+s.caps+' captaciones</title></rect>'; }).join('');
  const dots = serie.map((s,i)=>'<circle class="dot-h" cx="'+X(i).toFixed(1)+'" cy="'+Y(s.leads).toFixed(1)+'" r="3"/>').join('');
  const gid = 'tg'+Math.random().toString(36).slice(2,7);
  el.innerHTML = '<svg viewBox="0 0 '+W+' '+H+'" class="trend-svg" preserveAspectRatio="none">'
    + '<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".38"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>'
    + grid+bars+'<path d="'+area+'" fill="url(#'+gid+')"/>'
    + '<path class="draw-line" d="'+line('leads')+'" fill="none" stroke="var(--gold)" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
    + '<path class="draw-line" d="'+line('acq')+'" fill="none" stroke="var(--green)" stroke-width="1.8" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>'
    + dots
    + '<line class="hover-line" x1="0" x2="0" y1="'+pt+'" y2="'+(pt+ih)+'" style="display:none"/>'
    + xl
    + '<rect class="hover-zone" x="'+pl+'" y="'+pt+'" width="'+iw+'" height="'+ih+'" fill="transparent"/>'
    + '</svg><div class="trend-tip" style="display:none"></div>';
  const svg = $('svg', el), zone = $('.hover-zone', svg), hl = $('.hover-line', svg), tip = $('.trend-tip', el);
  zone.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(); const vx = (ev.clientX-r.left)/r.width*W;
    let i = n===1 ? 0 : Math.round((vx-pl)/iw*(n-1)); i = Math.max(0, Math.min(n-1, i));
    const s = serie[i]; hl.style.display=''; hl.setAttribute('x1', X(i)); hl.setAttribute('x2', X(i));
    tip.style.display='block'; tip.innerHTML = '<b>'+labelD(s.d)+'</b><span><i class="lg gold"></i>Leads ventas <b>'+fmt(s.leads)+'</b></span><span><i class="lg green"></i>Leads captación <b>'+fmt(s.acq)+'</b></span><span><i class="lg bar"></i>Captaciones <b>'+fmt(s.caps)+'</b></span><span>Visitas <b>'+fmt(s.visitas)+'</b></span>';
    const lx = X(i)/W*r.width; tip.style.left = Math.min(r.width-190, Math.max(0, lx+12)) + 'px'; tip.style.top = '8px';
  });
  zone.addEventListener('mouseleave', ()=>{ hl.style.display='none'; tip.style.display='none'; });
  animatePaths(el);
}

function limaNow(){ return new Date(new Date().toLocaleString('en-US',{timeZone:'America/Lima'})); }
function tickClock(){
  const d = limaNow();
  const hh = String(d.getHours()).padStart(2,'0'), mm = String(d.getMinutes()).padStart(2,'0'), ss = String(d.getSeconds()).padStart(2,'0');
  $$('[data-clock]').forEach(e => e.textContent = hh+':'+mm+':'+ss);
  $$('[data-date]').forEach(e => e.textContent = ['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]+' '+d.getDate()+' '+MONTHS[d.getMonth()]);
}
setInterval(tickClock, 1000);

function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t);
  try{ localStorage.setItem('gcn_theme', t); }catch(e){}
  $$('[data-theme-toggle]').forEach(b => { b.setAttribute('aria-pressed', t==='light'); const l=b.querySelector('.tt-label'); if(l) l.textContent = t==='light' ? 'Modo oscuro' : 'Modo claro'; });
}
function initTheme(){ let t='dark'; try{ t = localStorage.getItem('gcn_theme') || 'dark'; }catch(e){} applyTheme(t);
  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme')==='light' ? 'dark' : 'light'))); }

function showView(v){
  $$('[data-view]').forEach(s => s.classList.toggle('active', s.dataset.view===v));
  $$('[data-view-btn]').forEach(b => b.classList.toggle('active', b.dataset.viewBtn===v));
  document.body.dataset.currentView = v;
  try{ history.replaceState(null,'', '#'+v); }catch(e){}
  window.scrollTo({top:0, behavior:'smooth'});
  if(v==='optimizaciones') renderOptimizaciones();
}
function initViews(){
  $$('[data-view-btn]').forEach(b => b.addEventListener('click', () => showView(b.dataset.viewBtn)));
  showView(['#optimizaciones','#proyectos'].includes(location.hash) ? location.hash.slice(1) : 'dashboard');
}

const DIRECTORS = ['Eduardo García','Diego Arévalo','Gonzalo Cavero'];
const CASES = window.GCN_CASES;
const LS_KEY = 'gcn_decisiones_gerencia_v1';
let DEC = {};
function loadDec(){
  let saved=null; try{ saved = JSON.parse(localStorage.getItem(LS_KEY)||'null'); }catch(e){}
  DEC = {};
  CASES.forEach(c => { DEC[c.id] = (saved && saved[c.id]) ? saved[c.id] : { estado:'pendiente', historial:[] }; });
}
function saveDec(){ try{ localStorage.setItem(LS_KEY, JSON.stringify(DEC)); }catch(e){} }
function limaStamp(){ const d=limaNow(); return d.getDate()+' '+MONTHS[d.getMonth()]+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function decide(id, accion, director, nota){
  const st = DEC[id]; if(!st) return;
  const nuevo = accion==='aprobar' ? 'aprobada' : accion==='descartar' ? 'descartada' : accion==='ejecutar' ? 'ejecucion' : 'pendiente';
  st.estado = nuevo; if(director) st.director = director; if(accion==='reabrir'){ st.director=null; } st.nota = nota || (accion==='reabrir'?'':st.nota) || '';
  st.historial.push({ t: limaStamp(), accion: nuevo, por: director || st.director || '—', nota: nota||'' });
  saveDec();
  renderAll();
  flash(id, nuevo);
}
function pendingCount(){ return CASES.filter(c => DEC[c.id].estado==='pendiente').length; }
const ESTADO_LABEL = { pendiente:'Pendiente', aprobada:'Aprobada', ejecucion:'En ejecución', descartada:'Descartada' };
function flash(id, estado){
  $$('.drawer').forEach(d => { d.classList.remove('flash-ok','flash-no'); void d.offsetWidth; d.classList.add(estado==='descartada'?'flash-no':'flash-ok'); setTimeout(()=>d.classList.remove('flash-ok','flash-no'), 900); });
  const t = $('#toast'); if(t){ t.textContent = CASES.find(c=>c.id===id).titulo + ' · ' + (estado==='pendiente'?'vuelve a Pendiente':ESTADO_LABEL[estado]); t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'), 2600); }
}
let drawerDirector = DIRECTORS[0];
function renderDrawer(){
  const n = pendingCount();
  $$('[data-pending-badge]').forEach(b => { b.textContent = n; b.classList.toggle('zero', n===0); });
  $$('[data-pending-text]').forEach(b => b.textContent = n===1 ? '1 pendiente' : n+' pendientes');
  $$('.drawer-list').forEach(list => {
    const pend = CASES.filter(c => DEC[c.id].estado==='pendiente');
    const done = CASES.filter(c => DEC[c.id].estado!=='pendiente');
    list.innerHTML = (pend.length ? pend.map(c => drawerCard(c)).join('') : '<div class="empty-state">No quedan aprobaciones pendientes.<br><button class="link-btn" data-goto-opt>Ver el Tablero de Decisiones →</button></div>')
      + (done.length ? '<div class="drawer-sub">Ya decididas</div>' + done.map(c => drawerCard(c, true)).join('') : '');
    $$('[data-goto-opt]', list).forEach(b => b.addEventListener('click', () => { showView('optimizaciones'); closeDrawer(); }));
    bindDecisionButtons(list, () => drawerDirector);
  });
  $$('.drawer-directors').forEach(g => { g.innerHTML = DIRECTORS.map(d => '<button class="dir-pill '+(d===drawerDirector?'active':'')+'" data-dir="'+esc(d)+'">'+esc(d.split(' ')[0])+'<small>'+esc(d.split(' ').slice(1).join(' '))+'</small></button>').join('');
    $$('.dir-pill', g).forEach(b => b.addEventListener('click', () => { drawerDirector = b.dataset.dir; renderDrawer(); })); });
}
function drawerCard(c, done=false){
  const st = DEC[c.id];
  return '<article class="dcard '+(done?'done':'')+'" data-case="'+c.id+'">'
    + '<div class="dcard-top"><span class="tag '+c.tagClass+'">'+esc(c.tipo)+'</span><span class="dcard-sede">'+esc(c.sede)+'</span></div>'
    + '<h4>'+esc(c.titulo)+'</h4><p>'+esc(c.resumen)+'</p>'
    + '<div class="dcard-metric"><span>'+esc(c.metricaCorta)+'</span></div>'
    + (done ? '<div class="dcard-status st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+(st.director?' · '+esc(st.director):'')+'</div><button class="btn ghost small" data-reset="'+c.id+'">Volver a pendiente</button>'
      : '<label class="note-lbl">Nota (opcional)<input type="text" class="note-in" data-note="'+c.id+'" placeholder="Escribe una indicación…"></label>'
        + '<div class="dcard-actions"><button class="btn ok" data-approve="'+c.id+'">✓ Aprobar</button><button class="btn no" data-reject="'+c.id+'">✕ Descartar</button></div>')
    + '</article>';
}
function bindDecisionButtons(root, getDirector){
  const noteOf = id => { const n = root.querySelector('[data-note="'+id+'"]'); return n ? n.value.trim() : ''; };
  $$('[data-approve]', root).forEach(b => b.addEventListener('click', () => { const id=b.dataset.approve; decide(id,'aprobar', typeof getDirector==='function'?getDirector(id):getDirector, noteOf(id)); }));
  $$('[data-reject]', root).forEach(b => b.addEventListener('click', () => { const id=b.dataset.reject; decide(id,'descartar', typeof getDirector==='function'?getDirector(id):getDirector, noteOf(id)); }));
  $$('[data-reset]', root).forEach(b => b.addEventListener('click', () => decide(b.dataset.reset,'reabrir', null, '')));
  $$('[data-exec]', root).forEach(b => b.addEventListener('click', () => decide(b.dataset.exec,'ejecutar', DEC[b.dataset.exec].director, '')));
}
function openDrawer(){ document.body.classList.add('drawer-open'); }
function closeDrawer(){ document.body.classList.remove('drawer-open'); }
function initDrawer(){
  $$('[data-drawer-toggle]').forEach(b => b.addEventListener('click', () => document.body.classList.toggle('drawer-open')));
  $$('[data-drawer-close]').forEach(b => b.addEventListener('click', closeDrawer));
  document.addEventListener('keydown', e => { if(e.key==='Escape') closeDrawer(); });
  window.addEventListener('storage', e => { if(e.key===LS_KEY){ loadDec(); renderAll(); } });
}

const OF = { estado:'todos', sede:'todas', director:'todos' };
function renderOptimizaciones(){
  const root = $('#opt-board'); if(!root) return;
  const counts = { pendiente:0, aprobada:0, ejecucion:0, descartada:0 };
  CASES.forEach(c => counts[DEC[c.id].estado]++);
  $$('[data-opt-count]').forEach(e => { const k=e.dataset.optCount; e.textContent = k==='todos' ? CASES.length : counts[k]; });
  const list = CASES.filter(c => (OF.estado==='todos' || DEC[c.id].estado===OF.estado) && (OF.sede==='todas' || c.sedeKey===OF.sede || c.sedeKey==='ambas') && (OF.director==='todos' || (DEC[c.id].director||c.apruebaSugerido)===OF.director));
  root.innerHTML = list.length ? list.map(optCard).join('') : '<div class="empty-state big">No hay casos con estos filtros.</div>';
  bindDecisionButtons(root, id => { const s = root.querySelector('[data-dir-select="'+id+'"]'); return s ? s.value : DIRECTORS[0]; });
  renderHistory();
}
function optCard(c){
  const st = DEC[c.id];
  const metrics = c.metricas.map(m => '<div class="cmp-row"><span class="cmp-k">'+esc(m.k)+'</span><span class="cmp-now">'+esc(m.actual)+'</span><span class="cmp-arrow">→</span><span class="cmp-goal">'+esc(m.objetivo)+'</span></div>').join('');
  const opts = c.opciones.map(o => '<div class="opt '+(o.rec?'rec':'')+'"><div class="opt-h"><span class="opt-letter">'+o.l+'</span>'+esc(o.t)+(o.rec?'<span class="rec-tag">Recomendada</span>':'')+'</div><p>'+esc(o.d)+'</p></div>').join('');
  const decided = st.estado!=='pendiente';
  const last = st.historial.length ? st.historial[st.historial.length-1] : null;
  return '<article class="ocard st-'+st.estado+'" data-case="'+c.id+'">'
    + '<header class="ocard-h"><div><div class="ocard-tags"><span class="tag '+c.tagClass+'">'+esc(c.tipo)+'</span><span class="tag ghost">'+esc(c.sede)+'</span><span class="tag ghost">'+esc(c.origen)+'</span></div><h3>'+esc(c.titulo)+'</h3></div>'
    + '<div class="status-pill st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+'</div></header>'
    + '<div class="ocard-grid"><section><h5>Diagnóstico</h5><p>'+esc(c.diagnostico)+'</p><h5>Método</h5><p>'+esc(c.metodo)+'</p></section>'
    + '<section><h5>Métricas actuales → objetivo</h5><div class="cmp"><div class="cmp-row head"><span class="cmp-k">Indicador</span><span class="cmp-now">Actual</span><span></span><span class="cmp-goal">Objetivo</span></div>'+metrics+'</div><h5>Proyección de impacto</h5><p>'+esc(c.proyeccion)+'</p></section></div>'
    + '<h5>Opciones comparadas</h5><div class="opts">'+opts+'</div>'
    + '<div class="trigger"><span class="trigger-k">Al aprobarse dispara</span><span>'+esc(c.dispara)+'</span></div>'
    + '<footer class="ocard-f"><div class="approver">Aprueba: <b>'+esc(c.aprueba)+'</b></div>'
    + (decided ? '<div class="decided-info st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+(st.director?' por '+esc(st.director):'')+(last?' · '+esc(last.t)+' (Lima)':'')+(st.nota?' · «'+esc(st.nota)+'»':'')+'</div>'
        + (st.estado==='aprobada' ? '<button class="btn ghost small" data-exec="'+c.id+'">Marcar en ejecución</button>':'')
        + '<button class="btn ghost small" data-reset="'+c.id+'">Volver a pendiente</button>'
      : '<div class="decide-row"><select class="sel" data-dir-select="'+c.id+'" aria-label="Director que decide">'+DIRECTORS.map(d=>'<option '+(d===c.apruebaSugerido?'selected':'')+'>'+esc(d)+'</option>').join('')+'</select>'
          + '<input type="text" class="note-in" data-note="'+c.id+'" placeholder="Nota u opción elegida (opcional)">'
          + '<button class="btn ok" data-approve="'+c.id+'">✓ Aprobar</button><button class="btn no" data-reject="'+c.id+'">✕ Descartar</button></div>')
    + '</footer></article>';
}
function renderHistory(){
  const el = $('#opt-history'); if(!el) return;
  const rows = [];
  CASES.forEach(c => DEC[c.id].historial.forEach(h => rows.push({ ...h, caso: c.titulo })));
  rows.reverse();
  el.innerHTML = rows.length ? rows.map(r => '<tr><td>'+esc(r.t)+'</td><td>'+esc(r.caso)+'</td><td><span class="status-pill small st-'+r.accion+'">'+(r.accion==='pendiente'?'Reabierta':ESTADO_LABEL[r.accion])+'</span></td><td>'+esc(r.por)+'</td><td>'+esc(r.nota||'—')+'</td></tr>').join('')
    : '<tr><td colspan="5" class="muted">Todavía no hay decisiones registradas. Aprueba o descarta desde aquí o desde el desplegable lateral del Dashboard.</td></tr>';
}
function initOptFilters(){
  $$('[data-opt-estado]').forEach(b => b.addEventListener('click', () => { OF.estado=b.dataset.optEstado; $$('[data-opt-estado]').forEach(x=>x.classList.toggle('active', x===b)); renderOptimizaciones(); }));
  const s=$('#opt-sede'); if(s) s.addEventListener('change', () => { OF.sede=s.value; renderOptimizaciones(); });
  const d=$('#opt-dir'); if(d) d.addEventListener('change', () => { OF.director=d.value; renderOptimizaciones(); });
}

function renderTicker(c){
  const items = [
    ['CAPTACIONES', fmt(c.capt.captadas), 'gold'], ['LEADS CAPTACIÓN', fmt(c.capt.leads), ''], ['CALIFICADOS', fmt(c.capt.calif), ''],
    ['LEADS VENTAS', fmt(c.leads.total), 'gold'], ['CONTESTARON', fmt(c.leads.contesto), ''], ['VISITAS', fmt(c.leads.visita), ''],
    ['RESERVAS', fmt(c.resN), ''], ['MINUTAS', fmt(c.minN), ''],
    ['RESERVAS/MINUTAS US$', money(c.rmUSD.suma,'USD'), 'green'], ['RESERVAS/MINUTAS S/', money(c.rmPEN.suma,'PEN'), 'green'],
    ['VENTAS CERRADAS', fmt(c.venN), c.venN? 'green':'amber'], ['CAMPAÑAS ACTIVAS', fmt(c.campActivas), 'green'], ['STANDBY', fmt(c.campStandby), 'amber'],
    ['NO CALIFICA / FALSO', fmt(c.leads.nocalif), 'red'], ['APROBACIONES PENDIENTES', fmt(pendingCount()), 'amber'],
  ];
  const html = items.map(([k,v,cl]) => '<span class="tk"><span class="tk-k">'+k+'</span><span class="tk-v '+cl+'">'+v+'</span></span>').join('<span class="tk-sep">◆</span>');
  $$('.ticker-track').forEach(t => { t.innerHTML = html + '<span class="tk-sep">◆</span>' + html + '<span class="tk-sep">◆</span>'; });
}

function activeChips(){
  const chips = [];
  if(F.sede!=='todas') chips.push(['sede', 'Sede: ' + (F.sede==='lima'?'Lima':'Arequipa')]);
  chips.push(['period', 'Periodo: ' + (F.period==='custom' ? labelD(F.from)+' – '+labelD(F.to) : PERIOD_LABEL[F.period])]);
  if(F.canal) chips.push(['canal','Canal: '+F.canal]);
  if(F.fuente) chips.push(['fuente','Fuente: '+F.fuente]);
  if(F.agente) chips.push(['agente','Agente/PS: '+F.agente]);
  if(F.op) chips.push(['op','Operación: '+F.op]);
  if(F.distrito) chips.push(['distrito','Distrito: '+F.distrito]);
  if(F.prop) chips.push(['prop','Propiedad: '+F.prop]);
  return chips;
}
function renderChips(){
  const chips = activeChips();
  $$('.chips').forEach(box => { box.innerHTML = chips.map(([k,t]) => '<span class="chip">'+esc(t)+(k==='period'?'':'<button data-chip="'+k+'" aria-label="Quitar filtro">×</button>')+'</span>').join('') + (chips.length>1 || F.period!=='mes' ? '<button class="chip clear" data-clear>Limpiar filtros</button>' : '');
    $$('[data-chip]', box).forEach(b => b.addEventListener('click', () => { const k=b.dataset.chip; if(k==='sede') F.sede='todas'; else F[k]=''; syncFilterUI(); renderAll(); }));
    $$('[data-clear]', box).forEach(b => b.addEventListener('click', clearFilters)); });
  const adv = ['canal','fuente','agente','op','distrito','prop'].filter(k => F[k]).length;
  $$('[data-adv-count]').forEach(b => { b.textContent = adv; b.style.display = adv? '' : 'none'; });
}
function clearFilters(){ F.sede='todas'; setPeriod('mes'); ['canal','fuente','agente','op','distrito','prop'].forEach(k => F[k]=''); syncFilterUI(); renderAll(); }

function fillSelect(sel, values, current, allLabel){
  if(!sel) return;
  sel.innerHTML = '<option value="">'+esc(allLabel)+'</option>' + values.map(v => '<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('');
}
function syncFilterUI(){
  $$('[data-sede]').forEach(b => b.classList.toggle('active', b.dataset.sede===F.sede));
  $$('[data-period]').forEach(b => b.classList.toggle('active', b.dataset.period===F.period));
  $$('[data-from]').forEach(i => i.value = F.from);
  $$('[data-to]').forEach(i => i.value = F.to);
  const o = optionsFor();
  $$('[data-filter="canal"]').forEach(s => fillSelect(s, o.canales, F.canal, 'Todos los canales'));
  $$('[data-filter="fuente"]').forEach(s => fillSelect(s, o.fuentes, F.fuente, 'Todas las fuentes'));
  $$('[data-filter="agente"]').forEach(s => fillSelect(s, o.agentes, F.agente, 'Todos los agentes / PS'));
  $$('[data-filter="distrito"]').forEach(s => fillSelect(s, o.distritos, F.distrito, 'Todos los distritos'));
  $$('[data-filter="prop"]').forEach(s => fillSelect(s, o.props, F.prop, 'Todas las propiedades'));
  $$('[data-filter="op"]').forEach(s => { s.value = F.op; });
  renderChips();
}
function initFilters(){
  $$('[data-from],[data-to]').forEach(i => { if(REF) i.max = REF; else i.removeAttribute('max'); });
  const spanBtn = document.querySelector('[data-period="18d"]');
  if(spanBtn && CORTE) spanBtn.textContent = Number(CORTE.slice(8, 10)) + ' días (Dic)';
  $$('[data-sede]').forEach(b => b.addEventListener('click', () => { F.sede=b.dataset.sede; F.distrito=''; F.prop=''; syncFilterUI(); renderAll(); }));
  $$('[data-period]').forEach(b => b.addEventListener('click', () => { setPeriod(b.dataset.period); syncFilterUI(); renderAll(); }));
  const applyRange = () => {
    const fi = $('[data-from]'), ti = $('[data-to]'); if(!fi || !ti) return;
    const f = fi.value, t = ti.value; if(!f || !t) return;
    let a=f, b=t; if(a>b) [a,b]=[b,a];
    if(a<MIN_DATE) a=MIN_DATE; if(REF && b>REF) b=REF;
    $$('[data-from],[data-to]').forEach(i => { i.max = REF; });
    F.from=a; F.to=b; F.period='custom'; syncFilterUI(); renderAll();
  };
  $$('[data-from],[data-to]').forEach(i => i.addEventListener('change', applyRange));
  $$('[data-filter]').forEach(s => s.addEventListener('change', () => { const k=s.dataset.filter; F[k]=s.value; if(k==='canal') F.fuente=''; if(k==='distrito') F.prop=''; syncFilterUI(); renderAll(); }));
  $$('[data-clear-filters]').forEach(b => b.addEventListener('click', clearFilters));
  $$('[data-adv-toggle]').forEach(b => b.addEventListener('click', () => { const p=$('.adv-panel'); p.classList.toggle('open'); b.classList.toggle('active', p.classList.contains('open')); b.setAttribute('aria-expanded', p.classList.contains('open')); }));
}

function deltaHTML(cur, prev){
  if(prev==null) return '<span class="delta flat">sin periodo previo</span>';
  if(prev===0) return cur===0 ? '<span class="delta flat">= 0</span>' : '<span class="delta up">▲ nuevo</span>';
  const d = (cur-prev)/prev*100;
  const cl = d>0.5 ? 'up' : d<-0.5 ? 'down' : 'flat';
  const ar = d>0.5 ? '▲' : d<-0.5 ? '▼' : '■';
  return '<span class="delta '+cl+'">'+ar+' '+Math.abs(d).toFixed(0)+'%</span><span class="delta-lbl">vs periodo previo</span>';
}

function renderAll(){
  const c = compute(); const p = computePrev();
  renderTicker(c);
  renderDashboard(c, p);
  renderDrawer();
  renderOptimizaciones();
  renderChips();
}


/* ===== Render común de KPIs, embudos, pulso y salud ===== */
const KPI_DEFS = [
  {k:'capt', label:'Captaciones', get:c=>c.capt.captadas, serie:s=>s.caps, color:'var(--gold)', sub:()=>'Propiedades captadas en Pazos'},
  {k:'leads', label:'Leads ventas', get:c=>c.leads.total, serie:s=>s.leads, color:'var(--gold)', sub:()=>'Leads de venta creados'},
  {k:'calif', label:'Calificados', get:c=>c.capt.calif, serie:s=>s.calif, color:'var(--green)', sub:c=>'Captación · '+fpct(pct(c.capt.calif,c.capt.leads))+' de leads'},
  {k:'visitas', label:'Visitas realizadas', get:c=>c.leads.visita, serie:s=>s.visitas, color:'var(--green)', sub:c=>fmt(c.leads.visita_sol)+' solicitaron visita · etapa alcanzada'},
  {k:'rm', label:'Reservas / Minutas', money:true, get:c=>c.rmN, serie:s=>s.rm, color:'var(--amber)', sub:c=>c.resN+' reservas · '+c.minN+' minutas (precio lista)'},
  {k:'ventas', label:'Ventas cerradas', get:c=>c.venN, serie:s=>s.ventas, color:'var(--green)', sub:c=> c.venN ? (c.venUSD.n? money(c.venUSD.suma,'USD')+' ':'') + (c.venPEN.n? money(c.venPEN.suma,'PEN'):'') : 'Sin ventas registradas'},
  {k:'camp', label:'Campañas activas', get:c=>c.campActivas, serie:null, color:'var(--gold)', sub:c=>c.campStandby+' en standby · Monday'},
];
function renderKPIs(c, p){
  $$('[data-kpi]').forEach(card => {
    const def = KPI_DEFS.find(d => d.k===card.dataset.kpi); if(!def) return;
    const v = def.get(c); countTo($('.kpi-v', card), v);
    const dl = $('.kpi-delta', card); if(dl) dl.innerHTML = def.k==='camp' ? '<span class="delta flat">estado actual</span>' : deltaHTML(v, p ? def.get(p) : null);
    const sb = $('.kpi-sub', card); if(sb) sb.textContent = def.sub(c);
    const sp = $('.kpi-spark', card);
    if(sp){ sp.innerHTML = def.serie ? sparkline(c.serie.map(def.serie), def.color) : sparkline(c.serie.map(s=>s.leads), 'var(--muted)'); }
    if(def.money){ const m = $('.kpi-money', card); if(m) m.innerHTML = '<span class="m-usd">'+money(c.rmUSD.suma,'USD')+'</span><span class="m-pen">'+money(c.rmPEN.suma,'PEN')+'</span>' + (c.rmSin.n ? '<span class="m-sin">'+c.rmSin.n+' sin precio</span>' : ''); }
  });
  animatePaths($('[data-view="dashboard"]') || document);
}

/* Embudos */
function funnelStages(c){
  const cap = [
    {l:'Leads de captación', v:c.capt.leads, src:'Pazos'},
    {l:'Calificados', v:c.capt.calif, src:'Pazos'},
    {l:'Cita / Evaluación', v:c.capt.cita, src:'Pazos · reunión o ACM/Legal'},
    {l:'Propiedad captada', v:c.capt.captadas, src:'Pazos · captadas en el periodo*', ev:true},
    {l:'Con material listo', v:c.capt.material, src:'Monday · Audiovisual y Diseño «Listo»'},
    {l:'Campaña activa', v:c.capt.activas, src:'Monday · estado «Activa»'},
  ];
  const ld = [
    {l:'Leads entrantes', v:c.leads.total, src:'Pazos'},
    {l:'Visitas solicitadas', v:c.leads.visita_sol, src:'Pazos'},
    {l:'Visitas realizadas', v:c.leads.visita, src:'Pazos'},
    {l:'Reservas / Minutas', v:c.rmN, src:'Pazos · movimientos del periodo'},
    {l:'Ventas cerradas', v:c.venN, src:'Pazos · cierres del periodo'},
  ];
  return {cap, ld};
}
function convClass(v){ if(v==null) return ''; if(v>100) return 'over'; return v>=50 ? 'good' : v>=20 ? 'mid' : 'low'; }
function convTxt(v){ return v!=null && v>100 ? '—' : fpct(v); }
function convTitle(v){ return v!=null && v>100 ? ' title="Hay casos que avanzan sin pasar por la etapa anterior, por eso supera 100%"' : ''; }

/* Embudo vertical escalonado (Propuesta A) */
function renderFunnelVertical(el, stages, tone){
  if(!el) return;
  const max = Math.max(1, ...stages.map(s => s.v));
  let html = '';
  stages.forEach((s,i) => {
    if(i>0){ const cv = pct(s.v, stages[i-1].v); html += '<div class="fconv '+convClass(cv)+'"><span class="fconv-line"></span><span class="fconv-v"'+convTitle(cv)+'>'+convTxt(cv)+'</span><span class="fconv-t">'+(cv!=null&&cv>100?'sin paso previo registrado':'conversión')+'</span></div>'; }
    const w = Math.max(14, s.v/max*100);
    html += '<div class="frow" data-stage="'+i+'"><div class="frow-top"><span class="frow-n">'+(i+1)+'</span><span class="frow-l">'+esc(s.l)+'</span><span class="frow-src">'+esc(s.src)+'</span><span class="frow-v">'+fmt(s.v)+'</span></div>'
      + '<div class="fbar-wrap"><div class="fbar '+tone+(s.ev?' ev':'')+'" style="--w:'+w.toFixed(1)+'%; animation-delay:'+(i*90)+'ms"><span class="fbar-shine"></span></div></div></div>';
  });
  el.innerHTML = html;
}

/* Embudo horizontal geométrico (Propuesta B) */
function renderFunnelHorizontal(el, stages, tone){
  if(!el) return;
  const max = Math.max(1, ...stages.map(s => s.v));
  let html = '<div class="hf '+tone+'">';
  stages.forEach((s,i) => {
    const h = Math.max(8, s.v/max*100);
    const cv = i>0 ? pct(s.v, stages[i-1].v) : null;
    html += '<div class="hf-col" data-stage="'+i+'">'
      + '<div class="hf-val">'+fmt(s.v)+'</div>'
      + '<div class="hf-track"><div class="hf-bar'+(s.ev?' ev':'')+'" style="--h:'+h.toFixed(1)+'%; animation-delay:'+(i*110)+'ms"><span class="hf-flow"></span></div></div>'
      + '<div class="hf-lbl"><span class="hf-n">'+(i+1)+'</span>'+esc(s.l)+'</div><div class="hf-src">'+esc(s.src)+'</div>'
      + '</div>';
    if(i < stages.length-1){ const nx = pct(stages[i+1].v, s.v); html += '<div class="hf-conv '+convClass(nx)+'"><span class="hf-arrow"></span><span class="hf-cv"'+convTitle(nx)+'>'+convTxt(nx)+'</span></div>'; }
  });
  html += '</div>';
  el.innerHTML = html;
}

function renderChannels(el, byCh, total){
  if(!el) return;
  const order = ['Meta Ads','Portales','TikTok','Orgánico','Directo / Otros','Sin fuente'];
  const keys = order.filter(k => byCh[k]).concat(Object.keys(byCh).filter(k => !order.includes(k)));
  const max = Math.max(1, ...keys.map(k => byCh[k]));
  el.innerHTML = keys.length ? keys.map((k,i) => '<div class="ch-row"><span class="ch-k">'+esc(k)+'</span><span class="ch-bar"><span style="--w:'+(byCh[k]/max*100).toFixed(1)+'%; animation-delay:'+(i*70)+'ms"></span></span><span class="ch-v">'+fmt(byCh[k])+'</span><span class="ch-p">'+fpct(pct(byCh[k], total))+'</span></div>').join('') : '<div class="muted">Sin leads en este filtro.</div>';
}

function renderFunnels(c){
  const {cap, ld} = funnelStages(c);
  $$('[data-funnel="capt"]').forEach(el => (el.dataset.style==='h' ? renderFunnelHorizontal : renderFunnelVertical)(el, cap, 'gold'));
  $$('[data-funnel="leads"]').forEach(el => (el.dataset.style==='h' ? renderFunnelHorizontal : renderFunnelVertical)(el, ld, 'blue'));
  $$('[data-nocalif]').forEach(el => { el.innerHTML = '<b>'+fmt(c.leads.nocalif)+'</b><span>No califica / Lead falso · '+fpct(pct(c.leads.nocalif, c.leads.total))+' de los leads</span>'; });
  $$('[data-channels]').forEach(el => renderChannels(el, c.byCh, c.leads.total));
  $$('[data-funnel-total="capt"]').forEach(el => el.textContent = fpct(pct(c.capt.captadas, c.capt.leads)) + ' lead → captada');
  $$('[data-funnel-total="leads"]').forEach(el => el.textContent = fpct(pct(c.venN, c.leads.total)) + ' lead → venta');
  $$('[data-capt-monday]').forEach(el => el.textContent = c.capt.captadas ? c.capt.enMonday + ' de ' + c.capt.captadas + ' captadas figuran en el Pipeline de Monday' : 'Sin captaciones en este filtro');
}

/* Pulso operativo y salud de datos (Monday / Pazos, estado actual) */
function renderOps(){
  const M = D;
  const sedeF = c => F.sede==='todas' || (F.sede==='lima' ? c.s===0 : c.s===1);
  const camps = M.campanas.filter(sedeF), pipe = M.pipeline.filter(sedeF);
  const ce = e => camps.filter(c => c.e===e).length;
  const pe = e => pipe.filter(c => c.e===e).length;
  const set = (k,v) => $$('[data-ops="'+k+'"]').forEach(el => countTo(el, v));
  set('activas', ce('Activa')); set('standby', ce('En standby')); set('finalizadas', ce('Finalizada')); set('sinmontar', ce('Sin montar')+ce('Borrador en pausa'));
  set('agendadas', pe('Grabación agendada')); set('engrab', pe('En grabación')); set('espera', pe('En espera de agendamiento')); set('captadas', pe('Captada'));
  const av = M.av, di = M.di;
  set('av-pend', (av['Pendiente']||0)+(av['Agendado']||0)); set('av-edit', av['En edición']||0); set('av-cambios', (av['Cambios pedidos']||0)+(av['Corregido']||0)); set('av-aprobar', av['Listo para aprobar']||0); set('av-lanzar', av['Listo para lanzar']||0);
  set('di-pend', di['Pendiente']||0); set('di-diseno', di['En diseño']||0); set('di-cambios', (di['Hay que cambiar']||0)+(di['Corregido']||0)); set('di-aprobar', di['Listo para aprobar']||0); set('di-lanzar', di['Listo para lanzar']||0);
  $$('[data-ops-sede]').forEach(el => el.textContent = F.sede==='todas' ? 'Lima + Arequipa' : F.sede==='lima' ? 'Lima' : 'Arequipa');
  // Salud
  const orgs = F.sede==='todas' ? ['gcn','aqp'] : F.sede==='lima' ? ['gcn'] : ['aqp'];
  const sum = key => orgs.reduce((a,o) => a + (M.calidad[o][key]||0), 0);
  const hs = (k,v) => $$('[data-health="'+k+'"]').forEach(el => countTo(el, v));
  hs('disp', sum('propiedades_Disponible'));
  hs('sinprecio', sum('Disponible_sin_encargo_activo (sin precio en listings)'));
  hs('sinact', sum('Disponible_sin_actualizacion_hace_mas_de_30_dias'));
  hs('sinagente', sum('Disponible_sin_agente_asignado'));
  hs('descalces', M.cruce.estado_distinto.length);
  hs('agdif', M.cruce['agente_posiblemente_distinto (descartando diferencias de solo nombre/apellido)'].length);
  const disp = sum('propiedades_Disponible'), sp = sum('Disponible_sin_encargo_activo (sin precio en listings)'), sa = sum('Disponible_sin_actualizacion_hace_mas_de_30_dias');
  $$('[data-health-bar="sinprecio"]').forEach(el => el.style.setProperty('--w', (disp? sp/disp*100 : 0).toFixed(1)+'%'));
  $$('[data-health-bar="sinact"]').forEach(el => el.style.setProperty('--w', (disp? sa/disp*100 : 0).toFixed(1)+'%'));
}


/* ===== Propuesta A v2 · Meta Ads, evolución diaria, Pulso, Salud multifuente, Proyectos ===== */
const V2 = window.GCN_V2;
const f2 = n => n==null ? '—' : new Intl.NumberFormat('es-PE',{minimumFractionDigits:2, maximumFractionDigits:2}).format(n);
const money2 = (n, cur) => n==null ? '—' : (cur==='USD' ? 'US$ ' : 'S/ ') + f2(n);
const CURSYM = { PEN:'S/', USD:'US$' };

/* --- Periodo Meta según filtros --- */
function metaWindow(){
  if(F.period==='hoy') return {key:'hoy', label:'Hoy · ' + labelD(CORTE), from:CORTE, to:CORTE};
  if(F.period==='7d') return {key:'u7', label:'Últimos 7 días · ' + labelD(addDays(CORTE, -6)) + '–' + labelD(CORTE), from:addDays(CORTE, -6), to:CORTE};
  if(F.from===MES_DESDE && F.to===CORTE) return {key:'mes', label:'Mes · 1–' + labelD(CORTE), from:F.from, to:F.to};
  if(F.from==='2026-11-01' && F.to==='2026-11-30') return {key:'nov', label:'Noviembre completo', from:F.from, to:F.to};
  return {key:'custom', label:'Rango · '+labelD(F.from)+' – '+labelD(F.to), from:F.from, to:F.to};
}
function metaPeriod(acc, w){
  if(w.key!=='custom' && acc.periodos[w.key]) return acc.periodos[w.key];
  const days = V2.serie.filter(s => s.d>=w.from && s.d<=w.to);
  if(!days.length) return { inversion: null, leads_meta: null, cpl: null, impresiones:null, alcance:null, clics:null, sin_datos:true };
  const inv = days.reduce((a,s)=>a+s[acc.moneda],0);
  const leads = days.reduce((a,s)=>a+(acc.moneda==='PEN'?s.lp:s.lu),0);
  return { inversion: inv, leads_meta: leads, cpl: leads ? inv/leads : null, impresiones:null, alcance:null, clics:null, parcial:true };
}
function acctByCur(cur){ return V2.cuentas.find(a => a.moneda===cur); }

/* --- Ticker con Meta --- */
function renderTicker(c){
  const pen = acctByCur('PEN'), usd = acctByCur('USD');
  const items = [
    ['CAPTACIONES', fmt(c.capt.captadas), 'gold'], ['LEADS CAPTACIÓN', fmt(c.capt.leads), ''], ['CALIFICADOS', fmt(c.capt.calif), ''],
    ['LEADS VENTAS', fmt(c.leads.total), 'gold'], ['CONTESTARON', fmt(c.leads.contesto), ''], ['VISITAS', fmt(c.leads.visita), ''],
    ['RESERVAS', fmt(c.resN), ''], ['MINUTAS', fmt(c.minN), ''],
    ['RESERVAS/MINUTAS US$', money(c.rmUSD.suma,'USD'), 'green'], ['RESERVAS/MINUTAS S/', money(c.rmPEN.suma,'PEN'), 'green'],
    ['VENTAS CERRADAS', fmt(c.venN), c.venN? 'green':'amber'], ['CAMPAÑAS ACTIVAS', fmt(c.campActivas), 'green'], ['STANDBY', fmt(c.campStandby), 'amber'],
    ['INVERSIÓN MES META PEN', money2(metaPeriod(pen, metaWindow()).inversion,'PEN'), 'gold'], ['INVERSIÓN MES META USD', money2(metaPeriod(usd, metaWindow()).inversion,'USD'), 'gold'],
    ['META ACTIVAS PEN', fmt(pen.campanas_activas), 'green'], ['META ACTIVAS USD', fmt(usd.campanas_activas), 'green'],
    ['ROAS', '[pendiente]', 'amber'],
    ['NO CALIFICA / FALSO', fmt(c.leads.nocalif), 'red'], ['APROBACIONES PENDIENTES', fmt(pendingCount() + proyPending()), 'amber'],
  ];
  const html = items.map(([k,v,cl]) => '<span class="tk"><span class="tk-k">'+k+'</span><span class="tk-v '+cl+'">'+v+'</span></span>').join('<span class="tk-sep">◆</span>');
  $$('.ticker-track').forEach(t => { t.innerHTML = html + '<span class="tk-sep">◆</span>' + html + '<span class="tk-sep">◆</span>'; });
}

/* --- Evolución diaria clave --- */
const TS = { leads:true, acq:true, caps:true, metaPEN:false, metaUSD:false };
let LAST_SERIE = [];
function trendHero(c){
  const el = $('#trend'); if(!el) return;
  const metaBy = {}; V2.serie.forEach(s => metaBy[s.d]=s);
  const serie = c.serie.map(s => Object.assign({}, s, { metaPEN: metaBy[s.d] ? metaBy[s.d].PEN : null, metaUSD: metaBy[s.d] ? metaBy[s.d].USD : null }));
  LAST_SERIE = serie;
  const W = 1360, H = 330, pl = 48, pr = 64, pt = 18, pb = 32;
  const n = serie.length, iw = W-pl-pr, ih = H-pt-pb;
  const countKeys = ['leads','acq'].filter(k => TS[k]);
  const maxL = Math.max(1, ...serie.map(s => Math.max(TS.leads?s.leads:0, TS.acq?s.acq:0, TS.caps?s.caps*1.6:0)));
  const metaOn = TS.metaPEN || TS.metaUSD;
  const maxM = Math.max(1, ...serie.map(s => Math.max(TS.metaPEN ? (s.metaPEN||0) : 0, TS.metaUSD ? (s.metaUSD||0) : 0)));
  const X = i => n===1 ? pl+iw/2 : pl + i*iw/(n-1);
  const Y = v => pt + ih - v/maxL*ih;
  const YM = v => pt + ih - v/maxM*ih;
  const bw = Math.max(3, Math.min(26, iw/Math.max(n,1)*0.42));
  const line = (key, yf) => { let d='', started=false; serie.forEach((s,i) => { if(s[key]==null){ return; } d += (started?'L':'M')+X(i).toFixed(1)+' '+yf(s[key]).toFixed(1); started=true; }); return d; };
  let grid='';
  for(let t=0;t<=4;t++){ const v=maxL*t/4, y=Y(v); grid += '<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" class="grid"/><text x="'+(pl-8)+'" y="'+(y+3).toFixed(1)+'" class="axis" text-anchor="end">'+fmt(v)+'</text>';
    if(metaOn){ const mv=maxM*t/4; grid += '<text x="'+(W-pr+8)+'" y="'+(y+3).toFixed(1)+'" class="axis" text-anchor="start">'+fmt(mv)+'</text>'; } }
  const step = Math.ceil(n/14); let xl='';
  serie.forEach((s,i)=>{ if(i%step===0 || i===n-1) xl += '<text x="'+X(i).toFixed(1)+'" y="'+(H-8)+'" class="axis" text-anchor="middle">'+labelD(s.d)+'</text>'; });
  const bars = TS.caps ? serie.map((s,i)=>{ const h = s.caps/maxL*ih; return '<rect class="bar-cap" x="'+(X(i)-bw/2).toFixed(1)+'" y="'+(pt+ih-h).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2"></rect>'; }).join('') : '';
  const gid = 'tg'+Math.random().toString(36).slice(2,7);
  let paths='';
  if(TS.leads && n){ const area = line('leads',Y) + ' L'+X(n-1).toFixed(1)+' '+(pt+ih)+' L'+X(0).toFixed(1)+' '+(pt+ih)+' Z';
    paths += '<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".34"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#'+gid+')"/>'
      + '<path class="draw-line" d="'+line('leads',Y)+'" fill="none" stroke="var(--gold)" stroke-width="2.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
      + serie.map((s,i)=>'<circle class="dot-h" cx="'+X(i).toFixed(1)+'" cy="'+Y(s.leads).toFixed(1)+'" r="3.2"/>').join(''); }
  if(TS.acq) paths += '<path class="draw-line" d="'+line('acq',Y)+'" fill="none" stroke="var(--green)" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>';
  if(TS.metaPEN) paths += '<path d="'+line('metaPEN',YM)+'" fill="none" stroke="var(--red)" stroke-width="1.8" stroke-dasharray="2 3" vector-effect="non-scaling-stroke" opacity=".9"/>';
  if(TS.metaUSD) paths += '<path d="'+line('metaUSD',YM)+'" fill="none" stroke="var(--blue2)" stroke-width="1.8" stroke-dasharray="7 3" vector-effect="non-scaling-stroke" opacity=".95"/>';
  el.innerHTML = '<svg viewBox="0 0 '+W+' '+H+'" class="trend-svg" preserveAspectRatio="none">'+grid+bars+paths
    + '<line class="hover-line" x1="0" x2="0" y1="'+pt+'" y2="'+(pt+ih)+'" style="display:none"/>'+xl
    + '<rect class="hover-zone" x="'+pl+'" y="'+pt+'" width="'+iw+'" height="'+ih+'" fill="transparent"/></svg><div class="trend-tip" style="display:none"></div>';
  const svg = $('svg', el), zone = $('.hover-zone', svg), hl = $('.hover-line', svg), tip = $('.trend-tip', el);
  zone.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(); const vx = (ev.clientX-r.left)/r.width*W;
    let i = n===1 ? 0 : Math.round((vx-pl)/iw*(n-1)); i = Math.max(0, Math.min(n-1, i));
    const s = serie[i]; hl.style.display=''; hl.setAttribute('x1', X(i)); hl.setAttribute('x2', X(i));
    tip.style.display='block';
    tip.innerHTML = '<b>'+labelD(s.d)+'</b>'
      + (TS.leads ? '<span><i class="lg gold"></i>Leads ventas <b>'+fmt(s.leads)+'</b></span>' : '')
      + (TS.acq ? '<span><i class="lg green"></i>Leads captación <b>'+fmt(s.acq)+'</b></span>' : '')
      + (TS.caps ? '<span><i class="lg bar"></i>Captaciones <b>'+fmt(s.caps)+'</b></span>' : '')
      + '<span>Visitas <b>'+fmt(s.visitas)+'</b></span>'
      + (s.metaPEN!=null ? '<span><i class="lg pen"></i>Inversión Meta PEN <b>'+money2(s.metaPEN,'PEN')+'</b></span>' : '')
      + (s.metaUSD!=null ? '<span><i class="lg usd"></i>Inversión Meta USD <b>'+money2(s.metaUSD,'USD')+'</b></span>' : '');
    const lx = X(i)/W*r.width; tip.style.left = Math.min(r.width-230, Math.max(0, lx+14)) + 'px'; tip.style.top = '10px';
  });
  zone.addEventListener('mouseleave', ()=>{ hl.style.display='none'; tip.style.display='none'; });
  animatePaths(el);
  // stats
  const sum = k => serie.reduce((a,s)=>a+(s[k]||0),0);
  const avg = k => n ? sum(k)/n : 0;
  const peak = k => serie.reduce((b,s)=> (!b || (s[k]||0)>(b[k]||0)) ? s : b, null);
  const pl_ = peak('leads'), pc = peak('caps');
  const st = $('#trend-stats');
  if(st) st.innerHTML = [
    ['Leads ventas', fmt(sum('leads')), 'promedio '+avg('leads').toFixed(1).replace('.',',')+' / día', 'gold'],
    ['Leads captación', fmt(sum('acq')), 'promedio '+avg('acq').toFixed(1).replace('.',',')+' / día', 'green'],
    ['Captaciones', fmt(sum('caps')), 'promedio '+avg('caps').toFixed(1).replace('.',',')+' / día', 'blue'],
    ['Mejor día de leads', pl_ ? labelD(pl_.d) : '—', pl_ ? fmt(pl_.leads)+' leads ventas' : '', ''],
    ['Mejor día de captaciones', pc ? labelD(pc.d) : '—', pc ? fmt(pc.caps)+' captaciones' : '', ''],
  ].map(x => '<div class="tstat"><span>'+x[0]+'</span><b class="'+x[3]+'">'+x[1]+'</b><small>'+x[2]+'</small></div>').join('');
  $$('[data-trend-range]').forEach(e => e.textContent = (n ? labelD(serie[0].d)+' – '+labelD(serie[n-1].d) : '') + ' · ' + (F.sede==='todas'?'Todas las sedes':F.sede==='lima'?'Lima':'Arequipa'));
}
function initTrendToggles(){
  $$('[data-series]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.series; const on = Object.values(TS).filter(Boolean).length;
    if(TS[k] && on===1) return;
    TS[k] = !TS[k]; b.classList.toggle('on', TS[k]);
    trendHero({ serie: LAST_SERIE });
  }));
}

/* --- Meta Ads --- */
function renderMeta(){
  const w = metaWindow();
  $$('[data-meta-periodo]').forEach(e => e.textContent = 'Periodo: ' + w.label + (w.key==='custom' && w.from < '2026-12-01' ? ' · Meta solo tiene serie diaria de diciembre' : ''));
  ['PEN','USD'].forEach(cur => {
    const a = acctByCur(cur), p = metaPeriod(a, w), el = $('[data-meta-acct="'+cur+'"]'); if(!el) return;
    const sinLeads = a.activas_gasto_sin_leads_7d || [];
    el.innerHTML = '<div class="card-h"><div><div class="eyebrow">'+esc(a.etiqueta)+'</div><h3>'+esc(a.nombre)+'</h3><div class="sub">Moneda: '+(cur==='PEN'?'soles (S/)':'dólares (US$)')+'</div></div><span class="cur-badge '+cur.toLowerCase()+'">'+cur+'</span></div>'
      + '<div class="meta-main"><div><span>Inversión · '+esc(w.label)+'</span><b class="gold">'+money2(p.inversion,cur)+'</b></div>'
      + '<div class="meta-side"><div><span>Leads Meta</span><b>'+fmt(p.leads_meta)+'</b></div><div><span>CPL</span><b>'+money2(p.cpl,cur)+'</b></div></div></div>'
      + '<div class="meta-periods">'
      + [['Hoy · '+labelD(CORTE),'hoy'],['7 días','u7'],['Mes · 1–'+labelD(CORTE),'mes'],['Nov completo','nov']].map(([lb,k]) => '<div class="'+(w.key===k?'sel':'')+'"><span>'+lb+'</span><b>'+money2(a.periodos[k] ? a.periodos[k].inversion : null,cur)+'</b><small>'+fmt(a.periodos[k] ? a.periodos[k].leads_meta : 0)+' leads · CPL '+money2(a.periodos[k] ? a.periodos[k].cpl : null,cur)+'</small></div>').join('')
      + '</div>'
      + '<div class="meta-reach">'+(p.impresiones!=null ? '<span>Impresiones <b>'+fmt(p.impresiones)+'</b></span><span>Alcance <b>'+fmt(p.alcance)+'</b></span><span>Clics <b>'+fmt(p.clics)+'</b></span>' : '<span class="muted">Impresiones, alcance y clics: disponibles para Hoy, 7 días, Mes y Año</span>')+'</div>'
      + '<div class="meta-camps">'
      + '<div><b>'+fmt(a.campanas_activas)+'</b><span>activas en Meta</span></div>'
      + '<div><b>'+fmt(a.activas_con_gasto_dic)+'</b><span>activas con gasto en dic</span></div>'
      + '<div><b class="'+(a.activas_sin_gasto_dic?'amber':'')+'">'+fmt(a.activas_sin_gasto_dic)+'</b><span>activas sin gasto en dic</span></div>'
      + '<div><b>'+fmt(a.campanas_pausadas)+'</b><span>pausadas</span></div>'
      + '<div><b>'+fmt(a.campanas_total)+'</b><span>campañas en total</span></div>'
      + '<div><b class="'+(sinLeads.length?'red':'green')+'">'+fmt(sinLeads.length)+'</b><span>activas con gasto y 0 leads (7 días)</span></div>'
      + '</div>'
      + (sinLeads.length ? '<div class="meta-alert"><span class="lbl">Gasto sin leads · 7 días</span>'+sinLeads.map(x => '<div><span>'+esc(x.nombre)+'</span><b>'+money2(x.gasto,cur)+'</b></div>').join('')+'</div>' : '')
      + (a.periodos.hoy || a.periodos.hoy19 ? '<div class="fnote">Corte '+labelD(CORTE)+': '+money2((a.periodos.hoy || a.periodos.hoy19).inversion,cur)+' · '+fmt((a.periodos.hoy || a.periodos.hoy19).leads_meta)+' leads.</div>' : '');
  });
  renderMetaTable();
}
const MF = { acc:'todas', st:'todas', q:'' };
function renderMetaTable(){
  const tb = $('#meta-tbody'); if(!tb) return;
  const q = MF.q.toLowerCase();
  const list = V2.campanas.filter(c => (MF.acc==='todas'||c.moneda===MF.acc) && (MF.st==='todas'||c.estado===MF.st) && (!q || c.nombre.toLowerCase().includes(q)))
    .sort((a,b) => (b.gasto_mes||0)-(a.gasto_mes||0));
  $$('[data-camp-count]').forEach(e => e.textContent = list.length + ' campañas · ordenadas por gasto del mes (1–' + labelD(CORTE) + ')');
  tb.innerHTML = list.length ? list.map(c => '<tr class="'+(c.alerta_gasto_sin_leads?'warn':'')+'"><td>'+esc(c.nombre)+(c.alerta_gasto_sin_leads?' <span class="mini-alert">gasto sin leads</span>':'')+'</td><td><span class="cur-badge small '+c.moneda.toLowerCase()+'">'+c.moneda+'</span></td><td><span class="status-pill small '+(c.estado==='Activa'?'st-aprobada':'st-descartada')+'">'+esc(c.estado)+'</span></td>'
    + '<td class="r">'+money2(c.gasto_mes,c.moneda)+'</td><td class="r">'+fmt(c.leads_mes)+'</td><td class="r">'+(c.leads_mes? money2(c.cpl_mes,c.moneda) : '—')+'</td><td class="r">'+money2(c.gasto_7d,c.moneda)+'</td><td class="r">'+fmt(c.leads_7d)+'</td><td>'+(c.ultimo_gasto? labelD(c.ultimo_gasto) : '—')+'</td></tr>').join('')
    : '<tr><td colspan="9" class="muted">No hay campañas con estos filtros.</td></tr>';
  $$('[data-macc]').forEach(b => b.classList.toggle('active', b.dataset.macc===MF.acc));
  $$('[data-mst]').forEach(b => b.classList.toggle('active', b.dataset.mst===MF.st));
}
function initMetaTable(){
  $$('[data-macc]').forEach(b => b.addEventListener('click', () => { MF.acc=b.dataset.macc; renderMetaTable(); }));
  $$('[data-mst]').forEach(b => b.addEventListener('click', () => { MF.st=b.dataset.mst; renderMetaTable(); }));
  const s = $('[data-msearch]'); if(s) s.addEventListener('input', () => { MF.q = s.value.trim(); renderMetaTable(); });
}

/* --- Pulso operativo protagonista --- */
function renderPulso(){
  const M = D;
  const sedeF = c => F.sede==='todas' || (F.sede==='lima' ? c.s===0 : c.s===1);
  const camps = M.campanas.filter(sedeF), pipe = M.pipeline.filter(sedeF);
  const ce = e => camps.filter(c => c.e===e).length;
  const pe = e => pipe.filter(c => c.e===e).length;
  const set = (k,v) => $$('[data-ops="'+k+'"]').forEach(el => { if(typeof v==='number') countTo(el, v); else el.textContent = v; });
  const act = ce('Activa'), stb = ce('En standby');
  set('activas', act); set('standby', stb); set('finalizadas', ce('Finalizada')); set('sinmontar', ce('Sin montar')+ce('Borrador en pausa')); set('detenidas', ce('Detenido'));
  set('act-ratio', (act+stb) ? Math.round(act/(act+stb)*100)+'% activas' : '—');
  const sbRaw = V2.salud_monday && V2.salud_monday.standby;
  const sb = (sbRaw && typeof sbRaw === 'object') ? sbRaw : { total: Number(sbRaw)||Number(V2.salud_monday && V2.salud_monday.standby_total)||0, sin_seguimiento_anotado: Number(V2.salud_monday && (V2.salud_monday.standby_sin_seguimiento ?? V2.salud_monday.sin_seguimiento_anotado))||0 };
  set('standby-sin', sb.sin_seguimiento_anotado);
  const tot = act+stb || 1;
  const pb = (k,v) => $$('[data-pbar="'+k+'"]').forEach(el => el.style.width = v.toFixed(1)+'%');
  pb('activas', act/tot*100); pb('standby', stb/tot*100);
  const ag = pe('Grabación agendada'), eg = pe('En grabación'), es = pe('En espera de agendamiento'), ca = pe('Captada'), co = pe('Consulta Diego Arévalo');
  set('agendadas', ag); set('engrab', eg); set('espera', es); set('captadas', ca); set('consulta', co);
  pb('grab', (ag+eg+es+ca) ? (ag+eg)/(ag+eg+es+ca)*100 : 0);
  const av = M.av, di = M.di, g = (o,k) => o[k]||0;
  const avp = g(av,'Pendiente')+g(av,'Agendado'), ave = g(av,'En edición'), avc = g(av,'Cambios pedidos')+g(av,'Corregido'), ava = g(av,'Listo para aprobar');
  set('av-pend', avp); set('av-edit', ave); set('av-cambios', avc); set('av-aprobar', ava); set('av-lanzar', g(av,'Listo para lanzar')); set('av-conf', g(av,'Por confirmar')); set('av-abierta', avp+ave+avc+ava);
  const dip = g(di,'Pendiente'), die = g(di,'En diseño'), dic = g(di,'Hay que cambiar')+g(di,'Corregido'), dia = g(di,'Listo para aprobar');
  set('di-pend', dip); set('di-diseno', die); set('di-cambios', dic); set('di-aprobar', dia); set('di-lanzar', g(di,'Listo para lanzar')); set('di-conf', g(di,'Por confirmar')); set('di-abierta', dip+die+dic+dia);
  const stack = (k, parts) => { const el = $('[data-stack="'+k+'"]'); if(!el) return; const t = parts.reduce((a,p)=>a+p[1],0)||1;
    el.innerHTML = parts.map(p => '<span class="'+p[0]+'" style="width:'+(p[1]/t*100).toFixed(1)+'%" title="'+esc(p[2])+': '+p[1]+'"></span>').join(''); };
  stack('av', [['muted',avp,'Pendiente / agendado'],['blue',ave,'En edición'],['amber',avc,'Cambios pedidos'],['green',ava,'Listo para aprobar']]);
  stack('di', [['muted',dip,'Pendiente'],['blue',die,'En diseño'],['amber',dic,'Hay que cambiar'],['green',dia,'Listo para aprobar']]);
  $$('[data-ops-sede]').forEach(el => el.textContent = F.sede==='todas' ? 'Lima + Arequipa' : F.sede==='lima' ? 'Lima' : 'Arequipa');
  const bn = [];
  if(stb) bn.push(['amber', stb+' campañas en standby', sb.sin_seguimiento_anotado+' de '+sb.total+' standby sin seguimiento anotado (total, ambas sedes)']);
  if(avc) bn.push(['amber', avc+' videos con cambios pedidos', 'Cola Audiovisual']);
  if(dic) bn.push(['amber', dic+' piezas de Diseño por cambiar', 'Cola Diseño']);
  if(es) bn.push(['gold', es+' propiedades en espera de agendar grabación', 'Pipeline']);
  if(ce('Sin montar')+ce('Borrador en pausa')) bn.push(['muted', (ce('Sin montar')+ce('Borrador en pausa'))+' campañas sin montar o en borrador', 'Monday · Campañas']);
  const mm = V2.salud_meta.resumen;
  bn.push(['red', mm.meta_activa_monday_no_activa_con_gasto_7d+' campañas activas en Meta que no están activas en Monday y gastaron en 7 días', 'Cruce Meta × Monday · ver Salud de Datos']);
  const box = $('[data-bn]'); if(box) box.innerHTML = bn.map(b => '<div class="bn '+b[0]+'"><b>'+esc(b[1])+'</b><span>'+esc(b[2])+'</span></div>').join('');
  $$('[data-pulso-alert]').forEach(e => e.textContent = bn.length + ' puntos a vigilar');
}

/* --- Salud de datos --- */
function renderSalud(){
  const M = D;
  const orgs = F.sede==='todas' ? ['gcn','aqp'] : F.sede==='lima' ? ['gcn'] : ['aqp'];
  const sum = key => orgs.reduce((a,o) => a + (M.calidad[o][key]||0), 0);
  const hs = (k,v) => $$('[data-health="'+k+'"]').forEach(el => countTo(el, v));
  hs('disp', sum('propiedades_Disponible'));
  hs('sinprecio', sum('Disponible_sin_encargo_activo (sin precio en listings)'));
  hs('sinact', sum('Disponible_sin_actualizacion_hace_mas_de_30_dias'));
  hs('sinagente', sum('Disponible_sin_agente_asignado'));
  hs('descalces', M.cruce.estado_distinto.length);
  hs('agdif', M.cruce['agente_posiblemente_distinto (descartando diferencias de solo nombre/apellido)'].length);
  const disp = sum('propiedades_Disponible'), sp = sum('Disponible_sin_encargo_activo (sin precio en listings)'), sa = sum('Disponible_sin_actualizacion_hace_mas_de_30_dias');
  $$('[data-health-bar="sinprecio"]').forEach(el => el.style.setProperty('--w', (disp? sp/disp*100 : 0).toFixed(1)+'%'));
  $$('[data-health-bar="sinact"]').forEach(el => el.style.setProperty('--w', (disp? sa/disp*100 : 0).toFixed(1)+'%'));
  const r = V2.salud_meta.resumen;
  const map = { a:r.meta_activa_monday_no_activa_con_gasto_7d, b:r.meta_activa_gasto_sin_leads_7d, c:r.meta_activa_sin_fila_monday_con_gasto_7d, d:r.meta_activa_propiedad_no_disponible_pazos, e:r.monday_activa_meta_no_activa, f:r.meta_activa_sin_fila_monday_sin_gasto_dic };
  Object.keys(map).forEach(k => $$('[data-hm="'+k+'"]').forEach(el => countTo(el, map[k])));
  const tb = $('#findings-tbody');
  if(tb && !tb.dataset.done){
    const labels = { meta_activa_monday_no_activa_con_gasto_7d:'Activa en Meta, no activa en Monday, con gasto 7 días', meta_activa_gasto_sin_leads_7d:'Activa en Meta, gasto sin leads (7 días)', meta_activa_sin_fila_monday_con_gasto_7d:'Activa en Meta sin fila en Monday, con gasto 7 días', meta_activa_propiedad_no_disponible_pazos:'Activa en Meta, propiedad no disponible en Pazos', monday_activa_meta_no_activa:'Activa en Monday, pausada en Meta' };
    let rows='';
    Object.keys(labels).forEach(k => (V2.salud_meta.hallazgos[k]||[]).forEach(h => {
      const cur = h.moneda || 'PEN';
      rows += '<tr><td>'+labels[k]+'</td><td>'+esc(h.campana||h.nombre||'')+'</td><td><span class="cur-badge small '+cur.toLowerCase()+'">'+cur+'</span></td><td class="r">'+money2(h.gasto_7d!=null?h.gasto_7d:h.gasto, cur)+'</td><td class="r">'+(h.leads_7d!=null?fmt(h.leads_7d):'—')+'</td><td>'+esc(Array.isArray(h.monday)?h.monday.join(', '):(h.monday||'—'))+'</td><td>'+esc(Array.isArray(h.pazos)?h.pazos.join(', '):(h.pazos_estado||h.pazos||'—'))+'</td></tr>';
    }));
    tb.innerHTML = rows || '<tr><td colspan="7" class="muted">Sin hallazgos.</td></tr>'; tb.dataset.done='1';
  }
}

/* --- Proyectos · Dirección --- */
const PROY = V2.proyectos || [];
const PF = { dir:'todas', est:'todos', q:'' };
const PDEC_KEY = 'gcn_proy_decisiones_v1';
let PDEC = {};
function loadPDec(){ try{ PDEC = JSON.parse(localStorage.getItem(PDEC_KEY)||'{}') || {}; }catch(e){ PDEC = {}; } }
function savePDec(){ try{ localStorage.setItem(PDEC_KEY, JSON.stringify(PDEC)); }catch(e){} }
function proyPending(){ return PROY.filter(p => p.aprobacion && !PDEC[p.id]).length; }
function pGroup(p){ if(p.estado==='Bloqueado') return 'bloq'; if(p.estado==='Esperando aprobación') return 'aprob'; if(p.estado==='En curso') return 'curso'; return 'otros'; }
const EST_CLASS = { 'Bloqueado':'st-descartada', 'Esperando aprobación':'st-pendiente', 'En curso':'st-ejecucion', 'Por hacer':'', 'Esperando a alguien':'st-pendiente', 'En espera (HOLD)':'st-pendiente' };
function pStats(list){
  return { total:list.length, curso:list.filter(p=>p.estado==='En curso').length, bloq:list.filter(p=>p.estado==='Bloqueado').length, aprob:list.filter(p=>p.estado==='Esperando aprobación').length };
}
function renderProyectos(){
  if(!$('#p-tbody')) return;
  const byDir = d => PROY.filter(p => d==='todas' || p.dir===d);
  const list0 = byDir(PF.dir);
  $$('[data-pcount]').forEach(e => e.textContent = byDir(e.dataset.pcount).length);
  $$('[data-pdir]').forEach(b => b.classList.toggle('active', b.dataset.pdir===PF.dir));
  $$('[data-pest]').forEach(b => b.classList.toggle('active', b.dataset.pest===PF.est));
  const s = pStats(list0);
  const reqA = list0.filter(p => p.aprobacion).length;
  $('#p-kpis').innerHTML = [
    ['Proyectos / pendientes abiertos', s.total, PF.dir==='todas' ? 'Dir. Marketing + Dir. Tecnológica' : PF.dir==='marketing' ? 'Dirección de Marketing' : 'Dirección Tecnológica', 'gold'],
    ['En curso', s.curso, 'con trabajo en marcha', 'blue'],
    ['Avance promedio', '[pendiente]', 'Monday no registra % de avance por ítem', 'muted'],
    ['Bloqueados', s.bloq, 'requieren destrabe', 'red'],
    ['Esperando aprobación', s.aprob, reqA+' ítems marcados para aprobación en total', 'amber'],
  ].map(x => '<div class="card pkpi"><span>'+x[0]+'</span><b class="'+x[3]+'">'+(typeof x[1]==='number'?fmt(x[1]):x[1])+'</b><small>'+esc(x[2])+'</small></div>').join('');
  // barras por estado (marketing)
  const mk = PROY.filter(p=>p.dir==='marketing');
  const order = ['En curso','Por hacer','Esperando a alguien','Esperando aprobación','En espera (HOLD)','Bloqueado'];
  const cls = { 'En curso':'blue', 'Por hacer':'muted', 'Esperando a alguien':'gold', 'Esperando aprobación':'amber', 'En espera (HOLD)':'amber', 'Bloqueado':'red' };
  const bars = $('[data-pbars="marketing"]');
  if(bars) bars.innerHTML = order.map(e => { const n = mk.filter(p=>p.estado===e).length; return '<div class="pb-row"><span>'+e+'</span><div class="hbar"><span class="'+cls[e]+'" style="--w:'+(mk.length? n/mk.length*100 : 0).toFixed(1)+'%"></span></div><b>'+n+'</b></div>'; }).join('')
    + '<div class="pb-foot">Tareas · Eduardo: '+mk.filter(p=>p.fuente==='Tareas · Eduardo').length+' abiertas · Agenda Futura y Trabas: '+mk.filter(p=>p.fuente!=='Tareas · Eduardo').length+' abiertas</div>';
  const tl = $('[data-tech-link]'), te = $('[data-tech-empty]');
  const tb = V2.tech_board || {};
  if(tl) tl.innerHTML = tb.creado ? '<a href="'+esc(tb.url)+'" target="_blank" rel="noopener">Abrir en Monday ↗</a>' : '<span class="status-pill small st-pendiente">Conectado · ID 18444878678</span>';
  if(te) te.innerHTML = tb.creado
    ? '<b>Tablero recién creado — 0 proyectos cargados aún</b><span>ID de tablero: '+esc(tb.id)+' · listo para sincronizar en vivo cuando Eduardo y Matías carguen los proyectos.</span>'
    : '<b>Tablero «Proyectos · Dirección Tecnológica» creado y conectado (<a href="https://global-ceo-net-team.monday.com/boards/18444878678" target="_blank" rel="noopener" style="color:var(--gold);text-decoration:underline">Abrir en Monday ↗</a>)</b><span>Creado en Marketing 3.0 con 4 grupos (En curso · Bloqueados / Requieren aprobación · Próximos / Planificados · Completados) y 8 columnas ejecutivas. 0 proyectos cargados aún.</span>';
  $$('[data-pdir-card]').forEach(c => c.classList.toggle('dim', PF.dir!=='todas' && c.dataset.pdirCard!==PF.dir));
  const q = PF.q.toLowerCase();
  const list = list0.filter(p => (PF.est==='todos' || pGroup(p)===PF.est) && (!q || (p.nombre+' '+p.responsable+' '+(p.nota||'')).toLowerCase().includes(q)));
  $$('[data-ptable-count]').forEach(e => e.textContent = list.length + ' de ' + list0.length + ' ítems');
  $('#p-tbody').innerHTML = list.length ? list.map(p => '<tr><td>'+esc(p.nombre)+'</td><td><span class="dir-tag">'+esc(p.dir==='marketing'?'Dir. Marketing':'Dir. Tecnológica')+'</span></td><td class="muted">'+esc(p.fuente)+'</td><td><span class="status-pill small '+(EST_CLASS[p.estado]||'')+'">'+esc(p.estado)+'</span></td><td>'+esc(p.prioridad||'—')+'</td><td>'+esc(p.responsable)+'</td><td>'+(p.fecha? labelD(p.fecha) : '—')+'</td><td>'+(p.aprobacion?'<span class="status-pill small st-pendiente">Requiere aprobación</span>':'—')+'</td><td class="nota">'+esc(p.nota||'—')+'</td></tr>').join('')
    : '<tr><td colspan="9" class="muted">'+(PF.dir==='tecnologica' ? 'Dirección Tecnológica: 0 proyectos cargados aún.' : 'No hay ítems con estos filtros.')+'</td></tr>';
}
function initProyFilters(){
  $$('[data-pdir]').forEach(b => b.addEventListener('click', () => { PF.dir=b.dataset.pdir; renderProyectos(); }));
  $$('[data-pest]').forEach(b => b.addEventListener('click', () => { PF.est=b.dataset.pest; renderProyectos(); }));
  const s=$('[data-psearch]'); if(s) s.addEventListener('input', () => { PF.q=s.value.trim(); renderProyectos(); });
}

/* --- Desplegable lateral: aprobaciones de Proyectos --- */
let PROY_DRAWER_ONLY = false;
function renderDrawerProy(){
  $$('[data-pending-badge]').forEach(b => { const n = pendingCount() + proyPending(); b.textContent = n; b.classList.toggle('zero', n===0); });
  $$('[data-pending-text]').forEach(b => { const n = pendingCount() + proyPending(); b.textContent = n===1 ? '1 pendiente' : n+' pendientes'; });
  $$('.drawer-list').forEach(list => {
    let sec = list.querySelector('.proy-sec');
    if(!sec){ sec = document.createElement('div'); sec.className = 'proy-sec'; }
    const pend = PROY.filter(p => p.aprobacion && !PDEC[p.id]);
    const done = PROY.filter(p => p.aprobacion && PDEC[p.id]);
    sec.innerHTML = '<div class="drawer-sub proy-sub"><span>Proyectos · Dirección · requieren aprobación ('+pend.length+')</span><button class="link-btn" data-proy-toggle>'+(PROY_DRAWER_ONLY?'Solo pendientes':'Mostrar todos')+'</button></div>'
      + (pend.length ? pend.slice(0, PROY_DRAWER_ONLY ? pend.length : 8).map(p => proyDrawerCard(p)).join('') : '<div class="empty-state">No quedan aprobaciones de proyectos pendientes.</div>')
      + (!PROY_DRAWER_ONLY && pend.length>8 ? '<button class="link-btn" data-proy-more>Ver los '+pend.length+' →</button>' : '')
      + (done.length ? '<div class="drawer-sub">Proyectos ya decididos</div>' + done.map(p => proyDrawerCard(p, true)).join('') : '');
    list.appendChild(sec);
    $$('[data-proy-more],[data-proy-toggle]', sec).forEach(b => b.addEventListener('click', () => { PROY_DRAWER_ONLY = !PROY_DRAWER_ONLY; renderDrawer(); }));
    $$('[data-papprove]', sec).forEach(b => b.addEventListener('click', () => decideProy(b.dataset.papprove, 'aprobada')));
    $$('[data-preject]', sec).forEach(b => b.addEventListener('click', () => decideProy(b.dataset.preject, 'descartada')));
    $$('[data-preset]', sec).forEach(b => b.addEventListener('click', () => { delete PDEC[b.dataset.preset]; savePDec(); renderAll(); }));
  });
}
function proyDrawerCard(p, done=false){
  const d = PDEC[p.id];
  return '<article class="dcard proy-dcard '+(done?'done':'')+'"><div class="dcard-top"><span class="tag">'+esc(p.dir==='marketing'?'Dir. Marketing':'Dir. Tecnológica')+'</span><span class="dcard-sede">'+esc(p.estado)+'</span></div>'
    + '<h4>'+esc(p.nombre)+'</h4><p>'+esc(p.fuente)+(p.fecha?' · fecha '+labelD(p.fecha):'')+'</p>'
    + (done ? '<div class="dcard-status '+(d.estado==='aprobada'?'st-aprobada':'st-descartada')+'">'+(d.estado==='aprobada'?'Aprobada':'Descartada')+' · '+esc(d.por)+'</div><button class="btn ghost small" data-preset="'+p.id+'">Volver a pendiente</button>'
      : '<div class="dcard-actions"><button class="btn ok" data-papprove="'+p.id+'">✓ Aprobar</button><button class="btn no" data-preject="'+p.id+'">✕ Descartar</button></div>')
    + '</article>';
}
function decideProy(id, estado){
  PDEC[id] = { estado, por: drawerDirector, t: limaStamp() }; savePDec(); renderAll();
  const t = $('#toast'); const p = PROY.find(x => x.id===id);
  if(t && p){ t.textContent = p.nombre.slice(0,80) + ' · ' + (estado==='aprobada'?'Aprobada':'Descartada') + ' (solo en este navegador)'; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'), 2600); }
}

/* envolver renderDrawer para que las aprobaciones de proyectos no se borren */
const _renderDrawerBase = renderDrawer;
renderDrawer = function(){ _renderDrawerBase(); renderDrawerProy(); };

function renderDashboard(c, p){
  renderKPIs(c, p);
  renderFunnels(c);
  trendHero(c);
  renderMeta();
  renderPulso();
  renderSalud();
  renderProyectos();
  renderDrawerProy();
}
function corteLargo(iso){
  if(!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  return Number(iso.slice(8, 10)) + '-' + MONTHS[Number(iso.slice(5, 7)) - 1] + '-' + iso.slice(0, 4);
}
function applyCorteCopy(){
  const label = corteLargo(CORTE);
  if(!label) return;
  const foot = document.querySelector('.foot');
  if(foot) foot.textContent = 'Datos de Pazos, Monday Marketing 3.0 y Meta Ads de ambas cuentas. Corte ' + label + ', hora de Lima.';
  const metaSub = document.querySelector('#meta-ads .sub');
  if(metaSub) metaSub.textContent = 'Fuente: herramienta API Meta propia · Corte ' + label + ', hora de Lima · PEN y USD nunca se suman';
}
window.__gcnBootCore = () => {
  initTheme(); loadDec(); loadPDec(); initFilters(); initDrawer(); initOptFilters(); initMetaTable(); initTrendToggles(); initProyFilters(); tickClock();
  syncFilterUI(); renderAll(); initViews(); applyCorteCopy();
};


/* ==================== V3 OVERRIDES & NEW MODULES ==================== */


(function initV3(){
  if (Array.isArray(window.GCN_V3.cases)) {
    CASES.length = 0;
    window.GCN_V3.cases.forEach(c => CASES.push(c));
  }
  const V3_LS_KEY = 'gcn_decisiones_gerencia_v3';
  const PICKED_OPT = {};
  CASES.forEach(c => {
    const rec = (c.opciones || []).find(o => o.rec) || (c.opciones || [])[0];
    PICKED_OPT[c.id] = rec ? rec.l : 'A';
  });

  loadDec = function(){
    let saved=null; try{ saved = JSON.parse(localStorage.getItem(V3_LS_KEY)||'null'); }catch(e){}
    DEC = {};
    CASES.forEach(c => { DEC[c.id] = (saved && saved[c.id]) ? saved[c.id] : { estado:'pendiente', historial:[] }; });
  };
  saveDec = function(){ try{ localStorage.setItem(V3_LS_KEY, JSON.stringify(DEC)); }catch(e){} };

  showView = function(v){
    if(v==='optimizaciones') v='decisiones';
    $$('[data-view]').forEach(s => s.classList.toggle('active', s.dataset.view===v));
    $$('[data-view-btn]').forEach(b => b.classList.toggle('active', b.dataset.viewBtn===v));
    document.body.dataset.currentView = v;
    try{ history.replaceState(null,'', '#'+v); }catch(e){}
    window.scrollTo({top:0, behavior:'smooth'});
    if(v==='decisiones') renderOptimizaciones();
    if(v==='proyectos') renderProyectosV3();
    if(v==='equipo') renderEquipoYBots();
  };

  initViews = function(){
    $$('[data-view-btn]').forEach(b => b.addEventListener('click', () => showView(b.dataset.viewBtn)));
    const h = (location.hash||'').replace('#','');
    showView(['decisiones','proyectos','equipo'].includes(h) ? h : 'dashboard');
  };

  function resolveDecisionText(root, id){
    const customIn = root.querySelector('[data-custom-opt="'+id+'"]');
    const customTxt = customIn ? customIn.value.trim() : '';
    if(customTxt) return 'Opción personalizada: ' + customTxt;
    const c = CASES.find(x => x.id===id);
    const l = PICKED_OPT[id] || 'A';
    const opt = c && (c.opciones||[]).find(o => o.l===l);
    return opt ? ('Opción ' + opt.l + ': ' + opt.t) : ('Opción ' + l);
  }

  drawerCard = function(c, done=false){
    const st = DEC[c.id];
    const picked = PICKED_OPT[c.id] || 'A';
    const optsHtml = (c.opciones||[]).map(o =>
      '<button type="button" class="dopt-btn '+(picked===o.l?'picked':'')+'" data-pick-case="'+c.id+'" data-pick-l="'+o.l+'"><span class="dopt-l">'+o.l+'</span><span>'+esc(o.t)+'</span></button>'
    ).join('');
    return '<article class="dcard '+(done?'done':'')+'" data-case="'+c.id+'">'
      + '<div class="dcard-top"><span class="tag '+c.tagClass+'">'+esc(c.tipo)+'</span><span class="dcard-sede">'+esc(c.sede)+'</span></div>'
      + '<h4>'+esc(c.titulo)+'</h4><p>'+esc(c.resumen)+'</p>'
      + '<div class="dcard-metric"><span>'+esc(c.metricaCorta)+'</span></div>'
      + (done
        ? '<div class="dcard-status st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+(st.director?' · '+esc(st.director):'')+(st.nota?' · '+esc(st.nota):'')+'</div><button class="btn ghost small" data-reset="'+c.id+'">Volver a pendiente</button>'
        : '<div class="dcard-opts">'+optsHtml+'</div>'
          + '<div class="dcard-custom"><label for="dc-'+c.id+'">Otra decisión (opción libre distinta)</label><input id="dc-'+c.id+'" type="text" data-custom-opt="'+c.id+'" placeholder="Escribe aquí otra opción personalizada…"></div>'
          + '<div class="dcard-actions"><button class="btn ok" data-approve="'+c.id+'">✓ Aprobar</button><button class="btn no" data-reject="'+c.id+'">✕ Descartar</button></div>')
      + '</article>';
  };

  bindDecisionButtons = function(root, getDirector){
    $$('[data-pick-case]', root).forEach(el => el.addEventListener('click', () => {
      const id = el.dataset.pickCase, l = el.dataset.pickL;
      PICKED_OPT[id] = l;
      $$('[data-pick-case="'+id+'"]', root).forEach(x => {
        x.classList.toggle('picked', x.dataset.pickL===l);
        const dot = x.querySelector('.pick-dot'); if(dot) dot.textContent = x.dataset.pickL===l ? '✓' : '';
      });
    }));
    $$('[data-approve]', root).forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.approve;
      const txt = resolveDecisionText(root, id);
      decide(id, 'aprobar', typeof getDirector==='function'?getDirector(id):getDirector, txt);
    }));
    $$('[data-reject]', root).forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.reject;
      const customIn = root.querySelector('[data-custom-opt="'+id+'"]');
      const txt = customIn && customIn.value.trim() ? ('Descartada · ' + customIn.value.trim()) : 'Descartada por Dirección';
      decide(id, 'descartar', typeof getDirector==='function'?getDirector(id):getDirector, txt);
    }));
    $$('[data-reset]', root).forEach(b => b.addEventListener('click', () => decide(b.dataset.reset,'reabrir', null, '')));
    $$('[data-exec]', root).forEach(b => b.addEventListener('click', () => decide(b.dataset.exec,'ejecutar', DEC[b.dataset.exec].director, DEC[b.dataset.exec].nota)));
  };

  renderDrawer = function(){
    const n = pendingCount();
    $$('[data-pending-badge]').forEach(b => { b.textContent = n; b.classList.toggle('zero', n===0); });
    $$('[data-pending-text]').forEach(b => b.textContent = n===1 ? '1 pendiente' : n+' pendientes');
    $$('.drawer-list').forEach(list => {
      const pend = CASES.filter(c => DEC[c.id].estado==='pendiente');
      const done = CASES.filter(c => DEC[c.id].estado!=='pendiente');
      list.innerHTML = (pend.length ? pend.map(c => drawerCard(c)).join('') : '<div class="empty-state">No quedan decisiones pendientes.<br><button class="link-btn" data-goto-opt>Ver Tablero de Decisiones →</button></div>')
        + (done.length ? '<div class="drawer-sub">Ya decididas</div>' + done.map(c => drawerCard(c, true)).join('') : '');
      $$('[data-goto-opt]', list).forEach(b => b.addEventListener('click', () => { showView('decisiones'); closeDrawer(); }));
      bindDecisionButtons(list, () => drawerDirector);
    });
    $$('.drawer-directors').forEach(g => {
      g.innerHTML = DIRECTORS.map(d => '<button class="dir-pill '+(d===drawerDirector?'active':'')+'" data-dir="'+esc(d)+'">'+esc(d.split(' ')[0])+'<small>'+esc(d.split(' ').slice(1).join(' '))+'</small></button>').join('');
      $$('.dir-pill', g).forEach(b => b.addEventListener('click', () => { drawerDirector = b.dataset.dir; renderDrawer(); }));
    });
  };

  OF.cat = 'todas';
  initOptFilters = function(){
    $$('[data-opt-estado]').forEach(b => b.addEventListener('click', () => { OF.estado=b.dataset.optEstado; $$('[data-opt-estado]').forEach(x=>x.classList.toggle('active', x===b)); renderOptimizaciones(); }));
    $$('[data-opt-cat]').forEach(b => b.addEventListener('click', () => { OF.cat=b.dataset.optCat; $$('[data-opt-cat]').forEach(x=>x.classList.toggle('active', x===b)); renderOptimizaciones(); }));
    const s=$('#opt-sede'); if(s) s.addEventListener('change', () => { OF.sede=s.value; renderOptimizaciones(); });
    const d=$('#opt-dir'); if(d) d.addEventListener('change', () => { OF.director=d.value; renderOptimizaciones(); });
  };

  optCard = function(c){
    const st = DEC[c.id];
    const picked = PICKED_OPT[c.id] || 'A';
    const metrics = c.metricas.map(m => '<div class="cmp-row"><span class="cmp-k">'+esc(m.k)+'</span><span class="cmp-now">'+esc(m.actual)+'</span><span class="cmp-arrow">→</span><span class="cmp-goal">'+esc(m.objetivo)+'</span></div>').join('');
    const opts = c.opciones.map(o => '<div class="opt selectable '+(o.rec?'rec':'')+' '+(picked===o.l?'picked':'')+'" data-pick-case="'+c.id+'" data-pick-l="'+o.l+'"><div class="opt-h"><span class="opt-letter">'+o.l+'</span>'+esc(o.t)+(o.rec?'<span class="rec-tag">Recomendada</span>':'')+'<span class="pick-dot">'+(picked===o.l?'✓':'')+'</span></div><p>'+esc(o.d)+'</p></div>').join('');
    const decided = st.estado!=='pendiente';
    const last = st.historial.length ? st.historial[st.historial.length-1] : null;
    return '<article class="ocard st-'+st.estado+'" data-case="'+c.id+'">'
      + '<header class="ocard-h"><div><div class="ocard-tags"><span class="tag '+c.tagClass+'">'+esc(c.tipo)+'</span><span class="tag ghost">'+esc(c.sede)+'</span><span class="tag ghost">'+esc(c.origen)+'</span></div><h3>'+esc(c.titulo)+'</h3></div>'
      + '<div class="status-pill st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+'</div></header>'
      + '<div class="ocard-grid"><section><h5>Diagnóstico</h5><p>'+esc(c.diagnostico)+'</p><h5>Método</h5><p>'+esc(c.metodo)+'</p></section>'
      + '<section><h5>Métricas actuales → objetivo</h5><div class="cmp"><div class="cmp-row head"><span class="cmp-k">Indicador</span><span class="cmp-now">Actual</span><span></span><span class="cmp-goal">Objetivo</span></div>'+metrics+'</div><h5>Proyección de impacto</h5><p>'+esc(c.proyeccion)+'</p></section></div>'
      + '<h5>Opciones propuestas (haz clic para elegir A, B o C)</h5><div class="opt-choice-list">'+opts+'</div>'
      + (!decided ? '<div class="custom-opt-box"><div class="custom-opt-lbl"><span>✎ Otra decisión (escribe una opción distinta a las propuestas)</span><span>Si escribes aquí, se aprobará tu instrucción personalizada</span></div><input type="text" class="custom-opt-in" data-custom-opt="'+c.id+'" placeholder="Ej.: Pausar solo 2 campañas hoy, delegar guion a Copy y revisar el lunes a las 9:00 a. m.…"></div>' : '')
      + '<div class="trigger"><span class="trigger-k">Al aprobarse dispara</span><span>'+esc(c.dispara)+'</span></div>'
      + '<footer class="ocard-f"><div class="approver">Aprueba: <b>'+esc(c.aprueba)+'</b></div>'
      + (decided
        ? '<div class="decided-info st-'+st.estado+'">'+ESTADO_LABEL[st.estado]+(st.director?' por '+esc(st.director):'')+(last?' · '+esc(last.t)+' (Lima)':'')+(st.nota?' · «'+esc(st.nota)+'»':'')+'</div>'
          + (st.estado==='aprobada' ? '<button class="btn ghost small" data-exec="'+c.id+'">Marcar en ejecución</button>':'')
          + '<button class="btn ghost small" data-reset="'+c.id+'">Volver a pendiente</button>'
        : '<div class="decide-row"><select class="sel" data-dir-select="'+c.id+'" aria-label="Director que decide">'+DIRECTORS.map(d=>'<option '+(d===c.apruebaSugerido?'selected':'')+'>'+esc(d)+'</option>').join('')+'</select>'
          + '<button class="btn ok" data-approve="'+c.id+'">✓ Aprobar decisión</button><button class="btn no" data-reject="'+c.id+'">✕ Descartar</button></div>')
      + '</footer></article>';
  };

  renderOptimizaciones = function(){
    const root = $('#opt-board'); if(!root) return;
    const counts = { pendiente:0, aprobada:0, ejecucion:0, descartada:0 };
    CASES.forEach(c => counts[DEC[c.id].estado]++);
    $$('[data-opt-count]').forEach(e => { const k=e.dataset.optCount; e.textContent = k==='todos' ? CASES.length : counts[k]; });
    const list = CASES.filter(c =>
      (OF.estado==='todos' || DEC[c.id].estado===OF.estado) &&
      (OF.cat==='todas' || c.categoria===OF.cat) &&
      (OF.sede==='todas' || c.sedeKey===OF.sede || c.sedeKey==='ambas') &&
      (OF.director==='todos' || (DEC[c.id].director||c.apruebaSugerido)===OF.director)
    );
    root.innerHTML = list.length ? list.map(optCard).join('') : '<div class="empty-state big">No hay decisiones con estos filtros.</div>';
    bindDecisionButtons(root, id => { const s = root.querySelector('[data-dir-select="'+id+'"]'); return s ? s.value : DIRECTORS[0]; });
    renderHistory();
  };

  const PF3 = { dir:'todas', est:'todos', q:'' };

  function projCardHtml(p){
    const cls = p.estado==='Completado' ? 'done' : p.estado==='Planificado' ? 'plan' : '';
    const stCls = p.estado==='Completado' ? 'green' : p.estado==='En curso' ? 'gold' : 'blue';
    return '<div class="proj-item">'
      + '<div class="proj-top"><div class="proj-name">'+esc(p.nombre)+'</div>'
      + '<div class="proj-badges"><span class="tag '+stCls+'">'+esc(p.estado)+'</span><span class="tag ghost">'+esc(p.area)+'</span>'+(p.aprobacion?'<span class="pill-aprob">Aprobación Dirección</span>':'')+'</div></div>'
      + '<div class="proj-meta"><span>Responsable: <b>'+esc(p.responsable)+'</b></span><span>Objetivo: <b>'+esc(p.fecha)+'</b></span><span>Prioridad: '+esc(p.prioridad)+'</span></div>'
      + '<div class="prog-row"><div class="prog-bar"><div class="prog-fill '+cls+'" style="width:'+p.avance+'%"></div></div><span class="prog-pct">'+p.avance+'%</span></div>'
      + '<div class="proj-note">'+esc(p.nota)+'</div>'
      + '</div>';
  }

  function renderProyectosV3(){
    const kEl = $('#p-kpis'), tEl = $('#p-tracks'); if(!kEl || !tEl) return;
    const match = p => {
      if(PF3.dir!=='todas' && p.dir!==PF3.dir) return false;
      if(PF3.est==='aprob' && !p.aprobacion) return false;
      if(PF3.est!=='todos' && PF3.est!=='aprob' && p.estado!==PF3.est) return false;
      if(PF3.q && !(p.nombre+' '+p.responsable+' '+p.area+' '+p.nota).toLowerCase().includes(PF3.q)) return false;
      return true;
    };
    const tech = window.GCN_V3.techBoard.items.filter(match);
    const mkt = window.GCN_V3.mktBoard.items.filter(match);
    const vis = [...tech, ...mkt];
    const avg = vis.length ? Math.round(vis.reduce((a,x)=>a+x.avance,0)/vis.length) : 0;
    const enCurso = vis.filter(x=>x.estado==='En curso').length;
    const plan = vis.filter(x=>x.estado==='Planificado').length;
    const reqAp = vis.filter(x=>x.aprobacion).length;

    kEl.innerHTML = ''
      + '<div class="kpi card"><div class="kpi-k">Total proyectos reales</div><div class="kpi-v">'+vis.length+'</div><div class="kpi-s">15 Dir. Tech + 6 Dir. Marketing</div></div>'
      + '<div class="kpi card"><div class="kpi-k">En curso activos</div><div class="kpi-v gold">'+enCurso+'</div><div class="kpi-s">'+plan+' planificados · 1 completado</div></div>'
      + '<div class="kpi card"><div class="kpi-k">Avance promedio</div><div class="kpi-v green">'+avg+'%</div><div class="kpi-s">Tracks MVP + Plataforma + MKT</div></div>'
      + '<div class="kpi card"><div class="kpi-k">Requieren aprobación Dirección</div><div class="kpi-v amber">'+reqAp+'</div><div class="kpi-s">Eduardo / Diego / Gonzalo</div></div>';

    const fase1 = tech.filter(x=>x.track==='fase1');
    const track1 = tech.filter(x=>x.track==='track1');
    const track2 = tech.filter(x=>x.track==='track2');

    let html = '';
    if(PF3.dir==='todas' || PF3.dir==='tecnologica'){
      html += '<article class="card track-block">'
        + '<div class="card-h"><div><div class="eyebrow">Tablero Monday · ID 18444878678</div><h3>Dirección Tecnológica ('+tech.length+')</h3><div class="sub">Fase 1 Cumplida · Track 1 MVP Grok Bot (Eduardo) · Track 2 Sistema Operativo GCN (Matías)</div></div>'
        + '<div class="pdir-links"><a href="'+window.GCN_V3.techBoard.url+'" target="_blank" rel="noopener">Abrir tablero en Monday ↗</a></div></div>'
        + (fase1.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Fase 1 · Cumplida</h4><span class="tag green">100%</span></div><div class="proj-list">'+fase1.map(projCardHtml).join('')+'</div></div>' : '')
        + (track1.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Track 1 · MVP Grok Bot — Eduardo García</h4><span class="tag gold">'+track1.length+' proyectos</span></div><div class="proj-list">'+track1.map(projCardHtml).join('')+'</div></div>' : '')
        + (track2.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Track 2 · Sistema Operativo GCN — Matías Vergara (Mes 1–6)</h4><span class="tag blue">'+track2.length+' apps</span></div><div class="proj-list">'+track2.map(projCardHtml).join('')+'</div></div>' : '')
        + (!tech.length ? '<div class="empty-state">Sin proyectos con este filtro.</div>' : '')
        + '</article>';
    }
    if(PF3.dir==='todas' || PF3.dir==='marketing'){
      html += '<article class="card track-block">'
        + '<div class="card-h"><div><div class="eyebrow">Tablero Monday · ID 18444879876</div><h3>Dirección de Marketing ('+mkt.length+')</h3><div class="sub">Siempre activo · 6 proyectos estratégicos de Eduardo (0 tareas operativas de tráfico)</div></div>'
        + '<div class="pdir-links"><a href="'+window.GCN_V3.mktBoard.url+'" target="_blank" rel="noopener">Abrir tablero en Monday ↗</a></div></div>'
        + (mkt.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Proyectos Estratégicos — Eduardo García</h4><span class="tag gold">'+mkt.length+' pilares</span></div><div class="proj-list">'+mkt.map(projCardHtml).join('')+'</div></div>' : '<div class="empty-state">Sin proyectos con este filtro.</div>')
        + '</article>';
    }
    tEl.innerHTML = html;
  }

  initProyFilters = function(){
    $$('[data-pdir]').forEach(b => b.addEventListener('click', () => { PF3.dir=b.dataset.pdir; $$('[data-pdir]').forEach(x=>x.classList.toggle('active',x===b)); renderProyectosV3(); }));
    $$('[data-pest]').forEach(b => b.addEventListener('click', () => { PF3.est=b.dataset.pest; $$('[data-pest]').forEach(x=>x.classList.toggle('active',x===b)); renderProyectosV3(); }));
    const ps = $('[data-psearch]'); if(ps) ps.addEventListener('input', () => { PF3.q=ps.value.trim().toLowerCase(); renderProyectosV3(); });
  };

  let botViewMode = 'office';
  let selectedBotId = window.GCN_V3.bots[0].id;

  function capColor(lvl){
    if(lvl==='Disponible') return '#10B981';
    if(lvl==='Óptimo') return '#38BDF8';
    if(lvl==='Cargado') return '#F59E0B';
    return '#EF4444';
  }

  function renderEquipoYBots(){
    const hg = $('#human-team-grid');
    if(hg){
      hg.innerHTML = window.GCN_V3.humanTeam.map(h =>
        '<article class="card hcard">'
        + '<div class="hcard-head">'
        +   '<div class="h-photo" style="background:linear-gradient(135deg,'+h.color+','+h.color+'99)" title="Espacio listo para foto de perfil">'+esc(h.iniciales)+'<span class="h-photo-slot" title="Slot foto">📷</span></div>'
        +   '<div class="hcard-info"><h4>'+esc(h.nombre)+'</h4><div class="h-role">'+esc(h.rol)+' · '+esc(h.area)+'</div></div>'
        +   '<span class="cap-pill cap-'+esc(h.nivel)+'">'+esc(h.nivel)+'</span>'
        + '</div>'
        + '<div class="h-stats">'
        +   '<div class="h-stat"><b>'+h.activas_tablero+'</b><span>Activas tablero</span></div>'
        +   '<div class="h-stat"><b>'+h.semana+'</b><span>Esta semana</span></div>'
        +   '<div class="h-stat"><b style="color:'+(h.atrasadas_cambios>0?'#F59E0B':'#10B981')+'">'+h.atrasadas_cambios+'</b><span>Atrasos / cambios</span></div>'
        + '</div>'
        + '<div><div class="cap-meter-top"><span>Capacidad semanal</span><b>'+h.capacidad_pct+'%</b></div>'
        + '<div class="cap-meter-bar"><div class="cap-meter-fill" style="width:'+h.capacidad_pct+'%;background:'+capColor(h.nivel)+'"></div></div></div>'
        + '<div class="h-note"><b>Monday:</b> '+esc(h.fuente)+'<br>'+esc(h.nota)+'</div>'
        + '</article>'
      ).join('');
    }
    renderBotsSection();
  }

  function renderBotsSection(){
    const box = $('#bots-office-container'); if(!box) return;
    const bots = window.GCN_V3.bots;
    const zones = [
      {id:'direccion', label:'Zona 1 · Dirección & Atención', cls:'z-dir'},
      {id:'produccion', label:'Zona 2 · Producción Creativa', cls:'z-prod'},
      {id:'trafico', label:'Zona 3 · Tráfico & Pauta', cls:'z-trafico'},
      {id:'inteligencia', label:'Zona 4 · Portales, Community & Inteligencia', cls:'z-intel'},
    ];
    if(botViewMode === 'office'){
      const sel = bots.find(b => b.id===selectedBotId) || bots[0];
      const floorHtml = zones.map(z => {
        const zb = bots.filter(b => b.zone===z.id);
        return '<div class="zone-room '+z.cls+'">'
          + '<div class="zone-h"><span class="zone-title">'+esc(z.label)+'</span><span class="zone-cnt">'+zb.length+' estaciones</span></div>'
          + '<div class="desks">'
          + zb.map(b => {
              const dotCls = 'st-' + b.status.replace(/\s+/g,'-');
              return '<button type="button" class="desk '+(b.id===sel.id?'selected':'')+'" data-bot-id="'+b.id+'">'
                + '<div class="desk-av-wrap"><img class="desk-av" src="'+b.avatar+'" alt="'+esc(b.name)+'"><span class="desk-dot '+dotCls+'" title="'+esc(b.status)+'"></span></div>'
                + '<div class="desk-name">'+esc(b.name)+'</div>'
                + '<div class="desk-act">'+esc(b.activity)+'</div>'
                + '</button>';
            }).join('')
          + '</div></div>';
      }).join('');

      const detailHtml = '<aside class="card bot-detail" id="bot-detail-panel">'
        + '<div class="eyebrow">Estación seleccionada</div>'
        + '<div class="bd-head"><img class="bd-av" src="'+sel.avatar+'" alt="'+esc(sel.name)+'"><div><h3 style="margin:0">'+esc(sel.name)+'</h3><div class="sub">'+esc(sel.status)+' · '+(zones.find(z=>z.id===sel.zone)||{}).label+'</div></div></div>'
        + '<div class="bd-row"><span>Cargo y alcance</span>'+esc(sel.rol)+'</div>'
        + '<div class="bd-row"><span>Actividad actual</span>'+esc(sel.activity)+'</div>'
        + '<div class="bd-row"><span>Activación / Rutina</span>'+esc(sel.routine)+'</div>'
        + '<div class="bd-row"><span>Conectores autorizados</span>'+esc(sel.connectors)+'</div>'
        + '</aside>';

      box.innerHTML = '<div class="office-shell"><div class="office-floor">'+floorHtml+'</div>'+detailHtml+'</div>';
      $$('[data-bot-id]', box).forEach(btn => btn.addEventListener('click', () => {
        selectedBotId = btn.dataset.botId;
        renderBotsSection();
      }));
    } else {
      box.innerHTML = '<div class="card bot-table-wrap"><table class="bot-tbl"><thead><tr><th>Bot</th><th>Zona</th><th>Estado</th><th>Cargo / Alcance</th><th>Actividad actual</th><th>Activación</th></tr></thead><tbody>'
        + bots.map(b => '<tr><td><img class="bot-tbl-av" src="'+b.avatar+'" alt=""><b>'+esc(b.name)+'</b></td><td>'+esc((zones.find(z=>z.id===b.zone)||{}).label||b.zone)+'</td><td><span class="tag '+(b.status==='Alerta'?'red':b.status==='Activo'?'gold':'green')+'">'+esc(b.status)+'</span></td><td>'+esc(b.rol)+'</td><td>'+esc(b.activity)+'</td><td>'+esc(b.routine)+'</td></tr>').join('')
        + '</tbody></table></div>';
    }
  }

  $$('[data-bot-view]').forEach(b => b.addEventListener('click', () => {
    botViewMode = b.dataset.botView;
    $$('[data-bot-view]').forEach(x => x.classList.toggle('active', x===b));
    renderBotsSection();
  }));

  const _origRenderDashboard = renderDashboard;
  renderDashboard = function(c, p){
    _origRenderDashboard(c, p);
    renderProyectosV3();
    renderEquipoYBots();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { loadDec(); initOptFilters(); initProyFilters(); renderAll(); });
  } else {
    loadDec(); initOptFilters(); initProyFilters(); renderAll();
  }
})();


;



(function(){
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

  /* === 1. EXTEND VIEW ROUTER FOR 5 TABS === */
  const origShowView = window.showView || null;
  function showViewV4(v){
    if(v==='optimizaciones') v='decisiones';
    $$('[data-view]').forEach(s => s.classList.toggle('active', s.dataset.view===v));
    $$('[data-view-btn]').forEach(b => b.classList.toggle('active', b.dataset.viewBtn===v));
    document.body.dataset.currentView = v;
    try{ history.replaceState(null,'', '#'+v); }catch(e){}
    window.scrollTo({top:0, behavior:'smooth'});
    if(v==='decisiones' && typeof renderOptimizaciones==='function') renderOptimizaciones();
    if(v==='pipeline') renderPipelineV4();
    if(v==='proyectos') renderProyectosV4();
    if(v==='equipo' && typeof renderEquipoYBots==='function') renderEquipoYBots();
  }

  // Rebind tab buttons cleanly (clone to avoid duplicate listeners)
  $$('[data-view-btn]').forEach(btn => {
    const nb = btn.cloneNode(true);
    btn.parentNode.replaceChild(nb, btn);
    nb.addEventListener('click', () => showViewV4(nb.dataset.viewBtn));
  });

  /* === 2. PIPELINE · PROPIEDADES (ULTRA MINIMALISTA) === */
  const PIPE_DATA = window.GCN_V4.pipeline || [];
  const PIPE_F = { q: '', chip: 'todas', agent: 'todos', expandedId: null };

  // Populate agent dropdown
  const agentSel = $('#pipe-agent');
  if(agentSel){
    const agents = Array.from(new Set(PIPE_DATA.map(r => r.agente).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'es'));
    agents.forEach(a => {
      const opt = document.createElement('option');
      opt.value = a;
      opt.textContent = a;
      agentSel.appendChild(opt);
    });
    agentSel.addEventListener('change', () => { PIPE_F.agent = agentSel.value; renderPipelineV4(); });
  }

  const pipeSearch = $('#pipe-search');
  if(pipeSearch){
    pipeSearch.addEventListener('input', () => { PIPE_F.q = pipeSearch.value.trim().toLowerCase(); renderPipelineV4(); });
  }

  $$('[data-pchip]').forEach(btn => {
    btn.addEventListener('click', () => {
      PIPE_F.chip = btn.dataset.pchip;
      syncPipeFilterUI();
      renderPipelineV4();
    });
  });

  function syncPipeFilterUI(){
    $$('[data-pchip]').forEach(b => b.classList.toggle('active', b.dataset.pchip === PIPE_F.chip));
    $$('[data-pkpi]').forEach(k => k.classList.toggle('active', k.dataset.pkpi === PIPE_F.chip));
  }

  function matchChip(r, chip){
    if(chip==='todas') return true;
    if(chip==='urgentes') return r.urgente || r.dias_atraso > 0;
    if(chip==='atraso') return r.dias_atraso > 0;
    if(chip==='produccion') return r.etapas.video.status !== 'ok' || r.etapas.creativos.status !== 'ok';
    if(chip==='portales') return r.etapas.portales.count === 0;
    if(chip==='sin_pauta') return r.etapas.meta.status === 'unmounted' || r.etapas.meta.status === 'zero_leads';
    if(chip==='activas') return r.etapas.meta.status === 'active';
    if(chip==='falta_voucher') return r.voucher && r.voucher.st === 'falta';
    if(chip==='espera_aprob') return r.aprob_ads && r.aprob_ads.st === 'espera';
    return true;
  }

  function stageIcon(status, title){
    let cls = 'pend', ch = '—';
    if(status==='ok' || status==='active'){ cls='ok'; ch='✓'; }
    else if(status==='progress' || status==='scheduled' || status==='standby' || status==='warn'){ cls='prog'; ch='•'; }
    else if(status==='changes' || status==='zero_leads'){ cls='err'; ch='!'; }
    return '<span class="st-ico '+cls+'" title="'+esc(title)+'">'+ch+'</span>';
  }

  function portalDots(pt){
    const mk = (on, code, full) => '<span class="pt-d '+(on?'on':'off')+'" title="'+full+': '+(on?'Publicado':'Falta')+'">'+code+'</span>';
    return '<div class="pt-dots" data-portales="up">'
      + mk(pt.urb,'U','Urbania')
      + mk(pt.prp,'P','Proppit')
      + '</div>';
  }
  function portalLabelUP(pt){
    const p=[]; if(pt.urb) p.push('Urbania'); if(pt.prp) p.push('Proppit');
    return p.length ? p.join(', ') : 'Sin publicar en Urbania / Proppit';
  }

  function chkIcon(o, name){
    o = o || { st:'na', tip:'Sin dato' };
    const map = { ok:['ok','✓'], falta:['prog','•'], espera:['prog','•'], na:['pend','—'] };
    const m = map[o.st] || map.na;
    return '<span class="st-ico chk-ico '+m[0]+'" data-st="'+esc(o.st)+'" title="'+esc(name+': '+o.tip)+'">'+m[1]+'</span>';
  }
  function focoExtra(r){
    let h='';
    if(r.voucher && r.voucher.st==='falta') h += '<span class="foco-flag" title="'+esc(r.voucher.tip)+'">Falta voucher</span>';
    if(r.aprob_ads && r.aprob_ads.st==='espera') h += '<span class="foco-flag" title="'+esc(r.aprob_ads.tip)+'">Esperando aprob. ads</span>';
    return h;
  }

  function focoClass(r){
    if(r.urgente || r.etapas.meta.status==='zero_leads') return 'urg';
    if(r.etapas.meta.status==='active' && r.etapas.portales.count > 0) return 'ok';
    if(r.dias_atraso > 0 || r.etapas.video.status==='changes' || r.etapas.creativos.status==='changes') return 'warn';
    return '';
  }

  function renderPipeKpis(){
    const el = $('#pipe-kpis');
    if(!el) return;
    const cUrg = PIPE_DATA.filter(r => r.urgente || r.dias_atraso > 0).length;
    const cProd = PIPE_DATA.filter(r => r.etapas.video.status !== 'ok' || r.etapas.creativos.status !== 'ok').length;
    const cPort = PIPE_DATA.filter(r => r.etapas.portales.count === 0).length;
    const cNoAds = PIPE_DATA.filter(r => r.etapas.meta.status === 'unmounted' || r.etapas.meta.status === 'zero_leads').length;
    const cards = [
      { k:'urgentes', lbl:'Urgentes / Con atraso', val:cUrg, cls:'red', sub:'Prioridad de foco hoy' },
      { k:'produccion', lbl:'Falta video o piezas', val:cProd, cls:'amber', sub:'Audiovisual o Diseño en curso' },
      { k:'portales', lbl:'Falta publicar en portales', val:cPort, cls:'blue', sub:'Sin Urbania / Proppit' },
      { k:'sin_pauta', lbl:'Sin pauta activa / 0 leads', val:cNoAds, cls:'gold', sub:'Por montar o revisar tráfico' },
    ];
    el.innerHTML = cards.map(c =>
      '<button type="button" class="pipe-kpi '+(PIPE_F.chip===c.k?'active':'')+'" data-pkpi="'+c.k+'">'
      + '<div class="pipe-kpi-top"><span>'+c.lbl+'</span><span>↗</span></div>'
      + '<div class="pipe-kpi-val '+c.cls+'">'+c.val+'</div>'
      + '<div class="pipe-kpi-sub">'+c.sub+'</div>'
      + '</button>'
    ).join('');
    $$('[data-pkpi]', el).forEach(b => {
      b.addEventListener('click', () => {
        PIPE_F.chip = (PIPE_F.chip === b.dataset.pkpi) ? 'todas' : b.dataset.pkpi;
        syncPipeFilterUI();
        renderPipelineV4();
      });
    });
  }

  function renderPipelineV4(){
    renderPipeKpis();
    const tbody = $('#pipe-tbody');
    if(!tbody) return;
    const list = PIPE_DATA.filter(r => {
      if(!matchChip(r, PIPE_F.chip)) return false;
      if(PIPE_F.agent !== 'todos' && r.agente !== PIPE_F.agent) return false;
      if(PIPE_F.q){
        const hay = (r.nombre+' '+r.id_pazos+' '+r.distrito+' '+r.agente+' '+r.foco_corto).toLowerCase();
        if(!hay.includes(PIPE_F.q)) return false;
      }
      return true;
    });

    const cntEl = $('#pipe-count');
    if(cntEl) cntEl.textContent = list.length + ' de ' + PIPE_DATA.length + ' propiedades';

    PIPE_LIST = list;
    const cardsEl = $('#pipe-cards'), tblWrap = tbody.closest('.pipe-table-wrap');
    const isCards = PIPE_F.view === 'tarjetas';
    if(cardsEl) cardsEl.hidden = !isCards;
    if(tblWrap) tblWrap.hidden = isCards;
    if(isCards){ renderCards(list, cardsEl); return; }

    if(!list.length){
      tbody.innerHTML = '<tr><td colspan="10" style="padding:28px;text-align:center;color:var(--muted)">Sin propiedades que coincidan con este filtro.</td></tr>';
      return;
    }

    let html = '';
    list.forEach((r, idx) => {
      const rowKey = r.id_pazos + '_' + idx;
      const isExp = PIPE_F.expandedId === rowKey;
      const tagHtml = r.primary_tag
        ? '<span class="p-tag '+(r.primary_tag==='URGENTE'?'urg':'del')+'">'+esc(r.primary_tag)+'</span>'
        : '';

      html += '<tr class="pipe-row '+(isExp?'expanded':'')+'" data-prow="'+esc(rowKey)+'">'
        + '<td>'
          + '<div class="p-name-line"><span class="p-name" title="'+esc(r.nombre)+'">'+esc(r.nombre)+'</span>'+tagHtml+'</div>'
          + '<div class="p-sub">'+esc(r.distrito)+' · '+esc(r.agente)+' · #'+esc(r.id_pazos)+(r.tipo==='PS'?' · PS':'')+'</div>'
        + '</td>'
        + '<td>'+stageIcon(r.etapas.pazos.status, 'Pazos: '+r.etapas.pazos.label)+'</td>'
        + '<td>'+stageIcon(r.etapas.grabacion.status, 'Grabación: '+r.etapas.grabacion.label)+'</td>'
        + '<td>'+stageIcon(r.etapas.video.status, 'Video: '+r.etapas.video.label)+'</td>'
        + '<td>'+stageIcon(r.etapas.creativos.status, 'Creativos: '+r.etapas.creativos.label)+'</td>'
        + '<td>'+portalDots(r.etapas.portales)+'</td>'
        + '<td>'+stageIcon(r.etapas.meta.status, 'Meta Ads: '+r.etapas.meta.label)+'</td>'
        + '<td>'+chkIcon(r.voucher, 'Voucher')+'</td>'
        + '<td>'+chkIcon(r.aprob_ads, 'Aprob. Ads')+'</td>'
        + '<td><span class="foco-wrap"><span class="foco-txt '+focoClass(r)+'">'+esc(r.foco_corto)+'</span>'+focoExtra(r)+' <span class="foco-chev">▸</span></span></td>'
        + '</tr>';

      if(isExp){
        const m = r.etapas.meta;
        const metaInfo = m.spend > 0
          ? (m.label + (m.cpl ? (' · CPL ' + m.currency + ' ' + m.cpl) : ''))
          : m.label;
        html += '<tr class="pipe-det-row"><td colspan="10">'+fichaHTML(r)+'</td></tr>';
      }
    });

    tbody.innerHTML = html;
    $$('[data-prow]', tbody).forEach(tr => {
      tr.addEventListener('click', () => {
        const k = tr.dataset.prow;
        PIPE_F.expandedId = (PIPE_F.expandedId === k) ? null : k;
        renderPipelineV4();
      });
    });
  }


  /* ===== V6: ficha comercial completa + modo tarjetas ===== */
  const V6 = window.GCN_V6 || {};
  let PIPE_LIST = [];
  const TIPO_INM = { APARTMENT:'Departamento', HOUSE:'Casa', DUPLEX:'Dúplex', LAND:'Terreno', COMMERCIAL_PREMISE:'Local comercial', TRIPLEX:'Tríplex', PENTHOUSE:'Penthouse', COMMERCIAL_BUILDING:'Edificio comercial', OFFICE:'Oficina' };
  const META_ST = { active:'Activa', paused:'Pausada', standby:'En standby', unmounted:'Sin pauta', zero_leads:'Activa · 0 leads' };
  const PHOTO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>';
  function x6(r){ return V6[r.id_pazos] || null; }
  function tipoInm(r){ const e=x6(r); return e && e.tipo_inm ? (TIPO_INM[e.tipo_inm] || e.tipo_inm) : '[pendiente]'; }
  function money6(v, cur){ return (cur==='PEN' ? 'S/ ' : cur==='USD' ? 'US$ ' : (cur?cur+' ':'')) + Number(v).toLocaleString('en-US', {maximumFractionDigits:2}); }
  function dd(v, pend){ return '<dd'+(pend?' class="pend"':'')+'>'+v+'</dd>'; }

  function photoHTML(r, cls){
    const e = x6(r);
    if(e && e.foto){
      return '<div class="'+cls+'"><img src="'+e.foto+'" alt="Foto de '+esc(r.nombre)+' (Pazos)" loading="lazy">'
        + (cls==='ficha-photo' ? '<span class="fp-cap"><span>Foto Pazos'+(e.n_fotos?' · '+e.n_fotos+' fotos':'')+'</span><span>'+esc(r.distrito)+' · '+esc(tipoInm(r))+'</span></span>' : '')
        + '</div>';
    }
    if(cls==='ficha-photo'){
      return '<div class="ficha-photo ph"><div class="fp-ph-in">'+PHOTO_SVG+'<span class="fp-ph-tag">Foto Pazos · [pendiente]</span><span class="fp-ph-sub">'+esc(r.distrito)+' · '+esc(tipoInm(r))+'</span></div></div>';
    }
    return '<div class="'+cls+' ph">'+PHOTO_SVG+'<span style="margin-left:6px">Foto Pazos · [pendiente]</span></div>';
  }

  function fichaHTML(r){
    const e = x6(r);
    const m = r.etapas.meta;
    const cur = m.currency || '';
    // Datos
    let precio;
    if(e && e.precio){ precio = dd(esc(money6(e.precio.v, e.precio.cur)) + (e.precio.op==='RENTAL' ? ' <span class="muted" style="font-weight:500">/ alquiler</span>' : '')); }
    else precio = dd('[pendiente]', true);
    const datos = '<div class="fb fb-datos"><div class="fb-k">Datos clave<small>Pazos</small></div><dl class="kv">'
      + '<dt>ID Pazos</dt>'+dd(r.id_pazos && r.id_pazos!=='—' ? '#'+esc(r.id_pazos) : '[pendiente]', !(r.id_pazos && r.id_pazos!=='—'))
      + '<dt>Distrito</dt>'+dd(esc(r.distrito||'[pendiente]'))
      + '<dt>Dueño</dt>'+dd(esc(r.agente||'[pendiente]')+'<span class="tag-mini">'+esc(r.tipo||'')+'</span>')
      + '<dt>Tipo inmueble</dt>'+dd(esc(tipoInm(r)), !(e && e.tipo_inm))
      + '<dt>Precio</dt>'+precio
      + '<dt>Estado Pazos</dt>'+(e && e.estado_pazos ? dd(esc(e.estado_pazos)) : dd('[pendiente]', true))
      + '<dt>Días en proceso</dt>'+dd(r.dias_proceso+' d'+(r.dias_atraso>0 ? ' <span style="color:var(--amber)">· +'+r.dias_atraso+' d atraso</span>' : ''))
      + '</dl></div>';
    // Ads
    const gasto = (m.spend!=null) ? money6(m.spend, cur) : null;
    const leads = (m.leads!=null) ? String(m.leads) : null;
    const cpl = (m.spend>0 && m.leads>0) ? money6(m.spend/m.leads, cur) : null;
    const ads = '<div class="fb fb-ads"><div class="fb-k">Métricas de Ads<small>Meta · mes</small></div><dl class="kv">'
      + '<dt>Cuenta</dt>'+(cur ? dd(esc(cur)) : dd('[pendiente]', true))
      + '<dt>Estado campaña</dt>'+dd(esc(META_ST[m.status] || m.label || '[pendiente]'))
      + '<dt>Presupuesto / saldo</dt>'+dd('[pendiente]', true)
      + '<dt>Gasto del mes</dt>'+(gasto!=null ? dd(esc(gasto)) : dd('[pendiente]', true))
      + '<dt>Leads (mes)</dt>'+(leads!=null ? dd(esc(leads)) : dd('[pendiente]', true))
      + '<dt>CPL</dt>'+(cpl ? dd(esc(cpl)) : dd(m.spend>0 ? '—' : 'Sin gasto', true))
      + '<dt>Voucher</dt>'+dd(esc((r.voucher||{}).st==='ok' ? 'Pagado' : (r.voucher||{}).st==='falta' ? 'Falta' : 'Aún no aplica'))
      + '<dt>Aprob. Ads</dt>'+dd(esc((r.aprob_ads||{}).st==='ok' ? 'Aprobados' : (r.aprob_ads||{}).st==='espera' ? 'En espera' : 'Aún no aplica'))
      + '</dl></div>';
    // Comercial
    const c = e && e.comercial ? e.comercial : null;
    const cell = (k, lbl) => '<div class="com-cell">' + (c ? '<b>'+c[k]+'</b>' : '<b class="pend">—</b>') + '<span>'+lbl+'</span></div>';
    const com = '<div class="fb fb-com"><div class="fb-k">Data comercial<small>'+(c ? e.leads_venta+' leads de venta' : 'Pazos')+'</small></div>'
      + '<div class="com-grid">'+cell('agendamientos','Agendamientos')+cell('visitas','Visitas')+cell('reservas','Reservas')+cell('cierres','Cierres')+'</div>'
      + '<div class="fb-note">'+(c
          ? 'Fuente: Pazos (corte ' + labelD(CORTE) + ', hora de Lima), histórico de la propiedad. Agendamientos = leads que pasaron por «Solicitaron Visita»; Visitas = «Visitaron», «Visitó y ofertó» o «Visitó y descartó»; Reservas = «Reserva»; Cierres = «Escritura pública (Vendido)».'
          : '— / [pendiente]: sin registro por propiedad en Pazos para este ID.')+'</div></div>';

    const metaInfo = m.spend > 0 ? (m.label + (m.cpl ? (' · CPL ' + m.currency + ' ' + m.cpl) : '')) : m.label;
    const ops = '<div class="pipe-det-box">'
      + '<div class="pipe-det-item"><div class="pipe-det-k">Pazos &amp; Grabación</div><div class="pipe-det-v">'+esc(r.etapas.pazos.label)+'<br><span class="muted">Grabación: '+esc(r.etapas.grabacion.label)+' · Etapa: '+esc(r.etapa_monday)+'</span></div></div>'
      + '<div class="pipe-det-item"><div class="pipe-det-k">Producción (Video &amp; Creativos)</div><div class="pipe-det-v">Video: '+esc(r.etapas.video.label)+'<br>Creativos: '+esc(r.etapas.creativos.label)+'</div></div>'
      + '<div class="pipe-det-item"><div class="pipe-det-k">Portales &amp; Meta Ads</div><div class="pipe-det-v">Portales: '+esc(portalLabelUP(r.etapas.portales))+' '+'<br>Meta: '+esc(metaInfo)+'<br><span class="muted">Voucher: '+esc((r.voucher||{}).tip||'—')+' · Aprob. Ads: '+esc((r.aprob_ads||{}).tip||'—')+'</span></div></div>'
      + '<div class="pipe-det-action"><div><strong>Siguiente acción</strong><div style="margin-top:2px;font-size:13px;color:var(--text)">'+esc(r.siguiente_accion)+'</div></div>'
      + '<span class="muted" style="font-size:11.5px;white-space:nowrap">Proceso: '+r.dias_proceso+' d'+(r.dias_atraso>0?(' · Atraso: +'+r.dias_atraso+' d'):'')+'</span></div>'
      + '</div>';
    return '<div class="ficha" data-ficha="'+esc(r.id_pazos)+'">'
      + '<div class="ficha-top">'+photoHTML(r,'ficha-photo')+datos+ads+com+'</div>'
      + '<div class="ficha-ops-h">Operación · producción y pauta</div>'
      + ops + '</div>';
  }

  function miniChk(html, lbl){ return '<div class="pc-ck">'+html+'<small>'+lbl+'</small></div>'; }
  function renderCards(list, el){
    if(!el) return;
    if(!list.length){ el.innerHTML = '<div class="pc-empty">Sin propiedades que coincidan con este filtro.</div>'; return; }
    el.innerHTML = list.map((r, idx) => {
      const rowKey = r.id_pazos + '_' + idx;
      const badges = (r.primary_tag ? '<span class="p-tag '+(r.primary_tag==='URGENTE'?'urg':'del')+'">'+esc(r.primary_tag)+'</span>' : '')
        + (r.tipo==='PS' ? '<span class="p-tag ps">PS</span>' : '');
      const m = r.etapas.meta;
      const pp = '<span class="pc-pp">'+portalDots(r.etapas.portales).replace('<div class="pt-dots" data-portales="up">','').replace('</div>','')+'</span>';
      return '<article class="pcard" tabindex="0" role="button" data-pcard="'+esc(rowKey)+'" aria-label="Abrir ficha de '+esc(r.nombre)+'">'
        + '<div class="pc-cover-wrap" style="position:relative">'+photoHTML(r,'pc-cover')
          + '<div class="pc-badges">'+badges+'</div>'
          + '<span class="pc-foco '+focoClass(r)+'" title="'+esc(r.foco_corto)+'">'+esc(r.foco_corto)+'</span></div>'
        + '<div class="pc-body"><div class="pc-title" title="'+esc(r.nombre)+'">'+esc(r.nombre)+'</div>'
          + '<div class="pc-sub">'+esc(r.distrito)+' · '+esc(r.agente)+' · #'+esc(r.id_pazos)+'</div></div>'
        + '<div class="pc-checks">'
          + miniChk(stageIcon(r.etapas.pazos.status, 'Pazos: '+r.etapas.pazos.label),'Pazos')
          + miniChk(stageIcon(r.etapas.grabacion.status, 'Grabación: '+r.etapas.grabacion.label),'Grab.')
          + miniChk(stageIcon(r.etapas.video.status, 'Video: '+r.etapas.video.label),'Video')
          + miniChk(stageIcon(r.etapas.creativos.status, 'Creativos: '+r.etapas.creativos.label),'Piezas')
          + miniChk(pp,'U·P')
          + miniChk(stageIcon(m.status, 'Meta Ads: '+m.label),'Meta')
          + miniChk(chkIcon(r.voucher, 'Voucher'),'Voucher')
          + miniChk(chkIcon(r.aprob_ads, 'Aprob. Ads'),'Aprob.')
        + '</div>'
        + '<div class="pc-foot">'
          + '<div><b>'+esc(money6(m.spend||0, m.currency))+'</b><span>Gasto mes</span></div>'
          + '<div><b>'+(m.leads||0)+'</b><span>Leads mes</span></div>'
          + '<div><b>'+r.dias_proceso+' d'+(r.dias_atraso>0?' <span style="color:var(--amber);display:inline;font-size:11px">+'+r.dias_atraso+'</span>':'')+'</b><span>En proceso</span></div>'
        + '</div></article>';
    }).join('');
    $$('[data-pcard]', el).forEach(card => {
      card.addEventListener('click', () => openFicha(card.dataset.pcard));
      card.addEventListener('keydown', ev => { if(ev.key==='Enter' || ev.key===' '){ ev.preventDefault(); openFicha(card.dataset.pcard); } });
    });
  }

  let FM_KEY = null;
  function fmIndex(){ return PIPE_LIST.findIndex((r, idx) => (r.id_pazos + '_' + idx) === FM_KEY); }
  function paintFicha(){
    const i = fmIndex(); if(i < 0) return closeFicha();
    const r = PIPE_LIST[i];
    $('#fm-title').textContent = r.nombre;
    $('#fm-sub').textContent = r.distrito + ' · ' + r.agente + ' · #' + r.id_pazos + (r.tipo==='PS' ? ' · PS' : '') + ' · ' + r.foco_corto;
    $('#fm-pos').textContent = (i+1) + ' / ' + PIPE_LIST.length;
    $('#fm-prev').disabled = i <= 0;
    $('#fm-next').disabled = i >= PIPE_LIST.length - 1;
    $('#fm-body').innerHTML = fichaHTML(r);
    $('#fm-body').scrollTop = 0;
  }
  function openFicha(k){
    FM_KEY = k;
    const mo = $('#ficha-modal'); mo.hidden = false; document.body.classList.add('fm-open');
    paintFicha();
    const c = $('#fm-close'); if(c) c.focus();
  }
  function closeFicha(){
    const mo = $('#ficha-modal'); if(!mo) return;
    mo.hidden = true; document.body.classList.remove('fm-open');
    const card = FM_KEY ? $('[data-pcard="'+FM_KEY+'"]') : null;
    FM_KEY = null;
    if(card) card.focus();
  }
  function stepFicha(d){
    const i = fmIndex(); const j = i + d;
    if(i < 0 || j < 0 || j >= PIPE_LIST.length) return;
    FM_KEY = PIPE_LIST[j].id_pazos + '_' + j; paintFicha();
  }
  function setPipeView(v){
    PIPE_F.view = (v === 'tarjetas') ? 'tarjetas' : 'lista';
    try{ localStorage.setItem('gcn-pipeline-view', PIPE_F.view); }catch(e){}
    $$('[data-pv]').forEach(b => { const on = b.dataset.pv === PIPE_F.view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if(PIPE_F.view === 'lista') closeFicha();
    renderPipelineV4();
  }
  (function initV6(){
    let v = 'lista'; try{ v = localStorage.getItem('gcn-pipeline-view') || 'lista'; }catch(e){}
    PIPE_F.view = v === 'tarjetas' ? 'tarjetas' : 'lista';
    $$('[data-pv]').forEach(b => { const on = b.dataset.pv === PIPE_F.view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', () => setPipeView(b.dataset.pv)); });
    const mo = $('#ficha-modal');
    if(mo){
      $('#fm-close').addEventListener('click', closeFicha);
      $('#fm-prev').addEventListener('click', () => stepFicha(-1));
      $('#fm-next').addEventListener('click', () => stepFicha(1));
      mo.addEventListener('click', ev => { if(ev.target === mo) closeFicha(); });
      document.addEventListener('keydown', ev => {
        if(mo.hidden) return;
        if(ev.key === 'Escape') closeFicha();
        else if(ev.key === 'ArrowLeft') stepFicha(-1);
        else if(ev.key === 'ArrowRight') stepFicha(1);
      });
    }
  })();

  /* === 3. PROYECTOS · DIRECCIÓN V4 (FULL-WIDTH + SUBTAREAS DESPLEGABLES) === */
  const PF4 = { dir: 'todas', est: 'todos', q: '' };
  const OPEN_SUBS = new Set(['13835900269']); // Embudo de Captación expanded by default!
  let allSubsExpanded = false;

  // Rebind proyectos filters cleanly
  $$('[data-pdir]').forEach(btn => {
    const nb = btn.cloneNode(true);
    btn.parentNode.replaceChild(nb, btn);
    nb.addEventListener('click', () => {
      PF4.dir = nb.dataset.pdir;
      $$('[data-pdir]').forEach(x => x.classList.toggle('active', x.dataset.pdir === PF4.dir));
      renderProyectosV4();
    });
  });
  $$('[data-pest]').forEach(btn => {
    const nb = btn.cloneNode(true);
    btn.parentNode.replaceChild(nb, btn);
    nb.addEventListener('click', () => {
      PF4.est = nb.dataset.pest;
      $$('[data-pest]').forEach(x => x.classList.toggle('active', x.dataset.pest === PF4.est));
      renderProyectosV4();
    });
  });
  const pSearchEl = $('[data-psearch]');
  if(pSearchEl){
    const ns = pSearchEl.cloneNode(true);
    pSearchEl.parentNode.replaceChild(ns, pSearchEl);
    ns.addEventListener('input', () => { PF4.q = ns.value.trim().toLowerCase(); renderProyectosV4(); });
  }

  const toggleAllBtn = $('#btn-toggle-all-subs');
  if(toggleAllBtn){
    toggleAllBtn.addEventListener('click', () => {
      allSubsExpanded = !allSubsExpanded;
      const allProjs = [...(window.GCN_V4.mktBoard.items||[]), ...(window.GCN_V4.techBoard.items||[])];
      OPEN_SUBS.clear();
      if(allSubsExpanded){
        allProjs.forEach(p => { if((p.subtareas||[]).length) OPEN_SUBS.add(String(p.id)); });
        toggleAllBtn.textContent = 'Contraer todas';
      } else {
        toggleAllBtn.textContent = 'Expandir todas';
      }
      renderProyectosV4();
    });
  }

  function matchProjV4(p){
    if(PF4.est !== 'todos'){
      if(PF4.est === 'aprob'){
        if(String(p.requiere_aprobacion||'').toLowerCase() !== 'sí' && String(p.requiere_aprobacion||'').toLowerCase() !== 'si') return false;
      } else if(String(p.estado||'') !== PF4.est){
        return false;
      }
    }
    if(PF4.q){
      const subTxt = (p.subtareas||[]).map(s => s.nombre).join(' ');
      const hay = (p.nombre+' '+(p.responsable||'')+' '+(p.pilar||'')+' '+(p.nota||'')+' '+subTxt).toLowerCase();
      if(!hay.includes(PF4.q)) return false;
    }
    return true;
  }

  function projCardV4(p){
    const pid = String(p.id || p.nombre);
    const subs = p.subtareas || [];
    const isOpen = OPEN_SUBS.has(pid);
    const isHighlight = pid === '13835900269';
    const pct = Number(p.avance || 0);
    const stTag = p.estado === 'Completado' ? 'green' : (p.estado === 'En curso' ? 'gold' : 'blue');

    const subsHtml = subs.length ? (
      '<div class="sub-list '+(isOpen?'open':'')+'" data-sublist="'+esc(pid)+'">'
      + subs.map(s => {
          const st = s.estado || 'Pendiente';
          const dcls = st==='Hecho' ? 'done' : (st==='En curso' ? 'prog' : 'pend');
          const dich = st==='Hecho' ? '✓' : (st==='En curso' ? '•' : '○');
          return '<div class="sub-item">'
            + '<div class="sub-item-l"><span class="sub-dot '+dcls+'">'+dich+'</span><span>'+esc(s.nombre)+'</span></div>'
            + '<span class="sub-st">'+esc(st)+'</span>'
            + '</div>';
        }).join('')
      + '</div>'
    ) : '';

    return '<div class="proj-card-v4 '+(isHighlight?'is-highlight':'')+'">'
      + '<div class="proj-v4-head">'
        + '<div class="proj-v4-title-wrap">'
          + '<div class="proj-v4-title-row">'
            + '<span class="proj-v4-title">'+esc(p.nombre)+'</span>'
            + (p.badge_especial ? '<span class="badge-weekend">★ '+esc(p.badge_especial)+'</span>' : '')
            + '<span class="tag '+stTag+'">'+esc(p.estado)+'</span>'
            + (String(p.requiere_aprobacion||'').toLowerCase()==='sí' ? '<span class="tag amber">Requiere OK</span>' : '')
          + '</div>'
          + '<div class="proj-v4-meta">'
            + '<span>Responsable: <b style="color:var(--text)">'+esc(p.responsable||'Eduardo García')+'</b></span>'
            + (p.fecha_objetivo ? '<span>Meta: '+esc(p.fecha_objetivo)+'</span>' : '')
            + (p.pilar ? '<span>'+esc(p.pilar)+'</span>' : '')
            + (p.prioridad ? '<span>Prioridad: '+esc(p.prioridad)+'</span>' : '')
          + '</div>'
        + '</div>'
        + '<div class="proj-v4-right">'
          + '<div class="proj-v4-bar-wrap">'
            + '<div class="proj-v4-bar '+(pct>=100?'done':'')+'"><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></div>'
            + '<span class="proj-v4-pct">'+pct+'%</span>'
          + '</div>'
          + (subs.length
              ? '<button type="button" class="sub-toggle-btn '+(isOpen?'open':'')+'" data-toggle-sub="'+esc(pid)+'"><span class="chev">▸</span> Subtareas ('+subs.length+')</button>'
              : '<span class="muted" style="font-size:11px;padding:0 6px">Planificado</span>')
        + '</div>'
      + '</div>'
      + (p.nota ? '<div class="proj-v4-note">'+esc(p.nota)+'</div>' : '')
      + subsHtml
      + '</div>';
  }

  function renderProyectosV4(){
    const mktAll = window.GCN_V4.mktBoard.items || [];
    const techAll = window.GCN_V4.techBoard.items || [];
    const mkt = mktAll.filter(matchProjV4);
    const tech = techAll.filter(matchProjV4);

    // Update counts
    const cAll = $('[data-pcount="todas"]'); if(cAll) cAll.textContent = mktAll.length + techAll.length;
    const cMkt = $('[data-pcount="marketing"]'); if(cMkt) cMkt.textContent = mktAll.length;
    const cTech = $('[data-pcount="tecnologica"]'); if(cTech) cTech.textContent = techAll.length;

    // KPIs strip
    const kEl = $('#p-kpis');
    if(kEl){
      const all = [...mktAll, ...techAll];
      const enCurso = all.filter(p => p.estado==='En curso').length;
      const comp = all.filter(p => p.estado==='Completado').length;
      const totSubs = all.reduce((acc, p) => acc + (p.subtareas||[]).length, 0);
      kEl.innerHTML =
        '<div class="pkpi"><div class="pkpi-l">Proyectos totales</div><div class="pkpi-v">'+all.length+'</div><div class="pkpi-s">7 Marketing · 15 Tecnológica</div></div>'
        + '<div class="pkpi"><div class="pkpi-l">En curso hoy</div><div class="pkpi-v" style="color:var(--gold2)">'+enCurso+'</div><div class="pkpi-s">Incluye Embudo Captación (20 dic)</div></div>'
        + '<div class="pkpi"><div class="pkpi-l">Completados</div><div class="pkpi-v" style="color:var(--green)">'+comp+'</div><div class="pkpi-s">Fase 1 diagnóstica cerrada</div></div>'
        + '<div class="pkpi"><div class="pkpi-l">Subtareas en Monday</div><div class="pkpi-v" style="color:var(--blue2)">'+totSubs+'</div><div class="pkpi-s">Desplegables por proyecto</div></div>';
    }

    const tEl = $('#p-tracks');
    if(!tEl) return;
    let html = '';

    // BLOCK 1 (ON TOP): DIRECCIÓN DE MARKETING
    if(PF4.dir === 'todas' || PF4.dir === 'marketing'){
      html += '<article class="card track-block">'
        + '<div class="card-h"><div><div class="eyebrow">Tablero Monday · ID 18444879876 · Siempre activo</div><h3>Dirección de Marketing ('+mkt.length+')</h3><div class="sub">Eduardo García · Abre con el proyecto prioritario Embudo de Captación de Propiedades (meta: este fin de semana)</div></div>'
        + '<div class="pdir-links"><a href="'+window.GCN_V4.mktBoard.url+'" target="_blank" rel="noopener">Abrir tablero en Monday ↗</a></div></div>'
        + (mkt.length
            ? '<div class="track-sub"><div class="track-sub-h"><h4>Proyectos Estratégicos — Eduardo García</h4><span class="tag gold">'+mkt.length+' proyectos</span></div><div class="proj-list">'+mkt.map(projCardV4).join('')+'</div></div>'
            : '<div class="empty-state">Sin proyectos de Marketing con este filtro.</div>')
        + '</article>';
    }

    // BLOCK 2: DIRECCIÓN TECNOLÓGICA
    if(PF4.dir === 'todas' || PF4.dir === 'tecnologica'){
      const fase1 = tech.filter(p => p.estado==='Completado' || (p.nombre||'').includes('Fase 1'));
      const track1 = tech.filter(p => (p.nombre||'').includes('MVP Grok Bot'));
      const track2 = tech.filter(p => (p.nombre||'').includes('Plataforma GCN'));
      html += '<article class="card track-block">'
        + '<div class="card-h"><div><div class="eyebrow">Tablero Monday · ID 18444878678</div><h3>Dirección Tecnológica ('+tech.length+')</h3><div class="sub">Fase 1 Cumplida · Track 1 MVP Grok Bot (Eduardo) · Track 2 Sistema Operativo GCN (Matías · Mes 1–6)</div></div>'
        + '<div class="pdir-links"><a href="'+window.GCN_V4.techBoard.url+'" target="_blank" rel="noopener">Abrir tablero en Monday ↗</a></div></div>'
        + (fase1.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Fase 1 · Cumplida</h4><span class="tag green">100%</span></div><div class="proj-list">'+fase1.map(projCardV4).join('')+'</div></div>' : '')
        + (track1.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Track 1 · MVP Grok Bot — Eduardo García</h4><span class="tag gold">'+track1.length+' proyectos</span></div><div class="proj-list">'+track1.map(projCardV4).join('')+'</div></div>' : '')
        + (track2.length ? '<div class="track-sub"><div class="track-sub-h"><h4>Track 2 · Sistema Operativo GCN — Matías Vergara (Mes 1–6)</h4><span class="tag blue">'+track2.length+' apps</span></div><div class="proj-list">'+track2.map(projCardV4).join('')+'</div></div>' : '')
        + (!tech.length ? '<div class="empty-state">Sin proyectos de Tecnología con este filtro.</div>' : '')
        + '</article>';
    }

    tEl.innerHTML = html;

    // Bind subtask toggles
    $$('[data-toggle-sub]', tEl).forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleSub;
        if(OPEN_SUBS.has(id)) OPEN_SUBS.delete(id);
        else OPEN_SUBS.add(id);
        renderProyectosV4();
      });
    });
  }

  function bootV4(){
    // Rebind tab buttons cleanly after v3 initViews
    $$('[data-view-btn]').forEach(btn => {
      const nb = btn.cloneNode(true);
      btn.parentNode.replaceChild(nb, btn);
      nb.addEventListener('click', () => showViewV4(nb.dataset.viewBtn));
    });
    // Rebind proyectos filters cleanly after v3 initProyFilters
    $$('[data-pdir]').forEach(btn => {
      const nb = btn.cloneNode(true);
      btn.parentNode.replaceChild(nb, btn);
      nb.addEventListener('click', () => {
        PF4.dir = nb.dataset.pdir;
        $$('[data-pdir]').forEach(x => x.classList.toggle('active', x.dataset.pdir === PF4.dir));
        renderProyectosV4();
      });
    });
    $$('[data-pest]').forEach(btn => {
      const nb = btn.cloneNode(true);
      btn.parentNode.replaceChild(nb, btn);
      nb.addEventListener('click', () => {
        PF4.est = nb.dataset.pest;
        $$('[data-pest]').forEach(x => x.classList.toggle('active', x.dataset.pest === PF4.est));
        renderProyectosV4();
      });
    });
    const psEl = $('[data-psearch]');
    if(psEl){
      const ns = psEl.cloneNode(true);
      psEl.parentNode.replaceChild(ns, psEl);
      ns.addEventListener('input', () => { PF4.q = ns.value.trim().toLowerCase(); renderProyectosV4(); });
    }
    window.showView = showViewV4;
    window.renderProyectosV3 = renderProyectosV4;
    renderPipelineV4();
    renderProyectosV4();
    const h = (location.hash||'').replace('#','');
    if(['dashboard','decisiones','pipeline','proyectos','equipo'].includes(h)){
      showViewV4(h);
    }
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', () => setTimeout(bootV4, 20));
  } else {
    setTimeout(bootV4, 20);
  }
})();

;

(function(){
  var KEY='gcn-sidebar-collapsed';
  var btn=document.getElementById('sb-toggle');
  function apply(c){
    document.body.classList.toggle('sb-collapsed', c);
    if(btn){ btn.setAttribute('aria-expanded', c?'false':'true'); btn.setAttribute('aria-label', c?'Expandir menú':'Contraer menú'); btn.title = c?'Expandir menú':'Contraer menú'; }
    try{ window.dispatchEvent(new Event('resize')); }catch(e){}
  }
  var saved=false; try{ saved = localStorage.getItem(KEY)==='1'; }catch(e){}
  apply(saved);
  if(btn) btn.addEventListener('click', function(){
    var c=!document.body.classList.contains('sb-collapsed');
    apply(c);
    try{ localStorage.setItem(KEY, c?'1':'0'); }catch(e){}
    setTimeout(function(){ try{ window.dispatchEvent(new Event('resize')); }catch(e){} }, 230);
  });
})();

;

/* V6: sidebar flotante alineado arriba (con el contenido) y abajo (16px del borde) en todo el scroll */
(function(){
  var sb=document.getElementById('sidebar'), lay=document.querySelector('.layout');
  if(!sb||!lay) return;
  var raf=0;
  function fit(){
    raf=0;
    var gap = window.innerWidth<=900 ? 10 : 16;
    var top = Math.max(gap, lay.getBoundingClientRect().top + gap);
    var h = Math.max(200, window.innerHeight - gap - top);
    sb.style.top = top + 'px';
    sb.style.height = h + 'px';
  }
  function req(){ if(!raf) raf = requestAnimationFrame(fit); }
  window.addEventListener('scroll', req, {passive:true});
  window.addEventListener('resize', req);
  document.addEventListener('DOMContentLoaded', function(){ fit(); setTimeout(fit, 60); });
  fit();
})();

;


(function(){
  const V7 = window.GCN_V7_FIN || {};
  const FIN = V7.fin || {};
  const fmtN = n => (n===null || n===undefined || Number.isNaN(n)) ? '—' : Number(n).toLocaleString('es-PE');
  const fmtUSD = n => (n===null || n===undefined || Number.isNaN(n)) ? '—' : 'US$ ' + Number(n).toLocaleString('es-PE', {minimumFractionDigits:2, maximumFractionDigits:2});
  const fmtUSD0 = n => (n===null || n===undefined || Number.isNaN(n)) ? '—' : 'US$ ' + Math.round(Number(n)).toLocaleString('es-PE');
  const fmtPEN = n => (n===null || n===undefined || Number.isNaN(n)) ? '—' : 'S/ ' + Number(n).toLocaleString('es-PE', {minimumFractionDigits:2, maximumFractionDigits:2});
  const esc7 = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

  // --- 1. REDISEÑO SALUD DE DATOS · MULTIFUENTE ---
  function renderSaludV7(){
    const card = document.querySelector('article.card.health.health-multi');
    if(!card || !V7.salud) return;
    const pz = V7.salud.pazos || {};
    const disp = pz.disponibles_total || 0;
    const sinP = pz.sin_precio || 0;
    const sin30 = pz.sin_actualizar_30d || 0;
    const sinAg = pz.sin_agente || 0;
    const mo = V7.salud.monday || {};
    const me = V7.salud.meta_ads || {};
    const meRes = me.resumen || {};
    const moStandby = (mo.standby && typeof mo.standby === 'object') ? mo.standby : {};
    const descalces = mo.descalces_estado_pazos_monday ?? mo.descalces_estado_con_pazos ?? mo.descalces ?? 0;
    const standbySin = mo.standby_sin_seguimiento ?? moStandby.sin_seguimiento_anotado ?? 0;
    const standbyTotal = mo.standby_total ?? moStandby.total ?? (typeof mo.standby === 'number' ? mo.standby : 0);
    const standbyMeta = mo.standby_activas_en_meta ?? moStandby.standby_pero_activas_en_meta ?? 0;
    const metaNoMonday = me.activas_en_meta_no_activas_monday_gasto_7d ?? meRes.meta_activa_monday_no_activa_con_gasto_7d ?? 0;
    const metaSinLeads = me.activas_en_meta_con_gasto_0_leads_7d ?? meRes.meta_activa_gasto_sin_leads_7d ?? me.meta_activa_gasto_sin_leads_7d ?? 0;
    const metaSinFila = me.activas_en_meta_sin_fila_monday_gasto_7d ?? meRes.meta_activa_sin_fila_monday_con_gasto_7d ?? 0;
    const metaNoDisp = me.activas_en_meta_propiedad_no_disponible_pazos ?? meRes.meta_activa_propiedad_no_disponible_pazos ?? 0;
    const mondayPausadas = me.activas_en_monday_pausadas_en_meta ?? meRes.monday_activa_meta_no_activa ?? 0;

    const pctW = (a,b) => Math.min(100, Math.round((a / (b||1)) * 100));
    const oldDetails = card.querySelector('details');
    const detailsHtml = oldDetails ? oldDetails.outerHTML : '';

    card.innerHTML =
      '<div class="sd-wrap">'
      + '<div class="sd-pills">'
      +   '<span class="sd-pill"><i style="background:var(--amber)"></i>Pazos · ' + fmtN(disp) + ' disponibles</span>'
      +   '<span class="sd-pill"><i style="background:var(--green)"></i>Monday · ' + fmtN((descalces||0)+(mo.posibles_diferencias_agente||0)) + ' descalces</span>'
      +   '<span class="sd-pill"><i style="background:var(--red)"></i>Meta Ads · ' + fmtN(metaSinLeads || 0) + ' campañas sin leads (7d)</span>'
      + '</div>'
      + '<div class="sd-grid">'
      +   '<div class="sd-card">'
      +     '<div class="sd-card-h"><b>Pazos</b><span>Fuente de verdad</span></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Disponibles sin precio activo</span><strong class="warn">' + fmtN(sinP) + ' / ' + fmtN(disp) + '</strong></div><div class="sd-bar"><i class="warn" style="width:' + pctW(sinP,disp) + '%"></i></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Sin actualizar hace +30 días</span><strong class="bad">' + fmtN(sin30) + ' / ' + fmtN(disp) + '</strong></div><div class="sd-bar"><i class="bad" style="width:' + pctW(sin30,disp) + '%"></i></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Disponibles sin agente asignado</span><strong class="warn">' + fmtN(sinAg) + '</strong></div><div class="sd-bar"><i class="warn" style="width:' + pctW(sinAg,disp) + '%"></i></div></div>'
      +   '</div>'
      +   '<div class="sd-card">'
      +     '<div class="sd-card-h"><b>Monday</b><span>Marketing 3.0</span></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Descalces de estado Pazos / Monday</span><strong class="bad">' + fmtN(descalces) + '</strong></div><div class="sd-bar"><i class="bad" style="width:32%"></i></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Posibles diferencias de agente</span><strong class="warn">' + fmtN(mo.posibles_diferencias_agente ?? 0) + '</strong></div><div class="sd-bar"><i class="warn" style="width:45%"></i></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Standby sin seguimiento anotado</span><strong class="warn">' + fmtN(standbySin) + ' / ' + fmtN(standbyTotal) + '</strong></div><div class="sd-bar"><i class="warn" style="width:' + pctW(standbySin, standbyTotal) + '%"></i></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Standby que siguen activas en Meta</span><strong class="ok">' + fmtN(standbyMeta) + '</strong></div><div class="sd-bar"><i class="ok" style="width:4%"></i></div></div>'
      +   '</div>'
      +   '<div class="sd-card">'
      +     '<div class="sd-card-h"><b>Meta Ads</b><span>Ambas cuentas</span></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Activas en Meta, no activas en Monday (7d)</span><strong class="bad">' + fmtN(metaNoMonday) + '</strong></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Activas con gasto y 0 leads (7d)</span><strong class="warn">' + fmtN(metaSinLeads) + '</strong></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Activas sin fila en Monday (con gasto 7d)</span><strong class="warn">' + fmtN(metaSinFila) + '</strong></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Propiedad no disponible en Pazos</span><strong class="warn">' + fmtN(metaNoDisp) + '</strong></div></div>'
      +     '<div class="sd-row"><div class="sd-row-top"><span>Activas en Monday, pausadas en Meta</span><strong class="warn">' + fmtN(mondayPausadas) + '</strong></div></div>'
      +   '</div>'
      + '</div>'
      + '<div class="sd-next">'
      +   '<span><b>Próximas integraciones de salud de datos:</b> cruce automático de publicaciones, inversión y leads</span>'
      +   '<div class="sd-next-tags"><span class="sd-next-tag">Portales · Urbania &amp; Proppit</span><span class="sd-next-tag">TikTok Ads</span></div>'
      + '</div>'
      + detailsHtml
      + '<div class="sd-note">Las métricas dependen de que los agentes y PS mantengan actualizada la información en Pazos. Pazos es la fuente única de verdad del estado y del agente vigente.</div>'
      + '</div>';
  }

  // --- 2. NUEVA PESTAÑA: MÉTRICAS FINANCIERAS ---
  let finPeriod = 'mes';
  let finTooltip = null;
  function ensureTT(){
    if(!finTooltip){
      finTooltip = document.createElement('div');
      finTooltip.className = 'fin-tt';
      document.body.appendChild(finTooltip);
    }
    return finTooltip;
  }

  function buildMetaTrendSVG(series, dFrom, dTo){
    const tc = FIN.tc_pen_usd || 3.75;
    const pts = (series||[]).filter(r => r.fecha >= dFrom && r.fecha <= dTo);
    if(!pts.length) return '<div style="padding:32px;text-align:center;color:var(--muted);font-size:12px">Sin serie diaria para este rango.</div>';
    const vals = pts.map(r => ({
      d: r.fecha,
      usd: +(r.USD.gasto + r.PEN.gasto / tc).toFixed(2),
      leads: (r.USD.leads || 0) + (r.PEN.leads || 0)
    }));
    const maxU = Math.max(...vals.map(v => v.usd), 1);
    const W = 540, H = 150, padL = 8, padR = 8, padT = 14, padB = 22;
    const cw = W - padL - padR, ch = H - padT - padB;
    const bw = Math.max(4, (cw / vals.length) - 3);
    const bars = vals.map((v, i) => {
      const x = padL + i * (cw / vals.length) + 1;
      const bh = Math.max(2, (v.usd / maxU) * ch);
      const y = padT + ch - bh;
      return '<rect class="fin-bar" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="3" fill="url(#finGoldGrad)" data-tip="'+v.d+' · US$ '+v.usd.toLocaleString('es-PE')+' · '+v.leads+' leads Meta"/>';
    }).join('');
    const labels = [0, Math.floor(vals.length/2), vals.length-1].filter((v,i,a)=>a.indexOf(v)===i).map(i => {
      const x = padL + i * (cw / vals.length) + bw/2;
      return '<text x="'+x.toFixed(1)+'" y="'+(H-4)+'" text-anchor="middle" fill="var(--muted)" font-size="10">'+vals[i].d.slice(5)+'</text>';
    }).join('');
    return '<svg class="fin-svg" viewBox="0 0 '+W+' '+H+'">'
      + '<defs><linearGradient id="finGoldGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E0B85A"/><stop offset="100%" stop-color="#946C18" stop-opacity=".45"/></linearGradient></defs>'
      + bars + labels + '</svg>';
  }

  function renderFinanzasV7(){
    const root = document.getElementById('fin-root');
    if(!root || !FIN.periodos) return;
    const p = FIN.periodos[finPeriod] || FIN.periodos.mes;
    document.querySelectorAll('[data-fp]').forEach(btn => {
      const periodo = FIN.periodos[btn.dataset.fp];
      if(periodo && periodo.label) btn.textContent = periodo.label;
    });
    const sub = document.getElementById('fin-sub');
    if(sub) sub.textContent = p.label + ' · ' + (FIN.tc_nota || '') + ' Los rubros contables aún sin hoja conectada se muestran como [pendiente].';

    const cardReal = (lbl, val, subTxt, gold) =>
      '<div class="fin-card"><div class="fin-card-top"><span class="fin-lbl">'+lbl+'</span><span class="fin-badge real">Real</span></div><div class="fin-val'+(gold?' gold':'')+'">'+val+'</div><div class="fin-sub">'+subTxt+'</div></div>';
    const cardPend = (lbl, note) =>
      '<div class="fin-card pend"><div class="fin-card-top"><span class="fin-lbl">'+lbl+'</span><span class="fin-badge pend">Pendiente</span></div><div class="fin-val pend">[pendiente]</div><div class="fin-sub">'+note+'</div></div>';

    const svgHtml = buildMetaTrendSVG(V7.meta_daily || [], p.desde, p.hasta);
    const maxF = Math.max(p.leads_pazos_venta || 1, 1);

    root.innerHTML =
      '<div class="fin-cat">'
      + '<div class="fin-cat-h"><h3><span class="fin-cat-num">1</span>Resumen Financiero &amp; Rentabilidad (USD)</h3></div>'
      + '<div class="fin-grid">'
      +   cardReal('Ventas cerradas (USD)', fmtUSD0(p.ventas_usd), fmtN(p.ventas_count)+' ventas de propiedad'+(p.alquileres_count?' · +'+p.alquileres_count+' alquiler ('+fmtUSD0(p.alquileres_usd)+')':''), true)
      +   cardReal('Captaciones valorizadas (USD)', fmtUSD0(p.captaciones_usd), fmtN(p.captaciones_count)+' propiedades captadas ('+fmtN(p.captaciones_con_precio)+' con precio)', true)
      +   cardReal('ROAS (volumen vendido)', p.roas_volumen ? p.roas_volumen+'×' : '—', p.roas_volumen ? 'Volumen vendido USD ÷ Inversión Meta USD' : 'Sin ventas cerradas en este periodo')
      +   cardPend('Ingresos (comisiones)', 'Conectar hoja contable · Admin (Nicole)')
      +   cardPend('Comisiones a agentes', 'Conectar liquidaciones de cierre · Admin (Nicole)')
      +   cardPend('Margen de ganancia (%)', 'Requiere ingresos reales y egresos mensuales')
      +   cardPend('ROI neto (%)', 'Requiere ingresos netos por comisión cobrada')
      + '</div></div>'

      + '<div class="fin-cat">'
      + '<div class="fin-cat-h"><h3><span class="fin-cat-num">2</span>Eficiencia Comercial &amp; Marketing</h3></div>'
      + '<div class="fin-grid">'
      +   cardReal('Inversión Meta Ads (USD equiv.)', fmtUSD(p.inversion_total_usd), fmtPEN(p.inversion_pen)+' PEN + '+fmtUSD(p.inversion_usd)+' USD', true)
      +   cardReal('Costo por Lead (CPL)', fmtUSD(p.cpl_meta_usd), 'Meta: '+fmtN(p.leads_meta)+' leads · Pazos venta: '+fmtUSD(p.cpl_pazos_usd)+' ('+fmtN(p.leads_pazos_venta)+')')
      +   cardReal('Costo por Venta (CPV)', p.cpv_usd ? fmtUSD(p.cpv_usd) : '—', p.ventas_count ? 'Sobre '+p.ventas_count+' ventas cerradas' : '0 ventas cerradas en este tramo')
      +   cardReal('Tasa de conversión global', p.conv_lead_cierre_pct+'%', 'Lead → Visita '+p.conv_lead_visita_pct+'% · Visita → Reserva '+p.conv_visita_reserva_pct+'%')
      + '</div>'
      + '<div class="fin-charts">'
      +   '<div class="fin-chart-card"><div class="fin-chart-h"><b>Inversión diaria consolidada (USD equiv.)</b><span>Pasa el cursor por cada barra</span></div>'+svgHtml+'</div>'
      +   '<div class="fin-chart-card"><div class="fin-chart-h"><b>Embudo de conversión real (Pazos)</b><span>'+esc7(p.label)+'</span></div>'
      +     '<div class="fin-funnel-row"><div class="fin-funnel-top"><span>Leads de venta</span><b>'+fmtN(p.leads_pazos_venta)+' (100%)</b></div><div class="fin-funnel-bar"><i style="width:100%"></i></div></div>'
      +     '<div class="fin-funnel-row"><div class="fin-funnel-top"><span>Visitas realizadas</span><b>'+fmtN(p.visitas_realizadas)+' ('+p.conv_lead_visita_pct+'%)</b></div><div class="fin-funnel-bar"><i style="width:'+Math.max(4, Math.min(100, p.conv_lead_visita_pct*4))+'%"></i></div></div>'
      +     '<div class="fin-funnel-row"><div class="fin-funnel-top"><span>Reservas / Minutas únicas</span><b>'+fmtN(p.reservas_unicas)+' ('+p.conv_visita_reserva_pct+'% de visitas)</b></div><div class="fin-funnel-bar"><i style="width:'+Math.max(3, Math.min(100, (p.reservas_unicas/maxF)*100*20))+'%"></i></div></div>'
      +     '<div class="fin-funnel-row"><div class="fin-funnel-top"><span>Ventas cerradas</span><b>'+fmtN(p.ventas_count)+' ('+p.conv_lead_cierre_pct+'%)</b></div><div class="fin-funnel-bar"><i style="width:'+Math.max(p.ventas_count?4:0, Math.min(100, (p.ventas_count/maxF)*100*30))+'%"></i></div></div>'
      +   '</div>'
      + '</div></div>'

      + '<div class="fin-cat">'
      + '<div class="fin-cat-h"><h3><span class="fin-cat-num">3</span>Estructura de Costos</h3></div>'
      + '<div class="fin-grid fin-grid-3">'
      +   cardPend('Gastos Fijos', 'Conectar egresos fijos mensuales · Admin (Nicole)')
      +   cardPend('Gastos Variables', 'Conectar egresos variables · Admin (Nicole)')
      +   cardPend('Planilla', 'Conectar planilla del equipo · Admin (Nicole)')
      + '</div></div>'

      + '<div class="fin-cat">'
      + '<div class="fin-cat-h"><h3><span class="fin-cat-num">4</span>Tesorería &amp; Flujo de Caja</h3></div>'
      + '<div class="fin-grid fin-grid-3">'
      +   cardPend('Flujo de caja en banco', 'Conectar saldos bancarios · Admin (Nicole)')
      +   cardPend('Flujo de caja en efectivo', 'Conectar caja chica vigente · Admin (Nicole)')
      +   cardPend('Disponibilidad total', 'Suma banco + efectivo al conectar Tesorería')
      + '</div></div>';

    const tt = ensureTT();
    root.querySelectorAll('.fin-bar').forEach(b => {
      b.addEventListener('mouseenter', e => { tt.textContent = b.dataset.tip; tt.style.display = 'block'; });
      b.addEventListener('mousemove', e => { tt.style.left = (e.clientX + 12) + 'px'; tt.style.top = (e.clientY - 34) + 'px'; });
      b.addEventListener('mouseleave', () => { tt.style.display = 'none'; });
    });
  }

  document.querySelectorAll('#fin-period-pills .fp-btn').forEach(b => {
    b.addEventListener('click', () => {
      finPeriod = b.dataset.fp;
      document.querySelectorAll('#fin-period-pills .fp-btn').forEach(x => x.classList.toggle('active', x === b));
      renderFinanzasV7();
    });
  });

  // --- 3. EQUIPO: CLIC EN MIEMBRO -> MODAL DE TAREAS ---
  let activeMember = null, activeTag = 'Todas';
  function openMemberModal(memberId){
    const m = (window.GCN_V3?.humanTeam || []).find(x => x.id === memberId);
    if(!m) return;
    activeMember = m; activeTag = 'Todas';
    renderMemberModal();
    document.getElementById('eq-modal').hidden = false;
  }
  function renderMemberModal(){
    const m = activeMember; if(!m) return;
    const tasks = m.tareas || [];
    const tags = ['Todas', ...Array.from(new Set(tasks.map(t => t.tag)))];
    const head = document.getElementById('eq-modal-head');
    head.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px">'
      + '<div class="h-photo" style="width:42px;height:42px;font-size:14px;background:linear-gradient(135deg,'+m.color+','+m.color+'99)">'+esc7(m.iniciales)+'</div>'
      + '<div><h3 style="margin:0;font-size:16.5px">'+esc7(m.nombre)+'</h3><div style="font-size:12px;color:var(--muted)">'+esc7(m.rol)+' · '+esc7(m.area)+' · '+tasks.length+' tareas abiertas</div></div>'
      + '</div>'
      + '<button type="button" class="x-btn" id="eq-modal-close" aria-label="Cerrar">×</button>';
    document.getElementById('eq-modal-close').addEventListener('click', () => { document.getElementById('eq-modal').hidden = true; });

    const tagsEl = document.getElementById('eq-modal-tags');
    tagsEl.innerHTML = tags.map(tg => {
      const cnt = tg === 'Todas' ? tasks.length : tasks.filter(t => t.tag === tg).length;
      return '<button type="button" class="eq-tag-btn '+(activeTag===tg?'active':'')+'" data-eqtag="'+esc7(tg)+'">'+esc7(tg)+' ('+cnt+')</button>';
    }).join('');
    tagsEl.querySelectorAll('.eq-tag-btn').forEach(b => b.addEventListener('click', () => { activeTag = b.dataset.eqtag; renderMemberModal(); }));

    const filt = activeTag === 'Todas' ? tasks : tasks.filter(t => t.tag === activeTag);
    const body = document.getElementById('eq-modal-body');
    body.innerHTML = filt.length ? filt.map(t =>
      '<div class="eq-task">'
      + '<div><div class="eq-task-t">'+esc7(t.titulo)+'</div><div class="eq-task-meta"><span>📅 '+esc7(t.fecha)+'</span><span>· '+esc7(t.tablero)+'</span></div></div>'
      + '<div class="eq-task-r"><span class="t-pill t-'+esc7(t.tag)+'">'+esc7(t.tag)+'</span><span class="t-st">'+esc7(t.estado)+'</span></div>'
      + '</div>'
    ).join('') : '<div style="padding:28px;text-align:center;color:var(--muted);font-size:13px">Sin tareas abiertas en Monday para este filtro.</div>';
  }
  const eqModalBg = document.getElementById('eq-modal');
  if(eqModalBg) eqModalBg.addEventListener('click', e => { if(e.target === eqModalBg) eqModalBg.hidden = true; });

  const origRenderEq = window.renderEquipoYBots;
  if(typeof origRenderEq === 'function'){
    window.renderEquipoYBots = function(){
      origRenderEq.apply(this, arguments);
      const hg = document.getElementById('human-team-grid');
      if(!hg) return;
      const team = window.GCN_V3?.humanTeam || [];
      hg.querySelectorAll('.hcard').forEach((card, i) => {
        const m = team[i]; if(!m) return;
        card.dataset.memberId = m.id;
        if(!card.querySelector('.hcard-click-hint')){
          const hint = document.createElement('div');
          hint.className = 'hcard-click-hint';
          hint.innerHTML = '<span>Ver '+((m.tareas||[]).length)+' tareas clasificadas</span><span>Abrir →</span>';
          card.appendChild(hint);
        }
        card.onclick = () => openMemberModal(m.id);
      });
    };
  }

  // --- 4. TABLERO DE DECISIONES REDISEÑADO + 4TA OPCIÓN SELECCIONABLE (D) ---
  const PICK7 = {};
  const CUST7 = {};
  function currentDecisionCases(){
    const cases = window.GCN_V3?.cases || [];
    const ids = new Set(cases.map(c => c.id));
    return cases.filter(c => !(c.id === 'dec-aviacion-360' && ids.has('dec-opt-aviacion-3163')));
  }
  function initPick7(){
    currentDecisionCases().forEach(c => {
      if(!PICK7[c.id]){
        const rec = (c.opciones||[]).find(o => o.rec) || (c.opciones||[])[0];
        PICK7[c.id] = rec ? rec.l : 'A';
      }
    });
  }
  function renderDecisionesV7(){
    initPick7();
    const listEl = document.querySelector('#opt-board, #opt-list, .opt-list');
    if(!listEl) return;
    const cases = currentDecisionCases();

    // Update toolbar counters
    const cnts = { todos: cases.length, pendiente:0, aprobada:0, ejecucion:0, descartada:0 };
    cases.forEach(c => { const st = (window.DEC && window.DEC[c.id]?.estado) || 'pendiente'; if(st in cnts) cnts[st]++; });
    Object.keys(cnts).forEach(k => document.querySelectorAll('[data-opt-count="'+k+'"]').forEach(el => { el.textContent = cnts[k]; }));

    const dir = (typeof currentDirector === 'function' ? currentDirector() : 'Eduardo García');
    listEl.innerHTML = cases.map(c => {
      const stObj = (window.DEC && window.DEC[c.id]) || { estado:'pendiente', historial:[] };
      const st = stObj.estado || 'pendiente';
      const picked = PICK7[c.id] || 'A';
      const custVal = CUST7[c.id] || '';
      const kpisHtml = (c.metricas || []).slice(0, 4).map(m =>
        '<div class="dec7-kpi"><span>'+esc7(m.k || m.label || m.m || m[0] || '')+'</span><b>'+esc7(m.now || m.actual || m.v || m[1] || '')+(m.goal || m.objetivo || m.meta || m[2] ? ' → <em>'+esc7(m.goal || m.objetivo || m.meta || m[2])+'</em>' : '')+'</b></div>'
      ).join('');
      const opts3 = (c.opciones || []).slice(0, 3).map(o =>
        '<button type="button" class="dec7-opt '+(picked===o.l?'selected':'')+'" data-dec-id="'+esc7(c.id)+'" data-dec-opt="'+esc7(o.l)+'">'
        + '<div class="dec7-opt-h"><span class="dec7-opt-l"><span class="dec7-letter">'+esc7(o.l)+'</span>'+(o.rec?'<span class="dec7-rec">Recomendada</span>':'')+'</span><span class="dec7-radio"></span></div>'
        + '<div class="dec7-opt-t">'+esc7(o.t)+'</div>'
        + '<div class="dec7-opt-d">'+esc7(o.d)+'</div>'
        + '</button>'
      ).join('');
      const optD =
        '<div class="dec7-opt '+(picked==='D'?'selected':'')+'" role="button" tabindex="0" data-dec-id="'+esc7(c.id)+'" data-dec-opt="D">'
        + '<div class="dec7-opt-h"><span class="dec7-opt-l"><span class="dec7-letter">D</span><span class="dec7-rec" style="background:rgba(148,163,184,.14);color:var(--muted)">Personalizada</span></span><span class="dec7-radio"></span></div>'
        + '<div class="dec7-opt-t">Otra decisión (instrucción propia)</div>'
        + '<textarea class="dec7-custom-input" data-dec-cust="'+esc7(c.id)+'" placeholder="Escribe aquí tu decisión personalizada…">'+esc7(custVal)+'</textarea>'
        + '</div>';
      const approvedNote = st === 'aprobada' && stObj.opcion
        ? '<span class="dec7-chip st-ok">✓ Aprobada · Opción '+esc7(stObj.opcion)+(stObj.texto?' — '+esc7(stObj.texto.slice(0,80)):'')+'</span>'
        : '<span class="dec7-chip st-pend">'+esc7(st.toUpperCase())+'</span>';
      return '<article class="dec7-card st-'+esc7(st)+'" data-case="'+esc7(c.id)+'">'
        + '<div class="dec7-top">'
        +   '<div><div class="dec7-meta"><span class="dec7-chip cat">'+esc7(c.categoria)+'</span><span class="dec7-chip">'+esc7(c.sede || 'Global')+'</span>'+approvedNote+'</div>'
        +   '<h3 class="dec7-title">'+esc7(c.titulo)+'</h3>'
        +   '<p class="dec7-summary">'+esc7(c.resumen || c.diagnostico)+'</p></div>'
        + '</div>'
        + (kpisHtml ? '<div class="dec7-kpis">'+kpisHtml+'</div>' : '')
        + '<div class="dec7-opts">'+opts3+optD+'</div>'
        + '<div class="dec7-foot">'
        +   '<div class="dec7-dispara"><b>Al aprobar dispara:</b> '+esc7(c.dispara || 'Ejecución coordinada por Jefe de Staff')+'</div>'
        +   '<div class="dec7-actions">'
        +     '<button type="button" class="dec7-btn-sec" data-dec-discard="'+esc7(c.id)+'">Descartar</button>'
        +     '<button type="button" class="dec7-btn-ok" data-dec-approve="'+esc7(c.id)+'">Aprobar opción '+esc7(picked)+'</button>'
        +   '</div>'
        + '</div></article>';
    }).join('');

    listEl.querySelectorAll('[data-dec-opt]').forEach(el => {
      el.addEventListener('click', () => {
        const cid = el.dataset.decId, opt = el.dataset.decOpt;
        PICK7[cid] = opt;
        renderDecisionesV7();
        if(opt === 'D'){
          const ta = listEl.querySelector('textarea[data-dec-cust="'+cid+'"]');
          if(ta) ta.focus();
        }
      });
    });
    listEl.querySelectorAll('textarea[data-dec-cust]').forEach(ta => {
      ta.addEventListener('click', e => e.stopPropagation());
      ta.addEventListener('focus', () => {
        const cid = ta.dataset.decCust;
        if(PICK7[cid] !== 'D'){ PICK7[cid] = 'D'; renderDecisionesV7(); const t2 = listEl.querySelector('textarea[data-dec-cust="'+cid+'"]'); if(t2) t2.focus(); }
      });
      ta.addEventListener('input', () => {
        const cid = ta.dataset.decCust;
        CUST7[cid] = ta.value;
        PICK7[cid] = 'D';
      });
    });
    listEl.querySelectorAll('[data-dec-approve]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.decApprove;
        const opt = PICK7[cid] || 'A';
        const txt = (CUST7[cid] || '').trim();
        if(opt === 'D' && !txt){
          const ta = listEl.querySelector('textarea[data-dec-cust="'+cid+'"]');
          if(ta){ ta.focus(); ta.style.borderColor = 'var(--red)'; }
          return;
        }
        if(window.DEC){
          window.DEC[cid] = { estado:'aprobada', opcion:opt, texto: opt==='D' ? txt : '', por:dir, fecha:new Date().toISOString(), historial:(window.DEC[cid]?.historial||[]) };
          if(typeof window.saveDec === 'function') window.saveDec();
        }
        renderDecisionesV7();
      });
    });
    listEl.querySelectorAll('[data-dec-discard]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.decDiscard;
        if(window.DEC){
          window.DEC[cid] = { estado:'descartada', por:dir, fecha:new Date().toISOString(), historial:(window.DEC[cid]?.historial||[]) };
          if(typeof window.saveDec === 'function') window.saveDec();
        }
        renderDecisionesV7();
      });
    });
  }
  window.renderOptimizaciones = renderDecisionesV7;

  // --- 5. PIPELINE: INYECTAR 4 COLUMNAS COMERCIALES + CHECKS HONESTOS + SOLO U/P ---
  const pipeById = {};
  (window.GCN_V4?.pipeline || []).forEach(p => { pipeById[String(p.id_pazos)] = p; });

  function patchPipelineTable(){
    const tbody = document.getElementById('pipe-tbody');
    if(!tbody) return;
    tbody.querySelectorAll('tr').forEach(tr => {
      if(tr.dataset.v7Patched) return;
      const tds = tr.querySelectorAll('td');
      if(tds.length !== 10) return;
      const txt = tds[0].textContent || '';
      const m = txt.match(/#(\d+)/) || txt.match(/\b(\d{3,5})\b/);
      const pid = m ? m[1] : null;
      const p = pid ? pipeById[pid] : null;
      const leadsN = p ? (p.total_leads ?? 0) : 0;
      const visN = p ? (p.visitas ?? 0) : 0;
      const visSol = p ? (p.visitas_sol ?? 0) : 0;
      const resN = p ? (p.reservado ?? 0) : 0;
      const cerr = p ? (p.cerrado || 'No') : 'No';

      const refTd = tds[7];
      const mkTd = (html, title) => { const td = document.createElement('td'); td.className = 'td-num'; if(title) td.title = title; td.innerHTML = html; return td; };
      tr.insertBefore(mkTd('<b>'+fmtN(leadsN)+'</b>'), refTd);
      tr.insertBefore(mkTd('<b>'+fmtN(visN)+'</b>', visSol ? visSol+' solicitaron visita' : 'Visitas realizadas'), refTd);
      tr.insertBefore(mkTd(resN ? '<b style="color:var(--amber)">'+fmtN(resN)+'</b>' : '<span style="color:var(--muted)">0</span>'), refTd);
      tr.insertBefore(mkTd(cerr.startsWith('Sí') ? '<span class="cerr-si">'+esc7(cerr)+'</span>' : '<span class="cerr-no">No</span>'), refTd);

      if(p && p.etapas){
        const fmtChk = st => st==='ok' ? '<span style="color:var(--green);font-weight:800" title="Verificado en Monday">✓</span>' : st==='pendiente' ? '<span style="color:var(--amber);font-weight:800" title="Pendiente de validación">•</span>' : '<span style="color:var(--muted)" title="Sin registro en Monday">—</span>';
        tds[7].innerHTML = fmtChk(p.etapas.voucher?.estado);
        tds[8].innerHTML = fmtChk(p.etapas.aprob_ads?.estado);
      }
      tds[5].querySelectorAll('*').forEach(el => {
        const tx = (el.textContent||'').trim();
        if(tx === 'A' || tx === 'M') el.remove();
      });
      tr.dataset.v7Patched = '1';
    });
  }

  const pipeTbody = document.getElementById('pipe-tbody');
  if(pipeTbody){
    const obs = new MutationObserver(() => patchPipelineTable());
    obs.observe(pipeTbody, { childList: true });
  }

  // --- 6. HOOK showView + MOBILE BOTTOM NAV + DEFAULT MOBILE CARDS ---
  const origShowView = window.showView;
  window.showView = function(v){
    if(typeof origShowView === 'function') origShowView(v);
    if(v === 'finanzas') renderFinanzasV7();
    if(v === 'decisiones') renderDecisionesV7();
    if(v === 'pipeline'){
      if(window.innerWidth <= 760){
        const cardBtn = document.querySelector('#pipe-view-toggle [data-pv="tarjetas"]');
        if(cardBtn && !cardBtn.classList.contains('active')) cardBtn.click();
      }
      setTimeout(patchPipelineTable, 30);
    }
    if(v === 'equipo' && typeof window.renderEquipoYBots === 'function') window.renderEquipoYBots();
    document.querySelectorAll('#m-bottom-nav [data-view-btn]').forEach(b => b.classList.toggle('active', b.dataset.viewBtn === v));
  };

  document.querySelectorAll('#m-bottom-nav [data-view-btn]').forEach(b => {
    b.addEventListener('click', () => window.showView(b.dataset.viewBtn));
  });
  const moreBtn = document.getElementById('m-more-btn');
  const moreSheet = document.getElementById('m-more-sheet');
  const moreClose = document.getElementById('m-more-close');
  if(moreBtn && moreSheet){
    moreBtn.addEventListener('click', () => { moreSheet.hidden = false; });
    if(moreClose) moreClose.addEventListener('click', () => { moreSheet.hidden = true; });
    moreSheet.addEventListener('click', e => { if(e.target === moreSheet) moreSheet.hidden = true; });
    moreSheet.querySelectorAll('[data-more-view]').forEach(b => {
      b.addEventListener('click', () => { moreSheet.hidden = true; window.showView(b.dataset.moreView); });
    });
  }


  // Observe #opt-board so v3 renderer never overwrites v7 redesigned Decisiones cards
  const optBoard = document.getElementById('opt-board');
  if(optBoard){
    const oObs = new MutationObserver(() => {
      if(!optBoard.querySelector('.dec7-card')) renderDecisionesV7();
    });
    oObs.observe(optBoard, { childList: true });
  }
  // Observe #human-team-grid so Equipo cards always have click-to-modal attached
  const hGrid = document.getElementById('human-team-grid');
  function wireEquipoCards(){
    if(!hGrid) return;
    const team = window.GCN_V3?.humanTeam || [];
    hGrid.querySelectorAll('.hcard').forEach((card, i) => {
      const m = team[i]; if(!m) return;
      card.dataset.memberId = m.id;
      if(!card.querySelector('.hcard-click-hint')){
        const hint = document.createElement('div');
        hint.className = 'hcard-click-hint';
        hint.innerHTML = '<span>Ver '+((m.tareas||[]).length)+' tareas clasificadas</span><span>Abrir →</span>';
        card.appendChild(hint);
      }
      card.onclick = () => openMemberModal(m.id);
    });
  }
  if(hGrid){
    const eObs = new MutationObserver(() => wireEquipoCards());
    eObs.observe(hGrid, { childList: true });
  }
  document.querySelectorAll('[data-view-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.viewBtn;
      setTimeout(() => {
        if(v === 'finanzas') renderFinanzasV7();
        if(v === 'decisiones') renderDecisionesV7();
        if(v === 'pipeline') patchPipelineTable();
        if(v === 'equipo') wireEquipoCards();
        document.querySelectorAll('#m-bottom-nav [data-view-btn]').forEach(b => b.classList.toggle('active', b.dataset.viewBtn === v));
      }, 30);
    });
  });
  window.v7ShowView = function(v){
    const b = document.querySelector('[data-view-btn="'+v+'"]');
    if(b) b.click();
    else {
      document.querySelectorAll('[data-view]').forEach(s => s.classList.toggle('active', s.dataset.view===v));
      if(v === 'finanzas') renderFinanzasV7();
      if(v === 'decisiones') renderDecisionesV7();
      if(v === 'pipeline') patchPipelineTable();
      if(v === 'equipo') wireEquipoCards();
    }
  };

  // Initial render pass
  setTimeout(() => {
    renderSaludV7();
    renderFinanzasV7();
    renderDecisionesV7();
    patchPipelineTable();
    wireEquipoCards();
  }, 60);
})();

(function persistV7Decisions() {
  if (typeof DEC === "undefined") return;
  window.DEC = DEC;
  const originalSave = typeof saveDec === "function" ? saveDec : null;
  let last = JSON.stringify(DEC);
  saveDec = function () {
    if (originalSave) originalSave();
    const previous = JSON.parse(last || "{}");
    const current = JSON.stringify(DEC);
    if (current === last) return;
    last = current;
    Object.keys(DEC).forEach((id) => {
      const row = DEC[id];
      if (!row || (row.estado !== "aprobada" && row.estado !== "descartada")) return;
      const before = previous[id];
      if (before && before.estado === row.estado && before.opcion === row.opcion && before.texto === row.texto) return;
      const director = row.por || (typeof drawerDirector !== "undefined" ? drawerDirector : "Eduardo García");
      fetch("/api/optimizations/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optimizacionId: id,
          director,
          status: row.estado === "aprobada" ? "approved" : "dismissed",
          selectedOption: row.opcion || undefined,
          customDecision: row.texto || undefined,
        }),
      }).catch(() => {});
    });
  };
  window.saveDec = saveDec;
  window.__gcnApplyDecisions = function (rows) {
    const currentIds = new Set((window.GCN_V3?.cases || []).map(c => c.id));
    (rows || []).forEach((row) => {
      const lastDecision = row.ultimaDecision;
      if (!lastDecision || (currentIds.size && !currentIds.has(row.id))) return;
      DEC[row.id] = {
        estado: row.estado === "aprobada" ? "aprobada" : row.estado === "descartada" ? "descartada" : "pendiente",
        opcion: lastDecision.opcion || lastDecision.selectedOption || "",
        texto: lastDecision.customDecision || "",
        por: lastDecision.director || "",
        fecha: lastDecision.creadoEn || "",
        historial: row.historial || [],
      };
    });
    window.DEC = DEC;
    last = JSON.stringify(DEC);
    if (typeof renderDecisionesV7 === "function") renderDecisionesV7();
    else if (typeof window.renderOptimizaciones === "function") window.renderOptimizaciones();
  };
})();

