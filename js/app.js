"use strict";
const FUNS=['Docencia','Investigación','Proyección social'];
const EST=['Cumplido','En proceso','En riesgo','Crítico','N/D'];
const ECOL={'Cumplido':'#2E8B57','En proceso':'#C99700','En riesgo':'#DE6A1F','Crítico':'#C0392B','N/D':'#A7B2BF'};
const FCOL={'Docencia':'#0B5C75','Investigación':'#DE6A1F','Proyección social':'#6A4C93'};
const YEARS=[2024,2025,2026];
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=v=>v==null?'N/D':Math.round(v*100)+'%';
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const nf=new Intl.NumberFormat('es-CO');

/* ================= Roles, usuarios y permisos (RNF-4) =================
   scoped: el perfil solo ve y gestiona información de SU programa.        */
const ROLES={
  'Administrador':{views:['tablero','programas','indicadores','registro','planes','auditoria','usuarios'],edit:['registro','plan']},
  'Decano':{views:['tablero','programas','indicadores','planes','auditoria'],edit:['plan']},
  'Director de programa':{views:['tablero','indicadores','registro','planes'],edit:['registro','plan'],scoped:true},
  'Docente':{views:['tablero','indicadores','registro','planes'],edit:['registro'],scoped:true}
};
const PABBR={P0001:'ECO',P0002:'CON',P0003:'EMP',P0004:'IND'};
const PM=Object.fromEntries(D.programs.map(p=>[p.id,p]));
const USERS=[{u:'admin',n:'Administrador del sistema',r:'Administrador'},
             {u:'decano',n:'Decano de la Facultad de Ciencias Económicas',r:'Decano'}];
[['P0001','eco'],['P0002','con'],['P0003','emp'],['P0004','ind']].forEach(([p,a])=>{
  USERS.push({u:'dir.'+a,n:'Director de '+PM[p].prog,r:'Director de programa',prog:p});
  [1,2].forEach(k=>USERS.push({u:'doc.'+a+k,n:'Docente '+k+' de '+PM[p].prog,r:'Docente',prog:p}));});
const ICON={
 tablero:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>',
 programas:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>',
 indicadores:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/></svg>',
 registro:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
 planes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4v17M5 5h12l-2 4 2 4H5"/></svg>',
 auditoria:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 usuarios:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M17 11a3 3 0 1 0 0-6M21.5 19c-.3-2.4-1.7-4-3.8-4.7"/></svg>'
};
function vt(v){const r=ME.r;
  if(v==='tablero') return r==='Decano'?'Panel de la Facultad':(ROLES[r].scoped?'Mi programa':'Tablero de indicadores');
  if(v==='indicadores') return r==='Docente'?'Mis indicadores':(r==='Director de programa'?'Indicadores del programa':'Indicadores');
  return ({programas:'Programas académicos',registro:'Registro de resultados',planes:'Planes de mejoramiento',auditoria:'Auditoría de cambios',usuarios:'Usuarios y perfiles'})[v];}
const MYP=()=>ME&&ROLES[ME.r].scoped?ME.prog:null;
const can=a=>ME&&ROLES[ME.r].edit.includes(a);
const isFac=()=>ME&&(ME.r==='Decano'||ME.r==='Administrador');
/* Quién puede editar o eliminar un indicador */
function canEditInd(i){
  if(isFac()) return true;
  if(!i.custom||i.prog!==ME.prog) return false;
  if(ME.r==='Director de programa') return true;
  if(ME.r==='Docente') return i.by===ME.u;
  return false;}

/* ================= Estado y persistencia ================= */
const KEY='sigi-fceac-v2';
let S={records:{},fichas:{},custom:[],deleted:[],plans:[],audit:[],demo:true,filters:{year:2026,prog:'',fn:''}};
try{const raw=localStorage.getItem(KEY); if(raw) S=Object.assign(S,JSON.parse(raw));}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
let ME=null, VIEW='tablero';
try{const m=sessionStorage.getItem('sigi-me2'); if(m){ME=JSON.parse(m); if(!ROLES[ME.r]) ME=null;}}catch(e){}
const progLabel=p=>p.prog;
const progName=id=>id?(PM[id]?PM[id].prog:id):'Toda la Facultad';

/* Indicadores = catálogo del Plan de Desarrollo (menos eliminados, con ediciones) + creados por usuarios */
const baseInds=()=>D.indicators.filter(i=>!S.deleted.includes(i.id)).map(i=>Object.assign({},i,S.fichas[i.id]||{}));
const INDS=()=>baseInds().concat(S.custom);
const visInds=()=>{const m=MYP();return m?INDS().filter(i=>!i.prog||i.prog===m):INDS();};

/* datos reales del Excel y demostración reproducible */
const REAL={}; D.real.forEach(r=>REAL[r[0]+'|'+r[1]+'|'+r[2]]=r[3]);
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const DEMO={};
(function(){const rnd=mulberry(2026);
  D.programs.forEach(p=>{const base=0.42+rnd()*0.38;
    D.indicators.forEach(i=>{ if(!(i.meta>0)) return;
      YEARS.forEach((y,k)=>{ if(rnd()<0.3) return;
        const ratio=Math.max(0.05,Math.min(1.35,base+k*0.09+(rnd()-0.5)*0.7));
        let v=ratio*i.meta; v=i.meta>=5?Math.round(v):Math.round(v*100)/100;
        DEMO[y+'|'+p.id+'|'+i.id]=v;});});});
})();
function getRes(y,p,i){const k=y+'|'+p+'|'+i;
  if(S.records[k]) return S.records[k].res;
  if(k in REAL) return REAL[k];
  if(S.demo && k in DEMO) return DEMO[k];
  return null;}
function origin(y,p,i){const k=y+'|'+p+'|'+i; if(S.records[k]) return 'Registrado en el sistema'; if(k in REAL) return 'Excel institucional'; if(S.demo&&k in DEMO) return 'Ejemplo (simulado)'; return '—';}
function estado(c){if(c==null) return 'N/D'; if(c>=1) return 'Cumplido'; if(c>=0.8) return 'En proceso'; if(c>=0.6) return 'En riesgo'; return 'Crítico';}

/* ================= Cálculo (RF-5.1) ================= */
function scopeProgs(f){const m=MYP(); return D.programs.filter(p=>m?p.id===m:(!f.prog||p.id===f.prog));}
function rowsFor(year,progs,fn){const out=[],all=INDS();
  for(const p of progs)for(const i of all){ if(i.prog&&i.prog!==p.id) continue; if(fn&&i.fn!==fn) continue;
    const r=getRes(year,p.id,i.id); const c=(r!=null&&i.meta>0)?r/i.meta:null;
    out.push({p,i,r,c,e:estado(c)}); }
  return out;}
function summary(year,progs,fn){const rows=rowsFor(year,progs,fn),byFn={};
  FUNS.forEach(f=>{const rr=rows.filter(x=>x.i.fn===f),cs=rr.filter(x=>x.c!=null).map(x=>x.c);byFn[f]={avg:avg(cs),n:cs.length,total:rr.length};});
  const g=avg(FUNS.map(f=>byFn[f].avg).filter(v=>v!=null));
  return {rows,byFn,global:g,measured:rows.filter(x=>x.c!=null).length,total:rows.length};}

/* ================= Auditoría (RNF-5) ================= */
function audit(acc,ent,det){S.audit.unshift({t:new Date().toISOString(),user:ME?ME.u:'sistema',rol:ME?ME.r+(ME.prog?' · '+PM[ME.prog].prog:''):'—',acc,ent,det:det||''}); S.audit=S.audit.slice(0,500); save();}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2800);}

/* ================= Login (RNF-3) ================= */
const ORDER=['Administrador','Decano','Director de programa','Docente'];
$('#lg-user').innerHTML='<option value="" disabled selected>Seleccione un usuario</option>'+ORDER.map(r=>`<optgroup label="${r==='Director de programa'?'Directores de programa':r==='Docente'?'Docentes':r}">${USERS.filter(u=>u.r===r).map(u=>`<option value="${u.u}">${esc(u.n)} (${u.u})</option>`).join('')}</optgroup>`).join('');
$('#login-form').addEventListener('submit',e=>{e.preventDefault();
  const u=USERS.find(x=>x.u===$('#lg-user').value);
  if(!u){ $('#lg-err').textContent='Seleccione un usuario.'; return;}
  if($('#lg-pass').value!=='udc2026'){ $('#lg-err').textContent='Contraseña incorrecta. Verifique e intente de nuevo.'; audit('Intento de acceso fallido','Sesión',u.u); return;}
  ME=u; try{sessionStorage.setItem('sigi-me2',JSON.stringify(u));}catch(x){}
  audit('Inicio de sesión','Sesión',u.u); VIEW='tablero'; boot();});
$('#logout').addEventListener('click',()=>{audit('Cierre de sesión','Sesión',ME.u);ME=null;try{sessionStorage.removeItem('sigi-me2')}catch(e){} document.body.removeAttribute('data-role'); $('#app').hidden=true;$('#login').style.display='flex';$('#lg-pass').value='';$('#lg-err').textContent='';});

function boot(){
  $('#login').style.display='none'; $('#app').hidden=false;
  document.body.dataset.role=ME.r;
  $('#me').innerHTML=`<b>${esc(ME.n)}</b><span>${ME.r}</span><span class="mp">${ME.prog?esc(PM[ME.prog].prog):'Los cuatro programas'}</span>`;
  $('#who').innerHTML=`<b>${esc(ME.u)}</b> · ${ME.r}`;
  if(!ROLES[ME.r].views.includes(VIEW)) VIEW=ROLES[ME.r].views[0];
  $('#nav').innerHTML=ROLES[ME.r].views.map(v=>`<button data-act="nav" data-v="${v}">${ICON[v]}${vt(v)}</button>`).join('');
  render();
}
function render(){
  $$('#nav button').forEach(b=>{if(b.dataset.v===VIEW)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('#page-title').textContent=vt(VIEW);
  $('#src-demo').setAttribute('aria-pressed',S.demo); $('#src-real').setAttribute('aria-pressed',!S.demo);
  $('#view').innerHTML=({tablero:vTablero,programas:vProgramas,indicadores:vIndicadores,registro:vRegistro,planes:vPlanes,auditoria:vAuditoria,usuarios:vUsuarios})[VIEW]();
  if(VIEW==='registro'&&$('#rg-ind')) updateHint();
  window.scrollTo(0,0);
}

/* ================= Gráficos SVG ================= */
function lineChart(series,years){
  const W=520,H=220,pl=40,pr=16,pt=16,pb=28,xs=i=>pl+(years.length===1?(W-pl-pr)/2:i*(W-pl-pr)/(years.length-1)),max=1.2,ys=v=>pt+(1-Math.min(v,max)/max)*(H-pt-pb);
  let g=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tendencia de cumplimiento por función sustantiva">`;
  [0,0.5,1].forEach(t=>{g+=`<line x1="${pl}" x2="${W-pr}" y1="${ys(t)}" y2="${ys(t)}" stroke="${t===1?'#0B5C75':'#D3DBE5'}" stroke-dasharray="${t===1?'5 4':'0'}"/><text x="${pl-6}" y="${ys(t)+4}" text-anchor="end" font-size="11" fill="#5A6A7E">${t*100}%</text>`;});
  years.forEach((y,i)=>g+=`<text x="${xs(i)}" y="${H-8}" text-anchor="middle" font-size="12" fill="#5A6A7E">${y}</text>`);
  series.forEach(s=>{const pts=s.vals.map((v,i)=>v==null?null:[xs(i),ys(v),v]);
    const path=pts.filter(Boolean).map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
    g+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.5"/>`;
    pts.forEach((p,i)=>{if(p)g+=`<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${s.color}"><title>${s.name} ${years[i]}: ${pct(p[2])}</title></circle>`;});});
  return g+'</svg>';}

/* ================= Componentes de formulario ================= */
function sel(id,label,opts,val,all='Todos',key='filter'){
  return `<div class="field"><label for="${id}">${label}</label><select id="${id}" data-chg="${key}" data-k="${id.replace('f-','')}"><option value="">${all}</option>${opts.map(o=>{const v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return `<option value="${esc(v)}"${String(val)===String(v)?' selected':''}>${esc(t)}</option>`}).join('')}</select></div>`;}
function roleNote(){
  const p=ME.prog?esc(PM[ME.prog].prog):'';
  return ({'Decano':'Vista de Decanatura: consolida los cuatro programas de la Facultad. Use el filtro de programa o la sección Programas para entrar al detalle de uno.',
   'Administrador':'Vista de administración con acceso a los cuatro programas.',
   'Director de programa':`Vista de dirección del programa de <b>${p}</b>. Solo ve los indicadores, resultados y planes de su programa.`,
   'Docente':`Vista docente del programa de <b>${p}</b>. Puede consultar el tablero del programa y crear, editar o eliminar los indicadores que usted registre.`})[ME.r];}

/* ================= Vista: Tablero (RF-5.2, RF-5.3) ================= */
function vTablero(){
  const f=Object.assign({},S.filters), m=MYP(); if(m) f.prog=m;
  const progs=scopeProgs(f), single=progs.length===1, sm=summary(f.year,progs,f.fn), all=summary(f.year,progs,'');
  const sc={}; EST.forEach(e=>sc[e]=0); sm.rows.forEach(r=>sc[r.e]++);
  const tot=sm.total||1;
  let h=`<div class="scope">${roleNote()}</div>`;
  h+=`<div class="notice">${S.demo?'<span class="badge-demo">Datos de ejemplo</span> Los resultados de 2024 a 2026 son simulados para mostrar el tablero completo; el Listado Maestro solo trae un resultado real (Economía, IND-DOC-01). Cambie a «Datos del Excel» para ver únicamente la información real.':'<span class="badge-real">Datos del Excel</span> Solo se muestran los resultados cargados en el Listado Maestro y los registrados en este sistema. La mayoría de los indicadores aparece como N/D hasta que se reporten datos.'}</div>`;
  h+=`<div class="filters">
    ${sel('f-year','Año de medición',YEARS.map(y=>[y,y]),f.year,'—')}
    ${m?'':sel('f-prog','Programa académico',D.programs.map(p=>[p.id,p.prog]),f.prog,'Los cuatro programas')}
    ${sel('f-fn','Función sustantiva',FUNS,f.fn,'Todas')}
  </div>`;
  const gl=sm.global;
  h+=`<section class="hero" aria-label="Cumplimiento global">
    <div class="hero-main"><p class="hero-label">${single?'Cumplimiento del programa':'Cumplimiento global'} ${f.year}${f.fn?' · '+esc(f.fn):''}</p>
      <div class="hero-num">${gl==null?'N/D':Math.round(gl*100)+'<small>%</small>'}</div>
      <p class="hero-sub">${nf.format(sm.measured)} de ${nf.format(sm.total)} indicadores con resultado en ${single?'el programa de '+esc(progs[0].prog):'los 4 programas de la Facultad'}</p></div>
    <div class="hero-strip"><h2>Estado de los indicadores</h2>
      <div class="strip" role="img" aria-label="Distribución de estados">${EST.filter(e=>sc[e]).map(e=>`<div style="width:${sc[e]/tot*100}%;background:${ECOL[e]}" title="${e}: ${sc[e]}">${sc[e]/tot>0.06?(e==='N/D'?'':Math.round(sc[e]/tot*100)+'%'):''}</div>`).join('')}</div>
      <div class="legend">${EST.map(e=>`<span><i style="background:${ECOL[e]}"></i>${e} · ${nf.format(sc[e])}</span>`).join('')}</div></div>
  </section>`;
  h+=`<div class="grid2"><section class="panel"><h2>Cumplimiento por función sustantiva</h2><p class="hint">Seleccione una función para filtrar el resto del tablero.</p>`;
  FUNS.forEach(fn=>{const b=all.byFn[fn];
    h+=`<button class="fnrow" data-act="setfn" data-fn="${fn}" aria-pressed="${f.fn===fn}"><span class="nm">${fn}<small>${b.n} de ${b.total} medidos</small></span><span class="bar"><i style="width:${Math.min(100,(b.avg||0)*100)}%;background:${FCOL[fn]}"></i></span><span class="pc">${pct(b.avg)}</span></button>`;});
  if(f.fn) h+=`<p class="strategy"><b>Estrategia del Plan de Desarrollo:</b> ${esc(D.strategies[f.fn]||'')}</p><p style="margin:8px 6px 0"><button class="btn ghost sm" data-act="setfn" data-fn="">Quitar filtro de función</button></p>`;
  h+=`</section><section class="panel"><h2>Tendencia entre periodos</h2><p class="hint">Cumplimiento promedio por función en el alcance seleccionado.</p>`;
  const tr=YEARS.map(y=>summary(y,progs,''));
  const series=FUNS.map(fn=>({name:fn,color:FCOL[fn],vals:tr.map(t=>t.byFn[fn].avg)}));
  h+=lineChart(series,YEARS);
  h+=`<div class="legend" style="color:#27385C;margin-top:4px">${FUNS.map(fn=>`<span><i style="background:${FCOL[fn]}"></i>${fn}</span>`).join('')}<span class="dim">Línea punteada: meta (100%)</span></div>`;
  if(tr.filter(t=>t.global!=null).length<2) h+=`<p class="dim" style="font-size:13px;margin:8px 0 0">Con los datos del Excel solo existe el periodo 2026. Active los datos de ejemplo para ver la comparación entre años.</p>`;
  h+=`</section></div>`;
  const byInd={}; sm.rows.forEach(r=>{(byInd[r.i.id]=byInd[r.i.id]||{i:r.i,cs:[]}); if(r.c!=null) byInd[r.i.id].cs.push(r.c);});
  h+=`<section class="panel" style="margin-bottom:18px"><h2>Mapa de indicadores</h2><p class="hint">Cada casilla es un indicador; el color es el estado del cumplimiento promedio en el alcance. Los indicadores creados por usuarios aparecen junto a los del Plan de Desarrollo. Haga clic para ver el detalle.</p>`;
  FUNS.filter(fn=>!f.fn||fn===f.fn).forEach(fn=>{
    const list=Object.values(byInd).filter(o=>o.i.fn===fn);
    h+=`<div class="tiles-h">${fn}</div><div class="tiles">`;
    list.forEach(o=>{const a=avg(o.cs),e=estado(a);
      h+=`<button class="tile" data-e="${e}" data-act="tile" data-id="${o.i.id}" title="${esc(o.i.comp)} — ${e}"><b>${esc(o.i.id.replace(/^IND-/,''))}</b><span>${pct(a)}</span></button>`;});
    h+=`</div>`;});
  h+=`</section>`;
  if(!single){
    const prs=progs.map(p=>{const rr=sm.rows.filter(r=>r.p.id===p.id);const fv={};FUNS.forEach(fn=>fv[fn]=avg(rr.filter(r=>r.i.fn===fn&&r.c!=null).map(r=>r.c)));const al=avg(rr.filter(r=>r.c!=null).map(r=>r.c));return {p,fv,all:al,n:rr.filter(r=>r.c!=null).length,t:rr.length};}).sort((a,b)=>(b.all??-1)-(a.all??-1));
    const cell=v=>`<td><span class="pill" data-e="${estado(v)}">${pct(v)}</span></td>`;
    h+=`<section class="panel" style="margin-bottom:18px"><h2>Comparación entre programas</h2><p class="hint">Cumplimiento promedio por función sustantiva, ordenado de mayor a menor cumplimiento global.</p><div class="tablewrap"><table><thead><tr><th>Programa</th>${FUNS.map(x=>`<th>${x}</th>`).join('')}<th>Global</th><th>Indicadores medidos</th></tr></thead><tbody>${prs.map(o=>`<tr><td><b>${esc(o.p.prog)}</b></td>${FUNS.map(x=>cell(o.fv[x])).join('')}${cell(o.all)}<td>${o.n} de ${o.t}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  const al=sm.rows.filter(r=>r.e==='Crítico'||r.e==='En riesgo').sort((a,b)=>a.c-b.c).slice(0,10);
  h+=`<section class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h2>Alertas tempranas</h2><p class="hint" style="margin:0 0 12px">Indicadores en estado crítico o en riesgo con menor cumplimiento (máximo 10).</p></div><button class="btn ghost sm" data-act="export">Exportar CSV del alcance</button></div>`;
  if(!al.length) h+=`<div class="empty">No hay indicadores en riesgo o críticos en este alcance.</div>`;
  else h+=`<div class="tablewrap"><table><thead><tr><th>Estado</th><th>Programa</th><th>Indicador</th><th>Resultado / Meta</th><th>Cumpl.</th><th></th></tr></thead><tbody>${al.map(r=>`<tr><td><span class="pill" data-e="${r.e}">${r.e}</span></td><td>${esc(r.p.prog)}</td><td>${esc(r.i.id)} · ${esc(r.i.comp)}</td><td>${nf.format(r.r)} / ${nf.format(r.i.meta)}</td><td><b>${pct(r.c)}</b></td><td>${can('plan')?`<button class="btn sm" data-act="plan-new" data-p="${r.p.id}" data-i="${r.i.id}">Crear plan de mejoramiento</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
  return h+`</section>`;}

/* ================= Vista: Programas (Decano y Administrador) ================= */
function vProgramas(){
  const f=S.filters;
  let h=`<div class="scope">${roleNote()}</div><div class="filters">${sel('f-year','Año de medición',YEARS.map(y=>[y,y]),f.year,'—')}</div><div class="progs">`;
  D.programs.forEach(p=>{const sm=summary(f.year,[p],''), al=sm.rows.filter(r=>r.e==='Crítico'||r.e==='En riesgo').length, e=estado(sm.global);
    const own=INDS().filter(i=>i.custom&&i.prog===p.id).length;
    h+=`<article class="progcard"><header><h2>${esc(p.prog)}</h2><span class="pill" data-e="${e}">${e}</span></header>
      <div class="pnum">${pct(sm.global)}</div>
      ${FUNS.map(fn=>`<div class="mini"><span>${fn}</span><span class="bar"><i style="width:${Math.min(100,(sm.byFn[fn].avg||0)*100)}%;background:${FCOL[fn]}"></i></span><span class="pc">${pct(sm.byFn[fn].avg)}</span></div>`).join('')}
      <p class="dim" style="margin:4px 0">${sm.measured} de ${sm.total} indicadores medidos · ${al} en alerta · ${own} propios del programa</p>
      <button class="btn sm" data-act="goprog" data-p="${p.id}">Ver tablero del programa</button></article>`;});
  return h+`</div>`;}

/* ================= Vista: Indicadores — crear, editar y eliminar ================= */
const RESP={'Docencia':'Coordinación Académica','Investigación':'Coordinación de Investigación','Proyección social':'Coordinación de Extensión'};
function ficha(i){const prop=i.meta!=null&&i.meta<=1;
  return Object.assign({
    obj:`Medir el avance del componente «${i.comp}» frente a la meta definida para el indicador.`,
    def:i.name, tipo:prop?'Proporción / porcentaje':'Número absoluto', formula:'Cumplimiento = Resultado ÷ Meta',
    vars:'Resultado (R): valor reportado en el periodo. Meta (M): meta del indicador.',
    sens:'Ascendente (a mayor valor, mejor desempeño)', medio:'Documento de soporte cargado en el repositorio de evidencias',
    per:'Anual', resp:RESP[i.fn]||'', crit:'Cumplido ≥ 100%; En proceso 80% a 99%; En riesgo 60% a 79%; Crítico < 60%.',
    riesgo:'Reporte extemporáneo de la fuente; datos sin soporte documental; definiciones distintas entre programas.'},i);}
function vIndicadores(){
  const f=S.filters, m=MYP(), fn=f.fnF||'', sc=f.scopeF||'';
  const list=visInds().filter(i=>(!fn||i.fn===fn)&&(!sc||(sc==='FAC'?!i.prog:i.prog===sc)));
  const rule=({'Decano':'Puede crear indicadores para toda la Facultad o para un programa, y editar o eliminar cualquier indicador, incluidos los del Plan de Desarrollo.',
    'Administrador':'Puede crear, editar y eliminar cualquier indicador.',
    'Director de programa':'Puede crear indicadores para su programa y editar o eliminar los de su programa. Los del Plan de Desarrollo son de solo lectura.',
    'Docente':'Puede crear indicadores para su programa y editar o eliminar únicamente los que usted creó. Los demás son de solo lectura.'})[ME.r];
  let h=`<div class="scope">${rule}</div><div class="toolbar"><div class="filters" style="flex:1;margin:0">${sel('f-fnF','Función sustantiva',FUNS,fn,'Todas','filterF')}${m?'':sel('f-scopeF','Alcance',[['FAC','Toda la Facultad'],...D.programs.map(p=>[p.id,p.prog])],sc,'Todos','filterS')}</div>
    <button class="btn" data-act="ind-new">+ Nuevo indicador</button>${isFac()&&S.deleted.length?`<button class="btn ghost" data-act="ind-restore">Restaurar eliminados (${S.deleted.length})</button>`:''}</div>`;
  h+=`<p class="dim" style="margin:0 0 10px">${list.length} indicadores · ${list.filter(i=>i.custom).length} creados por usuarios</p>`;
  if(!list.length) return h+`<div class="empty">No hay indicadores con estos filtros.</div>`;
  h+=`<section class="panel"><div class="tablewrap"><table><thead><tr><th>Código</th><th>Alcance</th><th>Función</th><th>Componente</th><th>Indicador</th><th>Meta</th><th>Origen</th><th>Acciones</th></tr></thead><tbody>`;
  list.forEach(i=>{const ed=canEditInd(i);
    h+=`<tr><td><b>${esc(i.id)}</b></td><td>${i.prog?esc(progName(i.prog)):'<span class="dim">Toda la Facultad</span>'}</td><td>${i.fn}</td><td>${esc(i.comp)}</td><td>${esc(i.name)}</td><td>${i.meta==null?'<span class="dim">Sin meta</span>':nf.format(i.meta)}</td>
      <td>${i.custom?`<span class="tag${i.by===ME.u?' own':''}">${i.by===ME.u?'Creado por usted':'Creado por '+esc(i.by)}</span>`:'<span class="tag">Plan de Desarrollo</span>'}</td>
      <td><div class="row-actions"><button class="btn ghost sm" data-act="ficha-open" data-id="${esc(i.id)}">${ed?'Editar':'Ver'}</button>${ed?`<button class="btn danger sm" data-act="ind-del" data-id="${esc(i.id)}">Eliminar</button>`:''}</div></td></tr>`;});
  return h+`</tbody></table></div></section>`;}

function indModal(id){
  const isNew=!id;
  const i=isNew?{id:'',fn:'Docencia',comp:'',name:'',meta:null,medida:'',lb:'0',ref:'',custom:true,prog:MYP()||''}:INDS().find(x=>x.id===id);
  if(!i){toast('El indicador ya no existe');return;}
  const f=ficha(i), ed=isNew||canEditInd(i), locked=!isNew&&!i.custom;
  const t=(k,l,v,o={})=>`<div class="field${o.full?' full':''}"><label for="fi-${k}">${l}</label>${o.ta?`<textarea id="fi-${k}" ${ed?'':'readonly'}>${esc(v)}</textarea>`:`<input id="fi-${k}" value="${esc(v??'')}" ${(ed&&!o.lock)?'':'readonly'}>`}<div class="err" id="er-${k}"></div></div>`;
  const s=(k,l,opts,v,dis,full)=>`<div class="field${full?' full':''}"><label for="fi-${k}">${l}</label><select id="fi-${k}" ${dis?'disabled':''}>${opts.map(o=>{const a=Array.isArray(o)?o[0]:o,b=Array.isArray(o)?o[1]:o;return `<option value="${esc(a)}"${a===v?' selected':''}>${esc(b)}</option>`}).join('')}</select></div>`;
  const alc=isNew?(isFac()?s('prog','Alcance del indicador',[['','Toda la Facultad (aplica a los 4 programas)'],...D.programs.map(p=>[p.id,p.prog])],i.prog,false,true)
      :`<div class="field full"><label>Alcance del indicador</label><input value="${esc(progName(MYP()))}" readonly></div>`)
    :`<div class="field full"><label>Alcance del indicador</label><input value="${esc(progName(i.prog))}" readonly></div>`;
  $('#modal').innerHTML=`<h2>${isNew?'Nuevo indicador':esc(i.id)+' · '+esc(i.comp)}</h2><p class="sub">${isNew?'Complete la ficha técnica. El código se asigna automáticamente.':esc(i.fn)+' · '+(i.custom?'Creado por '+esc(i.by):'Plan de Desarrollo Estratégico')}${ed?'':' · Solo lectura para su perfil'}</p>
  <div class="form-grid">${alc}
  ${s('fn','Función sustantiva',FUNS,i.fn,!ed||locked)}${t('comp','Componente',i.comp,{lock:locked})}
  ${t('name','Nombre del indicador',f.name,{full:1,ta:1})}${t('obj','Objetivo',f.obj,{full:1,ta:1})}${t('def','Definición',f.def,{full:1,ta:1})}
  ${t('tipo','Tipo',f.tipo)}${t('medida','Unidad de medida',f.medida)}${t('formula','Fórmula de cálculo',f.formula,{full:1})}${t('vars','Variables',f.vars,{full:1,ta:1})}
  ${t('sens','Sentido esperado',f.sens,{full:1})}${t('medio','Medio de verificación',f.medio,{full:1})}
  ${t('lb','Línea base',f.lb)}${t('meta','Meta',f.meta==null?'':f.meta)}${s('per','Periodicidad',['Mensual','Trimestral','Semestral','Anual'],f.per,!ed)}${t('resp','Responsable',f.resp)}${t('ref','Fuente',f.ref,{full:1})}
  ${t('crit','Criterios de interpretación',f.crit,{full:1,ta:1})}${t('riesgo','Riesgos asociados a la calidad del dato',f.riesgo,{full:1,ta:1})}</div>
  <div class="actions"><button class="btn ghost" data-act="close">${ed?'Cancelar':'Cerrar'}</button>${(ed&&!isNew)?`<button class="btn danger" data-act="ind-del" data-id="${esc(id)}">Eliminar</button>`:''}${ed?`<button class="btn" data-act="ind-save" data-id="${esc(id||'')}">${isNew?'Crear indicador':'Guardar cambios'}</button>`:''}</div>`;
  openModal();}
function saveInd(id){
  const isNew=!id, g=k=>$('#fi-'+k).value.trim(); let ok=true; $$('.err').forEach(e=>e.textContent='');
  const err=(k,m)=>{$('#er-'+k).textContent=m;ok=false;};
  if(g('name').length<10) err('name','El nombre debe tener al menos 10 caracteres.');
  if(!g('comp')) err('comp','Indique el componente al que pertenece.');
  if(!g('formula')) err('formula','La fórmula de cálculo es obligatoria.');
  if(!g('resp')) err('resp','Indique el responsable del indicador.');
  if(!g('ref')) err('ref','Indique la fuente de la información.');
  const meta=g('meta'); if(meta!==''&&!(Number(meta)>0)) err('meta','La meta debe ser un número mayor que cero, o quedar vacía si no se define.');
  if(g('lb')==='') err('lb','Ingrese la línea base (use 0 si no existe).');
  if(!ok) return;
  const nv={name:g('name'),obj:g('obj'),def:g('def'),tipo:g('tipo'),medida:g('medida'),formula:g('formula'),vars:g('vars'),lb:g('lb'),meta:meta===''?null:Number(meta),sens:g('sens'),medio:g('medio'),per:$('#fi-per').value,resp:g('resp'),ref:g('ref'),crit:g('crit'),riesgo:g('riesgo')};
  if(isNew){
    const prog=$('#fi-prog')?$('#fi-prog').value:(MYP()||''), pre=prog?PABBR[prog]:'FAC';
    const n=Math.max(0,...S.custom.filter(x=>x.id.startsWith(pre+'-')).map(x=>Number(x.id.split('-')[1])||0))+1;
    const nid=pre+'-'+String(n).padStart(2,'0');
    S.custom.push(Object.assign({id:nid,fn:$('#fi-fn').value,comp:g('comp'),custom:true,prog,by:ME.u,at:new Date().toISOString()},nv));
    audit('Creó indicador',nid,`${progName(prog)} · ${nv.name}`); toast('Indicador '+nid+' creado');
  }else{
    const cur=INDS().find(x=>x.id===id); if(!canEditInd(cur)){toast('Su perfil no puede editar este indicador');return;}
    const prev=ficha(cur), ch=Object.keys(nv).filter(k=>String(nv[k]??'')!==String(prev[k]??''));
    if(cur.custom){const ix=S.custom.findIndex(x=>x.id===id);Object.assign(S.custom[ix],nv,{fn:$('#fi-fn').value,comp:g('comp')});}
    else S.fichas[id]=Object.assign({},S.fichas[id]||{},nv);
    audit('Modificó indicador',id,ch.length?'Campos: '+ch.join(', '):'Sin cambios'); toast('Cambios guardados');
  }
  save(); closeModal(); render();}
function delModal(id){
  const i=INDS().find(x=>x.id===id); if(!i||!canEditInd(i)) return;
  const n=Object.keys(S.records).filter(k=>k.split('|')[2]===id).length;
  $('#modal').innerHTML=`<h2>Eliminar indicador</h2><p class="sub">${esc(i.id)} · ${esc(i.comp)}</p>
  <p>¿Confirma que desea eliminar el indicador <b>${esc(i.name)}</b>?${i.custom?` Se borrarán también los ${n} resultado${n===1?'':'s'} registrados y los planes de mejoramiento asociados.`:' Es un indicador del Plan de Desarrollo: se ocultará para todos los programas y podrá restaurarlo desde la lista de indicadores.'}</p>
  <div class="actions"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn dangerfill" data-act="ind-del-ok" data-id="${esc(id)}">Sí, eliminar</button></div>`; openModal();}
function delInd(id){
  const i=INDS().find(x=>x.id===id); if(!i||!canEditInd(i)) return;
  if(i.custom){S.custom=S.custom.filter(x=>x.id!==id); Object.keys(S.records).forEach(k=>{if(k.split('|')[2]===id) delete S.records[k];}); S.plans=S.plans.filter(p=>p.i!==id);}
  else S.deleted.push(id);
  save(); audit('Eliminó indicador',id,i.name); closeModal(); toast('Indicador eliminado'); render();}

/* ================= Vista: Registro de resultados (RF-2 a RF-4, RF-6.1) ================= */
function indOptions(pid){const all=INDS();
  return FUNS.map(fn=>{const l=all.filter(i=>i.fn===fn&&(!i.prog||i.prog===pid));return l.length?`<optgroup label="${fn}">${l.map(i=>`<option value="${esc(i.id)}">${esc(i.id)} · ${esc(i.comp)}</option>`).join('')}</optgroup>`:'';}).join('');}
function vRegistro(){
  const m=MYP(), ed=can('registro'), progs=m?D.programs.filter(p=>p.id===m):D.programs;
  let h=`<div class="notice">Cada resultado exige un documento de soporte (repositorio de evidencias). El sistema registra el nombre y el tamaño del archivo adjunto.${m?' Su perfil solo puede reportar para: <b>'+esc(progName(m))+'</b>.':''}</div>`;
  if(!ed) h+=`<div class="empty">Su perfil solo puede consultar. Solicite acceso de digitación al Administrador.</div>`;
  else h+=`<section class="panel"><h2>Nuevo resultado</h2><p class="hint">El cumplimiento se calcula automáticamente como resultado ÷ meta. La lista incluye los indicadores del Plan de Desarrollo y los creados para el programa.</p>
    <div class="form-grid">
      <div class="field"><label for="rg-year">Año</label><select id="rg-year">${YEARS.map(y=>`<option${y===2026?' selected':''}>${y}</option>`).join('')}</select></div>
      <div class="field"><label for="rg-prog">Programa académico</label><select id="rg-prog" data-chg="reg-prog">${progs.map(p=>`<option value="${p.id}">${esc(p.prog)}</option>`).join('')}</select></div>
      <div class="field full"><label for="rg-ind">Indicador</label><select id="rg-ind" data-chg="reg-ind">${indOptions(progs[0].id)}</select><div class="dim" id="rg-hint" style="font-size:13px;margin-top:4px"></div></div>
      <div class="field"><label for="rg-res">Resultado</label><input id="rg-res" type="number" step="any" min="0" inputmode="decimal"><div class="err" id="er-res"></div></div>
      <div class="field"><label for="rg-ev">Documento de soporte</label><input id="rg-ev" type="file"><div class="err" id="er-ev"></div></div>
      <div class="field full"><label for="rg-obs">Observaciones</label><textarea id="rg-obs"></textarea></div>
    </div><div class="actions"><button class="btn" data-act="reg-save">Guardar resultado</button></div></section>`;
  const mine=Object.entries(S.records).filter(([k])=>!m||k.split('|')[1]===m).sort((a,b)=>b[1].at.localeCompare(a[1].at)).slice(0,10);
  h+=`<section class="panel" style="margin-top:18px"><h2>Últimos resultados registrados</h2>`;
  h+=mine.length?`<div class="tablewrap"><table><thead><tr><th>Año</th><th>Programa</th><th>Indicador</th><th>Resultado</th><th>Soporte</th><th>Registró</th></tr></thead><tbody>${mine.map(([k,v])=>{const [y,p,i]=k.split('|');return `<tr><td>${y}</td><td>${esc(progName(p))}</td><td>${esc(i)}</td><td>${nf.format(v.res)}</td><td>${esc(v.ev.name)}</td><td>${esc(v.by)}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="empty">Todavía no se han registrado resultados desde este sistema.</div>`;
  return h+`</section>`;}
function updateHint(){const i=INDS().find(x=>x.id===$('#rg-ind').value); if(!i){$('#rg-hint').textContent='';return;} $('#rg-hint').textContent=i.meta>0?`Meta: ${nf.format(i.meta)} (${i.medida||'sin unidad'}). Línea base: ${i.lb}.${i.meta<=1?' Ingrese la proporción: 0,5 equivale a 50%.':''}`:'Este indicador no tiene meta definida; edite su ficha para asignarle una.';}
function saveRes(){
  $$('.err').forEach(e=>e.textContent=''); let ok=true;
  const y=$('#rg-year').value,p=$('#rg-prog').value,id=$('#rg-ind').value,i=INDS().find(x=>x.id===id),v=$('#rg-res').value,file=$('#rg-ev').files[0];
  if(MYP()&&p!==MYP()){toast('Su perfil solo puede registrar resultados de su programa');return;}
  if(!i){$('#er-res').textContent='Seleccione un indicador.';return;}
  if(!(i.meta>0)){$('#er-res').textContent='Este indicador no tiene meta; no se puede calcular el cumplimiento.';ok=false;}
  else if(v===''||isNaN(Number(v))||Number(v)<0){$('#er-res').textContent='Ingrese un resultado numérico igual o mayor que cero.';ok=false;}
  else if(i.meta<=1&&Number(v)>1.5){$('#er-res').textContent='Este indicador es una proporción; ingrese un valor entre 0 y 1,5.';ok=false;}
  if(!file){$('#er-ev').textContent='Adjunte el documento de soporte del resultado.';ok=false;}
  if(!ok) return;
  const k=y+'|'+p+'|'+id, prev=k in S.records||k in REAL;
  S.records[k]={res:Number(v),ev:{name:file.name,size:file.size},obs:$('#rg-obs').value.trim(),by:ME.u,at:new Date().toISOString()};
  audit(prev?'Modificó resultado':'Registró resultado',id,`${y} · ${PM[p].prog} · valor ${v} · soporte ${file.name}`); toast('Resultado guardado'); render();}

/* ================= Vista: Planes de mejoramiento (RF-6.2) ================= */
function planModal(p,i){
  const ind=INDS().find(x=>x.id===i);
  $('#modal').innerHTML=`<h2>Plan de mejoramiento</h2><p class="sub">${esc(progName(p))} · ${esc(i)} · ${esc(ind?ind.comp:'')}</p>
  <div class="form-grid"><div class="field full"><label for="pl-acc">Acción de mejora</label><textarea id="pl-acc"></textarea><div class="err" id="er-acc"></div></div>
  <div class="field"><label for="pl-resp">Responsable</label><input id="pl-resp"><div class="err" id="er-resp"></div></div>
  <div class="field"><label for="pl-fecha">Fecha límite</label><input id="pl-fecha" type="date"><div class="err" id="er-fecha"></div></div></div>
  <div class="actions"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="plan-save" data-p="${p}" data-i="${esc(i)}">Crear plan</button></div>`; openModal();}
function savePlan(p,i){
  $$('.err').forEach(e=>e.textContent=''); let ok=true;
  const a=$('#pl-acc').value.trim(),r=$('#pl-resp').value.trim(),d=$('#pl-fecha').value;
  if(a.length<15){$('#er-acc').textContent='Describa la acción con al menos 15 caracteres.';ok=false;}
  if(!r){$('#er-resp').textContent='Indique quién es el responsable.';ok=false;}
  if(!d||d<new Date().toISOString().slice(0,10)){$('#er-fecha').textContent='Elija una fecha límite que no sea anterior a hoy.';ok=false;}
  if(!ok) return;
  S.plans.unshift({id:'PM-'+String(Date.now()).slice(-6),year:S.filters.year,p,i,acc:a,resp:r,fecha:d,estado:'Abierto',by:ME.u}); save();
  audit('Creó plan de mejoramiento',i,`${PM[p].prog} · responsable ${r}`); closeModal(); toast('Plan creado'); VIEW='planes'; render();}
function vPlanes(){
  const ed=can('plan'), m=MYP();
  const rows=S.plans.map((pl,ix)=>({pl,ix})).filter(o=>!m||o.pl.p===m);
  if(!rows.length) return `<div class="scope">${roleNote()}</div><div class="empty">Aún no hay planes de mejoramiento${m?' para su programa':''}. ${ed?'Cree uno desde la tabla de alertas tempranas del tablero.':'Aparecerán aquí cuando la dirección del programa los cree a partir de una alerta.'}</div>`;
  return `<div class="scope">${roleNote()}</div><section class="panel"><div class="tablewrap"><table><thead><tr><th>Código</th><th>Programa</th><th>Indicador</th><th>Acción</th><th>Responsable</th><th>Fecha límite</th><th>Estado</th></tr></thead><tbody>${rows.map(({pl,ix})=>`<tr><td><b>${pl.id}</b></td><td>${esc(progName(pl.p))}</td><td>${esc(pl.i)}</td><td>${esc(pl.acc)}</td><td>${esc(pl.resp)}</td><td>${pl.fecha}</td><td>${ed?`<select data-chg="plan-state" data-ix="${ix}" aria-label="Estado del plan ${pl.id}">${['Abierto','En curso','Cerrado'].map(s=>`<option${s===pl.estado?' selected':''}>${s}</option>`).join('')}</select>`:pl.estado}</td></tr>`).join('')}</tbody></table></div></section>`;}

/* ================= Vistas: Auditoría y Usuarios ================= */
function vAuditoria(){
  if(!S.audit.length) return `<div class="empty">Todavía no hay movimientos registrados.</div>`;
  return `<div class="notice">El registro conserva quién creó, modificó o eliminó un dato y cuándo. Se muestran los últimos 500 movimientos.</div><section class="panel"><div class="tablewrap"><table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Perfil</th><th>Acción</th><th>Elemento</th><th>Detalle</th></tr></thead><tbody>${S.audit.map(a=>`<tr><td style="white-space:nowrap">${new Date(a.t).toLocaleString('es-CO')}</td><td>${esc(a.user)}</td><td>${esc(a.rol)}</td><td>${esc(a.acc)}</td><td>${esc(a.ent)}</td><td>${esc(a.det)}</td></tr>`).join('')}</tbody></table></div></section>`;}
function vUsuarios(){
  const what=r=>({'Administrador':'Ve los 4 programas; gestiona indicadores, resultados y planes.','Decano':'Ve los 4 programas; gestiona todos los indicadores y planes; consulta la auditoría.','Director de programa':'Solo su programa: tablero, indicadores propios, resultados y planes.','Docente':'Solo su programa: tablero, indicadores que crea y registro de resultados.'})[r];
  return `<div class="notice">Contraseña de todos los usuarios: <b>udc2026</b>.</div><section class="panel"><div class="tablewrap"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Perfil</th><th>Programa</th><th>Alcance del perfil</th></tr></thead><tbody>${USERS.map(u=>`<tr><td><b>${u.u}</b></td><td>${esc(u.n)}</td><td>${u.r}</td><td>${u.prog?esc(PM[u.prog].prog):'Todos'}</td><td>${what(u.r)}</td></tr>`).join('')}</tbody></table></div></section>`;}

/* ================= Modal, acciones y eventos ================= */
function openModal(){$('#modal-bg').classList.add('on');}
function closeModal(){$('#modal-bg').classList.remove('on');}
function tileModal(id){
  const f=Object.assign({},S.filters), sm=summary(f.year,scopeProgs(f),''), rows=sm.rows.filter(r=>r.i.id===id);
  if(!rows.length) return;
  const i=rows[0].i, cs=rows.filter(r=>r.c!=null).map(r=>r.c), a=avg(cs), e=estado(a);
  const cnt={}; EST.forEach(x=>cnt[x]=0); rows.forEach(r=>cnt[r.e]++);
  $('#modal').innerHTML=`<h2>${esc(i.id)} · ${esc(i.comp)}</h2><p class="sub">${i.fn} · ${i.prog?esc(progName(i.prog)):'Toda la Facultad'}</p><p style="margin:0 0 14px">${esc(i.name)}</p>
  <dl class="kv"><dt>Meta</dt><dd>${i.meta==null?'Sin meta definida':nf.format(i.meta)+' ('+esc(i.medida||'sin unidad')+')'}</dd><dt>Línea base</dt><dd>${esc(i.lb)}</dd><dt>Cumplimiento ${f.year}</dt><dd><span class="pill" data-e="${e}">${e}</span> &nbsp;<b>${pct(a)}</b> promedio en ${cs.length} de ${rows.length} programas</dd><dt>Distribución</dt><dd>${EST.filter(x=>cnt[x]).map(x=>`${x}: ${cnt[x]}`).join(' · ')}</dd><dt>Fuente</dt><dd>${esc(i.ref)}</dd></dl>
  <div class="actions"><button class="btn ghost" data-act="close">Cerrar</button><button class="btn" data-act="ficha-open" data-id="${esc(i.id)}">${canEditInd(i)?'Editar indicador':'Ver ficha técnica'}</button></div>`; openModal();}
function exportCSV(){
  const f=Object.assign({},S.filters), rows=rowsFor(f.year,scopeProgs(f),f.fn);
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const csv=['Año,Facultad,Programa,ID_Indicador,Función,Indicador,Meta,Resultado,Cumplimiento,Estado,Origen']
   .concat(rows.map(r=>[f.year,r.p.fac,r.p.prog,r.i.id,r.i.fn,r.i.name,r.i.meta??'',r.r??'',r.c==null?'N/D':r.c.toFixed(4),r.e,origin(f.year,r.p.id,r.i.id)].map(q).join(','))).join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})); a.download=`indicadores_${f.year}.csv`; a.click();
  audit('Exportó reporte CSV','Tablero',`${rows.length} filas`); toast('Reporte exportado');}
const ACT={
  nav:t=>{VIEW=t.dataset.v;render();},
  src:t=>{S.demo=t.dataset.v==='demo';save();render();},
  setfn:t=>{S.filters.fn=S.filters.fn===t.dataset.fn?'':t.dataset.fn;save();render();},
  tile:t=>tileModal(t.dataset.id),
  goprog:t=>{S.filters.prog=t.dataset.p;save();VIEW='tablero';$('#nav').querySelector('[data-v="tablero"]');render();},
  'ficha-open':t=>indModal(t.dataset.id),
  'ind-new':()=>indModal(''),
  'ind-save':t=>saveInd(t.dataset.id),
  'ind-del':t=>delModal(t.dataset.id),
  'ind-del-ok':t=>delInd(t.dataset.id),
  'ind-restore':()=>{const n=S.deleted.length;S.deleted=[];save();audit('Restauró indicadores eliminados','Catálogo',n+' indicadores');toast('Indicadores restaurados');render();},
  'reg-save':()=>saveRes(),
  'plan-new':t=>planModal(t.dataset.p,t.dataset.i),
  'plan-save':t=>savePlan(t.dataset.p,t.dataset.i),
  export:()=>exportCSV(),
  close:closeModal
};
const CHG={
  filter:t=>{const k=t.dataset.k; S.filters[k]=k==='year'?(Number(t.value)||2026):t.value; save();render();},
  filterF:t=>{S.filters.fnF=t.value;save();render();},
  filterS:t=>{S.filters.scopeF=t.value;save();render();},
  'reg-prog':t=>{$('#rg-ind').innerHTML=indOptions(t.value);updateHint();},
  'reg-ind':()=>updateHint(),
  'plan-state':t=>{const pl=S.plans[Number(t.dataset.ix)];const old=pl.estado;pl.estado=t.value;save();audit('Cambió estado de plan',pl.id,`${old} → ${t.value}`);toast('Estado actualizado');}
};
document.addEventListener('click',e=>{
  if(e.target.id==='modal-bg'){closeModal();return;}
  const t=e.target.closest('[data-act]'); if(t&&ACT[t.dataset.act]) ACT[t.dataset.act](t,e);});
document.addEventListener('change',e=>{const t=e.target.closest('[data-chg]'); if(t&&CHG[t.dataset.chg]) CHG[t.dataset.chg](t,e);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});

if(ME){boot();}
