/* ================= Serviços: contratos recorrentes, receita mensal contratada, margem, renovações e reajustes ================= */
const SRV_ST = [["proposta","Proposta"],["ativo","Ativo"],["aviso","Em aviso prévio"],["encerrado","Encerrado"]];
const SRV_TIPOS = ["Suporte e sustentação","Desenvolvimento contínuo","Hospedagem e cloud","Licenças e assinaturas","Alocação de profissionais","Consultoria mensal","Outro"];
const SRV_ATIVO = s => s==="ativo" || s==="aviso";
const ui4 = { srvFiltro: store.get("srvFiltro","ativos") };
const MESES_ABR = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
/* valor na vigência: mensal × meses; contrato sem fim conta 12 meses */
function srvMeses(s){ const a=eqYm(s.inicio), b=eqYm(s.fim); return a!=null&&b!=null&&b>=a ? b-a+1 : 12; }
const srvTotal = s => (+s.valorMensal||0)*srvMeses(s);
function srvCalc(s){
  const cTime=custoTimeMes(s.id,kHoje()), cOutros=+s.custoMensal||0;
  const v=+s.valorMensal||0, c=cTime+cOutros, hc=+s.horasMes||0, hu=+s.horasUsadas||0;
  const hoje=new Date(), hojeS=today();
  const margem = v ? (v-c)/v : null;
  const diasFim = s.fim ? Math.round((new Date(s.fim+"T12:00")-hoje)/864e5) : null;
  const vencido = SRV_ATIVO(s.status) && diasFim!=null && diasFim<0 && !s.renovaAuto;
  const venceLogo = SRV_ATIVO(s.status) && diasFim!=null && diasFim>=0 && diasFim<=90;
  let mesesReaj = null;
  if (SRV_ATIVO(s.status) && s.mesReajuste){ mesesReaj = ((+s.mesReajuste-1) - hoje.getMonth() + 12) % 12; }
  const reajLogo = mesesReaj!=null && mesesReaj<=3;
  const horasEstouro = hc>0 && hu>hc;
  const metaMc = (typeof P!=="undefined" && P.mc) || 0.45;
  let k="fav", motivos=[];
  if (SRV_ATIVO(s.status)){
    if (vencido){ k="cri"; motivos.push("vigência vencida"); }
    if (margem!=null && margem<0){ k="cri"; motivos.push("margem negativa"); }
    if (horasEstouro && hu>hc*1.2){ k="cri"; motivos.push(`horas ${pc(hu/hc-1,0)} acima do contratado`); }
    if (k!=="cri"){
      if (margem!=null && margem<metaMc){ k="ate"; motivos.push(`margem abaixo da meta (${pc(metaMc,0)})`); }
      if (horasEstouro){ k="ate"; motivos.push("horas acima do contratado"); }
      if (venceLogo){ k="ate"; motivos.push(s.renovaAuto?`renova em ${diasFim} dias`:`vence em ${diasFim} dias`); }
      if (s.status==="aviso"){ k="ate"; motivos.push("em aviso prévio"); }
    }
    if (venceLogo && !motivos.some(m=>/vence|renova/.test(m))) motivos.push(s.renovaAuto?`renova em ${diasFim} dias`:`vence em ${diasFim} dias`);
    if (reajLogo) motivos.push(mesesReaj===0?"reajuste neste mês":`reajuste em ${MESES_ABR[+s.mesReajuste-1]}`);
  }
  return {v, c, cTime, cOutros, margem, hc, hu, diasFim, vencido, venceLogo, mesesReaj, reajLogo, horasEstouro, k, motivos, hojeS};
}
V.servicos = () => {
  const L = LIVE.servicos; const sel=(L||[]).find(x=>x.id===ui4.sel); if (sel) return detView("servicos", sel);
  const head_ = head("Serviços", "Contratos de serviço: receita, custo do time e margem por contrato, renovações e reajustes. Clique num serviço para alocar o time, planejar entregas e lançar o realizado.",
    `<div class="ctl">${readOnly()||!LIVE.db?"":`<button class="btn pri" id="srvNovo">Novo contrato</button>`}</div>`);
  if (L==null) return head_ + `${liveBanner()}<div class="empty">Carregando contratos…</div>`;
  const C = L.map(s=>({s, c:srvCalc(s)}));
  const at = C.filter(x=>SRV_ATIVO(x.s.status));
  const mrr = sum(at.map(x=>x.c.v)), custo = sum(at.map(x=>x.c.c)), mg = mrr ? (mrr-custo)/mrr : null;
  const porCli = {}; at.forEach(x=>{ const k=(x.s.cliente||"—").trim(); porCli[k]=(porCli[k]||0)+x.c.v; });
  const topCli = Object.entries(porCli).sort((a,b)=>b[1]-a[1])[0];
  const alertas = at.filter(x=>x.c.k!=="fav" || x.c.reajLogo);
  // cobertura do orçamento: mês corrente do ano selecionado (ou janeiro, se o ano for futuro)
  const hoje=new Date(), mRef = ANO===hoje.getFullYear() ? hoje.getMonth() : (ANO>hoje.getFullYear()?0:11);
  let cob = [];
  try { const {P:Pl} = planYear(ANO); cob = CANAIS.map(ch=>{ const orc=(Pl[ch.receita]||[])[mRef]||0, contr=sum(at.filter(x=>x.s.linha===ch.id).map(x=>x.c.v)); return {ch, orc, contr}; }).filter(x=>x.orc||x.contr); } catch(e){ cob=[]; }
  const f = ui4.srvFiltro, vis = C.filter(x=> f==="todos" ? true : f==="ativos" ? SRV_ATIVO(x.s.status) : f==="alertas" ? (SRV_ATIVO(x.s.status) && (x.c.k!=="fav"||x.c.reajLogo)) : x.s.status===f)
    .sort((a,b)=>({cri:0,ate:1,fav:2}[a.c.k]-{cri:0,ate:1,fav:2}[b.c.k]) || b.c.v-a.c.v);
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const fpill = k => `<span class="pill p-${k}">${k==="cri"?"Crítico":k==="ate"?"Atenção":"Saudável"}</span>`;
  const dt = d => d ? new Date(d+"T12:00").toLocaleDateString("pt-BR") : "—";
  const rows = vis.map(({s,c})=>`<tr>
      <td><button class="linkbtn" data-abre="${s.id}"><b>${esc(s.servico||s.cliente||"—")}</b></button><div class="dim" style="font-size:12px">${esc(s.servico?s.cliente||"":"")}${s.responsavel?` · ${esc(s.responsavel)}`:""}</div></td>
      <td style="text-align:left">${esc(linhaNome(s.linha))}</td>
      <td style="text-align:left">${esc((SRV_ST.find(x=>x[0]===s.status)||[,s.status])[1])}</td>
      <td>${brl(c.v)}</td><td>${brl(c.c)}</td>
      <td class="${c.margem!=null&&c.margem<0?"neg":""}">${pc(c.margem)}</td>
      <td>${c.hc||c.hu?`${nf0.format(c.hu)} <span class="dim">/ ${nf0.format(c.hc)}h</span>`:"—"}</td>
      <td>${dt(s.fim)}${s.renovaAuto?` <span class="dim">(auto)</span>`:""}</td>
      <td>${s.mesReajuste?`${MESES_ABR[+s.mesReajuste-1]}${s.indice?` · ${esc(s.indice)}`:""}`:"—"}</td>
      <td style="text-align:left">${SRV_ATIVO(s.status)?fpill(c.k):""}${c.motivos.length?`<div class="dim" style="font-size:12px">${esc(c.motivos.join(" · "))}</div>`:""}</td>
      <td>${readOnly()||!LIVE.db?"":`<button class="linkbtn" data-se="${s.id}">editar</button> <button class="linkbtn danger" data-sd="${s.id}">excluir</button>`}</td></tr>`).join("");
  const proxRen = at.filter(x=>x.c.venceLogo||x.c.vencido).sort((a,b)=>a.c.diasFim-b.c.diasFim);
  const proxReaj = at.filter(x=>x.c.reajLogo).sort((a,b)=>a.c.mesesReaj-b.c.mesesReaj);
  return head_ + `${liveBanner()}
  <section class="grid g4">
    ${kpi("Receita recorrente mensal", brl(mrr), `${at.length} contrato${at.length===1?"":"s"} ativo${at.length===1?"":"s"} · ${brlK(mrr*12)} por ano`)}
    ${kpi("Margem da carteira", pc(mg), mrr?`custo mensal ${brl(custo)} · meta ${pc(P.mc,0)}`:"sem contratos ativos")}
    ${kpi("Maior cliente", topCli?pc(mrr?topCli[1]/mrr:0,0):"—", topCli?`${esc(topCli[0])} · ${brl(topCli[1])}/mês`:"concentração da receita recorrente")}
    ${kpi("Alertas", `${alertas.length}`, `${proxRen.length} renovação(ões) em 90 dias · ${proxReaj.length} reajuste(s) em 3 meses`)}
  </section>
  ${cob.length?`<section class="panel"><h2>Orçamento garantido em contrato <small>${MF[mRef]} ${ANO} · receita orçada da linha × contratos ativos</small></h2><div class="tw"><table><thead><tr><th>Linha de receita</th><th>Orçado no mês</th><th>Contratado (recorrente)</th><th>Cobertura</th><th>Falta vender</th></tr></thead><tbody>
    ${cob.map(x=>`<tr><td><span class="dot" style="background:${x.ch.cor}"></span> ${esc(x.ch.nome)}</td><td>${brl(x.orc)}</td><td>${brl(x.contr)}</td><td>${x.orc?pc(x.contr/x.orc,0):"—"}</td><td class="${x.orc>x.contr?"neg":""}">${x.orc>x.contr?brl(x.orc-x.contr):"—"}</td></tr>`).join("")}
  </tbody></table></div><p class="src">Para a linha de projetos, a cobertura vem da carteira em Projetos; aqui contam só os contratos recorrentes.</p></section>`:""}
  <div id="srvFormBox"></div>
  <section class="panel"><h2>Contratos</h2>
    <div class="actions">${[["ativos","Ativos"],["alertas","Com alerta"],["proposta","Propostas"],["encerrado","Encerrados"],["todos","Todos"]].map(([k,t])=>`<button class="btn sm" data-sf="${k}" aria-pressed="${f===k}">${t}</button>`).join("")}<span id="liveStatus" class="status" role="status"></span></div>
    ${vis.length?`<div class="tw"><table><thead><tr><th>Serviço / cliente</th><th style="text-align:left">Linha</th><th style="text-align:left">Status</th><th>Valor mensal</th><th>Custo mensal</th><th>Margem</th><th>Horas (mês)</th><th>Vigência até</th><th>Reajuste</th><th style="text-align:left">Farol</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      :`<div class="empty">${L.length?"Nenhum contrato neste filtro.":"Nenhum contrato cadastrado. Use “Novo contrato” para montar a carteira recorrente."}</div>`}
  </section>
  ${proxRen.length||proxReaj.length?`<section class="grid g2">
    <div class="panel"><h2>Renovações <small>próximos 90 dias</small></h2>${proxRen.length?`<ul class="prio">${proxRen.map(x=>`<li><b>${esc(x.s.cliente||"—")} · ${brl(x.c.v)}/mês</b><span>${x.c.vencido?"vigência vencida em "+dt(x.s.fim)+": renovar ou encerrar":(x.s.renovaAuto?"renova automaticamente em ":"vence em ")+dt(x.s.fim)+` (${x.c.diasFim} dias)`}</span></li>`).join("")}</ul>`:`<div class="empty">Nenhuma.</div>`}</div>
    <div class="panel"><h2>Reajustes <small>próximos 3 meses</small></h2>${proxReaj.length?`<ul class="prio">${proxReaj.map(x=>`<li><b>${esc(x.s.cliente||"—")} · ${brl(x.c.v)}/mês</b><span>${x.c.mesesReaj===0?"neste mês":"em "+MESES_ABR[+x.s.mesReajuste-1]}${x.s.indice?` · índice ${esc(x.s.indice)}`:""}</span></li>`).join("")}</ul>`:`<div class="empty">Nenhum.</div>`}</div>
  </section>`:""}
  <p class="src">Custo mensal = time alocado neste mês + outros custos do contrato. Para o DRE valem os lançamentos do realizado, feitos dentro do serviço ou em Realização. Horas do mês: informe as consumidas no último mês fechado.</p>`;
};
function srvForm(s){
  s = s || {status:"ativo", linha:(CANAIS.find(c=>/recorr|servi/i.test(c.nome))||CANAIS[0]||{}).id, renovaAuto:true};
  const box=document.getElementById("srvFormBox"); if(!box) return;
  const inp=(id,lab,val,extra="")=>`<label>${lab}<input id="${id}" value="${esc(val??"")}" ${extra}></label>`;
  const money=v=>v!=null&&v!==""?nf2.format(v):"";
  box.innerHTML=`<form class="panel" id="srvForm" autocomplete="off"><h2>${s.id?"Editar contrato":"Novo contrato"}</h2><div class="form">
    ${inp("svCli","Cliente",s.cliente,'required maxlength="120"')}
    <label>Serviço<input id="svSrv" list="svTipos" value="${esc(s.servico||"")}" maxlength="120"><datalist id="svTipos">${SRV_TIPOS.map(t=>`<option value="${t}">`).join("")}</datalist></label>
    <label>Linha de receita<select id="svLinha">${CANAIS.map(c=>`<option value="${c.id}" ${c.id===s.linha?"selected":""}>${esc(c.nome)}</option>`).join("")}</select></label>
    <label>Status<select id="svSt">${SRV_ST.map(([k,t])=>`<option value="${k}" ${k===s.status?"selected":""}>${t}</option>`).join("")}</select></label>
    ${inp("svValor","Valor mensal (R$)",money(s.valorMensal),'inputmode="decimal" required')}
    ${inp("svCusto","Outros custos mensais, além do time (R$)",money(s.custoMensal),'inputmode="decimal"')}
    ${inp("svHc","Horas contratadas por mês",s.horasMes??"",'inputmode="decimal"')}
    ${inp("svHu","Horas consumidas (último mês)",s.horasUsadas??"",'inputmode="decimal"')}
    ${inp("svIni","Início",s.inicio,'type="date"')}
    ${inp("svFim","Vigência até",s.fim,'type="date"')}
    <label class="chk"><input type="checkbox" id="svAuto" ${s.renovaAuto?"checked":""}><span>Renovação automática</span></label>
    <label>Mês de reajuste<select id="svMr"><option value="">—</option>${MESES_ABR.map((m,i)=>`<option value="${i+1}" ${+s.mesReajuste===i+1?"selected":""}>${m}</option>`).join("")}</select></label>
    ${inp("svIdx","Índice de reajuste",s.indice,'maxlength="30" placeholder="IPCA, IGP-M…"')}
    ${inp("svResp","Responsável",s.responsavel,'maxlength="80"')}
    <label class="full">Observações<textarea id="svObs" maxlength="1000">${esc(s.obs||"")}</textarea></label>
  </div><div class="actions"><button class="btn pri" type="submit">Salvar contrato</button><button class="btn" type="button" id="svCanc">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id), num=id=>parseBR($(id).value);
  $("svCanc").onclick=()=>{ box.innerHTML=""; };
  $("svCli").focus(); box.scrollIntoView({block:"start"});
  $("srvForm").onsubmit=e=>{ e.preventDefault();
    const d={cliente:$("svCli").value.trim(), servico:$("svSrv").value.trim(), linha:$("svLinha").value, status:$("svSt").value,
      valorMensal:num("svValor"), custoMensal:num("svCusto"), horasMes:num("svHc"), horasUsadas:num("svHu"),
      inicio:$("svIni").value||null, fim:$("svFim").value||null, renovaAuto:$("svAuto").checked, mesReajuste:$("svMr").value?+$("svMr").value:null,
      indice:$("svIdx").value.trim(), responsavel:$("svResp").value.trim(), obs:$("svObs").value.trim(), atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
    if(!d.cliente) return;
    box.innerHTML="";
    if (s.id) write(()=>LIVE.db.doc("servicos/"+s.id).set({...s, ...d}), "Contrato salvo.");
    else write(()=>LIVE.db.collection("servicos").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}), "Contrato adicionado.");
  };
}
function bindServicos(){
  const sel=(LIVE.servicos||[]).find(x=>x.id===ui4.sel); if (sel) return bindDet("servicos", sel);
  const main=document.getElementById("main");
  const nb=document.getElementById("srvNovo"); if(nb) nb.onclick=()=>srvForm(null);
  main.querySelectorAll("[data-abre]").forEach(b=>b.onclick=()=>{ ui4.sel=b.dataset.abre; render(); scrollTo(0,0); });
  main.querySelectorAll("[data-sf]").forEach(b=>b.onclick=()=>{ ui4.srvFiltro=b.dataset.sf; store.set("srvFiltro",ui4.srvFiltro); rerenderKeep(); });
  main.querySelectorAll("[data-se]").forEach(b=>b.onclick=()=>srvForm(LIVE.servicos.find(s=>s.id===b.dataset.se)));
  main.querySelectorAll("[data-sd]").forEach(b=>b.onclick=()=>{ const id=b.dataset.sd; if(ui.confirm!==id){ ui.confirm=id; b.textContent="confirmar exclusão"; setTimeout(()=>{ if(ui.confirm===id){ ui.confirm=null; b.textContent="excluir"; } },4000); return; }
    ui.confirm=null; write(()=>LIVE.db.doc("servicos/"+id).delete(), "Contrato excluído."); });
}
