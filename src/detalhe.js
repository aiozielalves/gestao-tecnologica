/* ================= Detalhe de projeto e de serviço: time, macroentregas (Gantt), atualizações e realizado. Também o lançamento manual do realizado ================= */
const DET_ST = [["afazer","A fazer"],["andamento","Em andamento"],["concluida","Concluída"]];
const DET_FAROL = [["fav","No plano"],["ate","Atenção"],["cri","Crítico"]];
const ui7 = { edEnt:null, lancMes:null };
const dtBR = d => d ? d.split("-").reverse().join("/") : "—";
/* há formulário aberto ou em digitação: não redesenhar a tela por cima */
const emForm = () => { const a=document.activeElement; return !!(a && a.closest && a.closest("#main form")) || !!document.querySelector("#prjForm,#srvForm,#vdForm,#pfForm,#pfEqForm,#pfAcaoForm,#entForm,#lmForm,#fxForm"); };
const nomeAlvo = id => { if (!id || id==="estrutura") return "Estrutura"; const p=(LIVE.projetos||[]).find(x=>x.id===id); if (p) return p.nome; const s=(LIVE.servicos||[]).find(x=>x.id===id); return s ? srvNome(s) : "—"; };
const srvNome = s => [s.servico, s.cliente].filter(Boolean).join(" · ") || "—";
const linhaServico = () => (CANAIS.find(c=>/recorr|servi/i.test(c.nome))||CANAIS[0]||{}).id;
const linhaProjeto = () => (CANAIS.find(c=>/projeto/i.test(c.nome))||CANAIS[0]||{}).id;

/* ---------- Gantt (usado no Portfólio e no detalhe) ---------- */
const gtDia = d => Math.round(Date.parse(d+"T12:00:00Z")/864e5);
function gtEixo(datas){
  const v=datas.filter(Boolean).sort(); if (!v.length) return null;
  const a0=v[0], b0=v[v.length-1], ya=+a0.slice(0,4), ma=+a0.slice(5,7)-1, yb=+b0.slice(0,4), mb=+b0.slice(5,7)-1;
  const nm=(yb*12+mb)-(ya*12+ma)+1, passo = nm<=8 ? 1 : nm<=20 ? 3 : nm<=40 ? 6 : 12;
  const a=gtDia(`${ya}-${pad2(ma+1)}-01`), fim=yb*12+mb+1, b=gtDia(`${Math.floor(fim/12)}-${pad2(fim%12+1)}-01`);
  const X = d => Math.max(0, Math.min(100, 100*(gtDia(d)-a)/(b-a)));
  const ticks=[]; for (let k=ya*12+ma;k<fim;k++) if (k===ya*12+ma || k%passo===0){ const y=Math.floor(k/12), m=k%12; ticks.push({x:X(`${y}-${pad2(m+1)}-01`), t: passo===12 ? String(y) : `${M[m]}${m===0||k===ya*12+ma?`/${String(y).slice(2)}`:""}`}); }
  // o primeiro rótulo some se o seguinte estiver colado nele
  if (ticks.length>1 && ticks[1].x-ticks[0].x<17) ticks[0].t="";
  return {X, ticks};
}
const gtCab = ex => `<div class="gt gth">${ex.ticks.map(t=>`<span style="left:${t.x.toFixed(2)}%">${t.t}</span>`).join("")}</div>`;
function gtBarra(ex, ini, fim, o={}){
  const hoje=today(), xh=ex.X(hoje), linhas=ex.ticks.map(t=>`<i class="gtl" style="left:${t.x.toFixed(2)}%"></i>`).join("");
  const h = xh>0&&xh<100 ? `<i class="gthj" style="left:${xh.toFixed(2)}%" title="Hoje"></i>` : "";
  if (!ini && !fim) return `<div class="gt">${linhas}${h}<span class="gtsem">sem datas</span></div>`;
  const a=ex.X(ini||fim), f0=new Date((fim||ini)+"T12:00:00Z"); f0.setUTCDate(f0.getUTCDate()+1); const b=ex.X(f0.toISOString().slice(0,10)), w=Math.max(1.2,b-a);
  return `<div class="gt" title="${esc(o.titulo||"")} ${dtBR(ini)} a ${dtBR(fim)}">${linhas}<div class="gtb ${o.cls||""}" style="left:${a.toFixed(2)}%;width:${w.toFixed(2)}%">${o.av?`<b style="width:${Math.min(100,o.av).toFixed(0)}%"></b>`:""}</div>${h}</div>`;
}

/* ---------- Realizado vinculado: lançamentos do mês ligados a um projeto ou serviço ---------- */
let _laKey=null, _la={};
function lancAlvo(id){
  const key=(LIVE.lancVer||0)+"|"+(LIVE.cfgVer||0);
  if (key!==_laKey){ _laKey=key; _la={};
    for (const l of (LIVE.lanc||[])){ if (!l.alvo) continue; const x=(_la[l.alvo] ||= {rec:0, desp:0, ls:[], mes:{}}); const rec=!!CONTA[l.conta] && grupoPapel(CONTA[l.conta].g)==="receita", v=+l.valor||0, k=ymKey(+l.ano,+l.mes);
      const m=(x.mes[k] ||= {rec:0, desp:0}); x.ls.push(l); if (rec){ x.rec+=v; m.rec+=v; } else { x.desp+=v; m.desp+=v; } } }
  return _la[id] || {rec:0, desp:0, ls:[], mes:{}};
}
const recAlvoAno = (id, ano) => sum(Object.entries(lancAlvo(id).mes).filter(([k])=>+k.slice(0,4)===ano).map(([,m])=>m.rec));
const podeLancar = () => !readOnly() && !!LIVE.db && !(window.GNS && !GNS.adminPlataforma && !["admin_empresa","financeiro"].includes(GNS.papel));

/* avanço físico: média das macroentregas ponderada pelo peso; sem entregas, vale o avanço informado */
function avancoFisico(d){
  const E=d.entregas||[]; if (!E.length) return +d.avanco||0;
  const w=sum(E.map(e=>+e.peso||0)); const av=e=>e.status==="concluida"?100:Math.min(100,Math.max(0,+e.avanco||0));
  return w ? sum(E.map(e=>av(e)*(+e.peso||0)))/w : sum(E.map(av))/E.length;
}
/* time alocado: pessoas com período neste projeto ou serviço */
function timeDe(id){ return (LIVE.equipe||[]).map(e=>({e, ps:eqPeriodos(e).filter(p=>p.alvo===id)})).filter(x=>x.ps.length); }
function custoTimeMes(id, k){ return sum(timeDe(id).map(({e})=>{ const m=eqMeses(e, Math.floor(k/12))[k%12]; return m && m.alvo===id ? m.v : 0; })); }
const kHoje = () => { const d=new Date(); return d.getFullYear()*12+d.getMonth(); };
/* custo do time em toda a vigência (ou 12 meses a partir de hoje, se não houver fim) */
function custoTimeTotal(id, ini, fim){ const a=eqYm(ini)??kHoje(), b=eqYm(fim)??a+11; let t=0; for (let k=a;k<=Math.min(b,a+119);k++) t+=custoTimeMes(id,k); return t; }

/* ---------- Tela de detalhe ---------- */
function detView(col, d){
  const srv = col==="servicos", ro = readOnly()||!LIVE.db, id=d.id;
  const c = srv ? srvCalc(d) : prjCalc(d), la=lancAlvo(id), av=avancoFisico(d), E=(d.entregas||[]), hoje=today();
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const st = (srv?SRV_ST:PRJ_ST).find(s=>s[0]===d.status)||[,d.status];
  const T=timeDe(id), cHoje=custoTimeMes(id,kHoje()), cTot=custoTimeTotal(id,d.inicio,d.fim);
  const acoes = ro?"":`<button class="btn" id="dtEdit">Editar dados</button><button class="btn" id="dtViab">Viabilidade</button><button class="btn" id="dtFx">Recebimentos</button>${srv?"":`<button class="btn" id="dtMover">Mover para Serviços</button>`}`;
  const topo = head(esc(srv?srvNome(d):d.nome), `${esc((srv?"":d.cliente)||"")}${!srv&&d.cliente?" · ":""}${esc(st[1])} · ${esc(linhaNome(d.linha))} · ${pfVig(d.inicio,d.fim)}${d.responsavel?` · ${esc(d.responsavel)}`:""}`,
    `<div class="ctl"><button class="btn" id="dtVoltar">← ${srv?"Todos os serviços":"Todos os projetos"}</button>${acoes}</div>`);
  const kp = srv
    ? kpi("Receita mensal", brl(c.v), `${brlK(srvTotal(d))} na vigência`) + kpi("Custo mensal", brl(c.c), `time ${brl(c.cTime)} · outros ${brl(c.cOutros)}`) + kpi("Margem", pc(c.margem), c.v?`${brl(c.v-c.c)} por mês`:"informe o valor mensal") + kpi("Realizado", brlK(la.rec+(+d.faturado||0)), `receita lançada · custo ${brlK(la.desp)}`)
    : kpi("Contrato", brlK(c.valor), `faturado ${brlK(c.fat)} · a faturar ${brlK(c.aFaturar)}`) + kpi("Custo real / previsto", `${brlK(c.cReal)} <span class="dim">/ ${brlK(c.cPrev)}</span>`, c.cPrev?`${pc(c.consumo,0)} do previsto consumido`:"sem custo previsto") + kpi("Avanço físico", `${nf0.format(av)}%`, E.length?`${E.filter(e=>e.status==="concluida").length} de ${E.length} macroentregas concluídas`:"informado no cadastro") + kpi("Margem prevista → esperada", `${c.mPrev!=null?pc(c.mPrev):"—"} → ${c.mProj!=null?pc(c.mProj):"—"}`, "esperada = custo projetado pelo avanço");
  // time
  const pf=pfCalc(d.ficha, srv?srvTotal(d):c.valor), A=pf.R.find(r=>r.k==="A")||{m:0,n:0,e:0}, verba=A.m+A.n;
  const ajusteTime = T.length||verba ? `<div class="grid g3" style="margin-top:8px">${kpi("Custo do time hoje", brl(cHoje)+`<small class="dim">/mês</small>`, `${T.length} pessoa${T.length===1?"":"s"} alocada${T.length===1?"":"s"}`)}${kpi("Custo do time na vigência", brlK(cTot), pfVig(d.inicio,d.fim))}${srv?kpi("Peso do time na receita", c.v?pc(cHoje/c.v,0):"—", "custo do time ÷ receita mensal"):kpi("Verba de equipe × consumo", verba?`<span class="${verba-cTot<0?"neg":""}">${brlK(verba-cTot)}</span>`:"—", verba?`verba ${brlK(verba)} (rubrica A da ficha) − custo do time`:"sem rubrica de equipe na viabilidade")}</div>` : "";
  const time = `<section class="panel"><h2>Time <small>quem está alocado, por quanto tempo e quanto custa</small></h2><div id="pfEqBox"></div>
    ${T.length?`<div class="tw"><table><thead><tr><th>Pessoa</th><th style="text-align:left">Função</th><th>Período aqui</th><th>R$/mês</th><th>Custo no período</th><th></th></tr></thead><tbody>${T.map(({e,ps})=>`<tr><td><b>${esc(e.pessoa)}</b></td><td style="text-align:left">${esc(e.funcao||"")}</td><td>${ps.map(p=>pfVig(p.inicio||e.inicio,p.fim||e.fim).replace("? – ?","contínuo").replace("A definir","contínuo")).join("<br>")}</td><td>${brl(pfN(e.mensal))}${e.estimado?`<span class="dim" title="custo estimado">*</span>`:""}</td><td>${brlK(sum(ps.map(p=>pfN(e.mensal)*pfOverlap(p.inicio||e.inicio||d.inicio, p.fim||e.fim||d.fim, d.inicio||p.inicio||e.inicio, d.fim||p.fim||e.fim))))}</td><td>${ro?"":`<button class="linkbtn" data-pfee="${e.id}">editar</button> <button class="linkbtn danger" data-dtsai="${e.id}">tirar daqui</button>`}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">Ninguém alocado ainda.</div>`}
    ${ro?"":`<div class="actions"><button class="btn sm" id="dtEqNova">Cadastrar pessoa nova</button>${(LIVE.equipe||[]).some(e=>!T.some(t=>t.e.id===e.id))?`<label class="dim" style="font-size:13px">Alocar do time <select class="inl" id="dtEqSel"><option value="">— escolha —</option>${(LIVE.equipe||[]).filter(e=>!T.some(t=>t.e.id===e.id)).sort((a,b)=>String(a.pessoa).localeCompare(String(b.pessoa))).map(e=>`<option value="${e.id}">${esc(e.pessoa)}</option>`).join("")}</select></label>`:""}</div>`}
    ${ajusteTime}${T.length&&!eqBolsa(id).verba?`<p class="src">O custo do time daqui fica no orçamento da empresa: quem paga é a receita em dinheiro do contrato, que também entra no resultado.</p>`:""}</section>`;
  // receita líquida
  const lq=pfLiquida(d.ficha, srv?srvTotal(d):c.valor, srv), bo=eqBolsa(id), dO=sum(lq.benL.filter(b=>b.k!=="A").map(b=>b.desp)), usado=bo.custo*bo.f;
  const liquida = `<section class="panel"><h2>Receita líquida <small>soma das margens · é só ela que segue para o Planejamento</small></h2>
    <div class="grid g3">${kpi("Receita líquida", brlK(lq.v), lq.via)}${kpi("Em dinheiro", brlK(lq.din), "o que a empresa fatura para si")}${kpi("Em benefício", lq.ben?brlK(lq.ben):"—", lq.ben?lq.benL.map(b=>`${esc(b.t)} ${brlK(b.v)}`).join(" · "):"nenhuma margem em benefício")}</div>
    ${lq.ben?`<div class="actions" style="align-items:center"><span style="font-size:13px">Benefício no orçamento, receita e despesa juntas:</span> ${benSel(col,d)}<span class="dim" style="font-size:12px">despesa ligada ${brlK(usado+dO)}${bo.verba-usado>0.5?` · bolsas ainda sem uso ${brlK(bo.verba-usado)}`:""}${bo.custo-usado>0.5?` · time acima da verba, pago pela empresa ${brlK(bo.custo-usado)}`:""}</span></div>`:""}</section>`;
  // macroentregas + gantt
  const ex=gtEixo([d.inicio,d.fim,...E.flatMap(e=>[e.inicio,e.fim])]);
  const eo=E.map((e,i)=>({e,i})).sort((a,b)=>String(a.e.inicio||a.e.fim||"9").localeCompare(String(b.e.inicio||b.e.fim||"9")));
  const linhaE=({e,i})=>{ const fim=e.status==="concluida", atr=!fim&&e.fim&&e.fim<hoje, a=fim?100:(+e.avanco||0);
    return `<tr><td><b>${esc(e.nome)}</b><div class="dim" style="font-size:12px">${e.resp?esc(e.resp)+" · ":""}${dtBR(e.inicio)} a ${dtBR(e.fim)}</div></td><td class="gtd">${ex?gtBarra(ex,e.inicio,e.fim,{av:a,cls:fim?"ok":atr?"atr":"",titulo:e.nome}):""}</td><td>${e.peso?nf0.format(e.peso):"—"}</td><td>${nf0.format(a)}%</td><td style="text-align:left">${(DET_ST.find(s=>s[0]===e.status)||DET_ST[0])[1]}${atr?` <span class="pill p-cri">atrasada</span>`:""}</td><td>${ro?"":`<button class="linkbtn" data-ene="${i}">editar</button>${fim?"":` <button class="linkbtn" data-enok="${i}">concluir</button>`} <button class="linkbtn danger" data-end="${i}">excluir</button>`}</td></tr>`; };
  const entregas = `<section class="panel"><h2>Macroentregas e cronograma <small>barra cheia = avanço · linha vertical = hoje</small></h2><div id="dtEntBox"></div>
    ${E.length?`<div class="tw"><table class="gtt"><thead><tr><th>Entrega</th><th class="gtd">${ex?gtCab(ex):""}</th><th>Peso</th><th>Avanço</th><th style="text-align:left">Situação</th><th></th></tr></thead><tbody>${eo.map(linhaE).join("")}</tbody></table></div>`:`<div class="empty">Nenhuma macroentrega. Cadastre as principais para acompanhar o cronograma; o avanço ${srv?"do serviço":"do projeto"} passa a ser calculado por elas.</div>`}
    ${ro?"":`<div class="actions"><button class="btn sm" id="dtEntNova">Nova macroentrega</button></div>`}</section>`;
  // atualizações
  const U=(d.atualizacoes||[]).map((u,i)=>({u,i})).sort((a,b)=>String(b.u.data).localeCompare(String(a.u.data))||b.i-a.i);
  const atual = `<section class="panel"><h2>Atualizações <small>registro do andamento</small></h2>
    ${ro?"":`<form id="dtUpForm" class="form" autocomplete="off"><label>Data<input type="date" id="upD" value="${hoje}" required></label><label>Situação<select id="upF">${DET_FAROL.map(([k,t])=>`<option value="${k}">${t}</option>`).join("")}</select></label><label class="full">O que aconteceu, riscos e próximos passos<textarea id="upT" maxlength="1500" required></textarea></label><div class="actions full"><button class="btn sm pri" type="submit">Registrar atualização</button></div></form>`}
    ${U.length?`<ul class="prio">${U.map(({u,i})=>`<li><b>${dtBR(u.data)}</b> <span style="align-self:flex-start" class="pill p-${u.farol||"fav"}">${(DET_FAROL.find(f=>f[0]===u.farol)||DET_FAROL[0])[1]}</span><span style="white-space:pre-line">${esc(u.texto)}</span>${ro?"":`<button class="linkbtn danger" data-upd="${i}" style="align-self:flex-start">excluir</button>`}</li>`).join("")}</ul>`:`<p class="note">Nenhuma atualização registrada.</p>`}</section>`;
  // realizado
  const ks=Object.keys(la.mes).sort();
  const ls=la.ls.slice().sort((a,b)=>(+b.ano*12+ +b.mes)-(+a.ano*12+ +a.mes)||(b.criadoEm||0)-(a.criadoEm||0));
  const real = `<section class="panel"><h2>Realizado <small>receitas e custos lançados aqui também entram no DRE e no Planejado × realizado</small></h2><div id="lmBox"></div>
    ${ks.length?`<div class="tw"><table><thead><tr><th>Mês</th><th>Receita</th><th>Custo</th><th>Resultado</th></tr></thead><tbody>${ks.map(k=>{ const m=la.mes[k]; return `<tr><td>${M[+k.slice(5)-1]}/${k.slice(2,4)}</td><td>${brl(m.rec)}</td><td>${brl(m.desp)}</td><td class="${m.rec-m.desp<0?"neg":""}">${brl(m.rec-m.desp)}</td></tr>`; }).join("")}<tr class="tot"><td>Total lançado</td><td>${brl(la.rec)}</td><td>${brl(la.desp)}</td><td class="${la.rec-la.desp<0?"neg":""}">${brl(la.rec-la.desp)}</td></tr></tbody></table></div>
      <details><summary class="dim" style="cursor:pointer">Ver os ${ls.length} lançamento(s)</summary>${lmTabela(ls,false)}</details>`:`<div class="empty">Nenhum lançamento vinculado.</div>`}
    ${(+d.faturado||0)||(+d.custoReal||0)?`<p class="src">Saldo anterior informado no cadastro, somado aos lançamentos: faturado ${brl(+d.faturado||0)}${srv?"":` · custo ${brl(+d.custoReal||0)}`}. Esse saldo não entra no DRE.</p>`:""}
    ${podeLancar()?`<div class="actions"><button class="btn sm" id="dtLrec">Lançar receita</button><button class="btn sm" id="dtLdesp">Lançar custo</button></div>`:""}</section>`;
  return topo + `${liveBanner()}<div class="actions"><span id="liveStatus" class="status" role="status"></span></div><section class="grid g4">${kp}</section>
    <div id="${srv?"srvFormBox":"prjFormBox"}"></div>${liquida}${entregas}${time}<section class="grid g2">${real}${atual}</section>
    ${d.obs?`<section class="panel"><h2>Observações</h2><p class="note" style="white-space:pre-line">${esc(d.obs)}</p></section>`:""}`;
}
function detSalvar(col, id, patch, msg){ return write(()=>LIVE.db.doc(col+"/"+id).update({...patch, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), msg); }
/* dois cliques para confirmar */
function confirma2(b, txt, fn){ if (b.dataset.c!=="1"){ const t=b.textContent; b.dataset.c="1"; b.textContent=txt; setTimeout(()=>{ b.dataset.c=""; b.textContent=t; },4000); return; } b.disabled=true; fn(); }
function entForm(col, d, i){
  const box=document.getElementById("dtEntBox"); if(!box) return; const e = i!=null ? d.entregas[i] : {status:"afazer"};
  box.innerHTML=`<form class="panel" id="entForm" autocomplete="off" style="background:var(--sunk)"><div class="form">
    <label class="full">Macroentrega<input id="enN" required maxlength="120" value="${esc(e.nome||"")}"></label>
    <label>Início<input id="enI" type="date" value="${esc(e.inicio||"")}"></label><label>Fim<input id="enF" type="date" value="${esc(e.fim||"")}"></label>
    <label>Peso no projeto (%)<input id="enP" type="number" min="0" max="100" step="1" value="${e.peso??""}"></label>
    <label>Avanço (%)<input id="enA" type="number" min="0" max="100" step="1" value="${e.avanco??""}"></label>
    <label>Situação<select id="enS">${DET_ST.map(([k,t])=>`<option value="${k}" ${k===e.status?"selected":""}>${t}</option>`).join("")}</select></label>
    <label>Responsável<input id="enR" maxlength="80" value="${esc(e.resp||"")}"></label>
  </div><p class="status err" id="enErr" role="alert"></p><div class="actions"><button class="btn sm pri" type="submit">Salvar entrega</button><button class="btn sm" type="button" id="enC">Cancelar</button></div></form>`;
  const $=x=>document.getElementById(x); $("enN").focus(); $("enC").onclick=()=>{ box.innerHTML=""; };
  $("entForm").onsubmit=ev=>{ ev.preventDefault(); const num=x=>$(x).value===""?null:Math.min(100,Math.max(0,+$(x).value));
    const n={...e, id:e.id||Math.random().toString(36).slice(2,10), nome:$("enN").value.trim(), inicio:$("enI").value||null, fim:$("enF").value||null, peso:num("enP"), avanco:num("enA"), status:$("enS").value, resp:$("enR").value.trim()};
    if (!n.nome) return; if (n.inicio&&n.fim&&n.fim<n.inicio){ $("enErr").textContent="O fim não pode ser antes do início."; return; }
    if (n.status==="concluida") n.avanco=100; else if (n.avanco===100) n.status="concluida"; else if (n.avanco>0&&n.status==="afazer") n.status="andamento";
    const L=(d.entregas||[]).slice(); if (i!=null) L[i]=n; else L.push(n); box.innerHTML=""; detSalvar(col,d.id,{entregas:L},"Macroentrega salva."); };
}
function bindDet(col, d){
  bindBen();
  const $=x=>document.getElementById(x), main=$("main"), srv=col==="servicos";
  const on=(id,fn)=>{ const b=$(id); if(b) b.onclick=()=>fn(b); };
  on("dtVoltar",()=>{ (srv?ui4:ui3).sel=null; render(); scrollTo(0,0); });
  on("dtFx",()=>{ ui8.sel=d.id; location.hash="#fluxo"; });
  on("dtEdit",()=>srv?srvForm(d):prjForm(d));
  on("dtViab",()=>pfForm(col, d, srv?"srvFormBox":"prjFormBox"));
  on("dtMover",b=>confirma2(b,"Confirmar: virar serviço",()=>prjParaServico(d)));
  on("dtEqNova",()=>pfEqForm(null, d));
  const sel=$("dtEqSel"); if(sel) sel.onchange=()=>{ const e=(LIVE.equipe||[]).find(x=>x.id===sel.value); if(e) pfEqForm(e, d); };
  main.querySelectorAll("[data-pfee]").forEach(b=>b.onclick=()=>pfEqForm((LIVE.equipe||[]).find(e=>e.id===b.dataset.pfee)));
  main.querySelectorAll("[data-dtsai]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar",()=>{ const e=(LIVE.equipe||[]).find(x=>x.id===b.dataset.dtsai); const ps=eqPeriodos(e).filter(p=>p.alvo!==d.id);
    write(()=>LIVE.db.doc("equipe/"+e.id).update({periodos:ps, alvo:(ps[0]||{}).alvo||"estrutura", atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), `${e.pessoa} saiu daqui e voltou para a estrutura.`); }));
  on("dtEntNova",()=>entForm(col,d,null));
  main.querySelectorAll("[data-ene]").forEach(b=>b.onclick=()=>entForm(col,d,+b.dataset.ene));
  main.querySelectorAll("[data-enok]").forEach(b=>b.onclick=()=>{ const L=d.entregas.slice(), i=+b.dataset.enok; L[i]={...L[i], status:"concluida", avanco:100}; detSalvar(col,d.id,{entregas:L},"Entrega concluída."); });
  main.querySelectorAll("[data-end]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar",()=>detSalvar(col,d.id,{entregas:d.entregas.filter((_,k)=>k!==+b.dataset.end)},"Entrega excluída.")));
  const uf=$("dtUpForm"); if(uf) uf.onsubmit=ev=>{ ev.preventDefault(); const t=$("upT").value.trim(); if(!t) return; const u={data:$("upD").value, farol:$("upF").value, texto:t, por:LIVE.me, em:Date.now()}; document.activeElement.blur(); $("upT").value=""; detSalvar(col,d.id,{atualizacoes:[...(d.atualizacoes||[]),u]},"Atualização registrada."); };
  main.querySelectorAll("[data-upd]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar",()=>detSalvar(col,d.id,{atualizacoes:d.atualizacoes.filter((_,k)=>k!==+b.dataset.upd)},"Atualização excluída.")));
  on("dtLrec",()=>lmForm(null,"receita",{alvo:d.id}));
  on("dtLdesp",()=>lmForm(null,"despesa",{alvo:d.id}));
  bindLanc();
}

/* projeto que na verdade é serviço: cria o contrato com tudo o que já foi registrado, leva o time e os lançamentos e tira da lista de projetos */
async function prjParaServico(p){
  const a=eqYm(p.inicio), b=eqYm(p.fim), meses = a!=null&&b!=null&&b>=a ? b-a+1 : 12, {id, ...resto}=p;
  const d={...resto, cliente:p.cliente||"", servico:p.nome, linha:linhaServico(), status:PRJ_ATIVO(p.status)?"ativo":p.status==="proposta"?"proposta":"encerrado", valorMensal:(+p.valor||0)/meses, custoMensal:null, horasMes:null, horasUsadas:null,
    renovaAuto:false, mesReajuste:null, indice:"", origemProjeto:id, atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
  await write(async()=>{ const ref=await LIVE.db.collection("servicos").add(d);
    for (const e of (LIVE.equipe||[]).filter(e=>eqPeriodos(e).some(x=>x.alvo===id))){ const ps=eqPeriodos(e).map(x=>x.alvo===id?{...x, alvo:ref.id, tipo:"servico"}:x); await LIVE.db.doc("equipe/"+e.id).update({periodos:ps, alvo:ps[0].alvo}); }
    for (const l of (LIVE.lanc||[]).filter(l=>l.alvo===id)) await LIVE.db.doc("lancamentos/"+l.id).update({alvo:ref.id});
    await LIVE.db.doc("projetos/"+id).delete();
    ui3.sel=null; ui4.sel=ref.id; location.hash="#servicos"; }, "Agora é um serviço.");
}

/* ---------- Lançamento manual do realizado (Realização e detalhe) ---------- */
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
  const contaDe = id => { if (!rec) return ""; const x=alvoD(id); return ((CANAIS.find(c=>x&&c.id===x.linha)||{}).receita)||""; };
  const conta0 = l.conta || contaDe(l.alvo);
  const contas = GRUPOS.filter(([g])=>(grupoPapel(g)==="receita")===rec).map(([g,gn])=>{ const cs=LANC_CONTAS.filter(c=>c.g===g); return cs.length?`<optgroup label="${esc(gn)}">${cs.map(c=>`<option value="${c.id}" ${c.id===conta0?"selected":""}>${esc(c.n)}</option>`).join("")}</optgroup>`:""; }).join("");
  box.innerHTML=`<form class="panel" id="lmForm" autocomplete="off" style="background:var(--sunk)"><h2>${novo?"Lançar":"Editar"} ${rec?"receita":"despesa"} realizada</h2><div class="form">
    <label>Data<input id="lmD" type="date" required value="${data}"></label>
    <label>Valor (R$)<input id="lmV" inputmode="decimal" required value="${l.valor!=null?nf2.format(l.valor):""}"></label>
    <label>Conta<select id="lmC" required><option value="">— escolha —</option>${contas}</select></label>
    <label>Projeto ou serviço<select id="lmA">${alvoOpts(l.alvo)}</select></label>
    <label class="full">Descrição<input id="lmT" maxlength="200" value="${esc(l.desc||"")}" placeholder="${rec?"Ex.: parcela 2 do contrato":"Ex.: licença de software"}"></label>
  </div><p class="status" id="lmMsg" role="status"></p><div class="actions"><button class="btn sm pri" type="submit">Salvar</button>${novo?`<button class="btn sm" type="button" id="lmMais">Salvar e lançar outro</button>`:""}<button class="btn sm" type="button" id="lmX">Cancelar</button></div></form>`;
  const $=x=>document.getElementById(x); $("lmX").onclick=()=>{ box.innerHTML=""; rerenderKeep(); }; $("lmV").focus(); box.scrollIntoView({block:"nearest"});
  $("lmA").onchange=()=>{ const c=contaDe($("lmA").value); if (c) $("lmC").value=c; };
  const salvar=async mais=>{ if (!$("lmForm").reportValidity()) return; const v=parseBR($("lmV").value); const msg=$("lmMsg"); if (!v){ msg.className="status err"; msg.textContent="Informe um valor válido."; return; }
    const [y,m,dd]=$("lmD").value.split("-"), dataT=`${dd}/${m}/${y}`;
    // lançamento importado mantém a competência; ela só muda se a data for alterada
    const comp = !novo && dataT===l.data ? {ano:l.ano, mes:l.mes} : {ano:+y, mes:+m};
    const {id, ...base}=l; const d={...base, ...comp, conta:$("lmC").value, valor:r2(v), data:dataT, desc:maskDoc($("lmT").value.trim()||(rec?"Receita":"Despesa")).slice(0,300), alvo:$("lmA").value||null, atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
    box.querySelectorAll("button").forEach(b=>b.disabled=true);
    try { if (novo) await LIVE.db.collection("lancamentos").add({...d, forma:"manual", origem:"Lançamento manual", criadoEm:Date.now(), criadoPor:LIVE.me}); else await LIVE.db.doc("lancamentos/"+id).set(d); }
    catch(e){ box.querySelectorAll("button").forEach(b=>b.disabled=false); msg.className="status err"; msg.textContent="Não foi possível salvar ("+(e&&e.code||"erro")+")."; return; }
    if (mais){ box.querySelectorAll("button").forEach(b=>b.disabled=false); $("lmV").value=""; $("lmT").value=""; msg.className="status"; msg.textContent=`Salvo: ${brl(v)} em ${dataT}. Pode lançar o próximo.`; $("lmV").focus(); }
    else { box.innerHTML=""; rerenderKeep(); setStatus(`${rec?"Receita":"Despesa"} de ${brl(v)} salva em ${MF[comp.mes-1].toLowerCase()} de ${comp.ano}. DRE e Planejado × realizado já atualizados.`); } };
  $("lmForm").onsubmit=ev=>{ ev.preventDefault(); salvar(false); };
  if ($("lmMais")) $("lmMais").onclick=()=>salvar(true);
}
function lmTabela(ls, comAlvo){
  const pode=podeLancar();
  return `<div class="tw"><table><thead><tr><th>Data</th><th style="text-align:left">Descrição</th><th style="text-align:left">Conta</th>${comAlvo?`<th style="text-align:left">Projeto / serviço</th>`:""}<th>Receita</th><th>Despesa</th><th></th></tr></thead><tbody>${ls.map(l=>{ const rec=ehReceita(l.conta); return `<tr><td>${esc(l.data||"")}</td><td class="wrap">${esc(l.desc||"")}${l.forma==="manual"?"":` <span class="chip">importado</span>`}</td><td style="text-align:left">${esc(contaNome(l.conta)||"—")}</td>${comAlvo?`<td style="text-align:left">${l.alvo?esc(nomeAlvo(l.alvo)):`<span class="dim">—</span>`}</td>`:""}<td>${rec?brl(l.valor):""}</td><td>${rec?"":brl(l.valor)}</td><td>${pode?`<button class="linkbtn" data-lme="${l.id}">editar</button> <button class="linkbtn danger" data-lmd="${l.id}">excluir</button>`:""}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function bindLanc(){
  const main=document.getElementById("main");
  main.querySelectorAll("[data-lme]").forEach(b=>b.onclick=()=>lmForm(LIVE.lanc.find(l=>l.id===b.dataset.lme)));
  main.querySelectorAll("[data-lmd]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar",()=>{ lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("lancamentos/"+b.dataset.lmd).delete(),"Lançamento excluído."); }));
}
function lancMesView(ano, mm){
  const ls=(LIVE.lanc||[]).filter(l=>+l.ano===ano&&+l.mes===mm).sort((a,b)=>(ehReceita(b.conta)-ehReceita(a.conta))||String(a.data).localeCompare(String(b.data)));
  const rec=sum(ls.filter(l=>ehReceita(l.conta)).map(l=>+l.valor||0)), desp=sum(ls.filter(l=>!ehReceita(l.conta)).map(l=>+l.valor||0));
  const H=LIVE.hist[ano]&&LIVE.hist[ano].real, temH=!!H&&B.contas.some(c=>H[c.id]&&H[c.id][mm-1]);
  return `<section class="panel"><h2>Lançamentos de ${MF[mm-1]} ${ano} <small>receitas ${brl(rec)} · despesas ${brl(desp)} · resultado ${brl(rec-desp)}</small></h2>
    ${podeLancar()?`<div class="actions"><button class="btn pri" id="lmRec">Lançar receita</button><button class="btn pri" id="lmDesp">Lançar despesa</button></div>`:""}<div id="lmBox"></div>
    ${ls.length?lmTabela(ls,true):`<div class="empty">Nenhum lançamento neste mês. Lance à mão aqui ou importe os arquivos abaixo.</div>`}
    ${temH?`<p class="src">Este mês tem histórico importado: ao lançar numa conta, a soma dos lançamentos substitui o valor histórico dela.</p>`:""}</section>`;
}

/* ================= Receita geral: compilado de projetos e serviços ================= */
V.canais = () => {
  const topo = head(`Receita geral ${ANO}`, "Tudo o que projetos e serviços geram de receita num só lugar: receita líquida dos contratos, planejado no orçamento e realizado.", `<div class="ctl">${anoSel()}</div>`);
  if (LIVE.projetos==null || LIVE.servicos==null) return topo + `${liveBanner()}<div class="empty">Carregando receitas…</div>`;
  const I = ctContratos(ANO).map(c=>({...c.x, c, liq:c.q.v, din:c.dinAno, ben:c.exp?0:c.benAno, prev:c.ano, real:recAlvoAno(c.x.id,ANO)})).filter(x=>x.prev||x.real||x.c.benAno||x.c.semVig||x.c.q.pend);
  const {R}=realYear(ANO), {P:Pl}=planYear(ANO), rr=papelSum(R,"receita"), rp=papelSum(Pl,"receita");
  const prevM=zeros().map((_,i)=>sum(I.map(x=>x.c.m[i])));
  const soma=(xs,k)=>sum(xs.map(x=>x[k])), prj=I.filter(x=>!x.serv), srv=I.filter(x=>x.serv);
  const semV=Math.max(0, sum(rr)-soma(I,"real"));
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const lin = x => `<tr><td><button class="linkbtn" data-abre2="${x.col}|${x.id}"><b>${esc(x.nome||"—")}</b></button><div class="${x.c.semVig||x.c.q.pend?"neg":"dim"}" style="font-size:12px">${x.c.semVig?"definir vigência":x.c.q.pend?x.c.q.via:esc(x.cliente||"")}</div></td><td>${brlK(x.liq)}</td><td>${brlK(x.din)}</td><td>${x.c.exp&&x.c.benAno?`<span class="dim">expurgado</span>`:x.ben?brlK(x.ben):"—"}</td><td><b>${brlK(x.prev)}</b></td><td>${brlK(x.real)}</td><td>${x.din?pc(x.real/x.din,0):"—"}</td></tr>`;
  const sub = (t,xs,cls="tot") => `<tr class="${cls}"><td>${t}</td>${["liq","din","ben","prev","real"].map(k=>`<td>${brlK(soma(xs,k))}</td>`).join("")}<td>${soma(xs,"din")?pc(soma(xs,"real")/soma(xs,"din"),0):"—"}</td></tr>`;
  const bloco = (t,xs) => `<tr><td colspan="7" class="dim"><b>${t}</b></td></tr>${xs.map(lin).join("")||`<tr><td colspan="7" class="dim">Nenhum com receita em ${ANO}.</td></tr>`}${xs.length?sub(`Subtotal ${t.toLowerCase()}`,xs):""}`;
  return topo + `${liveBanner()}<section class="grid g4">
    ${kpi(`Receita líquida prevista ${ANO}`, brlK(sum(prevM)), soma(I,"ben")?`${brlK(soma(I,"din"))} em dinheiro · ${brlK(soma(I,"ben"))} em benefício`:"soma das margens, em dinheiro")}
    ${kpi("Projetos", brlK(soma(prj,"prev")), `${prj.length} contrato${prj.length===1?"":"s"} · realizado ${brlK(soma(prj,"real"))}`)}
    ${kpi("Serviços", brlK(soma(srv,"prev")), `${srv.length} contrato${srv.length===1?"":"s"} · realizado ${brlK(soma(srv,"real"))}`)}
    ${kpi(`Realizado ${ANO}`, brlK(sum(rr)), sum(rp)?`planejado no orçamento ${brlK(sum(rp))}`:"receita ainda sem valor no Planejamento")}
  </section>
  <section class="panel"><h2>Receita mês a mês <small>receita líquida dos contratos × planejado × realizado</small></h2><div class="chart">${chart({labels:M,bars:[{n:"Receita líquida",c:"var(--accent)",v:prevM},{n:"Planejado",c:"var(--plan)",v:rp},{n:"Realizado",c:"var(--warn)",v:rr}]})}</div>${legend([["Receita líquida dos contratos","var(--accent)"],["Planejado no orçamento","var(--plan)"],["Realizado","var(--warn)"]])}</section>
  <section class="panel"><h2>Por projeto e serviço</h2><div class="tw"><table class="gtt"><thead><tr><th>Projeto / serviço</th><th>Receita líquida<div class="dim" style="font-size:11px;font-weight:400">contrato inteiro</div></th><th>Em dinheiro ${ANO}</th><th>Benefício ${ANO}</th><th>Total ${ANO}</th><th>Realizado ${ANO}</th><th>Realizado / dinheiro</th></tr></thead><tbody>${bloco("Projetos",prj)}${bloco("Serviços",srv)}${semV>0.5?`<tr><td>Receita realizada sem projeto ou serviço</td><td></td><td></td><td></td><td></td><td>${brlK(semV)}</td><td></td></tr>`:""}${sub("Total em contrato",I)}</tbody></table></div>
  <p class="src">Receita líquida = soma das margens do contrato, o único valor levado ao Planejamento. O dinheiro é distribuído pela vigência, ou pelo plano plurianual do Portfólio. O benefício (bolsa, equipamento, licença) aparece quando está incluído no orçamento, junto com a despesa dele. Realizado = lançamentos vinculados. Valor total, faturado e a faturar ficam no detalhe de cada projeto.</p></section>${canaisDetalhe()}`;
};
function abrirDet(col,id){ (col==="servicos"?ui4:ui3).sel=id; if (curRoute()===col) render(); else location.hash="#"+col; }
function bindAbrir(){ bindBen(); document.querySelectorAll("#main [data-abre2]").forEach(b=>b.onclick=()=>{ const [c,i]=b.dataset.abre2.split("|"); abrirDet(c,i); }); }
