const EJEMPLO = `###Máquina de Turing para calcular complemento a2###
Q={q0,q1,q2,q3}
Σ={0,1}
T={0,1}
q0=q0
B=%
F={q3}
δ (q0,0)=(q0,1,R)
δ (q0,1)=(q0,0,R)
δ (q0,%)=(q1,%,L)
δ (q1,0)=(q3,1,R)
δ (q1,1)=(q2,0,L)
δ (q2,1)=(q2,0,L)
δ (q2,0)=(q3,1,S)
δ (q2,%)=(q3,1,S)`;

const $ = id => document.getElementById(id);
const MAXPASOS = 10000;
let M = null, S = null, timer = null;

/* ---------- Lectura / validación del txt ---------- */
const BLANCOS=['%','☐'];   // ambos se aceptan como símbolo de espacio en blanco
function parsear(texto){
  const m={Q:[],Sigma:[],T:[],q0:null,B:null,F:[],delta:new Map(),rules:[],titulo:''};
  const lista = s => s.split(',').map(x=>x.trim()).filter(Boolean);
  const lineas = texto.replace(/\r/g,'').split('\n');
  lineas.forEach((raw,i)=>{
    const l = raw.trim(); if(!l) return;
    let r;
    if((r=l.match(/^#+\s*(.*?)\s*#*$/))){ m.titulo = r[1]; return; }
    if((r=l.match(/^(Q|Σ|Sigma|T|Γ|F)\s*=\s*\{(.*)\}$/i))){
      const k=r[1].toUpperCase(); const v=lista(r[2]);
      if(k==='Q') m.Q=v; else if(k==='Σ'||k==='SIGMA') m.Sigma=v; else if(k==='T'||k==='Γ') m.T=v; else m.F=v; return;
    }
    if((r=l.match(/^q0\s*=\s*(\S+)$/i))){ m.q0=r[1]; return; }
    if((r=l.match(/^B\s*=\s*(\S+)$/i))){ m.B=r[1]; return; }
    if((r=l.match(/^[δd]\s*\(\s*([^,\s]+)\s*,\s*(\S+?)\s*\)\s*=\s*\(\s*([^,\s]+)\s*,\s*([^,\s]+)\s*,\s*([RLSrls])\s*\)$/))){
      m.rules.push({q:r[1],a:r[2],p:r[3],w:r[4],d:r[5].toUpperCase(),linea:i+1}); return;
    }
    throw new Error(`Línea ${i+1}: no se reconoce "${l}".`);
  });
  if(!m.Q.length) throw new Error('Falta el conjunto Q.');
  if(!m.Sigma.length) throw new Error('Falta el alfabeto Σ.');
  if(!m.T.length) m.T=[...m.Sigma];
  if(!m.q0) throw new Error('Falta el estado inicial q0.');
  if(m.B===null) throw new Error('Falta el símbolo en blanco B.');
  if(!m.F.length) throw new Error('Falta el conjunto de estados finales F.');
  if(!m.Q.includes(m.q0)) throw new Error('q0 no pertenece a Q.');
  m.F.forEach(f=>{ if(!m.Q.includes(f)) throw new Error(`El estado final ${f} no pertenece a Q.`); });
  // Cualquier forma del blanco (%, ☐, la letra B o el símbolo declarado en B=) se unifica
  const alias=new Set([m.B,...BLANCOS]);
  if(!m.Sigma.includes('B')) alias.add('B');   // "B" cuenta como blanco salvo que sea parte de Σ
  m.Sigma.forEach(s=>{ if(s!==m.B) alias.delete(s); });
  m.nb = s => alias.has(s) ? m.B : s;
  const uniq = a => [...new Set(a.map(m.nb))];
  m.Sigma=uniq(m.Sigma); m.T=uniq(m.T);
  m.rules.forEach(t=>{
    t.a=m.nb(t.a); t.w=m.nb(t.w);
    const key=t.q+'|'+t.a;
    if(m.delta.has(key)) throw new Error(`Línea ${t.linea}: transición repetida para δ(${t.q},${t.a}); la máquina debe ser determinista.`);
    m.delta.set(key,t);
  });
  const simb=new Set([...m.T,m.B]);
  m.rules.forEach(t=>{
    const eMal=[t.q,t.p].find(q=>!m.Q.includes(q));
    if(eMal!==undefined) throw new Error(`Línea ${t.linea}: el estado "${eMal}" no pertenece a Q.`);
    const sMal=[t.a,t.w].find(s=>!simb.has(s));
    if(sMal!==undefined) throw new Error(`Línea ${t.linea}: el símbolo "${sMal}" no pertenece a T ∪ {B}${/^[A-Z]$/.test(sMal)&&simb.has(sMal.toLowerCase())?` (¿quisiste decir "${sMal.toLowerCase()}"? se distingue entre mayúsculas y minúsculas)`:''}.`);
  });
  return m;
}

function mostrarDef(){
  $('defTxt').textContent =
`${M.titulo?M.titulo+'\n':''}Q = {${M.Q.join(', ')}}
Σ = {${M.Sigma.join(', ')}}
T = {${M.T.join(', ')}}
q0 = ${M.q0}
B = ${M.B}
F = {${M.F.join(', ')}}`;
  $('delTxt').textContent = M.rules.map(t=>`δ(${t.q},${t.a}) = (${t.p},${t.w},${t.d})`).join('\n');
  $('def').hidden=false;
}

function cargarTexto(texto){
  detener();
  try{
    M = parsear(texto);
    $('msg').innerHTML = '<span style="color:var(--ok)">✔ Máquina cargada correctamente.</span>';
    mostrarDef(); dibujarDiagrama(); $('load').disabled=false; iniciar(); sfx.cargar();
  }catch(e){
    M=null; S=null; $('def').hidden=true; $('diag').innerHTML='';
    $('defTxt').textContent=''; $('delTxt').textContent='';
    $('tape').innerHTML=''; $('log').innerHTML=''; $('res').innerHTML='';
    $('st').textContent='—'; $('pos').textContent='—'; $('n').textContent='0';
    $('msg').innerHTML = '<span class="err">✖ '+esc(e.message)+'</span>';
    ['load','step','run','reset'].forEach(i=>$(i).disabled=true);
  }
}
const esc = s => s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

$('file').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  const rd=new FileReader(); rd.onload=()=>cargarTexto(rd.result); rd.readAsText(f,'UTF-8');
});
$('ejemplo').onclick=()=>cargarTexto(EJEMPLO);

/* ---------- Sonidos (sintetizados con Web Audio) ---------- */
const sfx=(()=>{
  let ctx=null,out=null,on=true;
  const P=[392,440,523.25,587.33,659.25,783.99,880,1046.5];
  const get=()=>{
    if(!on) return null;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        const m=ctx.createGain(); m.gain.value=.5;
        const d=ctx.createDelay(); d.delayTime.value=.19;
        const f=ctx.createGain(); f.gain.value=.3;
        const w=ctx.createGain(); w.gain.value=.35;
        m.connect(ctx.destination); m.connect(d); d.connect(f); f.connect(d); d.connect(w); w.connect(ctx.destination);
        out=m;
      }
      if(ctx.state==='suspended') ctx.resume();
      return ctx;
    }catch(e){ return null; }
  };
  const nota=(f,t0,dur,vol,tipo)=>{
    const c=get(); if(!c) return;
    const t=c.currentTime+t0;
    [[tipo||'triangle',f,vol,dur],['sine',f*2,vol*.35,dur*.6]].forEach(([ty,fr,v,du])=>{
      const o=c.createOscillator(), g=c.createGain();
      o.type=ty; o.frequency.value=fr;
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.008); g.gain.exponentialRampToValueAtTime(.0001,t+du);
      o.connect(g); g.connect(out); o.start(t); o.stop(t+du+.05);
    });
  };
  return {
    isOn:()=>on, setOn:v=>{ on=v; },
    paso:n=>nota(P[n%P.length],0,.55,.2),
    click:()=>nota(1318.5,0,.18,.1,'sine'),
    cargar:()=>[3,4,5,7].forEach((k,i)=>nota(P[k],i*.07,.5,.14)),
    ok:()=>{ [0,2,4,5,7].forEach((k,i)=>nota(P[k],i*.14,.9,.22)); nota(P[4],.75,1.4,.16); nota(P[7],.75,1.4,.16); },
    bad:()=>{ nota(196,0,.5,.25); nota(147,.22,.9,.25); },
    tri:()=>[0,2,4,5,7,5,7].forEach((k,i)=>nota(P[k],i*.09,.8,.18))
  };
})();
document.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b&&!['step','run','snd'].includes(b.id)) sfx.click(); });
$('tri').addEventListener('click',()=>sfx.tri());
$('snd').onclick=()=>{ sfx.setOn(!sfx.isOn()); $('snd').textContent=sfx.isOn()?'🔊 Sonido: activado':'🔇 Sonido: silenciado'; if(sfx.isOn()) sfx.click(); };

/* ---------- Diagrama de estados ---------- */
/* Estados en una fila (orden de Q). Las flechas hacia la derecha van por arriba y las de regreso por abajo;
   cada arco tiene su propia altura según cuántos estados salta, así quedan anidados y no se encimen. */
function dibujarDiagrama(){
  const R=24, CW=150, PX=80, D=Math.PI/180, LH=14;
  const order=[M.q0,...M.Q.filter(q=>q!==M.q0)], idx={};
  order.forEach((q,i)=>idx[q]=i);
  const g=new Map();
  M.rules.forEach(t=>{ const k=t.q+'>'+t.p; if(!g.has(k)) g.set(k,{k,q:t.q,p:t.p,l:[]}); g.get(k).l.push(`${t.a};${t.w},${t.d}`); });
  const E=[...g.values()];
  E.forEach(e=>{ e.i=idx[e.q]; e.j=idx[e.p]; e.span=Math.abs(e.j-e.i); e.fwd=e.j>e.i; e.loop=e.i===e.j; e.n=e.l.length;
    e.st=!e.loop&&e.fwd&&e.span===1&&!g.has(e.p+'>'+e.q); });
  // Puntos de salida/llegada: en cada estado, el arco más largo sale/llega más cerca de la cima (arcos anidados)
  const ports={};
  E.forEach(e=>{ if(e.loop||e.st) return; const s=e.fwd?'F':'B';
    (ports['o'+e.i+s]=ports['o'+e.i+s]||[]).push([e,'a']); (ports['i'+e.j+s]=ports['i'+e.j+s]||[]).push([e,'b']); });
  Object.values(ports).forEach(a=>{ a.sort((x,y)=>y[0].span-x[0].span); a.forEach(([e,f],r)=>{ e[f]=Math.max(32,(e.fwd?60:66)-11*r); }); });
  // Alturas
  const loops=E.filter(e=>e.loop), mxL=Math.max(0,...loops.map(e=>e.n));
  const loopTop=loops.length?62+10+LH*mxL:0;
  const mxA=Math.max(1,...E.filter(e=>!e.loop&&!e.st).map(e=>e.n));
  const step=22+LH*mxA;
  const hUp=s=>s<2?52:Math.max(loopTop+14,84)+step*(s-2);
  const hDn=s=>52+step*(s-1);
  let top=Math.max(R+36,loopTop+8), bot=R+30;
  E.forEach(e=>{ if(e.loop) return;
    if(e.st) top=Math.max(top,R+12+LH*e.n);
    else if(e.fwd) top=Math.max(top,hUp(e.span)+LH*e.n+14);
    else bot=Math.max(bot,hDn(e.span)+LH*e.n+20); });
  const W=PX*2+(order.length-1)*CW, H=top+bot, cy=top, pos={};
  order.forEach((q,i)=>pos[q]={x:PX+i*CW,y:cy});
  const bz=(p,t)=>{ const u=1-t; return {x:u*u*u*p[0].x+3*u*u*t*p[1].x+3*u*t*t*p[2].x+t*t*t*p[3].x, y:u*u*u*p[0].y+3*u*u*t*p[1].y+3*u*t*t*p[2].y+t*t*t*p[3].y}; };
  const lines=(l,x,y0)=>l.map((t,i)=>`<text class="lbl" x="${x}" y="${y0+i*LH}">${esc(t)}</text>`).join('');
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="mk"/></marker></defs>`;
  E.forEach(e=>{
    const A=pos[e.q], B=pos[e.p]; let d, lab;
    if(e.loop){
      const y0=A.y-Math.sqrt(R*R-81);
      d=`M${A.x-9} ${y0} C${A.x-32} ${A.y-R-52} ${A.x+32} ${A.y-R-52} ${A.x+9} ${y0-1.5}`;
      lab=lines(e.l,A.x,A.y-70-(e.n-1)*LH);
    }else if(e.st){
      d=`M${A.x+R} ${A.y} L${B.x-R-3} ${B.y}`;
      lab=lines(e.l,(A.x+B.x)/2,A.y-8-(e.n-1)*LH);
    }else{
      const dx=e.fwd?1:-1, sy=e.fwd?-1:1, a=e.a*D, b=e.b*D, ch=Math.abs(B.x-A.x);
      const Hc=(e.fwd?hUp(e.span):hDn(e.span))/.75;
      const S={x:A.x+dx*R*Math.cos(a), y:A.y+sy*R*Math.sin(a)};
      const En={x:B.x-dx*(R+3)*Math.cos(b), y:B.y+sy*(R+3)*Math.sin(b)};
      const L1=Math.min((Hc-R*Math.sin(a))/Math.sin(a),.4*ch/Math.cos(a));
      const L2=Math.min((Hc-R*Math.sin(b))/Math.sin(b),.4*ch/Math.cos(b));
      const P1={x:S.x+dx*L1*Math.cos(a), y:S.y+sy*L1*Math.sin(a)};
      const P2={x:En.x-dx*L2*Math.cos(b), y:En.y+sy*L2*Math.sin(b)};
      d=`M${S.x} ${S.y} C${P1.x} ${P1.y} ${P2.x} ${P2.y} ${En.x} ${En.y}`;
      const m=bz([S,P1,P2,En],.5);
      lab=e.fwd?lines(e.l,m.x,m.y-8-(e.n-1)*LH):lines(e.l,m.x,m.y+17);
    }
    s+=`<g class="arista" data-k="${esc(e.k)}"><path d="${d}" marker-end="url(#ah)"/>${lab}</g>`;
  });
  const I=pos[M.q0];
  s+=`<g class="arista"><path d="M${I.x-R-40} ${I.y} L${I.x-R-2} ${I.y}" marker-end="url(#ah)"/></g>`;
  M.Q.forEach(q=>{
    const p=pos[q];
    s+=`<g class="nodo" data-q="${esc(q)}"><circle cx="${p.x}" cy="${p.y}" r="${R}"/>${M.F.includes(q)?`<circle cx="${p.x}" cy="${p.y}" r="${R-5}"/>`:''}<text x="${p.x}" y="${p.y}">${esc(q)}</text></g>`;
  });
  $('diag').innerHTML=s+'</svg>';
}
function resaltar(){
  if(!S) return;
  const k=S.last?S.last.q+'>'+S.last.p:null;
  document.querySelectorAll('#diag .nodo').forEach(n=>n.classList.toggle('act',n.dataset.q===S.state));
  document.querySelectorAll('#diag .arista[data-k]').forEach(a=>a.classList.toggle('act',a.dataset.k===k));
}

/* ---------- Simulación ---------- */
function iniciar(){
  detener();
  if(!M) return;
  const w=[...$('word').value.trim()].map(M.nb);   // acepta números y letras (y % / ☐ como blanco)
  const malos=w.filter(c=>c!==M.B&&!M.Sigma.includes(c));
  $('msg').innerHTML = malos.length
    ? '<span class="err">⚠ Símbolos que no están en Σ: '+esc([...new Set(malos)].join(' '))+' — esta máquina usa Σ = {'+esc(M.Sigma.join(', '))+'}. Se ejecuta igual y la máquina decidirá si la rechaza.</span>'
    : '<span style="color:var(--ok)">✔ Máquina cargada correctamente.</span>';
  const tape=new Map(); w.forEach((c,i)=>tape.set(i,c));
  S={tape,head:0,state:M.q0,n:0,fin:false,estado:'',min:0,max:Math.max(0,w.length-1)};
  $('log').innerHTML=''; $('res').innerHTML='';
  agregarLog(null);
  dibujar();
  ['step','run','reset'].forEach(i=>$(i).disabled=false);
}

const leer = () => S.tape.has(S.head)?S.tape.get(S.head):M.B;

function instantanea(){
  const lo=Math.min(S.min,S.head), hi=Math.max(S.max,S.head);
  let out='';
  for(let i=lo;i<=hi;i++){
    const c=S.tape.has(i)?S.tape.get(i):M.B;
    out += i===S.head ? `[${c}]` : c;
  }
  return out;
}

function agregarLog(t){
  const tr=document.createElement('tr');
  tr.innerHTML=`<td>${S.n}</td><td>${esc(S.state)}</td><td>${esc(leer())}</td><td>${t?esc(`δ(${t.q},${t.a})=(${t.p},${t.w},${t.d})`):'configuración inicial'}</td><td>${esc(instantanea())}</td>`;
  document.querySelectorAll('#log tr.cur').forEach(x=>x.classList.remove('cur'));
  tr.classList.add('cur'); $('log').appendChild(tr);
  const w=document.querySelector('.tw'); w.scrollTop=w.scrollHeight;
}

function dibujar(){
  const lo=Math.min(S.min,S.head)-4, hi=Math.max(S.max,S.head)+4;
  let h='';
  for(let i=lo;i<=hi;i++){
    const c=S.tape.has(i)?S.tape.get(i):M.B, esH=i===S.head;
    h+=`<div class="cellbox"><div class="arrow">${esH?'▼ '+esc(S.state):''}</div><div class="cell${esH?' head':''}${c===M.B?' blank':''}">${esc(c)}</div><div class="idx">${i}</div></div>`;
  }
  $('tape').innerHTML=h;
  const hc=document.querySelector('.cell.head'); if(hc) hc.scrollIntoView({inline:'center',block:'nearest'});
  $('st').textContent=S.state; $('pos').textContent=S.head; $('n').textContent=S.n; resaltar();
  if(S.fin){
    const ok=S.estado==='acepta';
    if(!S.snd){ S.snd=1; (ok?sfx.ok:sfx.bad)(); }
    $('res').innerHTML=`<span class="badge ${ok?'ok':'bad'}">${ok?'ACEPTADA — estado final '+esc(S.state):S.estado==='limite'?'DETENIDA — límite de pasos':'RECHAZADA — sin transición'}</span>`;
    $('step').disabled=true; $('run').disabled=true;
  }
}

function paso(){
  if(!S||S.fin) return false;
  if(M.F.includes(S.state)){ S.fin=true; S.estado='acepta'; dibujar(); return false; }
  const t=M.delta.get(S.state+'|'+leer());
  if(!t){ S.fin=true; S.estado='rechaza'; dibujar(); return false; }
  S.tape.set(S.head,t.w);
  S.head += t.d==='R'?1:t.d==='L'?-1:0;
  S.state=t.p; S.n++; S.last=t;
  S.min=Math.min(S.min,S.head); S.max=Math.max(S.max,S.head);
  if(M.F.includes(S.state)){ S.fin=true; S.estado='acepta'; }
  else if(S.n>=MAXPASOS){ S.fin=true; S.estado='limite'; }
  agregarLog(t); if(!S.fin) sfx.paso(S.n); dibujar();
  return !S.fin;
}

function detener(){ if(timer){clearInterval(timer);timer=null;} $('run').textContent='Ejecutar ⏵'; }
function ejecutar(){
  if(timer){ detener(); return; }
  $('run').textContent='Pausar ⏸';
  timer=setInterval(()=>{ if(!paso()) detener(); }, 1100-$('speed').value*100);
}

$('load').onclick=iniciar; $('reset').onclick=iniciar;
$('step').onclick=()=>{ detener(); paso(); };
$('run').onclick=ejecutar;
$('word').addEventListener('keydown',e=>{ if(e.key==='Enter') iniciar(); });
$('speed').addEventListener('input',()=>{ if(timer){ detener(); ejecutar(); } });