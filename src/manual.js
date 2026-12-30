/* ================= Dados operacionais: planilha importada + valores digitados na plataforma =================
   Tudo o que é digitado fica na coleção "balanco" (gestor e financeiro gravam), com estes tipos:
   {tipo:"produto", p, cat, c, v, ifr, taxa}                    cadastro de produto
   {tipo:"vendas"|"compras"|"caixa", ano, lin:{linha:[12]}, si}  grades mensais (null = vazio)
   LIVE.snapBase é a planilha importada; LIVE.snap é o resultado, com o digitado valendo mais. */
const RX_FOOD=/aliment|restaur|pizz|lanch|\bbar\b|caf[eé]|padaria|confeit|delivery|food|hamb|sorvet|a[cç]a[ií]|gastron/i;
const RX_APP=/ifood|rappi|99 ?food|marketplace|mercado livre|shopee|amazon|magalu|\bapps?\b|aplicativo/i;
const ehFood = () => { const s=`${(CFG&&CFG.empresa&&CFG.empresa.segmento)||""}`; return RX_FOOD.test(s) && !/varejo|mercado|empório|atacad|distribui|loja/i.test(s); };
const txProd = () => ehFood()?"Cardápio e preços":"Produtos e preços";
const txFicha = () => ehFood()?"ficha técnica":"custo cadastrado";
const appNome = () => { const c=(CANAIS||[]).find(c=>RX_APP.test(c.nome)); return c?c.nome:"marketplace"; };
const manRasc = {}; let manFila=Promise.resolve();
const manDoc = (tipo,ano=ANO) => manRasc[tipo+ano] || (LIVE.bal||[]).find(d=>d.tipo===tipo && d.ano===ano) || null;
const manVal = (d,l,k) => { const a=d&&d.lin&&d.lin[l]; return a&&a[k]!=null?+a[k]:null; };
function anoPlanilha(){ const S=LIVE.snapBase; return S ? +S.ano || Math.max(ANO_HIST, ...Object.keys(LIVE.hist||{}).map(Number).filter(Boolean)) : null; }
function prodCalc(d){ const t=(+d.taxa||0)/100, ifr=+d.ifr||null, rec=ifr?ifr*(1-t):null; return {p:d.p, cat:d.cat||"Produtos", c:+d.c||0, v:+d.v||0, ifr, rec, sug:ifr&&t<1?d.v/(1-t):null, def:ifr?Math.round((rec-d.v)*100)/100:0, manId:d.id}; }
const cxNome = l => l.replace(/^[\d.]+ /,"");
function cxLinhas(base){ // linhas de saída: as da planilha ou os centros de custo da empresa
  if (base) return base.filter(x=>/^[45]\.\d+ /.test(x.l));
  return [...GRUPOS.filter(([g])=>grupoPapel(g)!=="receita").map(([g,n],i)=>({l:`4.${pad2(i+1)} ${n}`, g, r:zeros()})), {l:"5.01 Compra de equipamentos", r:zeros()}, {l:"5.02 Parcelas de empréstimos", r:zeros()}, {l:"5.03 Retiradas dos sócios", r:zeros()}];
}
const fluxoDe = ano => montarFluxo(LIVE.snapBase&&anoPlanilha()===ano ? LIVE.snapBase.fluxo||null : null, ano);
function montarFluxo(base, ano=ANO){
  const d=manDoc("caixa",ano); if(!d) return base||null;
  const G=cxLinhas(base), de=l=>(base||[]).find(x=>x.l===l)||{r:zeros()}, tem=k=>["rec",...G.map(x=>cxNome(x.l))].some(l=>manVal(d,l,k)!=null);
  const r0=de("Total de Recebimentos").r, p0=de("Total de Pagamentos").r, s0=de("Saldo do Mês Anterior").r, f0=de("Saldo Final").r;
  const gr=G.map(x=>({...x, r:x.r.map((v,k)=>{ const m=manVal(d,cxNome(x.l),k); return m==null?v:-m; })}));
  const rec=r0.map((v,k)=>manVal(d,"rec",k)??v), pag=p0.map((v,k)=>tem(k)?sum(gr.map(x=>x.r[k])):v);
  const si=zeros(), sf=zeros(); const fa=d.si==null&&!base&&fluxoDe(ano-1), sfa=fa&&fa.find(x=>x.l==="Saldo Final");   // sem saldo inicial digitado, continua do fechamento do ano anterior
  let cx=d.si!=null?+d.si:(s0[0]||(sfa?sfa.r[11]:0)||0), mexeu=d.si!=null;
  for (let k=0;k<12;k++){ mexeu=mexeu||tem(k); if(!rec[k]&&!pag[k]) continue; if(!mexeu){ si[k]=s0[k]; sf[k]=f0[k]; cx=sf[k]; } else { si[k]=cx; cx+=rec[k]+pag[k]; sf[k]=cx; } }
  const novo={"Total de Recebimentos":rec,"Total de Pagamentos":pag,"Saldo do Mês Anterior":si,"Saldo Final":sf}; gr.forEach(x=>novo[x.l]=x.r);
  if (base) return base.map(x=>novo[x.l]?{...x,r:novo[x.l]}:x);
  return [["Saldo do Mês Anterior",si],["Total de Recebimentos",rec],...gr.map(x=>[x.l,x.r]),["Total de Pagamentos",pag],["Saldo Final",sf]].map(([l,r])=>({l,r,p:zeros()}));
}
function montarSnap(){
  if (!(CFG&&CFG.empresa&&CFG.estrutura) || (LIVE.snapBase===undefined&&!LIVE.bal)) return;
  const S=LIVE.snapBase||{}, doAno=!!LIVE.snapBase && anoPlanilha()===ANO, out={...S, conc:S.conc||[]};
  const port={}; (S.port||[]).forEach(p=>port[p.p]=p); (LIVE.bal||[]).filter(d=>d.tipo==="produto").forEach(d=>port[d.p]=prodCalc(d)); out.port=Object.values(port);
  const vm=manDoc("vendas"), base=Object.fromEntries((doAno?S.qtd||[]:[]).map(x=>[x.p,x.q])), totB=zeros().map((_,k)=>sum(out.port.map(p=>base[p.p]?base[p.p][k]:0)));
  out.qtd=out.port.map(p=>({p:p.p, c:p.c, q:zeros().map((_,k)=>{ const m=manVal(vm,p.p,k); if(m!=null) return m; if(totB[k]) return base[p.p]?+base[p.p][k]||0:0; const s=(LIVE.saipos||{})[ymKey(ANO,k+1)]; return s&&s.qtd?+s.qtd[p.p]||0:0; })}));
  // curva ABC: média mensal dos meses com venda
  const tq=k=>sum(out.qtd.map(x=>x.q[k])), nm=M.filter((_,k)=>tq(k)>0).length; out.abcN=nm;
  if (nm){ const L=out.port.map((p,i)=>{ const q=sum(out.qtd[i].q)/nm; return {p:p.p, q, pr:p.v, rec:q*p.v, mc:q*(p.v-p.c)}; }).filter(a=>a.q>0).sort((a,b)=>b.mc-a.mc), t=sum(L.map(a=>Math.max(0,a.mc)))||1; let ac=0; out.abc=L.map(a=>{ const antes=ac; ac+=Math.max(0,a.mc)/t; return {...a, acum:ac, cl:antes<.7?"A":antes<.9?"B":"C"}; }); }
  else out.abc=doAno?S.abc||[]:[];
  const cm=manDoc("compras"), ib=doAno?S.insumos||[]:[];
  out.insumos=M.map((m,k)=>{ const b=ib.find(x=>x.m===m), f=l=>manVal(cm,l,k), man=["ins","bev","emb"].some(l=>f(l)!=null), teo=sum(out.qtd.map(x=>x.q[k]*(x.c||0)));
    if(!b&&!man) return null; const v=l=>f(l)??(b?+b[l]||0:0), x={m, ins:v("ins"), bev:v("bev"), emb:v("emb")}; return {...x, compra:man?x.ins+x.bev+x.emb:b.compra, cmvR:(b&&b.cmvR)||teo||0}; }).filter(Boolean);
  out.fluxo=montarFluxo(doAno?S.fluxo||null:null); LIVE.snap=out;
}

/* ---------- grade mensal de digitação ---------- */
const manPode = () => !readOnly() && !!LIVE.db;
const manBotao = (qual,txt) => manPode()&&ui.man!==qual?`<button class="btn" data-man="${qual}">${txt}</button>`:"";
const manFim = () => manPode()?`<button class="btn pri" type="button" data-manfim>Concluir</button>`:"";
const manNum = s => { s=String(s||"").trim().replace(/^−/,"-"); if(!s) return null; const v=parseBR(s); return v==null?NaN:v; };
function manGrade(tipo, titulo, sub, linhas, ref, extra=""){
  const d=manDoc(tipo), ro=!manPode();
  return `<section class="panel"><h2>${titulo} <small>${ANO}</small></h2><p class="note">${sub}</p>${extra}
    <div class="tw"><table class="balgrid mgrid"><thead><tr><th>${tipo==="vendas"?"Produto":"Linha"}</th>${M.map(m=>`<th>${m}</th>`).join("")}</tr></thead><tbody>
    ${linhas.map(([l,n])=>`<tr><td>${esc(n)}</td>${M.map((m,k)=>{ const v=manVal(d,l,k), r=ref(l,k); return `<td><input class="bcel mcel" data-mt="${tipo}" data-ml="${esc(l)}" data-mk2="${k}" inputmode="decimal" ${ro?"disabled":""} value="${v==null?"":nf0.format(v)===nf2.format(v).replace(/,00$/,"")?nf0.format(v):nf2.format(v)}" placeholder="${r?nf0.format(r):""}" aria-label="${esc(n)}, ${MF[k]}"></td>`; }).join("")}</tr>`).join("")}
    </tbody></table></div><div class="actions">${manFim()}<span id="liveStatus" class="status" role="status"></span></div></section>`;
}
function manSalvar(tipo, muda, msg){ // fila única: digitar rápido não perde célula
  const k=tipo+ANO, ano=ANO, atual=manDoc(tipo)||{tipo, ano, lin:{}}, {id,...resto}=atual, novo={...JSON.parse(JSON.stringify(resto)), atualizadoEm:Date.now(), atualizadoPor:LIVE.me}; muda(novo); manRasc[k]=novo; ui.man=tipo;   // a grade só fecha em "Concluir"
  const p=manFila=manFila.then(()=>write(()=>LIVE.db.doc(`balanco/${tipo}_${ano}`).set(novo), msg));
  return p.then(()=>{ if(manRasc[k]===novo) delete manRasc[k]; montarSnap(); });
}
addEventListener("hashchange",()=>{ ui.man=null; ui.prodEd=null; ui.prodDel=null; },true);
function bindManual(){
  const main=document.getElementById("main");
  main.querySelectorAll("[data-man]").forEach(b=>b.onclick=()=>{ const q=b.dataset.man; ui.man=ui.man===q?null:q; ui.prodEd=null; montarSnap(); render(); });
  main.querySelectorAll("[data-manfim]").forEach(b=>b.onclick=()=>manFila.then(()=>{ ui.man=null; ui.prodEd=null; montarSnap(); render(); }));
  main.querySelectorAll(".mcel").forEach(i=>i.onchange=()=>{ const v=manNum(i.value); if(Number.isNaN(v)||v<0){ setStatus("Valor inválido: use números positivos, ex.: 12.500,00", true); return; }
    manSalvar(i.dataset.mt, d=>{ const l=i.dataset.ml; d.lin=d.lin||{}; const a=(d.lin[l]||Array(12).fill(null)).slice(); a[+i.dataset.mk2]=v; d.lin[l]=a; }, "Salvo."); });
  const si=document.getElementById("cxSi"); if(si) si.onchange=()=>{ const s=si.value.trim(), neg=/^[-−]/.test(s), v=manNum(s.replace(/^[-−]/,"")); if(Number.isNaN(v)){ setStatus("Valor inválido.", true); return; } manSalvar("caixa", d=>{ d.si=v==null?null:neg?-v:v; }, "Saldo inicial salvo."); };
  const sg=document.getElementById("cxSug"); if(sg) sg.onclick=()=>{ const Sg=cxSugestao(); sg.disabled=true; manSalvar("caixa", d=>{ d.lin=d.lin||{}; for(const [l,a] of Object.entries(Sg)){ const x=(d.lin[l]||Array(12).fill(null)).slice(); a.forEach((v,k)=>{ if(closed[k]&&x[k]==null&&v>0) x[k]=Math.round(v*100)/100; }); d.lin[l]=x; } }, "Meses vazios preenchidos.").then(()=>rerenderKeep()); };
  const f=document.getElementById("prodForm"); if(f) f.onsubmit=e=>{ e.preventDefault(); const g=n=>f.elements[n].value.trim(), c=manNum(g("c")), v=manNum(g("v")), ifr=manNum(g("ifr")), taxa=manNum(g("taxa")), p=g("p");
    if(!p||!(c>=0)||!(v>0)||Number.isNaN(ifr)||Number.isNaN(taxa)||taxa>=100){ setStatus("Confira: nome, custo e preço são obrigatórios, e a taxa deve ser menor que 100%.", true); return; }
    const ed=ui.prodEd; if(!ed&&(LIVE.snap.port||[]).some(x=>x.p.toLowerCase()===p.toLowerCase())){ setStatus("Já existe um produto com esse nome. Use “editar” na lista.", true); return; }
    const antigo=(LIVE.bal||[]).find(d=>d.tipo==="produto"&&d.p===p);
    write(async()=>{ await LIVE.db.doc("balanco/"+(antigo?antigo.id:"prod_"+slugId(p)+"_"+Date.now().toString(36))).set({tipo:"produto", p, cat:g("cat")||"Produtos", c, v, ifr:ifr||null, taxa:taxa||0, criadoEm:Date.now(), criadoPor:LIVE.me}); ui.prodEd=null; store.set("cat",g("cat")||"Produtos"); montarSnap(); rerenderKeep(); }, "Produto salvo."); };
  main.querySelectorAll("[data-pred]").forEach(b=>b.onclick=()=>{ ui.man="prod"; ui.prodEd=b.dataset.pred; render(); const x=document.querySelector("#prodForm [name=c]"); if(x) x.focus(); });
  main.querySelectorAll("[data-prdel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.prdel; if(ui.prodDel!==id){ ui.prodDel=id; b.textContent="Confirmar"; b.classList.add("danger"); return; } ui.prodDel=null; write(async()=>{ await LIVE.db.doc("balanco/"+id).delete(); ui.prodEd=null; montarSnap(); rerenderKeep(); }, "Produto excluído."); });
}
/* produtos */
function prodForm(sel){
  const P0=LIVE.snap.port||[], x=ui.prodEd&&P0.find(p=>p.p===ui.prodEd), n=v=>v==null?"":nf2.format(v), app=appNome(), cats=[...new Set(P0.map(p=>p.cat))];
  return `<section class="panel"><h2>${x?`Editar ${esc(x.p)}`:"Novo produto"}</h2><form id="prodForm" class="cform" autocomplete="off">
    <label class="grow">Produto<input name="p" required maxlength="80" value="${x?esc(x.p):""}" ${x?"readonly":""}></label>
    <label>Categoria<input name="cat" list="prodCats" maxlength="50" value="${esc(x?x.cat:sel||"")}" placeholder="ex.: Bebidas"><datalist id="prodCats">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist></label>
    <label>Custo (R$)<input name="c" inputmode="decimal" required placeholder="0,00" style="width:90px" value="${x?n(x.c):""}"></label>
    <label>Preço de venda (R$)<input name="v" inputmode="decimal" required placeholder="0,00" style="width:100px" value="${x?n(x.v):""}"></label>
    <label>Preço no ${esc(app)} (R$)<input name="ifr" inputmode="decimal" placeholder="opcional" style="width:100px" value="${x?n(x.ifr):""}"></label>
    <label>Taxa do ${esc(app)} (%)<input name="taxa" inputmode="decimal" placeholder="opcional" style="width:90px" value="${x&&x.ifr&&x.rec?nf1.format((1-x.rec/x.ifr)*100):""}"></label>
    <button class="btn pri" type="submit">Salvar</button>${x&&x.manId?`<button class="btn dan" type="button" data-prdel="${esc(x.manId)}">Excluir</button>`:""}</form>
    <div class="actions">${manFim()}<span id="liveStatus" class="status" role="status"></span></div></section>`;
}
/* vendas por produto */
function vendasGrade(sel){ const L=(LIVE.snap.port||[]).filter(p=>p.cat===sel), q=Object.fromEntries((LIVE.snap.qtd||[]).map(x=>[x.p,x.q])), d=manDoc("vendas");
  return manGrade("vendas",`Vendas por mês: ${esc(sel)}`,"Digite quantas unidades de cada produto foram vendidas no mês. Em cinza, o que já veio dos arquivos importados; o que você digitar vale no lugar.",L.map(p=>[p.p,p.p]),(l,k)=>manVal(d,l,k)==null&&q[l]?q[l][k]:0); }
/* compras do mês */
const cmpLinhas = () => [["ins",ehFood()?"Insumos":"Mercadorias"],["bev","Bebidas"],["emb","Embalagens"]].filter(([l])=>l!=="bev"||ehFood()||(LIVE.snap.insumos||[]).some(x=>x.bev));
const comprasGrade = () => { const d=manDoc("compras"); return manGrade("compras","Compras por mês","Digite quanto foi pago em compras de mercadoria no mês. Em cinza, o que já veio dos arquivos importados.",cmpLinhas(),(l,k)=>{ const x=(LIVE.snap.insumos||[]).find(i=>i.m===M[k]); return manVal(d,l,k)==null&&x?x[l]:0; }); };
/* caixa */
const cxBase = () => LIVE.snapBase && anoPlanilha()===ANO ? LIVE.snapBase.fluxo||null : null;
function cxSugestao(){ // estimativa a partir da Realização
  const {R}=realYear(ANO), o={rec:RB.slice()};
  if (typeof fxItens==="function" && LIVE.projetos && LIVE.servicos){ const r=zeros(); fxItens().forEach(x=>fxSeries(fxLista(x.d),ANO).rec.forEach((v,k)=>r[k]+=v)); if(sum(r)) o.rec=r; }
  cxLinhas(null).filter(x=>x.g).forEach(x=>o[cxNome(x.l)]=grpSum(R,x.g));
  const pts=balSerie(ANO).pts, dB=zeros(), dA=zeros(), nov=zeros();   // bens e empréstimos cadastrados no Balanço
  (LIVE.bal||[]).filter(d=>d.tipo==="divida").forEach(d=>{ const k=pts.findIndex(p=>p.ym===String(d.data||"").slice(0,7)); if(k>0) nov[k-1]+=+d.valor||0; });
  for(let k=0;k<12;k++){ dB[k]=pts[k+1].comp; dA[k]=pts[k].divT+nov[k]-pts[k+1].divT; }
  o["Compra de equipamentos"]=dB; o["Parcelas de empréstimos"]=dA; o["Retiradas dos sócios"]=pts.slice(1).map(p=>p.ret); o.rec=o.rec.map((v,k)=>v+nov[k]+pts[k+1].venda+pts[k+1].apo); return o;
}
function caixaGrade(){
  const base=cxBase(), d=manDoc("caixa"), F=LIVE.snap.fluxo||[], r=l=>(F.find(x=>x.l===l)||{r:zeros()}).r, G=cxLinhas(base), porNome=Object.fromEntries(G.map(x=>[cxNome(x.l),x.l])), si=d&&d.si!=null?d.si:null, s0=base?r("Saldo do Mês Anterior")[0]:null;
  return manGrade("caixa","Preencher o caixa","Digite o que entrou e o que saiu do banco e do caixa em cada mês, com valores positivos. O saldo é calculado sozinho."+(base?" Em cinza, o que veio da planilha importada.":""),[["rec","Recebimentos"],...G.map(x=>[cxNome(x.l),cxNome(x.l)])],(l,k)=>manVal(d,l,k)!=null?0:Math.abs(l==="rec"?r("Total de Recebimentos")[k]:r(porNome[l])[k]),
    `<div class="ctl"><label for="cxSi">Saldo no início de janeiro (R$)</label><input id="cxSi" class="bcel" inputmode="decimal" style="width:120px" ${manPode()?"":"disabled"} value="${si==null?"":nf2.format(si)}" placeholder="${s0?nf2.format(s0):"0,00"}">${!base&&manPode()&&closed.some(Boolean)?`<button class="btn" id="cxSug">Preencher meses vazios com a Realização</button><span class="dim">É uma estimativa: supõe tudo pago no próprio mês. Depois, ajuste.</span>`:""}</div>`);
}
