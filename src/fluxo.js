/* ================= Fluxo de caixa: recebimentos por projeto e serviço (recebidos e a receber) e a visão de caixa do Painel de Gestão =================
   Fica em doc.recebimentos = [{id, data, valor, status:"recebido"|"previsto", desc, previsao, valorPrev}].
   previsao/valorPrev guardam o combinado original depois que o valor é recebido, para comparar previsto × recebido.
   A soma de recebidos + a receber nunca passa do valor total do contrato. Não gera lançamento no DRE: são duas visões separadas. */
const ui8 = { sel:null };
const brl2 = v => (v<0?"−":"")+"R$ "+nf2.format(Math.abs(v));
const fxCent = v => Math.round((+v||0)*100);
const fxLista = d => (d && d.recebimentos) || [];
const fxValor = (col, d) => col==="servicos" ? srvTotal(d) : +d.valor||0;
function fxCalc(col, d){
  const L=fxLista(d), t=st=>sum(L.filter(r=>r.status===st).map(r=>fxCent(r.valor)))/100, h=today();
  const total=fxValor(col,d), rec=t("recebido"), prev=t("previsto");
  return {total, rec, prev, livre:(fxCent(total)-fxCent(rec)-fxCent(prev))/100, atras:L.filter(r=>r.status!=="recebido"&&r.data<h)};
}
/* mês (ano*12+mês) em que o dinheiro conta: recebido = data real; a receber vencido = mês atual */
const fxK = r => { const k=eqYm(r.data); return r.status==="recebido" ? k : Math.max(k, kHoje()); };
const fxItens = () => pfItens(true).filter(x=>x.tipo==="ativo" && !["proposta","cancelado"].includes(x.d.status));
/* séries do ano: recebido, a receber e planejado (datas e valores combinados originalmente) */
function fxSeries(L, ano){
  const o={rec:zeros(), prev:zeros(), plan:zeros()}, add=(a,k,v)=>{ const i=k-ano*12; if (i>=0&&i<12) a[i]+=v; };
  for (const r of L){ add(r.status==="recebido"?o.rec:o.prev, fxK(r), +r.valor||0); add(o.plan, eqYm(r.previsao||r.data), +(r.valorPrev??r.valor)||0); }
  return o;
}

/* uma tela só, com duas abas: recebimentos dos contratos (#fluxo) e entradas, saídas e saldo (#caixa) */
const fxTopo = (aba,ctl) => head("Fluxo de caixa", aba==="fluxo"?"O que já entrou e o que está previsto de cada projeto e serviço.":"Quanto entrou, quanto saiu e quanto ficou no caixa da empresa.", ctl) +
  (permitido("fluxo")&&permitido("caixa")?`<nav class="seg baltabs" aria-label="Fluxo de caixa">${[["fluxo","Recebimentos dos contratos"],["caixa","Entradas, saídas e saldo"]].map(([r,n])=>`<a href="#${r}" ${aba===r?'aria-current="page"':""}>${n}</a>`).join("")}</nav>`:"");
V.fluxo = () => {
  const topo = fxTopo("fluxo", `<div class="ctl">${anoSel()}</div>`);
  if (LIVE.projetos==null || LIVE.servicos==null) return topo + `${liveBanner()}<div class="empty">Carregando contratos…</div>`;
  const ro=readOnly()||!LIVE.db;
  const I=fxItens().map(x=>({...x, fx:fxCalc(x.col,x.d), s:fxSeries(fxLista(x.d),ANO)})).sort((a,b)=>(b.fx.total-b.fx.rec)-(a.fx.total-a.fx.rec));
  const t=f=>sum(I.map(f)), mm=k=>zeros().map((_,i)=>sum(I.map(x=>x.s[k][i]))), rec=mm("rec"), prev=mm("prev");
  const atr=I.flatMap(x=>x.fx.atras.map(r=>({x,r}))), livre=t(x=>Math.max(0,x.fx.livre));
  const kpi=(lab,val,sub)=>`<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const nome=x=>`<button class="linkbtn" data-fx="${x.id}"><b>${esc(x.nome||"—")}</b></button><div class="dim" style="font-size:12px">${esc(x.cliente||"")}</div>`;
  const barra=c=>{ const w=v=>c.total?Math.min(100,100*v/c.total).toFixed(1):0; return `<div class="fxbar" title="Recebido ${brl(c.rec)} · a receber ${brl(c.prev)} · sem previsão ${brl(Math.max(0,c.livre))}"><i style="width:${w(c.rec)}%;background:var(--accent)"></i><i style="width:${w(c.prev)}%;background:var(--accent);opacity:.4"></i></div>`; };
  const sel=I.find(x=>x.id===ui8.sel);
  return topo + `${liveBanner()}<div class="actions"><span id="liveStatus" class="status" role="status"></span></div>
  <section class="grid g4">
    ${kpi(`Recebido em ${ANO}`, brlK(sum(rec)), `todos os anos: ${brlK(t(x=>x.fx.rec))}`)}
    ${kpi(`A receber em ${ANO}`, brlK(sum(prev)), `todos os anos: ${brlK(t(x=>x.fx.prev))}`)}
    ${kpi("Sem previsão de recebimento", brlK(livre), "parte dos contratos ainda sem data")}
    ${kpi("Em atraso", brlK(sum(atr.map(a=>+a.r.valor||0))), atr.length?`${atr.length} recebimento${atr.length===1?"":"s"} com data vencida`:"nada vencido")}
  </section>
  ${sel?fxDetalhe(sel,ro):""}
  <section class="panel"><h2>Por projeto e serviço <small>clique num nome para lançar recebimentos</small></h2>
    ${I.length?`<div class="tw"><table><thead><tr><th>Projeto / serviço</th><th>Valor do contrato</th><th>Recebido</th><th>A receber</th><th>Sem previsão</th><th style="text-align:left;min-width:120px">Situação</th></tr></thead><tbody>
      ${I.map(x=>`<tr ${x.id===ui8.sel?`style="background:var(--accent-soft)"`:""}><td>${nome(x)}</td><td>${brlK(x.fx.total)}</td><td>${brlK(x.fx.rec)}</td><td>${brlK(x.fx.prev)}</td><td class="${x.fx.livre<-0.005?"neg":""}">${x.fx.livre<-0.005?`excede ${brlK(-x.fx.livre)}`:brlK(x.fx.livre)}</td><td>${barra(x.fx)}</td></tr>`).join("")}
      <tr class="tot"><td>Total</td><td>${brlK(t(x=>x.fx.total))}</td><td>${brlK(t(x=>x.fx.rec))}</td><td>${brlK(t(x=>x.fx.prev))}</td><td>${brlK(livre)}</td><td></td></tr></tbody></table></div>`:`<div class="empty">Nenhum projeto ou serviço contratado. Cadastre em Projetos ou Serviços.</div>`}
    ${legend([["Recebido","var(--accent)"],["A receber","color-mix(in srgb, var(--accent) 40%, transparent)"],["Sem previsão","var(--sunk)"]])}</section>
  <section class="panel"><h2>Recebimentos mês a mês em ${ANO}</h2>
    <div class="chart">${chart({labels:M,w:largo(),active:ANO===new Date().getFullYear()?new Date().getMonth():-1,bars:[{n:"Recebido",c:"var(--accent)",v:rec},{n:"A receber",c:"var(--plan)",v:prev}]})}</div>${legend([["Recebido","var(--accent)"],["A receber","var(--plan)"]])}
    <div class="tw"><table><thead><tr><th>Projeto / serviço</th>${M.map(m=>`<th>${m}</th>`).join("")}<th>${ANO}</th></tr></thead><tbody>
      ${I.filter(x=>sum(x.s.rec)+sum(x.s.prev)).map(x=>`<tr><td>${esc(x.nome||"—")}</td>${zeros().map((_,i)=>{ const r=x.s.rec[i], p=x.s.prev[i]; return `<td>${r||p?`${r?`<b class="pos">${brlK(r)}</b>`:""}${r&&p?"<br>":""}${p?brlK(p):""}`:`<span class="dim">—</span>`}</td>`; }).join("")}<td>${brlK(sum(x.s.rec)+sum(x.s.prev))}</td></tr>`).join("")||`<tr><td colspan="14" class="dim">Nenhum recebimento com data em ${ANO}.</td></tr>`}
      <tr class="tot"><td>Total</td>${rec.map((v,i)=>`<td>${brlK(v+prev[i])}</td>`).join("")}<td>${brlK(sum(rec)+sum(prev))}</td></tr></tbody></table></div>
    <p class="src">Na tabela, em verde, o que já foi recebido. O que venceu e não foi recebido aparece no mês atual. A comparação com as despesas está no fim do <a href="#relatorio">Painel de Gestão</a>.</p></section>`;
};
function fxDetalhe(x, ro){
  const c=x.fx, h=today(), L=fxLista(x.d).slice().sort((a,b)=>String(a.data).localeCompare(String(b.data))), q=pfLiquida(x.f,x.valor,x.serv);
  return `<section class="panel" id="fxDet"><h2>${esc(x.nome||"")} <small>contrato ${brl2(c.total)} · recebido ${brl2(c.rec)} · a receber ${brl2(c.prev)} · ${c.livre<-0.005?`<span class="neg">excede o contrato em ${brl2(-c.livre)}</span>`:`disponível ${brl2(c.livre)}`}</small></h2>
    ${ro?"":`<div class="actions"><button class="btn sm pri" id="fxNRec">Registrar recebido</button><button class="btn sm pri" id="fxNPrev">Prever recebimento</button><button class="btn sm" data-abre2="${x.col}|${x.id}">Abrir ${x.serv?"serviço":"projeto"}</button><button class="btn sm" id="fxFecha">Fechar</button></div>`}
    <div id="fxBox"></div>
    ${!q.pend&&c.rec+c.prev>q.din+1?`<p class="note neg">Os recebimentos somam ${brl(c.rec+c.prev)}, acima da receita líquida em dinheiro deste contrato (${brl(q.din)}). Se parte disso só passa pela empresa para pagar a execução, o resultado de caixa fica maior do que o real.</p>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Data</th><th style="text-align:left">Descrição</th><th>Valor</th><th style="text-align:left">Situação</th><th></th></tr></thead><tbody>${L.map(r=>{ const ok=r.status==="recebido", mud=ok&&r.previsao&&(r.previsao!==r.data||fxCent(r.valorPrev)!==fxCent(r.valor));
      return `<tr><td>${dtBR(r.data)}</td><td style="text-align:left">${esc(r.desc||"")}${mud?`<div class="dim" style="font-size:12px">previsto: ${brl2(+r.valorPrev||0)} em ${dtBR(r.previsao)}</div>`:""}</td><td>${brl2(+r.valor||0)}</td><td style="text-align:left"><span class="pill p-${ok?"fav":r.data<h?"cri":"med"}">${ok?"Recebido":r.data<h?"Em atraso":"A receber"}</span></td><td>${ro?"":`${ok?"":`<button class="linkbtn" data-fxok="${r.id}">recebi</button> `}<button class="linkbtn" data-fxed="${r.id}">editar</button> <button class="linkbtn danger" data-fxdel="${r.id}">excluir</button>`}</td></tr>`; }).join("")}</tbody></table></div>`:`<div class="empty">Nenhum recebimento lançado neste contrato.</div>`}</section>`;
}
/* soma n meses mantendo o dia (31 vira o último dia do mês) */
function fxMais(d, n){ const [y,m,dd]=d.split("-").map(Number), k=y*12+m-1+n, Y=Math.floor(k/12), Mo=k%12; return `${Y}-${pad2(Mo+1)}-${pad2(Math.min(dd,new Date(Y,Mo+1,0).getDate()))}`; }
/* devolve a lista nova ou um erro; é aqui que o valor do contrato trava o cadastro */
function fxAplica(col, d, id, n){
  const outros=fxLista(d).filter(r=>r.id!==id), total=fxCent(fxValor(col,d)), usado=sum(outros.map(r=>fxCent(r.valor))), v=fxCent(n.valor), livre=total-usado;
  if (!total) return {erro:"Este contrato está sem valor. Informe o valor no cadastro antes de lançar recebimentos."};
  if (!(v>0)) return {erro:"Informe um valor maior que zero."};
  if (v>livre) return {erro:`Passa do valor do contrato (${brl2(total/100)}). ${livre>0?`O máximo aqui é ${brl2(livre/100)}.`:"Não há mais saldo a lançar."}`};
  if (n.status==="recebido" && n.data>today()) return {erro:"Um valor recebido não pode ter data futura. Use “A receber”."};
  const ant=fxLista(d).find(r=>r.id===id), nid=()=>Math.random().toString(36).slice(2,10), N=n.status==="previsto"&&!ant?Math.max(1,n.parcelas||1):1;
  if (v<N) return {erro:"Valor pequeno demais para esse número de parcelas."};
  const base=Math.floor(v/N), novos=Array.from({length:N},(_,i)=>{ const val=(i===N-1?v-base*(N-1):base)/100, data=fxMais(n.data,i);
    const p = n.status==="recebido" ? (ant ? {previsao:ant.previsao||ant.data, valorPrev:ant.valorPrev??ant.valor} : {previsao:data, valorPrev:val}) : {previsao:data, valorPrev:val};
    return {id:ant?ant.id:nid(), data, valor:val, status:n.status, desc:(n.desc||"")+(N>1?`${n.desc?" · ":"Parcela "}${i+1}/${N}`:""), ...p}; });
  return {lista:[...outros, ...novos], n:N};
}
const fxAchar = id => { const p=(LIVE.projetos||[]).find(x=>x.id===id); if (p) return {col:"projetos", d:p}; const s=(LIVE.servicos||[]).find(x=>x.id===id); return s?{col:"servicos", d:s}:null; };
function fxForm(alvo, r, status){
  const box=document.getElementById("fxBox"), a=fxAchar(alvo); if(!box||!a) return; const novo=!r, c=fxCalc(a.col,a.d), livre=Math.max(0,c.livre+(r?+r.valor||0:0)); r=r||{};
  const h=today(), dt = status==="recebido"&&r.status!=="recebido" ? h : r.data||h;
  box.innerHTML=`<form class="panel" id="fxForm" autocomplete="off" style="background:var(--sunk)"><h2>${novo?(status==="recebido"?"Registrar recebido":"Prever recebimento"):"Editar recebimento"} <small>até ${brl2(livre)}</small></h2><div class="form">
    <label>Situação<select id="fxS"><option value="recebido" ${status==="recebido"?"selected":""}>Recebido</option><option value="previsto" ${status==="previsto"?"selected":""}>A receber</option></select></label>
    <label><span id="fxDl">Data</span><input id="fxD" type="date" required value="${dt}"></label>
    <label><span id="fxVl">Valor (R$)</span><input id="fxV" inputmode="decimal" required value="${r.valor!=null?nf2.format(r.valor):""}" placeholder="${nf2.format(livre)}"></label>
    ${novo?`<label id="fxNl">Parcelas mensais<input id="fxN" type="number" min="1" max="60" step="1" value="1"></label>`:""}
    <label class="full">Descrição<input id="fxT" maxlength="120" value="${esc(r.desc||"")}" placeholder="Ex.: parcela 2, entrega do relatório"></label>
  </div><p class="status" id="fxMsg" role="alert"></p><div class="actions"><button class="btn sm pri" type="submit">Salvar</button><button class="btn sm" type="button" id="fxX">Cancelar</button></div></form>`;
  const $=x=>document.getElementById(x);
  const ler=()=>({status:$("fxS").value, data:$("fxD").value, valor:parseBR($("fxV").value), parcelas:$("fxN")?Math.min(60,Math.floor(+$("fxN").value)||1):1, desc:maskDoc($("fxT").value.trim())});
  const upd=()=>{ const n=ler(), pv=n.status==="previsto"; if($("fxNl")) $("fxNl").hidden=!pv; const N=pv?n.parcelas:1; $("fxDl").textContent=pv?(N>1?"Data da 1ª parcela":"Data prevista"):"Data do recebimento"; $("fxVl").textContent=N>1?"Valor total das parcelas (R$)":"Valor (R$)";
    const m=$("fxMsg"), x=n.valor!=null&&n.data?fxAplica(a.col,a.d,r.id,n):null; m.className="status"+(x&&x.erro?" err":""); m.textContent=!x?"":x.erro?x.erro:N>1?`${N} parcelas de cerca de ${brl2(n.valor/N)}, até ${dtBR(fxMais(n.data,N-1))}.`:""; };
  $("fxForm").oninput=upd; upd(); $("fxX").onclick=()=>{ box.innerHTML=""; }; $("fxV").focus({preventScroll:true}); box.scrollIntoView({block:"nearest"});
  $("fxForm").onsubmit=e=>{ e.preventDefault(); const at=fxAchar(alvo); if(!at) return; const n=ler(); if(!n.data) return; const x=fxAplica(at.col,at.d,r.id,n);
    if (x.erro){ $("fxMsg").className="status err"; $("fxMsg").textContent=x.erro; return; }
    box.innerHTML=""; detSalvar(at.col, alvo, {recebimentos:x.lista}, x.n>1?`${x.n} parcelas previstas.`:n.status==="recebido"?"Recebimento registrado.":"Previsão salva."); };
}
function bindFluxo(){
  const main=document.getElementById("main"), on=(id,fn)=>{ const b=document.getElementById(id); if(b) b.onclick=fn; }, id=ui8.sel, a=id&&fxAchar(id), r=k=>fxLista(a.d).find(z=>z.id===k);
  main.querySelectorAll("[data-fx]").forEach(b=>b.onclick=()=>{ ui8.sel=b.dataset.fx; render(); const d=document.getElementById("fxDet"); if(d) d.scrollIntoView({block:"start"}); });
  if (!a) return;
  on("fxFecha",()=>{ ui8.sel=null; rerenderKeep(); }); on("fxNRec",()=>fxForm(id,null,"recebido")); on("fxNPrev",()=>fxForm(id,null,"previsto"));
  main.querySelectorAll("[data-fxok]").forEach(b=>b.onclick=()=>fxForm(id,r(b.dataset.fxok),"recebido"));
  main.querySelectorAll("[data-fxed]").forEach(b=>b.onclick=()=>{ const x=r(b.dataset.fxed); fxForm(id,x,x.status); });
  main.querySelectorAll("[data-fxdel]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar exclusão",()=>detSalvar(a.col,id,{recebimentos:fxLista(fxAchar(id).d).filter(z=>z.id!==b.dataset.fxdel)},"Recebimento excluído.")));
}

/* ---------- Visão de caixa (fim do Painel de Gestão): mesmas despesas do meta × realizado, com a receita do fluxo de caixa ---------- */
function caixaDados(ano){
  const {R, closed:cl}=(ui.realOrig||realYear)(ano), {P:Pl, meta}=planYear(ano), S=fxSeries(fxItens().flatMap(x=>fxLista(x.d)),ano);
  const gs=GRUPOS.filter(([g])=>grupoPapel(g)!=="receita").map(([g,n])=>({n, p:grpSum(Pl,g), r:grpSum(R,g)}));
  // despesa paga por benefício (bolsa, equipamento) não sai do caixa da empresa
  const ben=zeros(); for (const c of ctContratos(ano)) if (!c.exp) c.desp.forEach((v,i)=>ben[i]+=v-((meta[c.conta]||{}).met==="contratos"?0:c.despO[i]));
  const tot=k=>zeros().map((_,i)=>sum(gs.map(g=>g[k][i]))), dP=tot("p").map((v,i)=>v-ben[i]), dR=tot("r"), temD=dR.map(v=>Math.abs(v)>0.5);
  const llP=line(dreFrom(Pl),"(=) LUCRO LÍQUIDO").v, llR=line(dreFrom(R),"(=) LUCRO LÍQUIDO").v, rbP=papelSum(Pl,"receita"), rbR=papelSum(R,"receita");
  // melhor visão de cada mês: realizado quando existe, senão planejado
  const cx=S.rec.map((v,i)=>v+S.prev[i]), dM=dP.map((v,i)=>temD[i]?dR[i]:v), rbM=rbP.map((v,i)=>cl[i]?rbR[i]:v), orc=llP.map((v,i)=>cl[i]?llR[i]:v), res=cx.map((v,i)=>v-dM[i]);
  let a=0; const ac=res.map(v=>a+=v);
  return {S, gs, ben, dP, dR, temD, cl, cx, dM, rbM, orc, res, ac};
}
function caixaPainel(){
  if (LIVE.projetos==null || LIVE.servicos==null) return "";
  const X=caixaDados(ANO), semL=!fxItens().some(x=>fxLista(x.d).length), ytd=a=>sum(a.slice(0,mes+1));
  const topo=`<!--pxr--><section class="panel" id="visaoCaixa"><h2>Visão de caixa <small>as mesmas despesas, com a receita que entra de fato no caixa · ${ANO}</small></h2>`;
  if (semL) return topo+`<div class="empty">Ainda não há recebimentos lançados. Cadastre os valores recebidos e a receber em <a href="#fluxo">Fluxo de caixa</a> para comparar com as despesas.</div></section><!--pxr-->`;
  const kpi=(lab,v,sub)=>`<div class="panel kpi"><span class="lab">${lab}</span><span class="val ${v<0?"neg":""}">${brlK(v)}</span><span class="sub">${sub}</span></div>`;
  const tO=sum(X.orc), tC=sum(X.res), min=Math.min(...X.ac), iMin=X.ac.indexOf(min);
  // resultado realizado só quando todo mês com recebimento também tem despesa lançada
  const falta=zeros().map((_,i)=>i).filter(i=>i<=mes && X.S.rec[i] && !X.temD[i]), okM=X.temD[mes], okA=!falta.length && X.temD.slice(0,mes+1).some(Boolean);
  const td=(v,ok=true)=>ok?`<td class="${v<0?"neg":""}">${brl(v)}</td>`:`<td class="dim">—</td>`;
  const lin=(n,p,r,rev,cls,oM=true,oA=true)=>{ const f=farol(rev?"RECEITA":"(-) x",r[mes],p[mes],rev), fa=farol(rev?"RECEITA":"(-) x",ytd(r),ytd(p),rev), no=`<td class="dim">—</td>`;
    if (ui.acum) return `<tr class="${cls}"><td>${esc(n)}</td>${td(ytd(p))}${td(ytd(r),oA)}${oA?`<td class="${fa.k==="cri"||fa.k==="ate"?"neg":fa.k==="fav"?"pos":""}">${brl(fa.dv)}</td><td>${pill(fa)}</td>`:no+no}</tr>`;
    return `<tr class="${cls}"><td>${esc(n)}</td>${td(p[mes])}${td(r[mes],oM)}${oM?`<td class="${f.k==="cri"||f.k==="ate"?"neg":f.k==="fav"?"pos":""}">${brl(f.dv)}</td><td>${pill(f)}</td>`:no+no}${td(ytd(p))}${td(ytd(r),oA)}${oA?`<td>${pill(fa)}</td>`:no}</tr>`; };
  const algD=X.temD.slice(0,mes+1).some(Boolean), temBen=X.ben.some(v=>v>0.5), rP=X.S.plan.map((v,i)=>v-X.dP[i]), rR=X.S.rec.map((v,i)=>v-X.dR[i]);
  return topo+`<section class="grid g4">
      ${kpi("Resultado do DRE", tO, "lucro líquido do ano, pela receita dos contratos")}
      ${kpi("Resultado de caixa", tC, `recebimentos ${brlK(sum(X.cx))} − despesas ${brlK(sum(X.dM))}`)}
      ${kpi("Diferença", tC-tO, tC<tO?"entra no caixa menos do que o resultado mostra":"entra no caixa mais do que o resultado mostra")}
      ${kpi("Ponto mais baixo do caixa", min, min<0?`acumulado em ${MF[iMin].toLowerCase()}: falta dinheiro para cobrir as despesas`:`acumulado em ${MF[iMin].toLowerCase()}, sem contar o saldo inicial`)}
    </section>
    <div class="chart">${chart({labels:M,w:largo(),active:mes,bars:[{n:"Recebimentos",c:"var(--accent)",v:X.cx},{n:"Despesas",c:"var(--c3)",v:X.dM}],lines:[{n:"Resultado do DRE",c:"var(--muted)",v:X.orc,dash:true},{n:"Resultado de caixa",c:"var(--fg)",v:X.res}]})}</div>
    ${legend([["Recebimentos (recebido + a receber)","var(--accent)"],["Despesas","var(--c3)"],["Resultado de caixa","var(--fg)"],["Resultado do DRE (tracejado)","var(--muted)"]])}
    <h3>Meta × realizado no caixa</h3>
    <div class="tw"><table><thead><tr><th>Linha</th><th style="white-space:normal">Meta ${perM()}</th><th style="white-space:normal">Realizado ${perM()}</th><th style="white-space:normal">Desvio</th><th style="white-space:normal">Farol</th>${ui.acum?"":`<th style="white-space:normal">Meta acum.</th><th style="white-space:normal">Realizado acum.</th><th style="white-space:normal">Farol acum.</th>`}</tr></thead><tbody>
      ${lin("Recebimentos dos contratos",X.S.plan,X.S.rec,true,"tot")}${X.gs.filter(g=>g.p.some(Boolean)||g.r.some(Boolean)).map(g=>lin("(-) "+g.n,g.p,g.r,false,"sub",okM,algD)).join("")}
      ${temBen?`<tr class="sub"><td>(+) Pago por benefício, fora do caixa</td>${td(ui.acum?ytd(X.ben):X.ben[mes])}<td class="dim">—</td><td class="dim">—</td><td class="dim">—</td>${ui.acum?"":`${td(ytd(X.ben))}<td class="dim">—</td><td class="dim">—</td>`}</tr>`:""}
      ${lin("Resultado de caixa",rP,rR,true,"tot",okM,okA)}</tbody></table></div>
    ${falta.length?`<p class="note neg">${falta.map(i=>MF[i]).join(", ")}: há recebimento, mas nenhuma despesa lançada. O resultado realizado aparece quando as despesas entrarem em <a href="#realizacao">Realização</a>.</p>`:""}
    <h3>Resultado e caixa, mês a mês</h3>
    <div class="tw"><table><thead><tr><th>R$</th>${M.map(m=>`<th>${m}</th>`).join("")}<th>Ano</th></tr></thead><tbody>
      ${[["Receita no DRE",X.rbM],["Receita no caixa",X.cx],["Despesas no caixa",X.dM],["Resultado do DRE",X.orc,1],["Resultado de caixa",X.res,1]].map(([n,v,b])=>`<tr class="${b?"tot":""}"><td>${n}</td>${v.map(x=>`<td class="${x<0?"neg":""}">${brlK(x)}</td>`).join("")}<td class="${sum(v)<0?"neg":""}">${brlK(sum(v))}</td></tr>`).join("")}
      <tr><td>Caixa acumulado no ano</td>${X.ac.map(x=>`<td class="${x<0?"neg":""}">${brlK(x)}</td>`).join("")}<td></td></tr></tbody></table></div></section><!--pxr-->`;
}
