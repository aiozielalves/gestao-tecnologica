/* ---------- Gráficos (comuns aos módulos) ----------
   Cores só por variáveis de src/marca/tokens.css. Cada marca leva data-tip, lido pela caixa de valores no fim do arquivo. */
const tip = (t, r) => `data-tip="${esc(JSON.stringify({t, r}))}"`;
const eixo = v => { const a=Math.abs(v), sg=v<0?"−":""; return a>=1e6? sg+nf1.format(a/1e6)+" mi" : a>=1e3? sg+nf0.format(a/1e3)+" mil" : sg+nf0.format(a); };
/* coluna reta na linha do zero e arredondada na ponta do valor */
const coluna = (x,w,y0,y1,c) => { const up=y1<=y0, a=Math.max(1.5,Math.abs(y1-y0)), r=Math.min(4,w/2,a), s=up?-1:1, yf=y0+s*a;
  return `<path d="M${x} ${y0}V${yf-s*r}Q${x} ${yf} ${x+r} ${yf}H${x+w-r}Q${x+w} ${yf} ${x+w} ${yf-s*r}V${y0}Z" fill="${c}"/>`; };
const grade = (sc,y,L,W,R,af) => { let s=""; for(let v=sc.lo; v<=sc.hi+1e-9; v+=sc.step) s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="${Math.abs(v)<1e-9?"var(--line-forte)":"var(--line)"}"/><text x="${L-10}" y="${y(v)+4}" text-anchor="end">${af(v)}</text>`; return s; };
/* gráfico que ocupa a largura toda: mais colunas de espaço em vez de letras ampliadas */
const largo = () => innerWidth>1100 ? 1080 : 720;
function chart({labels, bars=[], lines=[], h=230, w=720, fmt=brlK, active=-1, juntas=false}){ // juntas: séries que nunca caem no mesmo mês dividem a mesma coluna
  const W=w, L=64, R=12, T=12, B=26, ih=h-T-B, iw=W-L-R, S=[...bars,...lines];
  const all=S.flatMap(s=>s.v).filter(v=>v!=null);
  if(!all.some(Boolean)) return `<div class="empty">Sem valores no período.</div>`;
  const sc=nice(Math.max(0,...all), Math.min(0,...all));
  const y=v=>T+ih-(v-sc.lo)/(sc.hi-sc.lo)*ih, gw=iw/labels.length, nb=juntas?1:Math.max(1,bars.length), bw=Math.min(24,(gw-12)/nb), xc=i=>L+gw*i+gw/2;
  let s=`<svg viewBox="0 0 ${W} ${h}" role="img" tabindex="0" aria-label="Gráfico mensal: ${esc(S.map(x=>x.n).join(", "))}. Use as setas para ler os valores.">`;
  if(active>=0) s+=`<rect x="${L+gw*active+2}" y="${T}" width="${gw-4}" height="${ih}" rx="4" fill="var(--accent-soft)"/>`;
  s+=grade(sc,y,L,W,R,fmt===brlK?eixo:fmt);
  labels.forEach((lb,i)=>{ bars.forEach((b,j)=>{ if(b.v[i]) s+=coluna(xc(i)-nb*bw/2+(juntas?0:j*bw)+1, bw-2, y(0), y(b.v[i]), b.c); });
    s+=`<text x="${xc(i)}" y="${h-8}" text-anchor="middle" ${i===active?'class="at"':""}>${lb}</text>`; });
  lines.forEach(ln=>{ let d="", ant=false, pts=""; ln.v.forEach((v,i)=>{ if(v==null){ ant=false; return; } d+=(ant?"L":"M")+xc(i)+" "+y(v); ant=true; pts+=`<circle cx="${xc(i)}" cy="${y(v)}" r="${i===active?5:4}" fill="${ln.c}" stroke="var(--surface)" stroke-width="2"/>`; });
    s+=`<path d="${d}" fill="none" stroke="${ln.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${ln.dash?'stroke-dasharray="6 4"':""}/>${ln.dash?"":pts}`; });
  labels.forEach((lb,i)=>{ const r=S.filter(x=>x.v[i]!=null).map(x=>[x.c,x.n,fmt(x.v[i])]); if(r.length) s+=`<rect class="banda" x="${L+gw*i}" y="${T}" width="${gw}" height="${ih+B}" ${tip(MF[i],r)}/>`; });
  const tab=h<200?"":`<details class="dados"><summary>Ver números</summary><div class="tw"><table><thead><tr><th>Mês</th>${S.map(x=>`<th>${esc(x.n)}</th>`).join("")}</tr></thead><tbody>${labels.map((_,i)=>`<tr><td>${MF[i]}</td>${S.map(x=>`<td>${x.v[i]==null?"—":fmt(x.v[i])}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  return tab+s+"</svg>";
}
const legend = items => `<div class="legend">${items.map(([n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join("")}</div>`;
/* Lucro líquido por mês: barra verde (lucro) ou vermelha (prejuízo) só nos meses de "on"; traço azul = alvo; "clica" = meses que abrem ao clicar. */
function barrasLL({ll, alvo, on, sel=-1, clica=[], nome="Lucro", nomeNeg="Prejuízo", nomeAlvo="Meta", vazio="Sem realizado", semDados=-1, h=250}){
  const W=largo(),L=64,R=12,T=20,B=26,ih=h-T-B,gw=(W-L-R)/12,bw=24;
  const vals=[...ll.filter((v,k)=>on[k]),...alvo]; if(!vals.some(Boolean)) return `<div class="empty">Sem valores no período.</div>`;
  const sc=nice(Math.max(0,...vals),Math.min(0,...vals)), y=v=>T+ih-(v-sc.lo)/(sc.hi-sc.lo)*ih;
  let s=`<svg viewBox="0 0 ${W} ${h}" role="group" aria-label="Lucro líquido por mês">`+grade(sc,y,L,W,R,eixo);
  for(let k=0;k<12;k++){ const cx=L+gw*k+gw/2, tem=on[k], at=k===sel, al=alvo[k];
    const r=[tem?[ll[k]>=0?"var(--good)":"var(--bad)",ll[k]>=0?nome:nomeNeg,brl(ll[k])]:["transparent",vazio,""],...(al?[["var(--accent)",nomeAlvo,brl(al)]]:[]),...(tem&&al?[["transparent","Diferença",brl(ll[k]-al)]]:[])];
    s+=`<g class="rbar${clica[k]?" on":""}" ${tip(MF[k],r)} ${clica[k]?`data-rmes="${k}" tabindex="0" role="button" aria-label="${MF[k]}: ${tem?brl(ll[k]):vazio}${al?`, ${nomeAlvo.toLowerCase()} ${brl(al)}`:""}"`:""}>`;
    s+=`<rect x="${L+gw*k+2}" y="${T-8}" width="${gw-4}" height="${ih+8}" rx="4" fill="${at?"var(--accent-soft)":"transparent"}"/>`;
    if(tem) s+=coluna(cx-bw/2,bw,y(0),y(ll[k]),ll[k]>=0?"var(--good)":"var(--bad)");
    if(al) s+=`<line x1="${cx-bw/2-7}" x2="${cx+bw/2+7}" y1="${y(al)}" y2="${y(al)}" stroke="var(--surface)" stroke-width="6"/><line x1="${cx-bw/2-7}" x2="${cx+bw/2+7}" y1="${y(al)}" y2="${y(al)}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>`;
    if(tem){ const yp=al?y(al):null, top=Math.min(y(0),y(ll[k])), bot=Math.max(y(0),y(ll[k])); const ty=ll[k]>=0?(yp!=null&&yp<=top+2&&yp>top-18?yp-7:top-6):(yp!=null&&yp>=bot-2&&yp<bot+18?yp+14:bot+13); s+=`<text x="${cx}" y="${ty}" text-anchor="middle" class="rv${at?" sel":""}">${eixo(ll[k])}</text>`; }
    else if(al) s+=`<text x="${cx}" y="${al>=0?y(al)-8:y(al)+15}" text-anchor="middle" class="rv nd">${eixo(al)}</text>`;
    else if(k<=semDados) s+=`<text x="${cx}" y="${y(0)-6}" text-anchor="middle" class="rv nd">sem dados</text>`;
    s+=`<text x="${cx}" y="${h-8}" text-anchor="middle" ${at?'class="at"':""}>${M[k]}</text></g>`; }
  return s+"</svg>";
}
/* Painel de Gestão: a meta é o alvo o ano todo; a barra só existe no mês realizado (mesmo quando o painel usa a meta no lugar do realizado). */
function resChart(X){
  const r=(ui.realOrig||realYear)(ANO);
  return barrasLL({ll:line(dreFrom(r.R),"(=) LUCRO LÍQUIDO").v, alvo:line(dreFrom(planYear(ANO).P),"(=) LUCRO LÍQUIDO").v, on:r.closed, sel:X.i, clica:closed, semDados:r.closed.lastIndexOf(true)});
}
/* Caixa de valores: mouse, toque e teclado. */
(()=>{ let cx=null;
  const some=()=>{ if(cx) cx.hidden=true; document.querySelectorAll(".banda.foco").forEach(b=>b.classList.remove("foco")); };
  const mostra=(el,px,py)=>{ if(!cx){ cx=document.createElement("div"); cx.className="dica"; cx.setAttribute("role","status"); document.body.append(cx); }
    const d=JSON.parse(el.dataset.tip), b=document.createElement("b"); b.textContent=d.t;
    cx.replaceChildren(b,...d.r.map(([c,n,v])=>{ const l=document.createElement("div"), i=document.createElement("i"), s=document.createElement("span"), q=document.createElement("strong"); i.style.background=c; s.textContent=n; q.textContent=v; l.append(i,s,q); return l; }));
    cx.hidden=false; const w=cx.offsetWidth, h=cx.offsetHeight; let x=px+16, y=py-h-12; if(x+w>innerWidth-8) x=px-w-16; if(y<8) y=py+18;
    cx.style.left=Math.max(8,x)+"px"; cx.style.top=Math.min(y,innerHeight-h-8)+"px"; };
  const centro=el=>{ const r=el.getBoundingClientRect(); mostra(el,r.left+r.width/2,r.top+r.height/3); };
  for(const ev of ["pointermove","pointerdown"]) document.addEventListener(ev,e=>{ const el=e.target.closest?.("[data-tip]"); el?mostra(el,e.clientX,e.clientY):some(); });
  document.addEventListener("focusin",e=>{ if(e.target.matches("[data-tip]:focus-visible")) centro(e.target); });
  document.addEventListener("focusout",some); addEventListener("scroll",some,true); addEventListener("hashchange",some);
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") return some(); if(!/^Arrow(Left|Right)$/.test(e.key)||!e.target.matches?.(".chart svg")) return;
    const bs=[...e.target.querySelectorAll(".banda")]; if(!bs.length) return; e.preventDefault();
    const at=bs.findIndex(b=>b.classList.contains("foco")), n=at<0?0:Math.max(0,Math.min(bs.length-1,at+(e.key==="ArrowRight"?1:-1))); some(); bs[n].classList.add("foco"); centro(bs[n]); });
})();
