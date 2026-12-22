/* ================= Projetos: carteira, margem prevista × realizada, horas e prazos ================= */
const PRJ_ST = [["proposta","Proposta"],["andamento","Em andamento"],["pausado","Pausado"],["concluido","Concluído"],["cancelado","Cancelado"]];
const PRJ_ATIVO = s => s==="andamento" || s==="pausado";
const ui3 = { prjFiltro: store.get("prjFiltro","ativos"), prjEdit: null };
const nPrj = v => +v || 0;
function prjCalc(p){
  const la=lancAlvo(p.id), valor=nPrj(p.valor), fat=nPrj(p.faturado)+la.rec, cPrev=nPrj(p.custoPrev), cReal=nPrj(p.custoReal)+la.desp, hPrev=nPrj(p.horasPrev), hReal=nPrj(p.horasReal), av=Math.min(100,Math.max(0,avancoFisico(p)))/100;
  const mPrev = valor ? (valor-cPrev)/valor : null;
  // margem esperada no fim: custo real projetado pelo avanço físico (se houver), senão o maior entre previsto e real
  const cProj = av>0 ? Math.max(cReal/av, cReal) : Math.max(cPrev, cReal);
  const mProj = valor ? (valor-cProj)/valor : null;
  const consumo = cPrev ? cReal/cPrev : (cReal ? 1 : 0), hCons = hPrev ? hReal/hPrev : 0;
  const hoje = today(), atrasado = PRJ_ATIVO(p.status) && p.fim && p.fim < hoje;
  let k = "fav";
  if (PRJ_ATIVO(p.status)){
    if ((av>0 && consumo > av+0.15) || (mPrev!=null && mProj!=null && mProj < mPrev-0.10) || atrasado) k="cri";
    else if ((av>0 && consumo > av+0.05) || (mPrev!=null && mProj!=null && mProj < mPrev-0.03) || (hPrev && hCons>0.9 && av<0.9)) k="ate";
  }
  return {valor, fat, aFaturar:Math.max(0,valor-fat), cPrev, cReal, cProj, hPrev, hReal, av, mPrev, mProj, consumo, hCons, atrasado, k};
}
const linhaNome = id => (CANAIS.find(c=>c.id===id)||{}).nome || "—";
V.projetos = () => {
  const L = LIVE.projetos; const sel=(L||[]).find(p=>p.id===ui3.sel); if (sel) return detView("projetos", sel);
  const head_ = head("Projetos", "Clique num projeto para cadastrar o time e as macroentregas, acompanhar o cronograma, registrar atualizações e lançar o realizado.",
    `<div class="ctl">${readOnly()||!LIVE.db?"":`<button class="btn pri" id="prjNovo">Novo projeto</button>`}</div>`);
  if (L==null) return head_ + `${liveBanner()}<div class="empty">Carregando projetos…</div>`;
  const C = L.map(p=>({p, c:prjCalc(p)}));
  const at = C.filter(x=>PRJ_ATIVO(x.p.status)), prop = C.filter(x=>x.p.status==="proposta");
  const carteira = sum(at.map(x=>x.c.valor)), aFat = sum(at.map(x=>x.c.aFaturar));
  const wavg = (arr,f) => { const v=sum(arr.map(x=>x.c.valor)); return v ? sum(arr.map(x=>(f(x)||0)*x.c.valor))/v : null; };
  const mPrev = wavg(at, x=>x.c.mPrev), mProj = wavg(at, x=>x.c.mProj);
  const risco = at.filter(x=>x.c.k!=="fav");
  const conc = C.filter(x=>x.p.status==="concluido"), mConc = wavg(conc, x=>x.c.valor?(x.c.valor-x.c.cReal)/x.c.valor:0);
  const f = ui3.prjFiltro, vis = C.filter(x=> f==="todos" ? true : f==="ativos" ? PRJ_ATIVO(x.p.status) : x.p.status===f)
    .sort((a,b)=>({cri:0,ate:1,fav:2}[a.c.k]-{cri:0,ate:1,fav:2}[b.c.k]) || String(a.p.fim||"9").localeCompare(String(b.p.fim||"9")));
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const fpill = k => `<span class="pill p-${k==="cri"?"cri":k==="ate"?"ate":"fav"}">${k==="cri"?"Crítico":k==="ate"?"Atenção":"No plano"}</span>`;
  const porLinha = CANAIS.map(ch=>({ch, v:sum(at.filter(x=>x.p.linha===ch.id).map(x=>x.c.valor)), n:at.filter(x=>x.p.linha===ch.id).length})).filter(x=>x.n);
  const rows = vis.map(({p,c})=>`<tr>
      <td><button class="linkbtn" data-abre="${p.id}"><b>${esc(p.nome)}</b></button><div class="dim" style="font-size:12px">${esc(p.cliente||"")}${p.responsavel?` · ${esc(p.responsavel)}`:""}</div></td>
      <td style="text-align:left">${esc(linhaNome(p.linha))}</td>
      <td style="text-align:left">${esc((PRJ_ST.find(s=>s[0]===p.status)||[,p.status])[1])}${c.atrasado?` <span class="pill p-cri">atrasado</span>`:""}</td>
      <td>${p.fim?new Date(p.fim+"T12:00").toLocaleDateString("pt-BR"):"—"}</td>
      <td>${brlK(c.valor)}</td><td>${brlK(c.fat)}</td>
      <td>${brlK(c.cReal)} <span class="dim">/ ${brlK(c.cPrev)}</span></td>
      <td>${c.hPrev||c.hReal?`${nf0.format(c.hReal)} <span class="dim">/ ${nf0.format(c.hPrev)}h</span>`:"—"}</td>
      <td>${c.av?pc(c.av,0):"—"}</td>
      <td>${c.mPrev!=null?pc(c.mPrev):"—"}</td>
      <td class="${c.mProj!=null&&c.mProj<0?"neg":""}">${c.mProj!=null?pc(c.mProj):"—"}</td>
      <td>${PRJ_ATIVO(p.status)?fpill(c.k):""}</td><td>${pfPill(pfCalc(p.ficha,c.valor))}</td>
      <td>${readOnly()||!LIVE.db?"":`<button class="linkbtn" data-pe="${p.id}">editar</button> <button class="linkbtn" data-mvs="${p.id}">mover para Serviços</button> <button class="linkbtn danger" data-pd="${p.id}">excluir</button>`}</td></tr>`).join("");
  return head_ + `${liveBanner()}
  <section class="grid g4">
    ${kpi("Carteira ativa", brlK(carteira), `${at.length} projeto${at.length===1?"":"s"} em andamento ou pausado${at.length===1?"":"s"}`)}
    ${kpi("A faturar", brlK(aFat), `do contratado ainda não faturado`)}
    ${kpi("Margem prevista → esperada", `${mPrev!=null?pc(mPrev):"—"} → <span class="${mProj!=null&&mPrev!=null&&mProj<mPrev-0.03?"neg":""}">${mProj!=null?pc(mProj):"—"}</span>`, "ponderada pelo valor; esperada = custo projetado pelo avanço")}
    ${kpi("Em risco", `${risco.length}`, risco.length?`${brlK(sum(risco.map(x=>x.c.valor)))} da carteira · ${prop.length} proposta(s) em aberto`:`${prop.length} proposta(s) em aberto · ${brlK(sum(prop.map(x=>x.c.valor)))}`)}
  </section>
  <div id="prjFormBox"></div>
  <section class="panel"><h2>Projetos <small>${conc.length?`concluídos: margem realizada média ${pc(mConc)}`:"farol: custo consumido × avanço, margem esperada × prevista e prazo"}</small></h2>
    <div class="actions">${[["ativos","Ativos"],["proposta","Propostas"],["concluido","Concluídos"],["todos","Todos"]].map(([k,t])=>`<button class="btn sm" data-pf2="${k}" aria-pressed="${f===k}">${t}</button>`).join("")}<span id="liveStatus" class="status" role="status"></span></div>
    ${vis.length?`<div class="tw"><table><thead><tr><th>Projeto / cliente</th><th style="text-align:left">Linha</th><th style="text-align:left">Status</th><th>Entrega</th><th>Contrato</th><th>Faturado</th><th>Custo real / prev.</th><th>Horas</th><th>Avanço</th><th>Margem prev.</th><th>Margem esperada</th><th>Farol</th><th>Viabilidade</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      :`<div class="empty">${L.length?"Nenhum projeto neste filtro.":"Nenhum projeto cadastrado. Use “Novo projeto” para começar a carteira."}</div>`}
  </section>
  ${porLinha.length?`<section class="panel"><h2>Carteira ativa por linha de receita</h2><div class="tw"><table><tbody>${porLinha.map(x=>`<tr><td><span class="dot" style="background:${x.ch.cor}"></span> ${esc(x.ch.nome)}</td><td>${x.n} projeto(s)</td><td>${brlK(x.v)}</td><td class="dim">${pc(carteira?x.v/carteira:0,0)}</td></tr>`).join("")}</tbody></table></div></section>`:""}
  <p class="src">Faturado e custo real = saldo anterior do cadastro + lançamentos do realizado vinculados ao projeto (feitos dentro do projeto ou em Realização). Os lançamentos entram também no DRE.</p>`;
};
function prjForm(p){
  p = p || {status:"andamento", linha:(CANAIS[0]||{}).id};
  const box=document.getElementById("prjFormBox"); if(!box) return;
  const inp=(id,lab,val,extra="")=>`<label>${lab}<input id="${id}" value="${esc(val??"")}" ${extra}></label>`;
  box.innerHTML=`<form class="panel" id="prjForm" autocomplete="off"><h2>${p.id?"Editar projeto":"Novo projeto"}</h2><div class="form">
    ${inp("pjNome","Projeto",p.nome,'required maxlength="120" class="full"')}
    ${inp("pjCli","Cliente",p.cliente,'maxlength="120"')}
    <label>Linha de receita<select id="pjLinha">${CANAIS.map(c=>`<option value="${c.id}" ${c.id===p.linha?"selected":""}>${esc(c.nome)}</option>`).join("")}</select></label>
    <label>Status<select id="pjSt">${PRJ_ST.map(([k,t])=>`<option value="${k}" ${k===p.status?"selected":""}>${t}</option>`).join("")}</select></label>
    ${inp("pjResp","Responsável",p.responsavel,'maxlength="80"')}
    ${inp("pjIni","Início",p.inicio,'type="date"')}
    ${inp("pjFim","Entrega prevista",p.fim,'type="date"')}
    ${inp("pjValor","Valor do contrato (R$)",p.valor!=null?nf2.format(p.valor):"",'inputmode="decimal"')}
    ${inp("pjFat","Faturado antes dos lançamentos (R$)",p.faturado!=null?nf2.format(p.faturado):"",'inputmode="decimal"')}
    ${inp("pjCp","Custo previsto (R$)",p.custoPrev!=null?nf2.format(p.custoPrev):"",'inputmode="decimal"')}
    ${inp("pjCr","Custo antes dos lançamentos (R$)",p.custoReal!=null?nf2.format(p.custoReal):"",'inputmode="decimal"')}
    ${inp("pjHp","Horas previstas",p.horasPrev??"",'inputmode="decimal"')}
    ${inp("pjHr","Horas realizadas",p.horasReal??"",'inputmode="decimal"')}
    ${(p.entregas||[]).length?`<label>Avanço físico<input value="${nf0.format(avancoFisico(p))}% (pelas macroentregas)" disabled></label>`:inp("pjAv","Avanço físico (%)",p.avanco??"",'type="number" min="0" max="100" step="1"')}
    <label class="full">Observações<textarea id="pjObs" maxlength="1000">${esc(p.obs||"")}</textarea></label>
  </div><div class="actions"><button class="btn pri" type="submit">Salvar projeto</button><button class="btn" type="button" id="pjCanc">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id), num=id=>parseBR($(id).value);
  $("pjCanc").onclick=()=>{ box.innerHTML=""; };
  $("pjNome").focus(); box.scrollIntoView({block:"start"});
  $("prjForm").onsubmit=e=>{ e.preventDefault();
    const d={nome:$("pjNome").value.trim(), cliente:$("pjCli").value.trim(), linha:$("pjLinha").value, status:$("pjSt").value, responsavel:$("pjResp").value.trim(),
      inicio:$("pjIni").value||null, fim:$("pjFim").value||null, valor:num("pjValor"), faturado:num("pjFat"), custoPrev:num("pjCp"), custoReal:num("pjCr"),
      horasPrev:num("pjHp"), horasReal:num("pjHr"), avanco:$("pjAv")?num("pjAv"):(p.avanco??null), obs:$("pjObs").value.trim(), atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
    if(!d.nome) return;
    box.innerHTML="";
    if (p.id) write(()=>LIVE.db.doc("projetos/"+p.id).set({...p, ...d}), "Projeto salvo.");
    else write(()=>LIVE.db.collection("projetos").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}), "Projeto adicionado.");
  };
}
function bindProjetos(){
  const sel=(LIVE.projetos||[]).find(p=>p.id===ui3.sel); if (sel) return bindDet("projetos", sel);
  const main=document.getElementById("main");
  const nb=document.getElementById("prjNovo"); if(nb) nb.onclick=()=>prjForm(null);
  main.querySelectorAll("[data-pf2]").forEach(b=>b.onclick=()=>{ ui3.prjFiltro=b.dataset.pf2; store.set("prjFiltro",ui3.prjFiltro); rerenderKeep(); });
  main.querySelectorAll("[data-pe]").forEach(b=>b.onclick=()=>prjForm(LIVE.projetos.find(p=>p.id===b.dataset.pe)));
  main.querySelectorAll("[data-abre]").forEach(b=>b.onclick=()=>{ ui3.sel=b.dataset.abre; render(); scrollTo(0,0); });
  main.querySelectorAll("[data-mvs]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar: virar serviço",()=>prjParaServico(LIVE.projetos.find(p=>p.id===b.dataset.mvs))));
  main.querySelectorAll("[data-pd]").forEach(b=>b.onclick=()=>{ const id=b.dataset.pd; if(ui.confirm!==id){ ui.confirm=id; b.textContent="confirmar exclusão"; setTimeout(()=>{ if(ui.confirm===id){ ui.confirm=null; b.textContent="excluir"; } },4000); return; }
    ui.confirm=null; write(()=>LIVE.db.doc("projetos/"+id).delete(), "Projeto excluído."); });
}
