/* ================= Portfólio de projetos: ficha financeira por rubrica (E/N), nota de viabilidade, carteira, metas e equipe ================= */
const PF_ARQ = [
  {k:"A", t:"Cofinanciado", fonte:"EMBRAPII e editais de inovação industrial", logica:"Custo dividido entre empresa, fomento e executor", neg:"PI, competência, margem moderada", perfil:["Alto","Médio","Médio","Médio","Médio"], fortes:"A2 equipe · B2 ativos"},
  {k:"B", t:"Obrigação legal", fonte:"Lei de Informática, MOVER, ANEEL, ANP, INOVAR PE", logica:"Empresa aplica recurso obrigatório em PD&I", neg:"Infraestrutura e contratos plurianuais", perfil:["Alto","Alto","Alto","Médio","Médio"], fortes:"B2 ativos · A2 equipe"},
  {k:"C", t:"Serviço tecnológico", fonte:"Contrato direto com empresas", logica:"Preço por hora técnica ou por entrega", neg:"Margem alta e recorrência", perfil:["Baixo","Baixo","Médio","Alto","Alto"], fortes:"E2 terceiros · A2 equipe"},
  {k:"D", t:"Subvenção", fonte:"FINEP, FACEPE, CNPq, BNDES", logica:"Recurso não reembolsável, com regras por rubrica", neg:"Equipamentos e equipe; margem baixa", perfil:["Alto","Alto","Médio","Baixo","Baixo"], fortes:"B2 ativos · A2 equipe"},
  {k:"E", t:"Produto", fonte:"Recursos próprios, investidores, licenciamento", logica:"Ativo desenvolvido para gerar receita recorrente", neg:"Royalties e receita recorrente (longo prazo)", perfil:["Médio","Baixo","Alto","Médio","Médio"], fortes:"C2 ferramentas · E2 terceiros"}];
const PF_RUB = [
  {k:"A", t:"Bolsas da equipe", e:["A1","Custo operacional do projeto",18], n:["A2","Custo da equipe própria fixa",25], q:"Quanto da equipe fixa o contrato paga e por quanto tempo?"},
  {k:"B", t:"Equipamentos", e:["B1","Bens e infraestrutura do projeto",18], n:["B2","Ativos que ficam na empresa",20], q:"Com quem fica o bem ao fim do projeto?"},
  {k:"C", t:"Software", e:["C1","Licenças e nuvem do projeto",18], n:["C2","Ferramentas da empresa",15], q:"É custo recorrente ou ativo que permanece?"},
  {k:"D", t:"Custeio da operação", e:["D1","Insumos e viagens do projeto",18], n:["D2","Insumos e viagens de prospecção",10], q:"O contrato cobre o custo indireto além do projeto?"},
  {k:"E", t:"Terceiros", e:["E1","Serviço de terceiro essencial",28], n:["E2","Serviço de terceiro complementar",30], q:"O projeto cobre serviço de terceiro complementar?"}];
const PF_DEC = [
  {min:85, t:"Prioridade máxima", k:"top", d:"Aprovar primeiro e alocar a equipe sênior."},
  {min:70, t:"Aprovar", k:"fav", d:"Seguir com o projeto e acompanhar prazo e itens (N)."},
  {min:55, t:"Ajustar", k:"ate", d:"Renegociar itens (N) antes de assinar, começando por E2 e A2."},
  {min:-1, t:"Não aprovar", k:"cri", d:"O projeto não se paga ou não deixa nada para a empresa."}];
const PF_FONTES = ["Contrato","EMBRAPII","MOVER","MME · Ministério de Minas e Energia","Lei de Informática","ANEEL","ANP","INOVAR PE","FINEP","FACEPE","CNPq","BNDES","Recursos próprios","Investidores"];
const PF_EQ_RUB = ["A1 · Bolsas","A2 · Equipe","Despesa fixa","A confirmar"];
const PF_IND = [
  {k:"receita", t:"Receita contratada", f:"brl"},
  {k:"projetos", t:"Projetos ativos", f:"n"},
  {k:"margem", t:"Margem total média (execução + negócio)", f:"pct", min:true},
  {k:"alav", t:"Alavancagem (R$ externo por R$ próprio)", f:"x"},
  {k:"ocup", t:"Ocupação da equipe técnica em projetos", f:"pct"},
  {k:"conv", t:"Conversão de propostas em contratos", f:"pct"}];
const ui6 = { pfAno: store.get("pfAno", new Date().getFullYear()+1), pfMetaEdit:false };
const pfN = v => +v || 0;
const pfYm = d => d ? (+d.slice(0,4))*12 + (+d.slice(5,7)-1) : null;
const pfMesAno = d => d ? `${M[+d.slice(5,7)-1]}/${d.slice(2,4)}` : "";
const pfVig = (i,f) => i||f ? `${i?pfMesAno(i):"?"} – ${f?pfMesAno(f):"?"}` : "A definir";

/* nota = 50% Execução + 50% Negócio; atende = peso cheio, parcial = metade, não atende = 0; prazo sem aditivo = −20 em E */
function pfCalc(f, valor){
  f = f || {}; const rub = f.rub || {}, cr = f.crit || {};
  const R = PF_RUB.map(r=>{ const x=rub[r.k]||{}; const e=pfN(x.e), m=pfN(x.m), n=pfN(x.n); return {k:r.k, t:r.t, e, m, n, tot:e+m+n}; });
  const exec=sum(R.map(r=>r.e)), mexec=sum(R.map(r=>r.m)), neg=sum(R.map(r=>r.n)), tot=exec+mexec+neg;
  const sc = code => cr[code]==null || cr[code]==="" ? null : +cr[code];
  const avaliado = PF_RUB.some(r=>sc(r.e[0])!=null || sc(r.n[0])!=null);
  let E=0, N=0; PF_RUB.forEach(r=>{ E += r.e[2]*(sc(r.e[0])||0)/2; N += r.n[2]*(sc(r.n[0])||0)/2; });
  if (f.prazo) E -= 20; E = Math.max(0, E);
  const nota = Math.round(0.5*E + 0.5*N);
  let di = PF_DEC.findIndex(d=>nota>=d.min); const motivos = [];
  if (E < 60 && di < 3){ di = 3; motivos.push("Execução abaixo de 60: um projeto que não se executa não entrega resultado."); }
  if (N < 50 && di < 2){ di = 2; motivos.push("Negócio abaixo de 50: pouco fica para a empresa, no máximo Ajustar."); }
  if (sc("E2") !== 2 && di < 1){ di = 1; motivos.push("E2 não atendido por completo: sem prioridade máxima."); }
  const base = valor || tot;
  return {R, exec, mexec, neg, tot, margem:mexec+neg, pct: base ? (mexec+neg)/base : null, E:Math.round(E), N:Math.round(N), nota, dec:PF_DEC[di], motivos, avaliado,
    temFin: tot>0, difValor: valor && tot ? valor-tot : 0};
}
/* Receita líquida = soma das margens (margem na execução + negócio). É o único valor do contrato que segue para o resto da empresa.
   Cada margem é dinheiro (a empresa fatura) ou benefício (bolsa, bem, licença: não é dinheiro e tem uma despesa ligada).
   Padrão: Terceiros e contrato direto (C) = dinheiro; demais rubricas = benefício. ficha.nat[k] muda; ficha.recLiq corrige a parte em dinheiro.
   Despesa do benefício: bolsas = time alocado (eqBolsa); demais = ficha.despB[k], ou o próprio valor do benefício quando vazio. */
const pfNatPad = (f, k) => k==="E" || f.arq==="C" ? "din" : "ben";
const pfNat = (f, k) => (f.nat||{})[k] || pfNatPad(f, k);
function pfLiquida(f, valor, serv){
  f=f||{}; const c=pfCalc(f,valor), dir=f.arq==="C" || (serv && !f.arq && !c.temFin), mg=r=>r.m+r.n;
  const benL = c.R.filter(r=>pfNat(f,r.k)==="ben" && mg(r)>0).map(r=>{ const d=(f.despB||{})[r.k]; return {k:r.k, t:r.t, v:mg(r), desp:r.k==="A" ? null : d!=null&&d!=="" ? +d : mg(r)}; });
  const ben=sum(benL.map(b=>b.v)), lim=v=>Math.max(0,Math.min(valor||0,v)), q=(din,via,x={})=>({v:din+ben, din, ben, benL, via, ...x});
  if (f.recLiq!=null && f.recLiq!=="") return q(lim(+f.recLiq), "dinheiro informado na viabilidade");
  if (dir) return q(lim((valor||0)-c.exec-ben), "contrato direto");
  if (!c.temFin) return q(0, "detalhar na viabilidade", {pend:true});
  return q(lim(sum(c.R.filter(r=>pfNat(f,r.k)==="din").map(mg))), "soma das margens");
}
/* Benefício na meta: receita e despesa entram juntas (incluir) ou saem juntas (expurgar). benModo do contrato vale mais que o padrão da empresa */
const benExp = d => d && d.benModo ? d.benModo==="exp" : eqExpurga();
const benDocs = () => [...(LIVE.projetos||[]).map(d=>({col:"projetos",d})), ...(LIVE.servicos||[]).map(d=>({col:"servicos",d}))];
function benEstado(){
  const xs=pfItens(true).filter(x=>x.tipo==="ativo" && !["proposta","cancelado"].includes(x.d.status) && pfLiquida(x.f,x.valor,x.serv).ben>0).map(x=>benExp(x.d));
  return !xs.length ? (eqExpurga()?"exp":"inc") : xs.every(Boolean) ? "exp" : xs.some(Boolean) ? "misto" : "inc";
}
function benBtns(){
  const e=benEstado(), T={inc:"Incluídos",exp:"Fora da meta",misto:"Definido por projeto"};
  if (readOnly()||!LIVE.db) return `<span class="pill p-fav">Benefícios: ${T[e].toLowerCase()}</span>`;
  return `<span style="font-size:13px">Benefícios de todos os contratos:</span> <button class="btn sm ${e==="inc"?"pri":""}" data-benall="inc" aria-pressed="${e==="inc"}">Incluir receita e despesa</button> <button class="btn sm ${e==="exp"?"pri":""}" data-benall="exp" aria-pressed="${e==="exp"}">Deixar fora receita e despesa</button>${e==="misto"?` <span class="dim" style="font-size:12px">hoje: definido por projeto</span>`:""}`;
}
function benSel(col, d){
  const x=benExp(d); if (readOnly()||!LIVE.db) return x?"Fora da meta":"Incluído";
  return `<select class="inl" data-benm="${col}|${d.id}" aria-label="Benefício na meta"><option value="inc" ${x?"":"selected"}>Incluir</option><option value="exp" ${x?"selected":""}>Deixar fora</option></select>`;
}
function bindBen(){
  document.querySelectorAll("#main [data-benall]").forEach(b=>b.onclick=()=>{ const m=b.dataset.benall; document.querySelectorAll("#main [data-benall]").forEach(x=>x.disabled=true);
    write(async()=>{ const quem={atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
      await LIVE.db.doc("portfolio/estrategia").set({...(LIVE.pfDoc||{}), expurgarProjetos:m==="exp", ...quem});
      for (const {col,d} of benDocs()) if (d.benModo) await LIVE.db.doc(col+"/"+d.id).update({benModo:null, ...quem});
      rerenderKeep(); }, m==="exp" ? "Benefícios fora da meta: receita e despesa não são contadas." : "Benefícios incluídos: receita e despesa na meta."); });
  document.querySelectorAll("#main [data-benm]").forEach(s=>s.onchange=()=>{ const [col,id]=s.dataset.benm.split("|"), v=s.value; s.disabled=true; s.blur();
    write(async()=>{ await LIVE.db.doc(col+"/"+id).update({benModo:v, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}); rerenderKeep(); }, v==="exp" ? "Benefício fora da meta neste contrato." : "Benefício incluído neste contrato."); });
}
const pfPill = c => c.avaliado ? `<span class="pill p-${c.dec.k==="top"?"fav":c.dec.k}" title="E ${c.E} · N ${c.N}">${c.dec.k==="top"?"★ ":""}${c.nota} · ${c.dec.t}</span>` : `<span class="pill" style="opacity:.7">sem análise</span>`;

/* itens da carteira: projetos ativos + oportunidades abertas do funil */
function pfItens(todos){
  const P = (LIVE.projetos||[]).filter(p=>todos||PRJ_ATIVO(p.status)).map(p=>({tipo:"ativo", col:"projetos", d:p, id:p.id, nome:p.nome, cliente:p.cliente, valor:pfN(p.valor), prob:1, ini:p.inicio||(p.ficha||{}).inicio, fim:p.fim||(p.ficha||{}).fim, f:p.ficha||{}}));
  const S = (LIVE.servicos||[]).filter(s=>todos||SRV_ATIVO(s.status)).map(s=>({tipo:"ativo", serv:true, col:"servicos", d:s, id:s.id, nome:s.servico||s.cliente, cliente:s.servico?s.cliente:"", valor:srvTotal(s), prob:1, ini:s.inicio, fim:s.fim, cont:SRV_ATIVO(s.status)&&(!s.fim||!!s.renovaAuto), f:s.ficha||{}}));
  const O = (LIVE.oport||[]).filter(o=>VD_ABERTAS.includes(o.etapa)).map(o=>{ const c=vdCalc(o); return {tipo:"neg", serv:c.rec, col:"oportunidades", d:o, id:o.id, nome:o.titulo, cliente:o.cliente, valor:c.total, prob:c.prob, etapa:o.etapa, ini:(o.ficha||{}).inicio, fim:(o.ficha||{}).fim, f:o.ficha||{}}; });
  return [...P, ...S, ...O].map(x=>({...x, c:pfCalc(x.f, x.valor)}));
}
/* receita do ano por mês: linear pela vigência (serviço contínuo: mensalidade), ou o valor anual do plano plurianual quando informado */
function pfReceitaAno(it, ano){
  const a=pfYm(it.ini), b=it.cont?null:pfYm(it.fim), pl=((it.d||{}).plano||{})[ano];
  const temVig = it.cont ? true : !(a==null || b==null || b<a);
  if (!temVig && pl==null) return null;
  const ativo = i => { const k=ano*12+i; return temVig && (a==null||k>=a) && (b==null||k<=b); };
  if (pl!=null){ const n=zeros().filter((_,i)=>ativo(i)).length; return zeros().map((_,i)=> n ? (ativo(i)?pl/n:0) : pl/12); }
  const mensal = it.cont ? pfN(it.d.valorMensal) : it.valor/(b-a+1);
  return zeros().map((_,i)=>ativo(i)?mensal:0);
}
/* meses de sobreposição entre dois períodos */
function pfOverlap(i1,f1,i2,f2){ const a=Math.max(pfYm(i1)??-1e9, pfYm(i2)??-1e9), b=Math.min(pfYm(f1)??1e9, pfYm(f2)??1e9); return b>=a && a>-1e9 && b<1e9 ? b-a+1 : 0; }
const pfEqMensalAno = (e, ano) => Array.from({length:12},(_,i)=>{ const k=ano*12+i, a=pfYm(e.inicio), b=pfYm(e.fim); return (a==null||k>=a) && (b==null||k<=b) ? pfN(e.mensal) : 0; });

V.portfolio = () => {
  const ro = readOnly()||!LIVE.db;
  const head_ = head("Portfólio de projetos", "Carteira contratada e em negociação: prazo, valor, margem, decisão de viabilidade e receita ano a ano.",
    `<div class="ctl"><label for="pfAno">Ano</label><select id="pfAno">${[0,1,2,3].map(k=>new Date().getFullYear()+k-1).map(a=>`<option ${a===ui6.pfAno?"selected":""}>${a}</option>`).join("")}</select></div>`);
  if (LIVE.projetos==null || LIVE.oport==null) return head_ + `${liveBanner()}<div class="empty">Carregando carteira…</div>`;
  const ano = ui6.pfAno, I = pfItens(), at = I.filter(x=>x.tipo==="ativo"), ng = I.filter(x=>x.tipo==="neg");
  const vAt = sum(at.map(x=>x.valor)), vNg = sum(ng.map(x=>x.valor));
  const mAt = sum(at.map(x=>x.c.margem)), mNg = sum(ng.map(x=>x.c.margem));
  const wNota = arr => { const xs=arr.filter(x=>x.c.avaliado), v=sum(xs.map(x=>x.valor)); return xs.length ? (v ? sum(xs.map(x=>x.c.nota*x.valor))/v : sum(xs.map(x=>x.c.nota))/xs.length) : null; };
  const wPct = arr => { const xs=arr.filter(x=>x.c.temFin), v=sum(xs.map(x=>x.valor)); return v ? sum(xs.map(x=>x.c.margem))/v : null; };
  const kpi = (lab,val,sub) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const semFicha = I.filter(x=>!x.c.avaliado).length;
  const b2 = sum(at.map(x=>(x.c.R.find(r=>r.k==="B")||{}).n||0));
  // carteira com a vigência em Gantt
  const ex = gtEixo(I.flatMap(x=>[x.ini,x.fim])), fimEixo = I.map(x=>x.fim).filter(Boolean).sort().pop();
  const row = x => { const c=x.c, nome=`<b>${esc(x.nome||"")}</b>`;
    return `<tr><td>${x.tipo==="ativo"?`<button class="linkbtn" data-abre2="${x.col}|${x.id}">${nome}</button>`:nome}<div class="dim" style="font-size:12px">${esc(x.cliente||"")}${x.tipo==="neg"?`${x.cliente?" · ":""}${esc(vdEtapa(x.etapa).t)} (${pc(x.prob,0)})`:""}</div></td>
      <td class="gtd">${ex?gtBarra(ex,x.ini,x.cont?(x.fim>fimEixo?x.fim:fimEixo):x.fim,{cls:x.tipo==="neg"?"neg":"cheia",titulo:x.nome}):`<span class="dim">A definir</span>`}<div class="dim" style="font-size:11px">${pfVig(x.ini,x.fim)}</div></td>
      <td>${brlK(x.valor)}</td><td class="${c.mexec<0?"neg":""}">${c.temFin?brlK(c.mexec):"—"}</td><td>${c.temFin?brlK(c.neg):"—"}</td><td class="${c.margem<0?"neg":""}"><b>${c.temFin?brlK(c.margem):"—"}</b></td><td>${pfPill(c)}</td>
      <td>${ro?"":`<button class="linkbtn" data-pfv="${x.col}|${x.id}">viabilidade</button>`}</td></tr>`; };
  const subt = (lab, arr) => { const me=sum(arr.map(x=>x.c.mexec)), n=sum(arr.map(x=>x.c.neg));
    return `<tr class="tot"><td>${lab} · ${arr.length}</td><td></td><td>${brlK(sum(arr.map(x=>x.valor)))}</td><td class="${me<0?"neg":""}">${brlK(me)}</td><td>${brlK(n)}</td><td>${brlK(me+n)}</td><td></td><td></td></tr>`; };
  const ord = arr => arr.slice().sort((a,b)=>String(a.ini||"9").localeCompare(String(b.ini||"9"))||(b.valor-a.valor));
  const bloco = (t, arr, vazio) => arr.length||vazio ? `<tr><td colspan="8" class="dim"><b>${t}</b></td></tr>${ord(arr).map(row).join("")||`<tr><td colspan="8" class="dim">${vazio}</td></tr>`}${arr.length?subt("Subtotal",arr):""}` : "";
  const tabela = I.length ? `<div class="tw"><table class="gtt"><thead><tr><th>Projeto / cliente</th><th class="gtd">${ex?gtCab(ex):"Vigência"}</th><th>Valor total</th><th>Margem de execução</th><th>Margem do negócio</th><th>Margem total</th><th>Nota · decisão</th><th></th></tr></thead><tbody>
      ${bloco("Projetos em execução", at.filter(x=>!x.serv), "Nenhum projeto ativo.")}${bloco("Serviços contratados", at.filter(x=>x.serv))}${bloco("Em negociação", ng, "Nenhuma oportunidade aberta no funil.")}
    </tbody></table></div><p class="src">Barra cheia: contratado · tracejada: em negociação · linha vertical: hoje.</p>` : `<div class="empty">Nenhum projeto ativo nem oportunidade aberta. Cadastre em Projetos e no Funil de vendas.</div>`;
  // por arquitetura
  const porArq = [...PF_ARQ.map(a=>a.k), ""].map(k=>{ const xs=I.filter(x=>(x.f.arq||"")===k); return {k, a:PF_ARQ.find(a=>a.k===k), xs, v:sum(xs.map(x=>x.valor)), m:sum(xs.map(x=>x.c.margem)), nt:wNota(xs)}; }).filter(x=>x.xs.length);
  // receita do ano: projetos e serviços, contratado e em negociação (× probabilidade)
  const linhasRec = I.map(x=>({x, r:pfReceitaAno(x, ano)}));
  const semVig = linhasRec.filter(l=>!l.r).map(l=>l.x);
  const recM = f => zeros().map((_,i)=>sum(linhasRec.filter(l=>l.r&&f(l.x)).map(l=>l.r[i]*l.x.prob)));
  const rPA=recM(x=>x.tipo==="ativo"&&!x.serv), rSA=recM(x=>x.tipo==="ativo"&&x.serv), rPN=recM(x=>x.tipo==="neg"&&!x.serv), rSN=recM(x=>x.tipo==="neg"&&x.serv);
  const recT = zeros().map((_,i)=>rPA[i]+rSA[i]+rPN[i]+rSN[i]), tMax=Math.max(1,...recT), totAno=sum(recT);
  const segs=[[rPA,"var(--accent)",1,"Projetos contratados"],[rPN,"var(--accent)",.35,"Projetos em negociação × probabilidade"],[rSA,"var(--c2)",1,"Serviços contratados"],[rSN,"var(--c2)",.35,"Serviços em negociação × probabilidade"]].filter(s=>sum(s[0]));
  const barras = `<div class="tw"><div style="min-width:760px"><div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;align-items:end;height:180px;margin-top:8px">${recT.map((_,i)=>`<div style="display:flex;flex-direction:column-reverse;height:100%" class="pilha" ${tip(MF[i],segs.map(s=>[`color-mix(in srgb, ${s[1]} ${s[2]*100}%, var(--surface))`,s[3],brl(s[0][i])]))}>${segs.map(([v,c,o])=>`${v[i]?`<div style="height:${100*v[i]/tMax}%;background:${c};opacity:${o}"></div>`:""}`).join("")}</div>`).join("")}</div>
    <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;font-size:11px;text-align:center" class="dim">${M.map((m,i)=>`<div>${m}<br>${brlK(recT[i])}</div>`).join("")}</div></div></div>
    <div class="legend">${segs.map(([,c,o,t])=>`<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c};opacity:${o}"></i> ${t}</span>`).join("")}</div>`;
  // plano plurianual
  const yy = d => d ? +d.slice(0,4) : null, anoHoje=new Date().getFullYear();
  const ys = I.flatMap(x=>[yy(x.ini),yy(x.fim),...Object.keys((x.d.plano||{})).map(Number)]).filter(Boolean);
  const y0=Math.min(anoHoje,...ys), y1=Math.min(y0+11, Math.max(anoHoje+2,...ys)), anosP=Array.from({length:y1-y0+1},(_,k)=>y0+k);
  const ed=ui6.pfPlanoEdit&&!ro, valA=(x,y)=>sum(pfReceitaAno(x,y)||[0]);
  const linP = x => { const pl=x.d.plano||{}, tem=Object.keys(pl).length, dif=x.valor-sum(anosP.map(y=>valA(x,y)));
    return `<tr><td>${esc(x.nome||"")}${x.tipo==="neg"?` <span class="chip" title="Em negociação: entra no subtotal pela probabilidade">negociação ${pc(x.prob,0)}</span>`:""}</td><td>${brlK(x.valor)}</td>${anosP.map(y=>{ const v=valA(x,y); return ed?`<td><input class="inl num" data-pl="${x.col}|${x.id}|${y}" value="${pl[y]!=null?nf2.format(pl[y]):""}" placeholder="${nf0.format(v)}" inputmode="decimal" style="width:104px" aria-label="${esc(x.nome||"")} em ${y}"></td>`:`<td ${pl[y]!=null?`title="Valor informado à mão"`:""}>${v?brlK(v):"—"}${pl[y]!=null?` <span class="dim">✎</span>`:""}</td>`; }).join("")}<td class="${tem&&!x.cont&&Math.abs(dif)>1?"neg":"dim"}">${x.cont?"contínuo":!tem||Math.abs(dif)<=1?"—":`${dif>0?"faltam":"sobram"} ${brlK(Math.abs(dif))}`}</td></tr>`; };
  const totP = (t,xs) => `<tr class="tot"><td>${t}</td><td>${brlK(sum(xs.map(x=>x.valor*x.prob)))}</td>${anosP.map(y=>`<td>${brlK(sum(xs.map(x=>valA(x,y)*x.prob)))}</td>`).join("")}<td></td></tr>`;
  const Ip=ord(I.filter(x=>!x.serv)), Is=ord(I.filter(x=>x.serv)), metaR=((LIVE.pfDoc||{}).metas||{}).receita||{};
  const plurianual = I.length ? `<div class="tw"><table><thead><tr><th>Projeto / serviço</th><th>Valor</th>${anosP.map(y=>`<th>${y}</th>`).join("")}<th>A distribuir</th></tr></thead><tbody>
      ${Ip.map(linP).join("")}${totP("Subtotal projetos",Ip)}${Is.map(linP).join("")}${totP("Subtotal serviços",Is)}${totP("Total",I)}
      ${anosP.some(y=>metaR[y])?`<tr><td class="dim">Meta de receita</td><td></td>${anosP.map(y=>`<td class="dim">${metaR[y]?brlK(+metaR[y]):"—"}</td>`).join("")}<td></td></tr>`:""}</tbody></table></div>
    ${ro?"":`<div class="actions">${ed?`<button class="btn sm pri" id="pfPlSave">Salvar plano</button><button class="btn sm" id="pfPlCanc">Cancelar</button><span class="dim" style="font-size:12px">Deixe vazio para usar o valor calculado pela vigência.</span>`:`<button class="btn sm" id="pfPlEd">Editar valores por ano</button>`}</div>`}
    <p class="src">Sem valor digitado, a receita é distribuída por igual nos meses da vigência. Negociações entram nos subtotais e no total pela probabilidade.</p>` : `<div class="empty">Sem projetos nem serviços.</div>`;
  // metas
  const doc = LIVE.pfDoc || {}, metas = doc.metas || {}, anos = doc.anos || [2027,2028,2029];
  const enc = (LIVE.oport||[]).filter(o=>["ganho","perdido"].includes(o.etapa) && (o.encerradoEm||0) >= Date.now()-365*864e5);
  const atual = {receita:vAt, projetos:at.filter(x=>!x.serv).length, margem: wPct(at)!=null ? wPct(at)*100 : null, conv: enc.length ? 100*enc.filter(o=>o.etapa==="ganho").length/enc.length : null};
  const fmtI = (ind, v) => v==null||v==="" ? "—" : ind.f==="brl" ? brlK(+v) : ind.f==="pct" ? `${ind.min?"≥ ":""}${nf0.format(+v)}%` : ind.f==="x" ? nf2.format(+v).replace(/0$/,"") : nf0.format(+v);
  const metaAno = metas.receita ? pfN(metas.receita[String(ano)]) : 0;
  const gap = metaAno ? metaAno - vAt - vNg : null;
  const metasTab = `<div class="tw"><table><thead><tr><th>Indicador</th><th>Base informada</th><th>Atual (sistema)</th>${anos.map(a=>`<th>${a}</th>`).join("")}</tr></thead><tbody>${PF_IND.map(ind=>{ const m=metas[ind.k]||{};
      return `<tr><td>${ind.t}</td><td>${ui6.pfMetaEdit?`<input class="inl num" data-mt="${ind.k}|base" value="${esc(m.base??"")}" style="width:100px">`:fmtI({...ind,min:false}, m.base)}</td><td>${atual[ind.k]!=null?fmtI({...ind,min:false}, atual[ind.k]):`<span class="dim">—</span>`}</td>
        ${anos.map(a=>`<td>${ui6.pfMetaEdit?`<input class="inl num" data-mt="${ind.k}|${a}" value="${esc(m[a]??"")}" style="width:100px">`:fmtI(ind, m[a])}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>
    ${ro?"":`<div class="actions">${ui6.pfMetaEdit?`<button class="btn sm pri" id="pfMetaSave">Salvar metas</button><button class="btn sm" id="pfMetaCanc">Cancelar</button><span class="dim" style="font-size:12px">Receita em R$; percentuais em %.</span>`:`<button class="btn sm" id="pfMetaEd">Editar metas</button>`}</div>`}`;
  // plano de ação da carteira
  const acoes = doc.acoes || [];
  const AST = {aberta:["Aberta","ate"], andamento:["Em andamento","ate"], resolvida:["Concluída","fav"]};
  const acoesTab = acoes.length ? `<div class="tw"><table><thead><tr><th style="text-align:left">Ação</th><th style="text-align:left">Fonte</th><th style="text-align:left">Estratégia de entrada</th><th style="text-align:left">Responsável</th><th>Prazo</th><th style="text-align:left">Status</th><th></th></tr></thead><tbody>${acoes.map((a,i)=>`<tr>
      <td style="text-align:left"><b>${esc(a.acao)}</b></td><td style="text-align:left">${esc(a.fonte||"")}</td><td style="text-align:left;font-size:13px" class="wrap">${esc(a.estrategia||"")}</td><td style="text-align:left">${esc(a.resp||"—")}</td>
      <td class="${a.prazo&&a.prazo<vdHoje()&&a.status!=="resolvida"?"neg":""}">${a.prazo?new Date(a.prazo+"T12:00").toLocaleDateString("pt-BR"):"—"}</td>
      <td style="text-align:left">${ro?`<span class="pill p-${(AST[a.status]||AST.aberta)[1]}">${(AST[a.status]||AST.aberta)[0]}</span>`:`<select class="inl" data-pfas="${i}">${Object.entries(AST).map(([k,[t]])=>`<option value="${k}" ${k===(a.status||"aberta")?"selected":""}>${t}</option>`).join("")}</select>`}</td>
      <td>${ro?"":`<button class="linkbtn" data-pfae="${i}">editar</button> <button class="linkbtn danger" data-pfad="${i}">excluir</button>`}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">Nenhuma ação registrada para ampliar a carteira.</div>`;
  // equipe
  const EQ = LIVE.equipe || [];
  const prjNome = nomeAlvo;
  const tri = e => { const m=pfEqMensalAno(e, ano); return [0,1,2,3].map(q=>sum(m.slice(q*3,q*3+3))); };
  const alvo1 = e => (eqPeriodos(e)[0]||{}).alvo || "estrutura";
  const eqOrd = EQ.slice().sort((a,b)=>(alvo1(a)==="estrutura"?0:1)-(alvo1(b)==="estrutura"?0:1) || prjNome(alvo1(a)).localeCompare(prjNome(alvo1(b))) || String(a.pessoa).localeCompare(String(b.pessoa)));
  const alocTxt = e => { const ps=eqPeriodos(e); if (!ps.length) return "Estrutura";
    const tudo = ps.length===1 && !(ps[0].inicio && ps[0].inicio!==e.inicio) && !(ps[0].fim && ps[0].fim!==e.fim);
    return ps.map(p=>`${esc(prjNome(p.alvo))} <span class="dim">${pfVig(p.inicio||e.inicio,p.fim||e.fim)}</span>`).join("<br>") + (tudo?"":`<br><span class="dim">Estrutura no restante</span>`); };
  const eqR = eqResumoAno(ano);
  const eqTri = [0,1,2,3].map(q=>sum(EQ.map(e=>tri(e)[q])));
  const eqTab = EQ.length ? `<div class="tw"><table><thead><tr><th style="text-align:left">Pessoa</th><th style="text-align:left">Função</th><th style="text-align:left">Alocação</th><th style="text-align:left">Rubrica</th><th style="text-align:left">Planejamento</th><th>R$/mês</th><th>Período</th>${[1,2,3,4].map(q=>`<th>${q}T${String(ano).slice(2)}</th>`).join("")}<th>Total ${ano}</th><th></th></tr></thead><tbody>
      ${eqOrd.map(e=>{ const t=tri(e); return `<tr><td style="text-align:left"><b>${esc(e.pessoa)}</b></td><td style="text-align:left">${esc(e.funcao||"")}</td><td style="text-align:left;font-size:12px">${alocTxt(e)}</td><td style="text-align:left">${esc(e.rubrica||"")}</td><td style="text-align:left;font-size:12px">${esc((CONTA[eqContaPadrao(e)]||{}).n||"sem conta")}${(()=>{ const n=eqMeses(e,ano).filter(m=>m&&m.prj).length; return n?`<div class="dim">${n} ${n===1?"mês":"meses"} em projeto</div>`:""; })()}</td>
        <td>${brl(pfN(e.mensal))}${e.estimado?`<span class="dim" title="custo estimado, a ajustar">*</span>`:""}</td><td>${pfVig(e.inicio,e.fim).replace("? – ?","contínuo")}</td>${t.map(v=>`<td>${v?brlK(v):"—"}</td>`).join("")}<td><b>${brlK(sum(t))}</b></td>
        <td>${ro?"":`<button class="linkbtn" data-pfee="${e.id}">editar</button> <button class="linkbtn danger" data-pfed="${e.id}">excluir</button>`}</td></tr>`; }).join("")}
      <tr class="tot"><td colspan="5" style="text-align:left">Custo do time · ${EQ.length} pessoa${EQ.length===1?"":"s"}</td><td>${brlK(sum(EQ.filter(e=>pfEqMensalAno(e,ano).some(Boolean)).map(e=>pfN(e.mensal))))}<span class="dim">/mês</span></td><td></td>${eqTri.map(v=>`<td>${brlK(v)}</td>`).join("")}<td>${brlK(sum(eqTri))}</td><td></td></tr>
    </tbody></table></div>
    <div class="actions" style="align-items:center">${benBtns()}</div>
    <p style="font-size:13px;margin:6px 0 0">No <a href="#orcamento">Planejamento de ${ano}</a>: custo integral ${brlK(eqR.it)} · pago por bolsas ${brlK(eqR.ct)} · fora da meta ${brlK(eqR.st)} · <b>lançado ${brlK(eqR.lancado)}</b></p>
    <p class="src">* custo estimado, a ajustar. Valores por trimestre do ano selecionado, pelo período total de cada pessoa. Todo o time entra na meta pela conta indicada; ao deixar fora o benefício de um projeto, saem juntas a receita da bolsa e a parte do time que ela paga.</p>` : `<div class="empty">Nenhuma pessoa alocada. Use “Adicionar pessoa” para montar o time por projeto.</div>`;
  return head_ + `${liveBanner()}
  <section class="grid g4">
    ${kpi("Carteira ativa", brlK(vAt), `${at.filter(x=>!x.serv).length} projeto(s) · ${at.filter(x=>x.serv).length} serviço(s)`)}
    ${kpi("Em negociação", brlK(vNg), `${ng.length} proposta${ng.length===1?"":"s"} no funil · ponderado ${brlK(sum(ng.map(x=>x.valor*x.prob)))}`)}
    ${kpi("Carteira total", brlK(vAt+vNg), `${I.length} contratos e propostas${semFicha?` · ${semFicha} sem análise de viabilidade`:""}`)}
    ${kpi("Margem identificada", brlK(mAt+mNg), `ativos ${brlK(mAt)} · negociação ${brlK(mNg)}${b2?` · ativos incorporados (B2) ${brlK(b2)}`:" · nenhum ativo incorporado (B2)"}`)}
  </section>
  <div id="pfFormBox"></div>
  <section class="panel"><h2>Carteira <small>clique num projeto para abrir</small></h2>
    <div class="actions"><span id="liveStatus" class="status" role="status"></span></div>${tabela}</section>
  <section class="panel"><h2>Por arquitetura de financiamento <small>valor da carteira: cor cheia contratado, cor clara em negociação</small></h2>
      ${porArq.length?`<div>${porArq.sort((a,b)=>b.v-a.v).map(p=>{ const mx=Math.max(1,...porArq.map(q=>q.v)), va=sum(p.xs.filter(x=>x.tipo==="ativo").map(x=>x.valor)), vn=p.v-va;
        return `<div class="arqrow"><div><b>${p.a?esc(p.a.t):"A definir"}</b><div class="dim" style="font-size:12px">${p.xs.length} contrato${p.xs.length===1?"":"s"} · ${pc(p.v/Math.max(1,vAt+vNg),0)} da carteira</div></div>
          <div class="arqbar" title="Contratado ${brl(va)} · em negociação ${brl(vn)}">${va?`<i style="width:${(100*va/mx).toFixed(1)}%;background:var(--accent)"></i>`:""}${vn?`<i style="width:${(100*vn/mx).toFixed(1)}%;background:var(--accent);opacity:.35"></i>`:""}</div>
          <div class="r"><b>${brlK(p.v)}</b><div class="dim" style="font-size:12px">margem ${brlK(p.m)}${p.nt!=null?` · nota ${nf0.format(p.nt)}`:""}</div></div></div>`; }).join("")}</div>`:`<div class="empty">Sem projetos.</div>`}
      <details style="margin-top:10px"><summary class="dim" style="cursor:pointer">Referência: as cinco arquiteturas e o perfil por rubrica</summary><div class="tw"><table><thead><tr><th style="text-align:left">Arquitetura</th><th style="text-align:left">Fonte</th><th>Bolsas</th><th>Equip.</th><th>Software</th><th>Custeio</th><th>Terceiros</th><th style="text-align:left">Itens tipo 2 mais fortes</th></tr></thead><tbody>${PF_ARQ.map(a=>`<tr><td style="text-align:left"><b>${a.k} · ${esc(a.t)}</b><div class="dim" style="font-size:11px">${esc(a.logica)} · ${esc(a.neg)}</div></td><td style="text-align:left;font-size:12px">${esc(a.fonte)}</td>${a.perfil.map(p=>`<td style="font-size:12px">${p}</td>`).join("")}<td style="text-align:left;font-size:12px">${esc(a.fortes)}</td></tr>`).join("")}</tbody></table></div>
      <p class="src">Decisão: abaixo de 55 não aprovar · 55 a 69 ajustar · 70 a 84 aprovar · 85 ou mais prioridade máxima. Premissas: E &lt; 60 não aprova; N &lt; 50 no máximo ajustar; sem E2 completo não há prioridade máxima.</p></details></section>
  <section class="panel"><h2>Receita da carteira em ${ano}</h2>
    <div class="grid g3" style="margin-bottom:6px">
      ${kpi(`Receita total ${ano}`, brlK(totAno), `contratada ${brlK(sum(rPA)+sum(rSA))} + negociação ponderada ${brlK(sum(rPN)+sum(rSN))}`)}
      ${kpi("Subtotal projetos", brlK(sum(rPA)+sum(rPN)), `contratada ${brlK(sum(rPA))} · negociação ${brlK(sum(rPN))}`)}
      ${kpi("Subtotal serviços", brlK(sum(rSA)+sum(rSN)), `contratada ${brlK(sum(rSA))} · negociação ${brlK(sum(rSN))}`)}
    </div>${barras}
    ${semVig.length?`<p class="src">Sem vigência definida (fora do gráfico): ${semVig.map(x=>esc(x.nome)).join(", ")}. Informe início e fim em “viabilidade”.</p>`:""}</section>
  <section class="panel"><h2>Plano plurianual de receita <small>quanto cada projeto e serviço rende por ano</small></h2>${plurianual}</section>
  <section class="panel"><h2>Metas ${anos[0]}–${anos[anos.length-1]} <small>${gap!=null?`meta de receita ${ano}: ${brlK(metaAno)}`:"defina as metas da carteira"}</small></h2>
    ${gap!=null?`<div class="grid g3" style="margin-bottom:10px">${kpi(`Gap de ${ano}`, gap>0?brlK(gap):"meta coberta", gap>0?`a captar além da carteira ativa e das propostas (valor cheio)`:`carteira ativa + negociação ≥ meta`)}${kpi("Equivale a", vAt&&gap>0?`${nf2.format(gap/vAt).replace(/0$/,"")}×`:"—", "a carteira ativa de hoje")}${kpi("Para zerar o gap", gap>0?`${brlK(gap/12)}/mês`:"—", "de contratos novos ao longo do ano")}</div>`:""}
    ${metasTab}</section>
  <section class="panel"><h2>Plano de ação para ampliar a carteira <small>${acoes.filter(a=>a.status!=="resolvida").length} em aberto</small></h2>
    <div id="pfAcaoBox"></div>${acoesTab}${ro?"":`<div class="actions"><button class="btn sm" id="pfAcaoNova">Nova ação</button></div>`}</section>
  <section class="panel"><h2>Equipe e custo <small>alocação ao longo de ${ano} · também dá para alocar dentro de cada projeto ou serviço</small></h2>
    <div id="pfEqBox"></div>${eqTab}${ro?"":`<div class="actions"><button class="btn sm" id="pfEqNova">Adicionar pessoa</button></div>`}</section>
  <p class="src">A carteira usa os projetos ativos (Projetos) e as oportunidades abertas (Funil de vendas). A ficha de cada projeto separa o que atende o projeto (execução, tipo 1) do que fica para a empresa (negócio, tipo 2). No DRE entra o que for lançado no realizado.</p>`;
};

/* formulário de viabilidade: estrutura financeira por rubrica + critérios E/N */
function pfForm(col, d, boxId){
  const box=document.getElementById(boxId); if(!box||!d) return;
  const f = JSON.parse(JSON.stringify(d.ficha||{})); f.rub ||= {}; f.crit ||= {};
  const contr = col!=="oportunidades", valor = col==="projetos" ? pfN(d.valor) : col==="servicos" ? srvTotal(d) : vdCalc(d).total;
  const ini0 = contr ? (d.inicio||f.inicio||"") : (f.inicio||""), fim0 = contr ? (d.fim||f.fim||"") : (f.fim||"");
  const money = v => v!=null && v!=="" && +v ? nf2.format(+v) : "";
  const opt = (code,val) => `<select data-cr="${code}" class="inl"><option value="">—</option><option value="2" ${String(val)==="2"?"selected":""}>Atende</option><option value="1" ${String(val)==="1"?"selected":""}>Parcial</option><option value="0" ${String(val)==="0"?"selected":""}>Não atende</option></select>`;
  box.innerHTML = `<form class="panel" id="pfForm" autocomplete="off"><h2>Viabilidade e estrutura financeira <small>${esc(d.nome||d.titulo||d.servico||"")} · valor ${brl(valor)}</small></h2>
    <div class="form">
      <label>Arquitetura<select id="pfArq"><option value="">A definir</option>${PF_ARQ.map(a=>`<option value="${a.k}" ${f.arq===a.k?"selected":""}>${a.k} · ${esc(a.t)}</option>`).join("")}</select></label>
      <label>Fonte do recurso<input id="pfFonte" list="pfFontes" value="${esc(f.fonte||"")}" maxlength="60"><datalist id="pfFontes">${PF_FONTES.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></label>
      <label>Início da vigência<input id="pfIni" type="date" value="${esc(ini0)}"></label>
      <label>Fim da vigência<input id="pfFim" type="date" value="${esc(fim0)}"></label>
    </div>
    <p class="note" id="pfArqHint"></p>
    <h3>Estrutura financeira por rubrica <small class="dim">valores do contrato ou plano de trabalho, em R$</small></h3>
    <div class="tw"><table><thead><tr><th style="text-align:left">Rubrica</th><th>Execução<div class="dim" style="font-size:11px;font-weight:400">consumido</div></th><th>Margem na execução<div class="dim" style="font-size:11px;font-weight:400">sobra do tipo 1</div></th><th>Negócio<div class="dim" style="font-size:11px;font-weight:400">tipo 2 que fica</div></th><th style="white-space:normal">Total da rubrica</th><th style="text-align:left">A margem é<div class="dim" style="font-size:11px;font-weight:400">tipo do ganho</div></th><th>Despesa ligada<div class="dim" style="font-size:11px;font-weight:400">vazio = benefício</div></th></tr></thead><tbody>
      ${PF_RUB.map(r=>{ const x=f.rub[r.k]||{}; return `<tr><td style="text-align:left">${r.k} · ${r.t}</td>${["e","m","n"].map(c=>`<td><input class="inl num" data-rb="${r.k}|${c}" value="${money(x[c])}" inputmode="decimal" style="width:104px"></td>`).join("")}<td data-rt="${r.k}"></td><td style="text-align:left"><select class="inl" data-nt="${r.k}">${[["","Automático"],["din","Dinheiro"],["ben","Benefício"]].map(([k,t])=>`<option value="${k}" ${((f.nat||{})[r.k]||"")===k?"selected":""}>${t}</option>`).join("")}</select></td><td>${r.k==="A"?`<span class="dim" data-dsx="A" style="font-size:12px">time alocado</span>`:`<input class="inl num" data-ds="${r.k}" data-dsx="${r.k}" value="${(f.despB||{})[r.k]!=null?nf2.format(+f.despB[r.k]):""}" inputmode="decimal" style="width:104px" aria-label="Despesa do benefício ${r.t}">`}</td></tr>`; }).join("")}
      <tr class="tot"><td style="text-align:left">Total do projeto</td><td id="pfTe"></td><td id="pfTm"></td><td id="pfTn"></td><td id="pfTt"></td><td></td><td></td></tr></tbody></table></div>
    <div class="form">${contr?`<label>Benefício na meta<select id="pfBen"><option value="">Padrão da empresa (${eqExpurga()?"deixar fora":"incluir"})</option><option value="inc" ${d.benModo==="inc"?"selected":""}>Incluir receita e despesa</option><option value="exp" ${d.benModo==="exp"?"selected":""}>Deixar fora receita e despesa</option></select></label>`:""}<label>Receita em dinheiro, se diferente do cálculo (R$)<input id="pfLiq" inputmode="decimal" value="${f.recLiq!=null&&f.recLiq!==""?nf2.format(+f.recLiq):""}"></label></div>
    <p class="note" id="pfLiqHint"></p>
    <h3>Nota de viabilidade <small class="dim">atende: peso cheio · parcial: metade · não atende: 0 · nota = 50% E + 50% N</small></h3>
    <div class="tw"><table><thead><tr><th style="text-align:left">Rubrica</th><th style="text-align:left">Execução (E) · atende o projeto</th><th>Peso</th><th></th><th style="text-align:left">Negócio (N) · fica para a empresa</th><th>Peso</th><th></th></tr></thead><tbody>
      ${PF_RUB.map(r=>`<tr><td style="text-align:left">${r.k} · ${r.t}<div class="dim" style="font-size:11px">${esc(r.q)}</div></td><td style="text-align:left">${r.e[0]} · ${r.e[1]}</td><td>${r.e[2]}</td><td>${opt(r.e[0],f.crit[r.e[0]])}</td><td style="text-align:left">${r.n[0]} · ${r.n[1]}</td><td>${r.n[2]}</td><td>${opt(r.n[0],f.crit[r.n[0]])}</td></tr>`).join("")}
      <tr><td colspan="4" style="text-align:left"><label style="display:inline-flex;gap:6px;align-items:center;flex-direction:row"><input type="checkbox" id="pfPrazo" ${f.prazo?"checked":""}> Prazo pode mudar sem aditivo (−20 em E)</label></td><td colspan="3" class="dim" style="text-align:left">Pergunta-chave: o que fica quando o projeto acaba?</td></tr>
    </tbody></table></div>
    <div id="pfRes" class="panel" style="background:var(--sunk);margin-top:10px"></div>
    <div class="form"><label class="full">Estratégia / recomendação<input id="pfAcao" maxlength="200" value="${esc(f.acao||"")}" placeholder="Ex.: incluir E2 ou C2 além de pessoal antes de assinar"></label></div>
    <div class="actions"><button class="btn pri" type="submit">Salvar viabilidade</button><button class="btn" type="button" id="pfCanc">Cancelar</button></div></form>`;
  const $ = id => document.getElementById(id);
  const ler = () => { const x = {arq:$("pfArq").value, fonte:$("pfFonte").value.trim(), inicio:$("pfIni").value||null, fim:$("pfFim").value||null, prazo:$("pfPrazo").checked, recLiq:parseBR($("pfLiq").value), acao:$("pfAcao").value.trim(), rub:{}, crit:{}, nat:{}, despB:{}};
    box.querySelectorAll("[data-nt]").forEach(s=>{ if(s.value) x.nat[s.dataset.nt]=s.value; });
    box.querySelectorAll("[data-ds]").forEach(i=>{ const v=parseBR(i.value); if(v!=null) x.despB[i.dataset.ds]=v; });
    box.querySelectorAll("[data-rb]").forEach(i=>{ const [k,c]=i.dataset.rb.split("|"); (x.rub[k] ||= {})[c] = parseBR(i.value)||0; });
    box.querySelectorAll("[data-cr]").forEach(s=>{ if(s.value!=="") x.crit[s.dataset.cr]=+s.value; });
    return x; };
  const upd = () => { const x=ler(), c=pfCalc(x, valor);
    c.R.forEach(r=>{ const td=box.querySelector(`[data-rt="${r.k}"]`); if(td) td.textContent=brl(r.tot); });
    $("pfTe").textContent=brl(c.exec); $("pfTm").textContent=brl(c.mexec); $("pfTn").textContent=brl(c.neg); $("pfTt").textContent=brl(c.tot);
    const a=PF_ARQ.find(z=>z.k===x.arq); $("pfArqHint").textContent = a ? `${a.k} · ${a.t}: ${a.logica}. Negócio principal: ${a.neg}. Perfil por rubrica (bolsas, equipamentos, software, custeio, terceiros): ${a.perfil.join(", ")}. Itens tipo 2 mais fortes: ${a.fortes}.` : "";
    const sv=col==="servicos"||(col==="oportunidades"&&vdCalc(d).rec), l0=pfLiquida({...x,recLiq:null}, valor, sv), lq=pfLiquida(x, valor, sv); $("pfLiq").placeholder=nf2.format(l0.din);
    box.querySelectorAll("[data-nt]").forEach(s=>{ s.options[0].textContent=`Auto: ${pfNatPad(x,s.dataset.nt)==="din"?"dinheiro":"benefício"}`; const e=box.querySelector(`[data-dsx="${s.dataset.nt}"]`); if(e) e.style.visibility=pfNat(x,s.dataset.nt)==="ben"?"":"hidden"; });
    $("pfLiqHint").innerHTML=`<b>Receita líquida: ${brl(lq.v)}</b> = ${brl(lq.din)} em dinheiro + ${brl(lq.ben)} em benefício (${lq.via}). É só ela que segue para o Planejamento, a meta do DRE e a Receita geral quando o contrato é fechado. O benefício entra com a despesa ligada a ele, ou os dois ficam fora da meta.`;
    $("pfRes").innerHTML = `<div class="grid g4">
        <div><span class="dim" style="font-size:12px">Execução (E)</span><div style="font:600 22px var(--f-mono)">${c.E}</div></div>
        <div><span class="dim" style="font-size:12px">Negócio (N)</span><div style="font:600 22px var(--f-mono)">${c.N}</div></div>
        <div><span class="dim" style="font-size:12px">Nota · decisão</span><div style="margin-top:4px">${c.avaliado?pfPill(c):`<span class="dim">marque os critérios</span>`}</div></div>
        <div><span class="dim" style="font-size:12px">Margem total do projeto</span><div style="font:600 22px var(--f-mono)" class="${c.margem<0?"neg":""}">${brlK(c.margem)}</div><span class="dim" style="font-size:12px">${c.pct!=null&&c.temFin?`${pc(c.pct,0)} do valor`:""}</span></div></div>
      ${c.avaliado?`<p class="note" style="margin:8px 0 0">${esc(c.dec.d)}${c.motivos.length?" "+esc(c.motivos.join(" ")):""}</p>`:""}
      ${c.temFin&&valor&&Math.abs(c.difValor)>1?`<p class="note neg" style="margin:6px 0 0">A soma das rubricas (${brl(c.tot)}) difere do valor ${contr?"do contrato":"da oportunidade"} (${brl(valor)}).</p>`:""}`; };
  box.oninput = upd; box.onchange = upd; upd();
  $("pfCanc").onclick = () => { box.innerHTML=""; };
  box.scrollIntoView({block:"start"}); $("pfArq").focus({preventScroll:true});
  $("pfForm").onsubmit = e => { e.preventDefault(); const x=ler(), benSelV=($("pfBen")||{}).value;
    const ficha = {...x, avaliadoEm:Date.now(), avaliadoPor:LIVE.me};
    const extra = contr ? {benModo:benSelV||null, inicio:x.inicio||d.inicio||null, fim:x.fim||d.fim||null} : {};
    box.innerHTML = "";
    write(()=>LIVE.db.doc(col+"/"+d.id).set({...d, ...extra, ficha, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), "Viabilidade salva.");
  };
}

async function pfSaveDoc(patch, msg){ const cur = LIVE.pfDoc || {}; await write(()=>LIVE.db.doc("portfolio/estrategia").set({...cur, ...patch, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), msg); }
function pfAcaoForm(i){
  const box=document.getElementById("pfAcaoBox"); if(!box) return;
  const acoes=(LIVE.pfDoc||{}).acoes||[], a=i!=null?acoes[i]:{status:"aberta"};
  box.innerHTML=`<form class="panel" id="pfAcaoForm" autocomplete="off" style="background:var(--sunk)"><div class="form">
    <label class="full">Ação<input id="paA" required maxlength="160" value="${esc(a.acao||"")}"></label>
    <label>Fonte<input id="paF" maxlength="60" value="${esc(a.fonte||"")}" list="pfFontes2"><datalist id="pfFontes2">${PF_FONTES.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></label>
    <label>Responsável<input id="paR" maxlength="80" value="${esc(a.resp||"")}"></label>
    <label>Prazo<input id="paP" type="date" value="${esc(a.prazo||"")}"></label>
    <label class="full">Estratégia de entrada<input id="paE" maxlength="300" value="${esc(a.estrategia||"")}"></label>
  </div><div class="actions"><button class="btn pri sm" type="submit">Salvar ação</button><button class="btn sm" type="button" id="paC">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id); $("paA").focus(); $("paC").onclick=()=>{ box.innerHTML=""; };
  $("pfAcaoForm").onsubmit=e=>{ e.preventDefault(); const n={...a, acao:$("paA").value.trim(), fonte:$("paF").value.trim(), resp:$("paR").value.trim(), prazo:$("paP").value||null, estrategia:$("paE").value.trim()}; if(!n.acao) return;
    const L=acoes.slice(); if(i!=null) L[i]=n; else L.push(n); box.innerHTML=""; pfSaveDoc({acoes:L}, "Ação salva."); };
}
function pfEqForm(e, alvoD){
  const box=document.getElementById("pfEqBox"); if(!box) return; e = e || {rubrica:PF_EQ_RUB[0], ...(alvoD?{inicio:alvoD.inicio, fim:alvoD.fim}:{})};
  const pers = eqPeriodos(e).map(p=>({...p})); if (alvoD) pers.push({alvo:alvoD.id, inicio:alvoD.inicio||null, fim:alvoD.fim||null});
  const prjs = (LIVE.projetos||[]).filter(p=>PRJ_ATIVO(p.status) || pers.some(x=>x.alvo===p.id));
  const srvs = (LIVE.servicos||[]).filter(s=>SRV_ATIVO(s.status) || pers.some(x=>x.alvo===s.id));
  const linhaP = (p,i) => `<div class="actions" data-per="${i}" style="gap:8px;align-items:end">
      <label>Projeto ou serviço<select class="inl" data-pa="${i}">${[["Projetos",prjs.map(x=>[x.id,x.nome])],["Serviços",srvs.map(x=>[x.id,srvNome(x)])]].filter(g=>g[1].length).map(([g,xs])=>`<optgroup label="${g}">${xs.map(([k,t])=>`<option value="${k}" ${k===p.alvo?"selected":""}>${esc(t)}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <label>De<input class="inl" type="date" data-pi="${i}" value="${esc(p.inicio||"")}"></label>
      <label>Até<input class="inl" type="date" data-pf="${i}" value="${esc(p.fim||"")}"></label>
      <button class="linkbtn danger" type="button" data-prm="${i}">remover</button></div>`;
  box.innerHTML=`<form class="panel" id="pfEqForm" autocomplete="off" style="background:var(--sunk)"><div class="form">
    <label>Pessoa<input id="peP" required maxlength="60" value="${esc(e.pessoa||"")}" placeholder="primeiro nome"></label>
    <label>Função<input id="peF" maxlength="60" value="${esc(e.funcao||"")}"></label>
    <label>Rubrica<select id="peR">${PF_EQ_RUB.map(r=>`<option ${r===e.rubrica?"selected":""}>${r}</option>`).join("")}</select></label>
    <label>Conta no planejamento<select id="peC2"><option value="">Automática</option>${eqContasOpc().map(c=>`<option value="${c.id}" ${c.id===e.conta?"selected":""}>${esc(c.n)}</option>`).join("")}</select></label>
    <label>Custo mensal (R$)<input id="peM" inputmode="decimal" value="${e.mensal?nf2.format(e.mensal):""}"></label>
    <label>Na empresa desde<input id="peI" type="date" value="${esc(e.inicio||"")}"></label>
    <label>Até (vazio = contínuo)<input id="peE" type="date" value="${esc(e.fim||"")}"></label>
    <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="peS" ${e.estimado?"checked":""}> Custo estimado</label>
  </div>
  <h3 style="margin:10px 0 4px">Períodos em projeto ou serviço <small class="dim">fora desses períodos a pessoa é custo de estrutura; datas vazias = todo o período da pessoa</small></h3>
  <div id="pePers"></div>
  ${prjs.length||srvs.length?`<div class="actions"><button class="btn sm" type="button" id="peAdd">+ período</button></div>`:`<p class="dim" style="font-size:12px">Nenhum projeto ou serviço ativo para alocar.</p>`}
  <div class="actions"><button class="btn pri sm" type="submit">Salvar</button><button class="btn sm" type="button" id="peC">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id);
  const ler = () => { box.querySelectorAll("[data-per]").forEach(r=>{ const i=+r.dataset.per; const al=r.querySelector("[data-pa]").value; pers[i]={alvo:al, tipo:srvs.some(x=>x.id===al)?"servico":"projeto", inicio:r.querySelector("[data-pi]").value||null, fim:r.querySelector("[data-pf]").value||null}; }); };
  const draw = () => { $("pePers").innerHTML = pers.length ? pers.map(linhaP).join("") : `<p class="dim" style="font-size:12px;margin:4px 0">Sem períodos: custo de estrutura o tempo todo.</p>`;
    box.querySelectorAll("[data-prm]").forEach(b=>b.onclick=()=>{ ler(); pers.splice(+b.dataset.prm,1); draw(); }); };
  draw();
  const ad=$("peAdd"); if(ad) ad.onclick=()=>{ ler(); pers.push({alvo:(prjs[0]||srvs[0]).id, inicio:null, fim:null}); draw(); };
  $("peP").focus(); $("peC").onclick=()=>{ box.innerHTML=""; };
  $("pfEqForm").onsubmit=ev=>{ ev.preventDefault(); ler();
    const periodos = pers.filter(p=>p.alvo);
    const d={pessoa:$("peP").value.trim(), funcao:$("peF").value.trim(), rubrica:$("peR").value, conta:$("peC2").value||null, mensal:parseBR($("peM").value)||0,
      inicio:$("peI").value||null, fim:$("peE").value||null, estimado:$("peS").checked, periodos, alvo:(periodos[0]||{}).alvo||"estrutura", atualizadoEm:Date.now(), atualizadoPor:LIVE.me}; if(!d.pessoa) return; box.innerHTML="";
    if (e.id) write(()=>LIVE.db.doc("equipe/"+e.id).set({...e, ...d}), "Pessoa salva."); else write(()=>LIVE.db.collection("equipe").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}), "Pessoa adicionada."); };
}
function bindPortfolio(){
  const main=document.getElementById("main"), $=id=>document.getElementById(id);
  const as=$("pfAno"); if(as) as.onchange=()=>{ ui6.pfAno=+as.value; store.set("pfAno",ui6.pfAno); rerenderKeep(); };
  main.querySelectorAll("[data-pfv]").forEach(b=>b.onclick=()=>{ const [col,id]=b.dataset.pfv.split("|"); const L=col==="projetos"?LIVE.projetos:col==="servicos"?LIVE.servicos:LIVE.oport; pfForm(col, (L||[]).find(x=>x.id===id), "pfFormBox"); });
  const pe=$("pfPlEd"); if(pe) pe.onclick=()=>{ ui6.pfPlanoEdit=true; rerenderKeep(); };
  const pcn=$("pfPlCanc"); if(pcn) pcn.onclick=()=>{ ui6.pfPlanoEdit=false; rerenderKeep(); };
  const ps=$("pfPlSave"); if(ps) ps.onclick=()=>{ const novo={}; main.querySelectorAll("[data-pl]").forEach(i=>{ const [col,id,y]=i.dataset.pl.split("|"), v=parseBR(i.value); const k=col+"/"+id; (novo[k] ||= {}); if(v!=null) novo[k][y]=v; });
    const itens=pfItens(); ps.disabled=true; ui6.pfPlanoEdit=false;
    write(async()=>{ for (const [k,pl] of Object.entries(novo)){ const it=itens.find(x=>x.col+"/"+x.id===k); if(!it || JSON.stringify(it.d.plano||{})===JSON.stringify(pl)) continue; await LIVE.db.doc(k).update({plano:pl, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}); } rerenderKeep(); }, "Plano plurianual salvo."); };
  const me=$("pfMetaEd"); if(me) me.onclick=()=>{ ui6.pfMetaEdit=true; rerenderKeep(); };
  const mc=$("pfMetaCanc"); if(mc) mc.onclick=()=>{ ui6.pfMetaEdit=false; rerenderKeep(); };
  const ms=$("pfMetaSave"); if(ms) ms.onclick=()=>{ const metas=JSON.parse(JSON.stringify((LIVE.pfDoc||{}).metas||{}));
    main.querySelectorAll("[data-mt]").forEach(i=>{ const [k,a]=i.dataset.mt.split("|"); const v=parseBR(i.value); (metas[k] ||= {}); if(v==null) delete metas[k][a]; else metas[k][a]=v; });
    ui6.pfMetaEdit=false; pfSaveDoc({metas, anos:(LIVE.pfDoc||{}).anos||[2027,2028,2029]}, "Metas salvas."); };
  const an=$("pfAcaoNova"); if(an) an.onclick=()=>pfAcaoForm(null);
  main.querySelectorAll("[data-pfae]").forEach(b=>b.onclick=()=>pfAcaoForm(+b.dataset.pfae));
  main.querySelectorAll("[data-pfas]").forEach(s=>s.onchange=()=>{ const L=((LIVE.pfDoc||{}).acoes||[]).slice(); L[+s.dataset.pfas]={...L[+s.dataset.pfas], status:s.value}; pfSaveDoc({acoes:L}, "Status atualizado."); });
  main.querySelectorAll("[data-pfad]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.pfad; if(b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent="confirmar exclusão"; setTimeout(()=>{ b.dataset.c=""; b.textContent="excluir"; },4000); return; }
    const L=((LIVE.pfDoc||{}).acoes||[]).filter((_,k)=>k!==i); pfSaveDoc({acoes:L}, "Ação excluída."); });
  const en=$("pfEqNova"); if(en) en.onclick=()=>pfEqForm(null);
  main.querySelectorAll("[data-pfee]").forEach(b=>b.onclick=()=>pfEqForm((LIVE.equipe||[]).find(e=>e.id===b.dataset.pfee)));
  main.querySelectorAll("[data-pfed]").forEach(b=>b.onclick=()=>{ const id=b.dataset.pfed; if(b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent="confirmar exclusão"; setTimeout(()=>{ b.dataset.c=""; b.textContent="excluir"; },4000); return; }
    write(()=>LIVE.db.doc("equipe/"+id).delete(), "Pessoa removida."); });
}
