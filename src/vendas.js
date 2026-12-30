/* ================= Funil de vendas: oportunidades de projetos e serviços em negociação ================= */
const VD_ETAPAS = [
  {k:"prospeccao", t:"Prospecção", p:10},
  {k:"qualificacao", t:"Qualificação", p:25},
  {k:"proposta", t:"Proposta enviada", p:50},
  {k:"negociacao", t:"Negociação", p:75},
  {k:"ganho", t:"Ganho", p:100},
  {k:"perdido", t:"Perdido", p:0}];
const VD_ABERTAS = ["prospeccao","qualificacao","proposta","negociacao"];
const VD_ORIGENS = ["Indicação","Cliente atual","Site / inbound","Prospecção ativa","Evento","Parceiro","Licitação","Outro"];
const VD_MOTIVOS = ["Preço","Prazo","Escolheu concorrente","Sem orçamento","Projeto adiado / cancelado","Sem retorno","Escopo não atendido","Outro"];
const ui5 = { vdVista: store.get("vdVista","funil"), vdResp: store.get("vdResp","") };
const vdEtapa = k => VD_ETAPAS.find(e=>e.k===k) || VD_ETAPAS[0];
const vdHoje = () => today();
function vdCalc(o){
  const rec = o.tipo==="servico";
  const meses = rec ? Math.max(1, +o.meses||12) : 1;
  const valorMes = rec ? (+o.valorMensal||0) : 0;
  const total = rec ? valorMes*meses : (+o.valor||0);
  const prob = o.prob!=null && o.prob!=="" ? Math.min(100,Math.max(0,+o.prob))/100 : vdEtapa(o.etapa).p/100;
  const aberta = VD_ABERTAS.includes(o.etapa);
  const hoje = vdHoje();
  const passoAtrasado = aberta && o.proxData && o.proxData < hoje;
  const fechAtrasado = aberta && o.fechamento && o.fechamento < hoje;
  const parada = aberta && o.atualizadoEm && (Date.now()-o.atualizadoEm) > 15*864e5;
  const semPasso = aberta && !o.proxPasso;
  return {rec, meses, valorMes, total, prob, pond: aberta ? total*prob : 0, aberta, passoAtrasado, fechAtrasado, parada, semPasso,
    alerta: passoAtrasado||fechAtrasado||parada||semPasso};
}
const vdValorTxt = (o,c) => c.rec ? `${brl(c.valorMes)}/mês × ${c.meses}` : brl(c.total);
V.vendas = () => {
  const L = LIVE.oport;
  const head_ = head("Funil de vendas", "Oportunidades de projetos e serviços em negociação: etapa, valor, probabilidade e próximo passo. Ao marcar como ganho, a oportunidade vira projeto ou serviço e abre na tela certa, conforme o tipo.",
    `<div class="ctl">${readOnly()||!LIVE.db?"":`<button class="btn pri" id="vdNovo">Nova oportunidade</button>`}</div>`);
  if (L==null) return head_ + `${liveBanner()}<div class="empty">Carregando oportunidades…</div>`;
  const resps = [...new Set(L.map(o=>(o.responsavel||"").trim()).filter(Boolean))].sort();
  const Lf = ui5.vdResp ? L.filter(o=>(o.responsavel||"").trim()===ui5.vdResp) : L;
  const C = Lf.map(o=>({o, c:vdCalc(o)}));
  const ab = C.filter(x=>x.c.aberta);
  const pipe = sum(ab.map(x=>x.c.total)), pond = sum(ab.map(x=>x.c.pond));
  const hoje = new Date(), anoMes = d => d ? d.slice(0,7) : "";
  const esteMes = today().slice(0,7);
  const fimTri = ymdLocal(new Date(hoje.getFullYear(), hoje.getMonth()+3, 0));
  const triAb = ab.filter(x=>x.o.fechamento && x.o.fechamento<=fimTri);
  // conversão: últimos 12 meses de oportunidades encerradas
  const corte = Date.now()-365*864e5;
  const enc = C.filter(x=>["ganho","perdido"].includes(x.o.etapa) && (x.o.encerradoEm||x.o.atualizadoEm||0)>=corte);
  const gan = enc.filter(x=>x.o.etapa==="ganho"), per = enc.filter(x=>x.o.etapa==="perdido");
  const conv = enc.length ? gan.length/enc.length : null, convV = enc.length ? sum(gan.map(x=>x.c.total))/Math.max(1,sum(enc.map(x=>x.c.total))) : null;
  const ganMes = C.filter(x=>x.o.etapa==="ganho" && x.o.encerradoEm && ymdLocal(new Date(x.o.encerradoEm)).slice(0,7)===esteMes);
  const ciclo = gan.filter(x=>x.o.criadoEm&&x.o.encerradoEm).map(x=>(x.o.encerradoEm-x.o.criadoEm)/864e5);
  const alertas = ab.filter(x=>x.c.alerta);
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const dt = d => d ? new Date(d+"T12:00").toLocaleDateString("pt-BR") : "—";
  const flags = (c,o) => [c.passoAtrasado?"próximo passo vencido":"", c.fechAtrasado?"fechamento previsto já passou":"", c.parada?"sem atualização há 15+ dias":"", c.semPasso?"sem próximo passo":"", o&&["proposta","negociacao"].includes(o.etapa)&&!pfCalc(o.ficha,0).avaliado?"sem análise de viabilidade":""].filter(Boolean);
  const ro = readOnly()||!LIVE.db;
  const card = ({o,c}) => { const et=VD_ETAPAS.findIndex(e=>e.k===o.etapa); const fl=flags(c,o); const pf=pfCalc(o.ficha,c.total);
    return `<div class="vdcard${c.alerta?" vdalert":""}">
      <div class="vdtop"><b>${esc(o.titulo||"(sem título)")}</b><span class="chip">${c.rec?"Serviço":"Projeto"}</span></div>
      <div class="dim">${esc(o.cliente||"—")}${o.responsavel?` · ${esc(o.responsavel)}`:""}</div>
      <div class="vdval">${vdValorTxt(o,c)} <span class="dim">· ${pc(c.prob,0)}</span></div>
      ${pf.avaliado?`<div>${pfPill(pf)}${pf.temFin?` <span class="dim" style="font-size:12px">margem ${brlK(pf.margem)}</span>`:""}</div>`:""}
      <div class="dim" style="font-size:12px">Fechamento: ${dt(o.fechamento)}</div>
      ${o.proxPasso?`<div style="font-size:12px">→ ${esc(o.proxPasso)}${o.proxData?` <span class="${c.passoAtrasado?"neg":"dim"}">(${dt(o.proxData)})</span>`:""}</div>`:""}
      ${fl.length?`<div class="neg" style="font-size:12px">${esc(fl.join(" · "))}</div>`:""}
      ${ro?"":`<div class="vdbtns">${et>0?`<button class="linkbtn" data-vmv="${o.id}|-1" title="Voltar etapa">←</button>`:""}<button class="linkbtn" data-vme="${o.id}">editar</button><button class="linkbtn" data-vpf="${o.id}">viabilidade</button>${et<3?`<button class="linkbtn" data-vmv="${o.id}|1" title="Avançar etapa">→</button>`:""}${et===3?`<button class="linkbtn" data-vwin="${o.id}">ganho</button>`:""}<button class="linkbtn danger" data-vlose="${o.id}">perdido</button></div>`}
    </div>`; };
  const funil = `<div class="vdboard">${VD_ETAPAS.filter(e=>VD_ABERTAS.includes(e.k)).map(e=>{ const xs=ab.filter(x=>x.o.etapa===e.k).sort((a,b)=>String(a.o.fechamento||"9").localeCompare(String(b.o.fechamento||"9")));
      return `<div class="vdcol"><div class="vdcolh"><b>${e.t}</b><span class="dim">${xs.length} · ${brlK(sum(xs.map(x=>x.c.total)))}</span></div>${xs.map(card).join("")||`<div class="dim" style="font-size:12px;padding:8px">Nenhuma.</div>`}</div>`; }).join("")}</div>`;
  // previsão de fechamento ponderada por mês (6 meses) × orçamento de receita
  const meses6 = Array.from({length:6},(_,i)=>{ const d=new Date(hoje.getFullYear(), hoje.getMonth()+i, 1); return {ano:d.getFullYear(), m:d.getMonth(), key:d.toISOString().slice(0,7)}; });
  const prev = meses6.map(mm=>{ const xs=ab.filter(x=>anoMes(x.o.fechamento)===mm.key || (i0(mm) && x.o.fechamento && x.o.fechamento<mm.key));
    let orc=null; try{ const {P:Pl}=planYear(mm.ano); orc=sum(CANAIS.map(ch=>(Pl[ch.receita]||[])[mm.m]||0)); }catch(e){}
    return {...mm, n:xs.length, total:sum(xs.map(x=>x.c.total)), pond:sum(xs.map(x=>x.c.pond)), orc}; });
  function i0(mm){ return mm.key===meses6[0].key; }
  const lista = `<div class="tw"><table><thead><tr><th>Oportunidade / cliente</th><th style="text-align:left">Tipo</th><th style="text-align:left">Etapa</th><th>Valor</th><th>Prob.</th><th>Ponderado</th><th>Fechamento</th><th>Viabilidade</th><th style="text-align:left">Próximo passo</th><th></th></tr></thead><tbody>
    ${C.slice().sort((a,b)=>VD_ETAPAS.findIndex(e=>e.k===a.o.etapa)-VD_ETAPAS.findIndex(e=>e.k===b.o.etapa)||String(a.o.fechamento||"9").localeCompare(String(b.o.fechamento||"9"))).map(({o,c})=>`<tr>
      <td><b>${esc(o.titulo||"")}</b><div class="dim" style="font-size:12px">${esc(o.cliente||"")}${o.responsavel?` · ${esc(o.responsavel)}`:""}</div></td>
      <td style="text-align:left">${c.rec?"Serviço":"Projeto"}</td><td style="text-align:left">${vdEtapa(o.etapa).t}${o.etapa==="perdido"&&o.motivoPerda?`<div class="dim" style="font-size:12px">${esc(o.motivoPerda)}</div>`:""}${o.convertido?`<div class="dim" style="font-size:12px">virou ${o.convertido==="servicos"?"serviço":"projeto"}</div>`:""}</td>
      <td>${vdValorTxt(o,c)}</td><td>${pc(c.prob,0)}</td><td>${c.aberta?brl(c.pond):"—"}</td><td class="${c.fechAtrasado?"neg":""}">${dt(o.fechamento)}</td><td>${pfPill(pfCalc(o.ficha,c.total))}</td>
      <td style="text-align:left">${esc(o.proxPasso||"")}${o.proxData?` <span class="${c.passoAtrasado?"neg":"dim"}">(${dt(o.proxData)})</span>`:""}</td>
      <td>${ro?"":`<button class="linkbtn" data-vme="${o.id}">editar</button> <button class="linkbtn" data-vpf="${o.id}">viabilidade</button>${o.etapa==="ganho"&&!o.convertido?` <button class="linkbtn" data-vconv="${o.id}">gerar ${c.rec?"serviço":"projeto"}</button>`:""} <button class="linkbtn danger" data-vdel="${o.id}">excluir</button>`}</td></tr>`).join("")}
  </tbody></table></div>`;
  const motivos = {}; per.forEach(x=>{ const k=x.o.motivoPerda||"Não informado"; motivos[k]=(motivos[k]||0)+1; });
  const origens = {}; C.forEach(x=>{ const k=x.o.origem||"Não informada"; (origens[k] ||= {n:0,g:0,v:0}); origens[k].n++; if(x.o.etapa==="ganho"){ origens[k].g++; origens[k].v+=x.c.total; } });
  return head_ + `${liveBanner()}
  <style>.vdboard{display:grid;grid-template-columns:repeat(4,minmax(200px,1fr));gap:10px;overflow-x:auto}.vdcol{background:var(--sunk);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:8px;min-height:120px}.vdcolh{display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:2px 4px;font-size:13px}.vdcard{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:9px 10px;display:flex;flex-direction:column;gap:3px;font-size:13px}.vdcard.vdalert{border-left:3px solid var(--bad)}.vdtop{display:flex;justify-content:space-between;gap:6px;align-items:flex-start}.vdval{font:500 13px var(--f-mono)}.vdbtns{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;font-size:12px}@media(max-width:900px){.vdboard{grid-template-columns:repeat(4,240px)}}</style>
  <section class="grid g4">
    ${kpi("Funil aberto", brlK(pipe), `${ab.length} oportunidade${ab.length===1?"":"s"} em negociação`)}
    ${kpi("Ponderado pela probabilidade", brlK(pond), `${brlK(sum(triAb.map(x=>x.c.pond)))} com fechamento até ${new Date(fimTri+"T12:00").toLocaleDateString("pt-BR",{month:"short",year:"numeric"})}`)}
    ${kpi("Ganhos no mês", brlK(sum(ganMes.map(x=>x.c.total))), `${ganMes.length} fechamento${ganMes.length===1?"":"s"} em ${MF[hoje.getMonth()].toLowerCase()}`)}
    ${kpi("Taxa de conversão", conv!=null?pc(conv,0):"—", enc.length?`${gan.length} de ${enc.length} encerradas em 12 meses · ${pc(convV,0)} em valor${ciclo.length?` · ciclo médio ${nf0.format(sum(ciclo)/ciclo.length)} dias`:""}`:"sem oportunidades encerradas ainda")}
  </section>
  <div id="vdFormBox"></div>
  <section class="panel"><h2>${ui5.vdVista==="funil"?"Esteira de negociação":"Todas as oportunidades"} <small>${alertas.length?`${alertas.length} com alerta (borda vermelha)`:"cartões ordenados pela data prevista de fechamento"}</small></h2>
    <div class="actions"><button class="btn sm" data-vv="funil" aria-pressed="${ui5.vdVista==="funil"}">Funil</button><button class="btn sm" data-vv="lista" aria-pressed="${ui5.vdVista==="lista"}">Lista (inclui ganhas e perdidas)</button>
      ${resps.length?`<label class="dim" style="font-size:13px">Responsável <select class="inl" id="vdResp"><option value="">Todos</option>${resps.map(r=>`<option ${r===ui5.vdResp?"selected":""}>${esc(r)}</option>`).join("")}</select></label>`:""}
      <span id="liveStatus" class="status" role="status"></span></div>
    ${L.length?(ui5.vdVista==="funil"?funil:lista):`<div class="empty">Nenhuma oportunidade cadastrada. Use “Nova oportunidade” para começar o funil.</div>`}
  </section>
  ${ab.length?`<section class="panel"><h2>Previsão de fechamento <small>próximos 6 meses · ponderado pela probabilidade × meta de receita (todas as linhas)</small></h2><div class="tw"><table><thead><tr><th>Mês</th><th>Oportunidades</th><th>Valor total</th><th>Ponderado</th><th>Meta de receita do mês</th></tr></thead><tbody>
    ${prev.map(p=>`<tr><td>${MF[p.m]} ${p.ano}${i0(p)?` <span class="dim">(inclui atrasadas)</span>`:""}</td><td>${p.n}</td><td>${brl(p.total)}</td><td>${brl(p.pond)}</td><td>${p.orc?brl(p.orc):"—"}</td></tr>`).join("")}
  </tbody></table></div><p class="src">Serviços entram pelo valor total do contrato (mensal × meses previstos); a meta de receita é mensal, então use a comparação como ordem de grandeza.</p></section>`:""}
  ${(per.length||Object.keys(origens).length>1)?`<section class="grid g2">
    <div class="panel"><h2>Por que perdemos <small>últimos 12 meses</small></h2>${per.length?`<div class="tw"><table><tbody>${Object.entries(motivos).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<tr><td>${esc(k)}</td><td>${n}</td><td class="dim">${pc(n/per.length,0)}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">Nenhuma perda registrada.</div>`}</div>
    <div class="panel"><h2>De onde vêm os negócios <small>origem das oportunidades</small></h2><div class="tw"><table><thead><tr><th>Origem</th><th>Oport.</th><th>Ganhas</th><th>Valor ganho</th></tr></thead><tbody>${Object.entries(origens).sort((a,b)=>b[1].v-a[1].v||b[1].n-a[1].n).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${v.n}</td><td>${v.g}</td><td>${brl(v.v)}</td></tr>`).join("")}</tbody></table></div></div>
  </section>`:""}
  <p class="src">O funil é a previsão comercial. O tipo da oportunidade (projeto ou serviço) define para onde ela vai ao ser ganha. A receita só entra no DRE quando for lançada no realizado.</p>`;
};
function vdForm(o, foco){
  o = o || {etapa:"prospeccao", tipo:"projeto", linha:(CANAIS[0]||{}).id, meses:12};
  const box=document.getElementById("vdFormBox"); if(!box) return;
  const inp=(id,lab,val,extra="")=>`<label>${lab}<input id="${id}" value="${esc(val??"")}" ${extra}></label>`;
  const money=v=>v!=null&&v!==""?nf2.format(v):"";
  const sel=(id,lab,opts,val,extra="")=>`<label>${lab}<select id="${id}" ${extra}>${opts.map(([k,t])=>`<option value="${esc(k)}" ${k===val?"selected":""}>${esc(t)}</option>`).join("")}</select></label>`;
  box.innerHTML=`<form class="panel" id="vdForm" autocomplete="off"><h2>${o.id?"Editar oportunidade":"Nova oportunidade"}</h2><div class="form">
    ${inp("voTit","Oportunidade",o.titulo,'required maxlength="120" placeholder="Ex.: Portal do cliente, suporte mensal ERP"')}
    ${inp("voCli","Cliente / empresa",o.cliente,'maxlength="120"')}
    ${sel("voTipo","Tipo",[["projeto","Projeto (valor fechado)"],["servico","Serviço recorrente (mensal)"]],o.tipo)}
    ${sel("voLinha","Linha de receita",CANAIS.map(c=>[c.id,c.nome]),o.linha)}
    ${sel("voEt","Etapa",VD_ETAPAS.map(e=>[e.k,`${e.t} (${e.p}%)`]),o.etapa)}
    ${inp("voProb","Probabilidade (%)",o.prob??"",'type="number" min="0" max="100" step="5" placeholder="padrão da etapa"')}
    <span id="voProj" style="display:contents">${inp("voValor","Valor do projeto (R$)",money(o.valor),'inputmode="decimal"')}</span>
    <span id="voSrv" style="display:contents">${inp("voMensal","Valor mensal (R$)",money(o.valorMensal),'inputmode="decimal"')}${inp("voMeses","Meses de contrato",o.meses??12,'type="number" min="1" step="1"')}</span>
    ${inp("voFech","Fechamento previsto",o.fechamento,'type="date"')}
    ${sel("voOrig","Origem",[["",""],...VD_ORIGENS.map(x=>[x,x])],o.origem||"")}
    ${inp("voResp","Responsável",o.responsavel,'maxlength="80"')}
    ${inp("voPasso","Próximo passo",o.proxPasso,'maxlength="160" placeholder="Ex.: enviar proposta revisada"')}
    ${inp("voPData","Data do próximo passo",o.proxData,'type="date"')}
    <span id="voPerda" style="display:contents">${sel("voMot","Motivo da perda",[["",""],...VD_MOTIVOS.map(x=>[x,x])],o.motivoPerda||"")}</span>
    <label class="full">Observações<textarea id="voObs" maxlength="1500">${esc(o.obs||"")}</textarea></label>
  </div><div class="actions"><button class="btn pri" type="submit">Salvar oportunidade</button><button class="btn" type="button" id="voCanc">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id), num=id=>parseBR($(id).value);
  const vis=()=>{ const srv=$("voTipo").value==="servico"; $("voProj").hidden=srv; $("voSrv").hidden=!srv; $("voProj").style.display=srv?"none":"contents"; $("voSrv").style.display=srv?"contents":"none"; $("voPerda").style.display=$("voEt").value==="perdido"?"contents":"none"; };
  $("voTipo").onchange=vis; $("voEt").onchange=vis; vis();
  $("voCanc").onclick=()=>{ box.innerHTML=""; };
  (foco?$(foco):$("voTit")).focus(); box.scrollIntoView({block:"start"});
  $("vdForm").onsubmit=e=>{ e.preventDefault();
    const et=$("voEt").value, tipo=$("voTipo").value, probTxt=$("voProb").value.trim();
    const d={titulo:$("voTit").value.trim(), cliente:$("voCli").value.trim(), tipo, linha:$("voLinha").value, etapa:et, prob:probTxt===""?null:+probTxt,
      valor:tipo==="projeto"?num("voValor"):null, valorMensal:tipo==="servico"?num("voMensal"):null, meses:tipo==="servico"?(+$("voMeses").value||12):null,
      fechamento:$("voFech").value||null, origem:$("voOrig").value, responsavel:$("voResp").value.trim(), proxPasso:$("voPasso").value.trim(), proxData:$("voPData").value||null,
      motivoPerda:et==="perdido"?$("voMot").value:"", obs:$("voObs").value.trim(), atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
    if(!d.titulo) return;
    if (["ganho","perdido"].includes(et) && !(o.id && ["ganho","perdido"].includes(o.etapa))) d.encerradoEm=Date.now();
    if (!["ganho","perdido"].includes(et)) d.encerradoEm=null;
    box.innerHTML="";
    const ganhou = et==="ganho" && !o.convertido && o.etapa!=="ganho";
    write(async()=>{ let id=o.id; const full={...o, ...d}; delete full.id;
      if (id) await LIVE.db.doc("oportunidades/"+id).set(full); else id=(await LIVE.db.collection("oportunidades").add({...full, criadoEm:Date.now(), criadoPor:LIVE.me})).id;
      if (ganhou) await vdConverter({...full, id}); }, o.id?"Oportunidade salva.":"Oportunidade adicionada.");
  };
}
function vdSet(o, patch, msg){ write(()=>LIVE.db.doc("oportunidades/"+o.id).set({...o, ...patch, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), msg); }
/* cria o projeto ou o serviço a partir da oportunidade ganha e abre o detalhe */
function vdConverter(o){
  const c=vdCalc(o), hoje=vdHoje(), fi=o.ficha||{}, ini=fi.inicio||hoje, agora=Date.now();
  const comum={linha:o.linha, responsavel:o.responsavel||"", ...(o.ficha?{ficha:o.ficha}:{}), ...(o.plano?{plano:o.plano}:{}), obs:`Gerado do funil de vendas. ${o.obs||""}`.trim(), origemOport:o.id, criadoEm:agora, criadoPor:LIVE.me, atualizadoEm:agora, atualizadoPor:LIVE.me};
  const col=c.rec?"servicos":"projetos";
  const fimSrv=()=>{ const k=eqYm(ini)+c.meses-1; return `${Math.floor(k/12)}-${pad2(k%12+1)}-${pad2(new Date(Math.floor(k/12),k%12+1,0).getDate())}`; };
  const d = c.rec
    ? {...comum, cliente:o.cliente||"", servico:o.titulo, status:"ativo", valorMensal:c.valorMes, custoMensal:null, horasMes:null, horasUsadas:null, inicio:ini, fim:fimSrv(), renovaAuto:false, mesReajuste:null, indice:""}
    : {...comum, nome:o.titulo, cliente:o.cliente||"", status:"andamento", inicio:ini, fim:fi.fim||null, valor:c.total, faturado:0, custoPrev:pfCalc(fi,0).exec||null, custoReal:0, horasPrev:null, horasReal:0, avanco:0};
  return write(async()=>{ const ref=await LIVE.db.collection(col).add(d); await LIVE.db.doc("oportunidades/"+o.id).update({convertido:col, convertidoId:ref.id, atualizadoEm:Date.now()});
    (c.rec?ui4:ui3).sel=ref.id; location.hash="#"+col; }, c.rec?"Serviço criado.":"Projeto criado.");
}
function bindVendas(){
  const main=document.getElementById("main"); const byId=id=>LIVE.oport.find(x=>x.id===id);
  const nb=document.getElementById("vdNovo"); if(nb) nb.onclick=()=>vdForm(null);
  main.querySelectorAll("[data-vv]").forEach(b=>b.onclick=()=>{ ui5.vdVista=b.dataset.vv; store.set("vdVista",ui5.vdVista); rerenderKeep(); });
  const rs=document.getElementById("vdResp"); if(rs) rs.onchange=()=>{ ui5.vdResp=rs.value; store.set("vdResp",rs.value); rerenderKeep(); };
  main.querySelectorAll("[data-vme]").forEach(b=>b.onclick=()=>vdForm(byId(b.dataset.vme)));
  main.querySelectorAll("[data-vmv]").forEach(b=>b.onclick=()=>{ const [id,dir]=b.dataset.vmv.split("|"); const o=byId(id); const i=VD_ABERTAS.indexOf(o.etapa)+(+dir); if(i<0||i>=VD_ABERTAS.length) return;
    vdSet(o,{etapa:VD_ABERTAS[i], prob:null}, `Movida para ${vdEtapa(VD_ABERTAS[i]).t}.`); });
  main.querySelectorAll("[data-vpf]").forEach(b=>b.onclick=()=>pfForm("oportunidades", byId(b.dataset.vpf), "vdFormBox"));
  main.querySelectorAll("[data-vwin]").forEach(b=>b.onclick=()=>{ const o=byId(b.dataset.vwin); const pf=pfCalc(o.ficha,vdCalc(o).total);
    if((!pf.avaliado||pf.nota<55) && b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent=pf.avaliado?`nota ${pf.nota} (não aprovar): confirmar ganho?`:"sem análise de viabilidade: confirmar ganho?"; setTimeout(()=>{ b.dataset.c=""; b.textContent="ganho"; },5000); return; }
    b.disabled=true; const g={...o, etapa:"ganho", prob:null, encerradoEm:Date.now()};
    write(async()=>{ await LIVE.db.doc("oportunidades/"+o.id).update({etapa:"ganho", prob:null, encerradoEm:g.encerradoEm, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}); if (!o.convertido) await vdConverter(g); }, "Oportunidade ganha."); });
  main.querySelectorAll("[data-vlose]").forEach(b=>b.onclick=()=>{ const o=byId(b.dataset.vlose); vdForm({...o, etapa:"perdido"}, "voMot"); });
  main.querySelectorAll("[data-vconv]").forEach(b=>b.onclick=()=>{ const o=byId(b.dataset.vconv); if(b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent="confirmar"; setTimeout(()=>{ b.dataset.c=""; b.textContent=vdCalc(o).rec?"gerar serviço":"gerar projeto"; },4000); return; } b.disabled=true; vdConverter(o); });
  main.querySelectorAll("[data-vdel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.vdel; if(ui.confirm!==id){ ui.confirm=id; b.textContent="confirmar exclusão"; setTimeout(()=>{ if(ui.confirm===id){ ui.confirm=null; b.textContent="excluir"; } },4000); return; }
    ui.confirm=null; write(()=>LIVE.db.doc("oportunidades/"+id).delete(), "Oportunidade excluída."); });
}
