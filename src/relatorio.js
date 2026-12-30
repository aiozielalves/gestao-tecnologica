/* ================= Painel de Gestão (diagnóstico conclusivo do mês) ================= */
function diagnostico(){
  const {R, closed:cl} = realYear(ANO), {P:Pl} = planYear(ANO);
  const dR=dreFrom(R), dP=dreFrom(Pl), g=(d,l)=>line(d,l).v;
  const i=mes, v=perV, ytd=a=>a.slice(0,i+1).reduce((s,x,k)=>s+(cl[k]?x:0),0);
  const rb=v(g(dR,"RECEITA BRUTA")), rbP=v(g(dP,"RECEITA BRUTA"));
  const lb=v(g(dR,"LUCRO BRUTO")), cmv=v(g(dR,"(-) Custo dos Serviços Prestados (CSP)")), df=v(g(dR,"(-) DESPESAS FIXAS")), dfP=v(g(dP,"(-) DESPESAS FIXAS"));
  const lo=v(g(dR,"(=) LUCRO OPERACIONAL")), fin=v(g(dR,"(-) Despesas Financeiras")), ll=v(g(dR,"(=) LUCRO LÍQUIDO")), llP=v(g(dP,"(=) LUCRO LÍQUIDO"));
  const mc=rb?lb/rb:0, cmvp=rb?cmv/rb:0, finp=rb?fin/rb:0, lop=rb?lo/rb:0;
  const pe = mc>0 ? (df+fin)/mc : null, ms = pe!=null&&rb ? (rb-pe)/rb : null;
  const prev = []; if (!ui.acum) for (let k=i-1;k>=0&&prev.length<6;k--) if (cl[k]) prev.push(k);
  const avg=(arr)=>prev.length?prev.reduce((s,k)=>s+arr[k],0)/prev.length:null;
  const rbs=g(dR,"RECEITA BRUTA"), cmvP=v(g(dP,"(-) Custo dos Serviços Prestados (CSP)")), cmvH=ui.acum ? (rbP?cmvP/rbP:null) : avg(g(dR,"(-) Custo dos Serviços Prestados (CSP)").map((x,k)=>rbs[k]?x/rbs[k]:0)), mcH=avg(g(dR,"LUCRO BRUTO").map((x,k)=>rbs[k]?x/rbs[k]:0)), rbH=avg(rbs);
  const ch=D.canais.map(c=>({n:c.ch.nome, cor:c.ch.cor, r:v(line(c.linhas,"RECEITA BRUTA").v), lb:v(line(c.linhas,"LUCRO BRUTO").v)})).filter(c=>c.r>0);
  const tch=ch.reduce((t,c)=>t+c.r,0), maior=ch.slice().sort((a,b)=>b.r-a.r)[0];
  const dep = maior&&tch ? maior.r/tch : null;
  const desv=[]; for (const c of B.contas){ const rev=grupoPapel(c.g)==="receita"; const f=farol(rev?"RECEITA":"(-) x",v(R[c.id]),v(Pl[c.id]),rev); if (f.k==="cri"||f.k==="ate") desv.push({c,f,g:c.g}); }
  desv.sort((a,b)=>a.f.eff-b.f.eff);
  const pend=(LIVE.pend||[]).filter(p=>p.status!=="resolvida"), ac=(LIVE.acoes||[]).filter(a=>a.status!=="resolvida"), late=[...pend,...ac].filter(isLate);
  const semAcao = desv.filter(d=>d.f.k==="cri" && G2DRE[d.g] && !ac.some(a=>a.categoria===G2DRE[d.g])).slice(0,3);
  const ytdLL=ytd(g(dR,"(=) LUCRO LÍQUIDO")), ytdLLP=ytd(g(dP,"(=) LUCRO LÍQUIDO")), ytdRB=ytd(rbs), ytdRBP=ytd(g(dP,"RECEITA BRUTA"));
  // placar
  const st=(ok,warn)=>ok?"fav":warn?"ate":"cri";
  // cada indicador: meta (m), realizado (v) e sinal do realizado contra a meta
  const lbP=v(g(dP,"LUCRO BRUTO")), finP=v(g(dP,"(-) Despesas Financeiras")), mcP=rbP?lbP/rbP:P.mc, peP=mcP>0&&rbP?(dfP+finP)/mcP:null, no=x=>x==null?"—":x;
  const dt=rb-ll, dtP=rbP-llP;
  // quanto menor, melhor: só é ok até a meta (a folga é apenas o arredondamento da tela); acima, atenção até o limite e depois crítico
  const menor=(v,m,lim)=>st(v<=m+(m<=1?0.0005:0.5), v<=m+lim);
  const placar=[
    {n:"Receita", m:rbP?brlK(rbP):null, v:brlK(rb), k:rbP?st(rb>=rbP*0.97, rb>=rbP*0.9):"med"},
    {n:"Margem de contribuição", m:pc(mcP), v:pc(mc), k:st(mc>=mcP-0.005, mc>=mcP-0.05)},
    {n:"Despesas totais", soma:true, m:dtP?brlK(dtP):null, v:brlK(dt), k:dtP?menor(dt,dtP,dtP*0.1):"med"},   // impostos, custos, fixas e financeiras
    {n:"Despesas fixas", m:dfP?brlK(dfP):null, v:brlK(df), k:dfP?menor(df,dfP,dfP*0.1):"med"},
    {n:"Ponto de equilíbrio", m:peP!=null?brlK(peP):null, v:pe!=null?brlK(pe):null, k:pe==null||rb<pe?"cri":peP!=null?menor(pe,peP,peP*0.1):"med"},
    {n:"Lucro líquido", m:rbP?brlK(llP):null, v:brlK(ll), k:st(ll>=Math.max(0,llP), ll>=0)}
  ].map(x=>({...x, m:no(x.m), v:ui.meta?"—":no(x.v), k:ui.meta?"nd":x.k}));
  const doIndice=placar.filter(x=>!x.soma), score=Math.round(doIndice.reduce((s,x)=>s+(x.k==="fav"?100:x.k==="ate"||x.k==="med"?55:10),0)/doIndice.length);
  // conclusões
  const C=[];
  if (ll<0) C.push({k:"cri", t:`O mês fechou com prejuízo de ${brl(-ll)}.`, a:`A receita precisa chegar a ${pe!=null?brl(pe):"—"} para cobrir as despesas fixas e financeiras com a margem atual, ou a margem precisa subir.`, cat:PAPEL_DRE.receita});
  if (mc<P.mc) C.push({k:mc<P.mc-0.05?"cri":"ate", t:`Margem de contribuição de ${pc(mc)}, abaixo da meta de ${pc(P.mc)}.`, a:cmvH!=null&&cmvp>cmvH+0.01?`O custo dos serviços subiu ${nf1.format((cmvp-cmvH)*100)} p.p. sobre a média recente: revisar alocação da equipe, horas por projeto e terceiros antes de mexer em preço.`:`Revisar preços e o custo dos canais (taxas, comissões, promoções).`, cat:PAPEL_DRE.cmv});
  if (finp>0.08) C.push({k:finp>0.12?"cri":"ate", t:`Juros e parcelas consomem ${pc(finp)} da receita.`, a:`Renegociar prazo e taxa da dívida libera caixa sem cortar operação.`, cat:PAPEL_DRE.financeira});
  if (dfP && df>dfP*1.05) C.push({k:"ate", t:`Despesas fixas ${pc((df-dfP)/dfP)} acima da meta.`, a:`Atacar as contas que mais desviaram: ${desv.filter(d=>grupoPapel(d.g)==="fixa").slice(0,3).map(d=>d.c.n).join(", ")||"ver Meta × realizado"}.`, cat:(desv.find(d=>grupoPapel(d.g)==="fixa")&&G2DRE[desv.find(d=>grupoPapel(d.g)==="fixa").g])||CATS[0]});
  if (rbP && rb<rbP*0.95) C.push({k:rb<rbP*0.9?"cri":"ate", t:`Receita ${pc((rbP-rb)/rbP)} abaixo da meta.`, a:ch.length>1?`Ver qual linha de receita caiu e reforçar a de maior margem (${ch.slice().sort((a,b)=>(b.lb/b.r)-(a.lb/a.r))[0].n}).`:`Investigar volume, ticket médio e dias de operação.`, cat:PAPEL_DRE.receita});
  if (dep!=null && dep>0.6 && ch.length>1) C.push({k:"ate", t:`${pc(dep,0)} da receita depende de ${maior.n}.`, a:`Fortalecer canais próprios reduz risco e custo de marketplace.`, cat:PAPEL_DRE.receita});
  if (ms!=null && ms<0.1 && ll>=0) C.push({k:"ate", t:`Margem de segurança de só ${pc(ms)}.`, a:`Uma queda pequena de vendas leva ao prejuízo: segurar despesas fixas novas até a margem melhorar.`, cat:CATS[0]});
  if (semAcao.length) C.push({k:"ate", t:`${semAcao.length} desvio(s) crítico(s) sem plano de ação.`, a:`Criar ação para: ${semAcao.map(d=>d.c.n).join(", ")}.`, cat:G2DRE[semAcao[0].g]});
  if (late.length) C.push({k:"ate", t:`${late.length} pendência(s) ou ação(ões) com prazo vencido.`, a:`Cobrar responsáveis na próxima reunião de gestão.`});
  if (!C.length) C.push({k:"fav", t:"Mês dentro da meta.", a:"Manter a rotina: fechar o próximo mês em até 5 dias e revisar a meta no trimestre."});
  const ordem={cri:0,ate:1,med:2,fav:3}; C.sort((a,b)=>ordem[a.k]-ordem[b.k]);
  const veredito = ll<0 ? `Prejuízo de ${brl(-ll)} em ${MF[i].toLowerCase()}` : `Lucro de ${brl(ll)} (${pc(rb?ll/rb:0)} da receita) em ${MF[i].toLowerCase()}`;
  const vsOrc = llP ? (ll>=llP?`acima da meta em ${brl(ll-llP)}`:`abaixo da meta em ${brl(llP-ll)}`) : "";
  return {i:ui.acum?-1:i, rb, rbP, mc, cmvp, df, ll, llP, pe, ms, finp, dep, ch, tch, placar, score, C, desv, pend, ac, late, veredito, vsOrc, ytdLL, ytdLLP, ytdRB, ytdRBP, prev, rbs, g, dR};
}
V.relatorio = () => lastClosed<0 ? comoMeta(painelRelatorio) : painelRelatorio();
function painelRelatorio(){
  // ano completo: o acumulado vai até o último mês fechado
  const m0=mes; if (ui.acum) mes=lastClosed;
  try { return painelCorpo(); } finally { mes=m0; }
}
function painelCorpo(){
  const X=diagnostico();
  const sc = X.score>=70?"fav":X.score>=45?"ate":"cri";
  const sinal=k=>k==="nd"?`<span class="pill p-med">a realizar</span>`:`<span class="pill p-${k}">${k==="fav"?"ok":k==="cri"?"crítico":k==="ate"?"atenção":"sem meta"}</span>`;
  const cartao=(n,m,v,k)=>`<div class="panel kpi kmr"><span class="lab">${esc(n)}</span><dl><div><dt>Meta</dt><dd>${m}</dd></div><div class="${k==="nd"?"dim":""}"><dt>Realizado</dt><dd>${v}</dd></div></dl>${sinal(k)}</div>`;
  const saude=cartao("Índice de saúde","100",ui.meta?"—":X.score,ui.meta?"nd":sc);
  return head("Painel de Gestão", "", `<div class="ctl">${mesSel(true)}<button class="btn" id="relBaixar">Baixar relatório</button></div>`) +
  (ui.acum?avisoAcum():avisoParcial()) + metaAviso() +
  `<!--pxr--><section class="grid g4">${saude}${X.placar.map(p=>cartao(p.n,p.m,p.v,p.k)).join("")}</section><!--pxr-->
  <!--pxr--><section class="panel"><h2>Resultado mês a mês <small>a linha azul é a meta de lucro líquido em ${ANO} · a barra sobe quando o mês é realizado</small></h2>
    <div class="chart reschart">${resChart(X)}</div>
    ${legend([["Lucro","var(--good)"],["Prejuízo","var(--bad)"],["Meta","var(--accent)"]])}
  </section><!--pxr-->
  ${acompBody()}
  <section class="panel" id="planoAcao"><div id="acaoFormBox"></div><div id="acoesList"><div class="empty">Carregando plano de ação…</div></div>
    <div class="actions">${readOnly()?"":`<button class="btn pri" id="novaAcao">Nova ação</button>`}<span id="liveStatus" class="status" role="status"></span></div></section>
  ${permitido("fluxo")?caixaPainel():""}`;
}
function bindRelatorio(){
  bindAcomp();
  const na=document.getElementById("novaAcao"); if(na) na.onclick=()=>openAcaoForm(null);
  renderAcoesList();
  const pa=document.getElementById("planoAcao");
  if(ui.prefill && !readOnly()){ openAcaoForm({categoria:ui.prefill}); ui.prefill=null; }
  else if(pa && /^#acoes/.test(location.hash)){ history.replaceState(null,"","#relatorio"); pa.scrollIntoView({block:"start"}); }
  document.querySelectorAll("[data-rmes]").forEach(g=>{ const go=()=>{ mes=+g.dataset.rmes; mesEscolhido=true; ui.acum=false; render(); }; g.onclick=go; g.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } }; });
  const bx=document.getElementById("relBaixar");
  if (bx) bx.onclick=async()=>{
    const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const css=[...document.querySelectorAll("style")].map(s=>s.textContent).join("\n");
    const body=document.querySelector("#main .view").innerHTML.replace(/<button[^>]*>.*?<\/button>/g,"").replace(/<label[^>]*for="(ano|mes)Sel"[\s\S]*?<\/label>/g,"").replace(/<select[\s\S]*?<\/select>/g,"").replace("</h1>", `</h1><p>${perN()} ${ANO}</p>`);
    const html=`<!doctype html><html lang="pt-BR" data-tema="claro"><head><meta charset="utf-8"><title>Painel de Gestão ${esc(CFG.empresa.nome)} ${perN()} ${ANO}</title><style>${css} body{padding:24px} .relrail{display:none}</style></head><body><main style="display:flex;flex-direction:column;gap:18px;max-width:1100px;margin:auto">${body}</main></body></html>`;
    try{ await dl.save({filename:`relatorio-${slugId(CFG.empresa.nome)}-${ANO}-${ui.acum?"acumulado":pad2(mes+1)}.html`, data:html}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); }
  };
}


/* Ano sem mês realizado: o mesmo painel, com o planejamento no lugar do realizado ("meta"). */
function comoMeta(fn){
  const {P:Pl}=planYear(ANO), orig=realYear, sv={real:D.real, canais:D.canais, closed, lastClosed, RB};
  const tem=M.map((_,k)=>B.contas.some(c=>Pl[c.id]&&Pl[c.id][k]));
  const nova=empresaNova();
  if (!tem.some(Boolean)) return nova ? head("Painel de Gestão", `Bem-vindo. Siga os passos para colocar ${esc(CFG.empresa.nome||"a empresa")} em funcionamento.`)+`${liveBanner()}${primeirosPassos()}` : semRealizado("Painel de Gestão");
  const base=orig(ANO);
  realYear = a => a===ANO ? {...base, R:Pl, closed:tem} : orig(a);
  D.real=dreFrom(Pl); D.canais=canalFrom(Pl); closed=tem.slice(); lastClosed=closed.lastIndexOf(true); RB=line(D.real,"RECEITA BRUTA").v;
  try {
    ui.meta=true; ui.realOrig=orig;
    // o quadro Meta × realizado fica fora da troca: sem mês realizado, a coluna Realizado aparece vazia
    const html=fn().split("<!--pxr-->").map((t,k)=>k%2?t:t.replace(/Realizado/g,"Meta").replace(/realizado/g,"meta")).join("");
    return html.replace("</header>", `</header>${nova?primeirosPassos():""}${planCfg(ANO).status==="aprovado"||planCfg(ANO).status==="revisao"?"":`<p class="metabar">A meta de ${ANO} está em rascunho. Aprove em <a href="#orcamento">Planejamento</a>.</p>`}`);
  } finally { ui.meta=false; ui.realOrig=null; realYear=orig; D.real=sv.real; D.canais=sv.canais; closed=sv.closed; lastClosed=sv.lastClosed; RB=sv.RB; }
}
