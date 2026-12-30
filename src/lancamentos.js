/* ================= Lançamentos do realizado, à mão: incluir, editar e excluir (Realização e, em Serviços, detalhe do projeto) ================= */
const LM_ALVO = true;   // o lançamento pode ser ligado a um projeto ou serviço
/* dois cliques para confirmar */
function confirma2(b, txt, fn){ if (b.dataset.c!=="1"){ const t=b.textContent; b.dataset.c="1"; b.textContent=txt; setTimeout(()=>{ b.dataset.c=""; b.textContent=t; },4000); return; } b.disabled=true; fn(); }
const podeLancar = () => !readOnly() && !!LIVE.db && !(window.GNS && !GNS.adminPlataforma && !["admin_empresa","financeiro"].includes(GNS.papel));
const alvoOpts = sel => { const o=(id,t)=>`<option value="${id}" ${id===sel?"selected":""}>${esc(t)}</option>`; const P_=(LIVE.projetos||[]).filter(p=>p.status!=="cancelado"||p.id===sel), S_=(LIVE.servicos||[]);
  return `<option value="">Sem vínculo (empresa)</option>${P_.length?`<optgroup label="Projetos">${P_.map(p=>o(p.id,p.nome)).join("")}</optgroup>`:""}${S_.length?`<optgroup label="Serviços">${S_.map(s=>o(s.id,srvNome(s))).join("")}</optgroup>`:""}`; };
const ehReceita = conta => !!CONTA[conta] && grupoPapel(CONTA[conta].g)==="receita";
function lmForm(l, tipo, pre){
  const box=document.getElementById("lmBox"); if(!box) return; pre=pre||{}; const novo=!l; l = l || {...pre};
  tipo = tipo || (ehReceita(l.conta)?"receita":"despesa"); const rec=tipo==="receita";
  const {ano,mes:mm}=impYM(); const h=today(); const m0=String(l.data||"").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const naComp = curRoute()==="realizacao" && h.slice(0,7)!==ymKey(ano,mm);
  const data = m0 ? `${m0[3]}-${pad2(m0[2])}-${pad2(m0[1])}` : naComp ? `${ymKey(ano,mm)}-${pad2(new Date(ano,mm,0).getDate())}` : h;
  const alvoD = id => (LIVE.projetos||[]).find(p=>p.id===id)||(LIVE.servicos||[]).find(s=>s.id===id);
  const contaDe = id => { if (!rec || !LM_ALVO) return ""; const x=alvoD(id); return ((CANAIS.find(c=>x&&c.id===x.linha)||{}).receita)||""; };
  const conta0 = l.conta || contaDe(l.alvo);
  const contas = GRUPOS.filter(([g])=>(grupoPapel(g)==="receita")===rec).map(([g,gn])=>{ const cs=LANC_CONTAS.filter(c=>c.g===g); return cs.length?`<optgroup label="${esc(gn)}">${cs.map(c=>`<option value="${c.id}" ${c.id===conta0?"selected":""}>${esc(c.n)}</option>`).join("")}</optgroup>`:""; }).join("");
  box.innerHTML=`<form class="panel" id="lmForm" autocomplete="off" style="background:var(--sunk)"><h2>${novo?"Lançar":"Editar"} ${rec?"receita":"despesa"} realizada</h2><div class="form">
    <label>Data<input id="lmD" type="date" required value="${data}"></label>
    <label>Valor (R$)<input id="lmV" inputmode="decimal" required value="${l.valor!=null?nf2.format(l.valor):""}"></label>
    <label>Conta<select id="lmC" required><option value="">— escolha —</option>${contas}</select></label>
    ${LM_ALVO?`<label>Projeto ou serviço<select id="lmA">${alvoOpts(l.alvo)}</select></label>`:""}
    <label class="full">Descrição<input id="lmT" maxlength="200" value="${esc(l.desc||"")}" placeholder="${rec?(LM_ALVO?"Ex.: parcela 2 do contrato":"Ex.: vendas da semana"):(LM_ALVO?"Ex.: licença de software":"Ex.: conta de energia")}"></label>
  </div><p class="status" id="lmMsg" role="status"></p><div class="actions"><button class="btn sm pri" type="submit">Salvar</button>${novo?`<button class="btn sm" type="button" id="lmMais">Salvar e lançar outro</button>`:""}<button class="btn sm" type="button" id="lmX">Cancelar</button></div></form>`;
  const $=x=>document.getElementById(x); $("lmX").onclick=()=>{ box.innerHTML=""; rerenderKeep(); }; $("lmV").focus(); box.scrollIntoView({block:"nearest"});
  if ($("lmA")) $("lmA").onchange=()=>{ const c=contaDe($("lmA").value); if (c) $("lmC").value=c; };
  const salvar=async mais=>{ if (!$("lmForm").reportValidity()) return; const v=parseBR($("lmV").value); const msg=$("lmMsg"); if (!v){ msg.className="status err"; msg.textContent="Informe um valor válido."; return; }
    const [y,m,dd]=$("lmD").value.split("-"), dataT=`${dd}/${m}/${y}`;
    // lançamento importado mantém a competência; ela só muda se a data for alterada
    const comp = !novo && dataT===l.data ? {ano:l.ano, mes:l.mes} : {ano:+y, mes:+m};
    const {id, ...base}=l; const d={...base, ...comp, conta:$("lmC").value, valor:r2(v), data:dataT, desc:maskDoc($("lmT").value.trim()||(rec?"Receita":"Despesa")).slice(0,300), ...(LM_ALVO?{alvo:$("lmA").value||null}:{}), atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
    let aprendeu=false; box.querySelectorAll("button").forEach(b=>b.disabled=true); lastLocalWrite=Date.now();
    try { if (novo) await LIVE.db.collection("lancamentos").add({...d, forma:"manual", fonte:"manual", origem:"Lançamento manual", criadoEm:Date.now(), criadoPor:LIVE.me}); else { await LIVE.db.doc("lancamentos/"+id).set(d); if (l.chv && d.conta!==l.conta) { aprendeu=true; await LIVE.db.doc("mapeamentos/"+l.chv).set({categoria:l.catg||l.desc, conta:d.conta}); } } }
    catch(e){ box.querySelectorAll("button").forEach(b=>b.disabled=false); msg.className="status err"; msg.textContent="Não foi possível salvar ("+(e&&e.code||"erro")+")."; return; }
    if (mais){ box.querySelectorAll("button").forEach(b=>b.disabled=false); $("lmV").value=""; $("lmT").value=""; msg.className="status"; msg.textContent=`Salvo: R$ ${nf2.format(v)} em ${dataT}. Pode lançar o próximo.`; $("lmV").focus(); }
    else { box.innerHTML=""; rerenderKeep(); setStatus(`${rec?"Receita":"Despesa"} de R$ ${nf2.format(v)} salva em ${MF[comp.mes-1].toLowerCase()} de ${comp.ano}. O DRE e o Painel de Gestão já foram atualizados.${aprendeu?" Os próximos arquivos já usam essa conta para este lançamento.":""}`); } };
  $("lmForm").onsubmit=ev=>{ ev.preventDefault(); salvar(false); };
  if ($("lmMais")) $("lmMais").onclick=()=>salvar(true);
}
function lmTabela(ls, comAlvo){
  const pode=podeLancar();
  return `<div class="tw"><table><thead><tr><th>Data</th><th style="text-align:left">Descrição</th><th style="text-align:left">Conta</th>${comAlvo?`<th style="text-align:left">Projeto / serviço</th>`:""}<th>Receita</th><th>Despesa</th><th></th></tr></thead><tbody>${ls.map(l=>{ const rec=ehReceita(l.conta); return `<tr><td>${esc(l.data||"")}</td><td class="wrap">${esc(l.desc||"")}${l.forma==="manual"?"":` <span class="chip">importado</span>`}</td><td style="text-align:left">${esc(contaNome(l.conta)||"—")}</td>${comAlvo?`<td style="text-align:left">${l.alvo?esc(nomeAlvo(l.alvo)):`<span class="dim">—</span>`}</td>`:""}<td>${rec?nf2.format(l.valor):""}</td><td>${rec?"":nf2.format(l.valor)}</td><td>${pode?`<button class="linkbtn" data-lme="${l.id}">editar</button> <button class="linkbtn danger" data-lmd="${l.id}">excluir</button>`:""}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function bindLanc(){
  const main=document.getElementById("main");
  const bs=document.getElementById("lmBusca"); if (bs) bs.oninput=()=>{ const q=LER.sem(bs.value); main.querySelectorAll(".lancs tbody tr").forEach(r=>r.hidden=!!q&&!LER.sem(r.textContent).includes(q)); };
  [["lmRec","receita"],["lmDesp","despesa"]].forEach(([id,t])=>{ const e=document.getElementById(id); if (e) e.onclick=()=>lmForm(null,t); });
  main.querySelectorAll("[data-lme]").forEach(b=>b.onclick=()=>lmForm(LIVE.lanc.find(l=>l.id===b.dataset.lme)));
  main.querySelectorAll("[data-lmd]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar",()=>{ lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("lancamentos/"+b.dataset.lmd).delete(),"Lançamento excluído."); }));
}
function lancMesView(ano, mm){
  const ls=(LIVE.lanc||[]).filter(l=>+l.ano===ano&&+l.mes===mm).sort((a,b)=>(ehReceita(b.conta)-ehReceita(a.conta))||String(a.data).localeCompare(String(b.data)));
  const rec=sum(ls.filter(l=>ehReceita(l.conta)).map(l=>+l.valor||0)), desp=sum(ls.filter(l=>!ehReceita(l.conta)).map(l=>+l.valor||0));
  const H=LIVE.hist[ano]&&LIVE.hist[ano].real, temH=!!H&&B.contas.some(c=>H[c.id]&&H[c.id][mm-1]), pode=podeLancar();
  return `<section class="panel lancs"><h2>Lançamentos de ${MF[mm-1].toLowerCase()} de ${ano} <small>${ls.length?`receitas ${brl(rec)} · despesas ${brl(desp)} · resultado ${brl(rec-desp)}`:"nenhum ainda"}</small></h2>
    ${pode||ls.length>8?`<div class="actions">${pode?`<button class="btn pri" id="lmRec">Lançar receita</button><button class="btn pri" id="lmDesp">Lançar despesa</button>`:""}${ls.length>8?`<input class="inl" id="lmBusca" type="search" placeholder="Buscar descrição ou conta" aria-label="Buscar nos lançamentos" style="width:230px">`:""}</div>`:""}<div id="lmBox"></div>
    ${ls.length?lmTabela(ls,LM_ALVO):`<div class="empty">Nenhum lançamento neste mês. Envie os arquivos acima ou lance à mão aqui.</div>`}
    ${temH?`<p class="src">Este mês tem histórico importado: ao lançar numa conta, a soma dos lançamentos substitui o valor histórico dela.</p>`:""}</section>`;
}
