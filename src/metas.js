/* ================= Meta do ano: gráfico de validação no Planejamento e revisão a cada trimestre =================
   planos/{ano}: status "rascunho" | "aprovado" | "revisao". Durante a revisão, DRE, Painel e Realização seguem na meta aprovada (cfg.aprovada);
   só o Planejamento usa os valores em revisão. Meses antes de cfg.travado (0–11) ficam na meta aprovada e não mudam mais. */
const LL = "(=) LUCRO LÍQUIDO";
const metaAberta = ano => planCfg(ano).status==="revisao" && !!planCfg(ano).aprovada;
function planYear(ano){
  const c=planCalc(ano); if (!metaAberta(ano)) return c;
  const f=planCfg(ano).aprovada, P={}; for (const x of B.contas) P[x.id]=(f[x.id]||zeros()).slice();
  return {...c, P};
}
const metaFoto = P => Object.fromEntries(B.contas.filter(c=>P[c.id]&&P[c.id].some(Boolean)).map(c=>[c.id,P[c.id].slice()]));
const metaTotais = P => { const d=dreFrom(P), rb=sum(line(d,"RECEITA BRUTA").v), ll=sum(line(d,LL).v); return {rb:r2(rb), desp:r2(rb-ll), ll:r2(ll)}; };
const triNome = d => d ? `${d/3+1}º trimestre` : "Meta anual";
const mesesDe = d => d>=11 ? "dezembro" : `${MF[d].toLowerCase()} a dezembro`;
const ultimoFechado = ano => (ui.realOrig||realYear)(ano).closed.lastIndexOf(true);
const triSugerido = ano => Math.min(9, Math.max(3, Math.ceil((ultimoFechado(ano)+1)/3)*3));

/* aviso de trimestre fechado sem revisão da meta (a partir de 2027) */
function metaAviso(){
  const c=planCfg(ANO); if (ANO<2027 || c.status!=="aprovado") return "";
  const d=Math.floor((ultimoFechado(ANO)+1)/3)*3; if (d<3 || d>9 || (c.revisoes||[]).some(r=>r.desde>=d)) return "";
  return `<p class="metabar">O ${d/3}º trimestre fechou. Revise a meta de receita e de despesas de ${mesesDe(d)}${curRoute()==="orcamento"?" em “Revisar meta”, no alto desta tela":permitido("orcamento")?` em <a href="#orcamento">Planejamento</a>`:": peça ao gestor"}.</p>`;
}

/* gráfico do Planejamento: só simula o que está sendo planejado, não usa o realizado */
function metaGrafDentro(P){
  const ll=line(dreFrom(P),LL).v, rev=metaAberta(ANO), alvo=rev?line(dreFrom(planYear(ANO).P),LL).v:zeros(), neg=ll.filter(v=>v<0).length, t=sum(ll);
  return `<div class="chart reschart">${barrasLL({ll, alvo, on:ll.map(Boolean), nome:"Lucro planejado", nomeNeg:"Prejuízo planejado", nomeAlvo:"Meta aprovada", vazio:"Sem valor planejado", h:180})}</div>
    <div class="metape">${legend([["Lucro","var(--good)"],["Prejuízo","var(--bad)"],...(rev?[["Meta aprovada","var(--accent)"]]:[])])}
    <p class="note">Resultado do ano: <b class="${t<0?"neg":"pos"}">${brl(t)}</b> · ${neg?`${neg} ${neg===1?"mês":"meses"} com prejuízo`:"nenhum mês com prejuízo"}${rev?` · meta aprovada: ${brl(sum(alvo))}`:""}</p></div>`;
}
const metaGraf = P => `<section class="panel metasim"><h2>Resultado planejado mês a mês</h2><div id="metaSim">${metaGrafDentro(P)}</div></section>`;
/* recalcula com um valor ainda não salvo; nada é gravado aqui */
function metaSimula({conta, patch, plano}){
  const box=document.getElementById("metaSim"); if (!box) return;
  const pc=LIVE.planContas[ANO], pl=LIVE.planos[ANO], limpa=()=>Object.keys(_planCache).forEach(k=>delete _planCache[k]);
  try { if (conta) LIVE.planContas[ANO]={...(pc||{}), [conta]:{...((pc||{})[conta]||{}), ...patch}};
    if (plano) LIVE.planos[ANO]={...(pl||{}), ...plano};
    limpa(); box.innerHTML=metaGrafDentro(planCalc(ANO).P);
  } finally { LIVE.planContas[ANO]=pc; if (pl) LIVE.planos[ANO]=pl; else delete LIVE.planos[ANO]; limpa(); }
}
function bindMetaSimula(main){
  const num=i=>parseBR(i.value), liga=(sel,fn)=>main.querySelectorAll(sel).forEach(i=>i.addEventListener("input",()=>metaSimula(fn(i))));
  liga("[data-aj]",i=>({conta:i.dataset.aj, patch:{ajuste:num(i)}}));
  liga("[data-fixo]",i=>({conta:i.dataset.fixo, patch:{fixo:num(i)}}));
  liga("[data-pct]",i=>({conta:i.dataset.pct, patch:{pct:num(i)}}));
  liga("[data-gch]",i=>({plano:{cresc:{...(planCfg(ANO).cresc||{}), [i.dataset.gch]:parseFloat(i.value)||0}}}));
  liga("#pGg",i=>({plano:{cresc_geral:parseFloat(i.value)||0}}));
}

const metaSituacao = () => { const c=planCfg(ANO), dt=c.aprovadoEm?" em "+new Date(c.aprovadoEm).toLocaleDateString("pt-BR"):"";
  return c.status==="revisao" ? `<span class="pill p-ate">Em revisão: ${mesesDe(+c.travado||0)}</span>` : c.status==="aprovado" ? `<span class="pill p-fav">Aprovada${dt}</span>` : `<span class="pill p-ate">Rascunho</span>`; };
function metaBotoes(){
  if (!canEditPlan()) return ""; const c=planCfg(ANO);
  if (c.status==="revisao") return `<button class="btn" id="btnRevCancela">Cancelar revisão</button><button class="btn pri" id="btnRevAprova">Aprovar revisão</button>`;
  if (c.status==="aprovado") return `<button class="btn" id="btnReabrir">Reabrir para edição</button><label for="revTri">A partir de</label><select id="revTri">${[3,6,9].map(d=>`<option value="${d}" ${d===triSugerido(ANO)?"selected":""}>${MF[d].toLowerCase()} (${triNome(d)})</option>`).join("")}</select><button class="btn pri" id="btnRevisar">Revisar meta</button>`;
  return `<button class="btn pri" id="btnAprovar">Aprovar meta</button>`;
}
const metaDica = lock => { const c=planCfg(ANO), t=+c.travado||0, tr=t?` ${t===1?"Janeiro fica":`Janeiro a ${MF[t-1].toLowerCase()} ficam`} como na meta aprovada.`:"";
  if (!canEditPlan()) return "Somente leitura.";
  if (lock) return "";
  return (c.status==="revisao"?"Revisão em andamento: o Painel e o DRE seguem na meta aprovada até você aprovar a revisão."+tr+" ":tr?tr.trim()+" ":"")+"Clique numa célula para digitar um valor do mês. Enter salva, Esc cancela, vazio volta ao calculado."; };
function metaHistorico(){
  const L=planCfg(ANO).revisoes||[]; if (!L.length) return "";
  const v=(x,a,bom)=>`${brl(x)}${a!=null&&Math.abs(x-a)>=1?` <span class="${(x>a)===bom?"pos":"neg"}">(${x>a?"+":"−"}${brl(Math.abs(x-a))})</span>`:""}`;
  return `<section class="panel"><h2>Revisões da meta de ${ANO} <small>total do ano em cada versão · diferença para a versão anterior</small></h2><div class="tw"><table><thead><tr><th>Versão</th><th style="text-align:left">Meses revistos</th><th style="text-align:left">Aprovada em</th><th>Receita</th><th>Custos e despesas</th><th>Lucro líquido</th></tr></thead><tbody>${L.map((r,i)=>{ const a=L[i-1]||{}; return `<tr><td>${r.desde?`Revisão do ${triNome(r.desde)}`:"Meta anual"}</td><td style="text-align:left">${r.desde?mesesDe(r.desde):"ano inteiro"}</td><td style="text-align:left">${r.em?new Date(r.em).toLocaleDateString("pt-BR"):"—"}</td><td>${v(r.rb,a.rb,true)}</td><td>${v(r.desp,a.desp,false)}</td><td>${v(r.ll,a.ll,true)}</td></tr>`; }).join("")}</tbody></table></div></section>`;
}
function bindMeta(){
  const el=id=>document.getElementById(id), ano=ANO, c=planCfg(ano);
  const dupla=(b,txt,fn)=>{ if (!b) return; const t0=b.textContent; b.onclick=()=>{ if (b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent=txt; setTimeout(()=>{ b.dataset.c=""; b.textContent=t0; },5000); return; } b.disabled=true; fn(); }; };
  const rv=el("btnRevisar"); if (rv) rv.onclick=()=>{ rv.disabled=true; const d=+el("revTri").value, P=planCalc(ano).P;
    savePlanDoc({status:"revisao", travado:d, aprovada:metaFoto(P), original:c.original||metaFoto(P), revisoes:(c.revisoes||[]).length?c.revisoes:[{desde:0, em:c.aprovadoEm||null, ...metaTotais(P)}],
      volta:{travado:+c.travado||0, contas:LIVE.planContas[ano]||{}, janela:c.janela??null, cresc:c.cresc||{}, cresc_geral:c.cresc_geral??null}}, `Revisão aberta: ajuste ${mesesDe(d)}.`); };
  dupla(el("btnRevAprova"),"Confirmar revisão",()=>{ const P=planCalc(ano).P, em=Date.now(), d=+c.travado||0;
    savePlanDoc({status:"aprovado", aprovada:metaFoto(P), revisoes:[...(c.revisoes||[]),{desde:d, em, por:LIVE.me, ...metaTotais(P)}], volta:null, aprovadoEm:em, aprovadoPor:LIVE.me}, "Revisão aprovada."); });
  dupla(el("btnRevCancela"),"Confirmar: descartar a revisão",()=>{ const o=c.volta||{contas:{}}, at=LIVE.planContas[ano]||{};
    lastLocalWrite=Date.now();
    write(async()=>{ for (const id of new Set([...Object.keys(at),...Object.keys(o.contas||{})])) if (JSON.stringify(at[id]||{})!==JSON.stringify((o.contas||{})[id]||{})) await LIVE.db.doc(`planos/${ano}/contas/${id}`).set((o.contas||{})[id]||{});
      const n={...c, status:"aprovado", travado:o.travado||0, cresc:o.cresc||{}, volta:null}; for (const k of ["janela","cresc_geral"]) if (o[k]!=null) n[k]=o[k]; else delete n[k];
      if ((n.revisoes||[]).length<2) n.revisoes=[]; await LIVE.db.doc("planos/"+ano).set(n); }, "Revisão descartada. Vale a meta que já estava aprovada."); });
}
