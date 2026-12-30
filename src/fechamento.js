/* ================= Roteiro de fechamento do mês (Realização) e previsão de caixa (Fluxo de caixa) =================
   Fechamento concluído fica na coleção "balanco": {tipo:"fechamento", ym, em, por}. É um registro: não trava lançamentos. */
const fechDoc = ym => (LIVE.bal||[]).find(d=>d.tipo==="fechamento"&&d.ym===ym);
function fechPassos(ano, k){ // [{ok, opc, t:título, d:detalhe, go:[rota, aba, conta], txt}]
  const ym=ymOf(ano,k), {R,closed:cl}=realYear(ano), D_=dreFrom(R), ll=line(D_,"(=) LUCRO LÍQUIDO").v[k], rb=line(D_,"RECEITA BRUTA").v[k];
  const ant=[1,2,3].map(n=>{ const t=ano*12+k-n; return {R:realYear(Math.floor(t/12)).R, i:t%12, c:realYear(Math.floor(t/12)).closed[t%12]}; }), desp=B.contas.filter(c=>grupoPapel(c.g)!=="receita");
  const hab=ant.every(a=>a.c)?desp.filter(c=>!(R[c.id]&&R[c.id][k])&&ant.every(a=>a.R[c.id]&&a.R[c.id][a.i]>0)):[];   // contas que aparecem todo mês e ainda estão zeradas
  const gasto=sum(desp.map(c=>R[c.id]?R[c.id][k]:0)), semId=sum(desp.filter(c=>/identificar|sem conta/i.test(c.n)).map(c=>R[c.id]?R[c.id][k]:0));
  const T=balSerie(ano), p=T.pts[k+1], cx=cxAno(ano), ex=c=>!!(p.S[c]&&(p.S[c].exato||p.S[c].auto)), nomes=L=>L.slice(0,4).map(c=>c.n||c).join(", ")+(L.length>4?` e mais ${L.length-4}`:"");
  const saldos=[...(p.S.receber&&p.S.receber.auto?[]:["receber"]),"fornecedores","folha","impostos"], fal=saldos.filter(c=>!ex(c)), dob=balDobros().filter(r=>r.x.ano===ano&&r.x.k===k), pa=LIVE.pend?LIVE.pend.filter(x=>x.status!=="resolvida"):[], venc=pa.filter(isLate).length;
  const lanc="envie os arquivos ou lance à mão";
  return [
    {ok:cl[k], t:"Receitas do mês", d:cl[k]?`${brl(rb)} no DRE`:`nenhuma receita: ${lanc}`},
    {ok:gasto>0&&!hab.length, t:"Custos e despesas", d:!gasto?`nenhuma despesa: ${lanc}`:hab.length?`${brl(gasto)} no DRE. Aparecem todo mês e estão zeradas: ${nomes(hab)}`:`${brl(gasto)} no DRE`},
    ...(semId>0?[{ok:false, t:"Despesas a identificar", d:`${brl(semId)} sem a conta certa`}]:[]),
    {ok:cx.fim[k]!=null, t:"Fluxo de caixa", d:cx.fim[k]!=null?`saldo final de ${brl(cx.fim[k])}`:"entradas e saídas do banco ainda não preenchidas", go:["caixa"], txt:"Preencher caixa"},
    ...(p.S.estoque?[{ok:ex("estoque"), t:"Estoque contado", d:ex("estoque")?brl(p.S.estoque.v):p.S.estoque?`usando o último valor informado (${brl(p.S.estoque.v)})`:"informe a contagem do fim do mês", go:["balanco","saldos","estoque"], txt:"Informar estoque"}]:[]),
    {ok:!fal.length, t:"Contas a receber e a pagar", d:fal.length?`falta o saldo do mês: ${nomes(fal.map(c=>BAL_CONTAS[c].n))}`:"saldos do mês informados", go:["balanco","saldos",fal[0]||"receber"], txt:"Informar saldos"},
    {ok:!T.mv[k].aj&&cx.fim[k]!=null, t:"Balanço sem diferença", d:T.mv[k].aj?`${brl(T.mv[k].aj)} sem explicação: registre retirada ou aporte, ou confira os saldos`:cx.fim[k]==null?"caixa estimado: confira depois de preencher o caixa":`patrimônio líquido de ${brl(p.PL)}`, go:["balanco",T.mv[k].aj?"socios":"bal"], txt:"Conferir"},
    ...(dob.length?[{ok:false, t:"Compra contada duas vezes", d:nomes(dob.map(r=>r.b.nome)), go:["balanco","bens"], txt:"Conferir"}]:[]),
    {ok:!pa.length, t:"Pendências", d:pa.length?`${pa.length} ${pa.length===1?"aberta":"abertas"}${venc?`, ${venc} com prazo vencido`:""}`:"nenhuma aberta", go:["pendencias"], txt:"Ver pendências"},
    {ok:cl[k]&&gasto>0, info:true, t:"Resultado", d:cl[k]&&gasto>0?`${ll<0?"prejuízo":"lucro"} de ${brl(Math.abs(ll))}. Confira o DRE e o farol antes de concluir`:"aparece quando houver receita e despesa", go:["dre"], txt:"Ver DRE"}
  ];
}
function fechView(ano, mes){
  if(!LIVE.bal || !LIVE.snap) return "";
  const k=mes-1, ym=ymOf(ano,k), L=fechPassos(ano,k), N=L.filter(x=>!x.info), n=N.filter(x=>x.ok).length, f=fechDoc(ym), pode=manPode(), hj=new Date(), kh=hj.getFullYear()*12+hj.getMonth(), {closed:cl,parcial:pa}=realYear(ano), fut=ano*12+k>kh;
  const faixa=M.map((m,i)=>{ const st=fechDoc(ymOf(ano,i))?"ok":cl[i]||pa[i]?"part":"no"; return `<button class="fmes" data-fmes="${ano}-${i+1}" aria-pressed="${i===k}" title="${MF[i]}: ${st==="ok"?"fechamento concluído":st==="part"?"com lançamentos, a concluir":"sem lançamentos"}"><span class="dot ${st}"></span>${m}</button>`; }).join("");
  const acao=f?`<span class="pill p-fav">concluído em ${new Date(f.em).toLocaleDateString("pt-BR")}</span>${pode?` <button class="btn sm" data-fech="reabrir|${ym}">Reabrir</button>`:""}`:pode&&!fut&&cl[k]?`<button class="btn pri" data-fech="${n<N.length&&ui.fech!==ym?"avisar":"concluir"}|${ym}">${ui.fech===ym&&n<N.length?`Concluir mesmo com ${N.length-n} em aberto`:"Concluir fechamento"}</button>`:"";
  return `<section class="panel"><h2>Fechamento de ${MF[k].toLowerCase()} de ${ano} <small>${n} de ${N.length} etapas prontas</small></h2>
    <div class="fmeses" role="group" aria-label="Meses de ${ano}">${faixa}</div>
    <ol class="roteiro">${L.map(x=>`<li><span class="pill p-${x.ok?"fav":"ate"}">${x.ok?"pronto":"falta"}</span><b>${esc(x.t)}</b><span class="dim">${esc(x.d)}</span>${x.go&&permitido(x.go[0])?`<button class="linkbtn" data-fgo="${x.go.join("|")}|${ano}|${k}">${x.ok?"Ver":x.txt}</button>`:"<span></span>"}</li>`).join("")}</ol>
    <div class="actions">${acao}<span class="dim">Concluir registra que o mês foi conferido. Não impede ajustes depois.</span></div></section>`;
}

/* ---------- previsão de caixa: 3 meses depois do último saldo conhecido ---------- */
function cxPrevisao(corte=0){
  const d=new Date(), kh=d.getFullYear()*12+d.getMonth(), cache={}, ca=y=>cache[y]||(cache[y]=cxAno(y));
  let kb=null; for(let k=kh;k>kh-24&&kb==null;k--) if(ca(Math.floor(k/12)).fim[k%12]!=null) kb=k; if(kb==null) return null;
  const ini=ca(Math.floor(kb/12)).fim[kb%12], ate=Math.min(kb+12,Math.max(kb+3,kh+2)), parc=balParcelas(), ym=k=>ymOf(Math.floor(k/12),k%12), Bl=LIVE.bal||[];
  const plan=y=>cache["p"+y]||(cache["p"+y]=(()=>{ const D_=dreFrom(planYear(y).P), r=line(D_,"RECEITA BRUTA").v, l=line(D_,"(=) LUCRO LÍQUIDO").v; return {r, g:r.map((v,i)=>v-l[i])}; })());
  const med=q=>{ const v=[]; for(let k=kb;k>kb-12&&v.length<3;k--){ const F=fluxoDe(Math.floor(k/12)), x=F&&F.find(x=>x.l===q); if(x&&x.r[k%12]) v.push(Math.abs(x.r[k%12])); } return v.length?sum(v)/v.length:0; };
  const mR=med("Total de Recebimentos"), mP=med("Total de Pagamentos"), fx=parc.length?y=>cache["f"+y]||(cache["f"+y]=fxSeries(parc,y)):null, L=[], usa=new Set(); let s=ini;
  for(let k=kb+1;k<=ate;k++){ const y=Math.floor(k/12), i=k%12, m=ym(k), a=ymAdd(m,-1), pl=plan(y), x={k, y, i, ini:s};
    const pf=fx?fx(y).rec[i]+fx(y).prev[i]:0;
    if(fx){ x.ent=pf; usa.add("parcelas dos contratos com data no mês"); } else if(pl.r[i]>0){ x.ent=pl.r[i]; usa.add("receita do Planejamento"); } else { x.ent=mR; usa.add("média dos últimos recebimentos"); }
    x.ent*=1-corte/100;
    const pg=pl.g[i]>0; x.sai=pg?pl.g[i]:mP; usa.add(pg?"custos e despesas do Planejamento":"média dos últimos pagamentos");
    x.div=pg?sum(Bl.filter(d=>d.tipo==="divida").map(d=>{ const p=balDivida(d,a), q=balDivida(d,m); return p&&q?p.saldo-q.saldo:0; })):0;
    x.out=sum(Bl.filter(d=>d.tipo==="socio"&&String(d.data).slice(0,7)===m).map(d=>d.mov==="aporte"?+d.valor:-d.valor))+sum(Bl.filter(b=>b.tipo==="bem").map(b=>{ const q=balBemMes(b,m); return q.venda-q.comp; }))+sum(Bl.filter(d=>d.tipo==="divida"&&String(d.data).slice(0,7)===m).map(d=>+d.valor));
    s=x.fim=x.ini+x.ent-x.sai-x.div+x.out; L.push(x); }
  return {kb, ini, L, usa:[...usa], contratos:!!fx};
}
function cxPrevView(){
  const hj=new Date().getFullYear(), corte=ui.cxCorte||0, P=cxPrevisao(corte); if(!P || !P.L.length || ANO<Math.floor(P.kb/12) || ANO>hj+1) return "";
  const nm=x=>`${M[x.i]}/${String(x.y).slice(2)}`, neg=P.L.find(x=>x.fim<0), min=P.L.reduce((a,x)=>x.fim<a.fim?x:a), dia=sum(P.L.map(x=>x.sai+x.div))/P.L.length/30, dias=dia>0?min.fim/dia:99;
  const k=neg?"cri":dias<15?"ate":"fav", msg=neg?`O caixa pode ficar negativo em ${MF[neg.i].toLowerCase()} de ${neg.y}. No pior mês (${nm(min)}), faltam ${brl(-min.fim)}.`:dias<15?`O menor saldo previsto é ${brl(min.fim)} em ${nm(min)}: cobre só ${nf0.format(Math.max(0,dias))} dias de pagamentos.`:`O caixa segue positivo. Menor saldo previsto: ${brl(min.fim)} em ${nm(min)}.`;
  const lin=(n,f,c="")=>`<tr class="${c}"><td>${n}</td>${P.L.map(x=>{ const v=f(x); return `<td class="${v<0?"neg":!v?"dim":""}">${Math.abs(v)<.5?"—":brl(v)}</td>`; }).join("")}</tr>`;
  return `<section class="panel"><h2>Previsão dos próximos ${P.L.length} meses <small>a partir do saldo de ${brl(P.ini)} em ${MF[P.kb%12].toLowerCase()} de ${Math.floor(P.kb/12)}</small></h2>
    <p class="prevmsg"><span class="pill p-${k}">${k==="cri"?"risco":k==="ate"?"atenção":"ok"}</span> ${msg}</p>
    <div class="ctl"><span>E se eu receber menos?</span><div class="seg" role="group" aria-label="Simular recebimento menor">${[0,10,20,30].map(v=>`<button data-cxcorte="${v}" aria-pressed="${corte===v}">${v?`−${v}%`:"Como previsto"}</button>`).join("")}</div></div>
    <div class="tw"><table class="prevtab"><thead><tr><th></th>${P.L.map(x=>`<th>${MF[x.i]} ${x.y}</th>`).join("")}</tr></thead><tbody>
      ${lin("Saldo no início",x=>x.ini)}${lin("Entradas previstas",x=>x.ent,"sub")}${lin("Custos e despesas",x=>-x.sai,"sub")}${P.L.some(x=>x.div>.5)?lin("Parcelas de empréstimos (sem juros)",x=>-x.div,"sub"):""}${P.L.some(x=>Math.abs(x.out)>.5)?lin("Sócios, bens e novos empréstimos",x=>x.out,"sub"):""}${lin("Saldo previsto",x=>x.fim,"tot")}
    </tbody></table></div>
    <p class="src">Usa: ${esc(P.usa.join("; "))}${P.L.some(x=>x.div>.5)?"; parcelas dos empréstimos cadastrados no Balanço":""}. ${P.contratos?"Contratos ainda não assinados não entram; parcelas vencidas contam no mês atual. ":""}É uma estimativa: supõe pagar cada despesa no próprio mês.</p></section>`;
}
document.addEventListener("click", e=>{ const b=e.target.closest&&e.target.closest("[data-fgo],[data-fech],[data-fmes],[data-cxcorte]"); if(!b) return; const D_=b.dataset;
  if(D_.cxcorte!=null){ ui.cxCorte=+D_.cxcorte; rerenderKeep(); return; }
  if(D_.fmes){ const s=document.getElementById("impMes"); if(s){ s.value=D_.fmes; s.dispatchEvent(new Event("change")); } return; }
  if(D_.fgo){ const p=D_.fgo.split("|"), k=+p.pop(), ano=+p.pop(), [rota,aba,conta]=p; if(ano!==ANO){ ANO=ano; store.set("ano",ano); refreshModel(); }
    if(rota==="balanco"){ ui.balAba=aba; ui.balEd=ui.balBx=null; store.set("per.balanco",{m:"mes",k}); }
    if(rota==="dre"){ mes=k; mesEscolhido=true; store.set("mes",k); store.set("dreMode","mes"); }
    location.hash="#"+rota; if(conta) setTimeout(()=>{ const i=document.getElementById(`bc_${conta}_${ymOf(ano,k)}`); if(i){ i.scrollIntoView({block:"center"}); i.focus(); } },120); return; }
  const [q,ym]=D_.fech.split("|"); if(q==="avisar"){ ui.fech=ym; rerenderKeep(); return; } ui.fech=null; b.disabled=true;
  write(async()=>{ if(q==="reabrir") await LIVE.db.doc("balanco/fechamento_"+ym).delete(); else await LIVE.db.doc("balanco/fechamento_"+ym).set({tipo:"fechamento", ym, em:Date.now(), por:LIVE.me}); rerenderKeep(); }, q==="reabrir"?"Mês reaberto.":"Fechamento concluído.");
});
