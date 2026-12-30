/* ================= Balanço: automático mês a mês + cadastros (bens, empréstimos, outros saldos) =================
   Coleção "balanco": {tipo:"bem"|"divida"|"saldo"|"socio", ...}. Regra: patrimônio líquido = ativo − passivo, em todos os meses.
   O resultado de cada mês vem do DRE realizado; o que muda no patrimônio sem passar pelo DRE aparece em "Diferença a conferir".
   Caixa: 1º Fluxo de caixa; 2º saldo digitado no balanço; 3º estimativa (caixa anterior + resultado ± variação das outras contas). */
const BAL_CONTAS = {
  caixa:{n:"Caixa e bancos", g:"ac", d:"vem do Fluxo de caixa; sem ele, digite o saldo ou deixe estimar"},
  receber:{n:"Recebíveis de cartões e aplicativos", g:"ac", d:"repasses de maquininhas e aplicativos de venda a receber no fim do mês"},
  estoque:{n:"Estoque de mercadorias", g:"ac", d:"contagem (ou estimativa) do estoque no fim do mês"},
  outros_ativos:{n:"Outros ativos", g:"ac", d:"adiantamentos, depósitos, cauções"},
  fornecedores:{n:"Fornecedores a pagar", g:"pc", d:"boletos e notas de compra em aberto"},
  folha:{n:"Salários e encargos a pagar", g:"pc", d:"folha do mês, pagas no mês seguinte"},
  impostos:{n:"Impostos a recolher", g:"pc", d:"guias do mês, pagas no mês seguinte"},
  outros_passivos:{n:"Outras obrigações", g:"pc", d:"contas a pagar diversas, aluguel em atraso etc."},
  capital:{n:"Capital social", g:"pl", d:"capital integralizado pelos sócios (contrato social)"},
  lucros_ant:{n:"Lucros acumulados de anos anteriores", g:"pl", d:"opcional: vazio, é calculado (ativo − passivo − capital no início do ano)"}
};
Object.assign(BAL_CONTAS.receber,{n:"Clientes a receber",d:"vem das parcelas dos contratos; digite só para corrigir um mês"}), Object.assign(BAL_CONTAS.estoque,{n:"Estoque de materiais",d:"materiais e equipamentos para revenda ou uso em projetos, se houver"});
const BAL_EX = {bem:"ex.: notebooks, servidor, mesas", div:"ex.: capital de giro, financiamento de equipamentos", vazio:"computadores, equipamentos, móveis, reformas e veículos", fonte:"clientes a receber pelas notas e parcelas em aberto"};
const BENS_CAT = [["Máquinas e equipamentos",120],["Móveis e utensílios",120],["Instalações e reformas",120],["Veículos",60],["Informática",60],["Outros",120]];
const ymOf = (ano,k) => `${ano}-${pad2(k+1)}`;                 // k: 0..11; k=-1 → dezembro do ano anterior
const ymAno = (ano,k) => k<0 ? ymOf(ano-1,11) : ymOf(ano,k), ymK = k => ymAno(ANO,k);
const mDiff = (a,b) => { const [ya,ma]=a.split("-").map(Number), [yb,mb]=b.split("-").map(Number); return (yb-ya)*12+(mb-ma); };
const ymAdd = (ym,n) => { const [y,m]=ym.split("-").map(Number); const t=y*12+(m-1)+n; return `${Math.floor(t/12)}-${pad2(t%12+1)}`; };

function balBem(b, ym){ // valores do bem no fim do mês ym
  const a=String(b.data||"").slice(0,7); if(!a || mDiff(a,ym)<0 || (b.baixa && String(b.baixa).slice(0,7)<=ym)) return null;
  const vida=+b.vida||120, n=Math.min(vida, Math.max(0, mDiff(a,ym))); const dm=(+b.valor||0)/vida;
  return {bruto:+b.valor||0, dep:dm*n, liq:(+b.valor||0)-dm*n, dm:n<vida?dm:0};
}
function balBemMes(b, ym){ // o que o bem mexeu no mês: compra, venda, depreciação e ganho ou perda na baixa
  const x=balBem(b,ym), a=balBem(b,ymAdd(ym,-1)), comp=String(b.data||"").slice(0,7)===ym?+b.valor||0:0, sai=b.baixa&&String(b.baixa).slice(0,7)===ym;
  const cont=sai?(a?a.liq:comp):0, venda=sai?+b.venda||0:0; return {comp, venda, dep:x&&a?x.dep-a.dep:0, ganho:sai?venda-cont:0};
}
/* sugestões: salários e encargos e impostos do mês costumam ser pagos no mês seguinte */
const RX_FOLHA=/sal[aá]rio|\binss\b|\bfgts\b|encargo|folha/i;
function balSugere(conta, ano, k){ // null = sem sugestão
  if(k<0){ ano--; k=11; } const {R,closed:cl}=realYear(ano); if(!cl[k]) return null;
  const v=conta==="impostos"?papelSum(R,"imposto")[k]:conta==="folha"?sum(B.contas.filter(c=>!["receita","imposto","financeira"].includes(grupoPapel(c.g))&&RX_FOLHA.test(c.n)).map(c=>R[c.id]?R[c.id][k]:0)):0;
  return v>0?Math.round(v*100)/100:null;
}
const balSugMeses = conta => [-1,...M.map((_,k)=>k)].map(k=>({k, ym:ymK(k), v:balSugere(conta,ANO,k), s:balSaldo(conta,ymK(k))})).filter(x=>x.v!=null&&!(x.s&&x.s.exato));
const balParcelas = () => typeof fxItens==="function"&&LIVE.projetos&&LIVE.servicos ? fxItens().flatMap(x=>fxLista(x.d)).filter(r=>r.data) : [];
function balReceber(L, ym){ // parcelas dos contratos já faturadas (vencem até o mês seguinte) e ainda não recebidas no fim do mês
  const vk=r=>String(r.previsao||r.data).slice(0,7), lim=ymAdd(ym,1); if(!L.length || !L.some(r=>vk(r)<=lim)) return null;
  return {v:Math.round(sum(L.filter(r=>vk(r)<=lim && !(r.status==="recebido" && String(r.data).slice(0,7)<=ym)).map(r=>+r.valor||0))*100)/100, ym, exato:false, auto:true};
}
/* compra de bem que também parece estar como despesa no DRE */
const RX_BEM=/equipamento|m[aá]quina|m[oó]veis|utens[ií]lio|imobiliz|ve[ií]culo|inform[aá]tica|computador|notebook|obras?\b|reforma/i;
function balDobro(b){
  if(b.semDobro || !(+b.valor>0) || !b.data) return null;
  const ym=String(b.data).slice(0,7), v=+b.valor, perto=x=>Math.abs(x-v)<=Math.max(1,v*.005), desp=id=>{ const c=CONTA[id]; return c && grupoPapel(c.g)!=="receita"; };
  const l=(LIVE.lanc||[]).find(l=>{ const d=mDiff(ym,ymOf(+l.ano,+l.mes-1)); return d>=0&&d<=1&&perto(+l.valor||0)&&desp(l.conta); });
  if(l) return {conta:CONTA[l.conta].n, ano:+l.ano, k:+l.mes-1, v:+l.valor, desc:l.desc||""};
  const ano=+ym.slice(0,4), k=+ym.slice(5)-1, {R}=realYear(ano), g=id=>(CFG.estrutura.grupos.find(x=>x.id===id)||{}).nome||"";
  const c=B.contas.find(c=>desp(c.id)&&(RX_BEM.test(c.n)&&!/manuten|aluguel|loca[cç]/i.test(c.n)||/imobiliz|investimento/i.test(g(c.g)))&&R[c.id]&&R[c.id][k]>=v*.995);
  return c?{conta:c.n, ano, k, v:R[c.id][k], desc:""}:null;
}
const balDobros = () => (LIVE.bal||[]).filter(b=>b.tipo==="bem").map(b=>({b,x:balDobro(b)})).filter(r=>r.x);
function balDivida(d, ym){ // saldo devedor no fim do mês ym
  const c=String(d.data||"").slice(0,7); if(!c || mDiff(c,ym)<0) return null;
  const P=+d.valor||0, N=+d.parcelas||1, i=(+d.taxa||0)/100, car=+d.carencia||0, ini=ymAdd(c, car+1);
  const pagas=Math.max(0, Math.min(N, mDiff(ini,ym)+1));
  const pmt = i>0 ? P*i/(1-Math.pow(1+i,-N)) : P/N;
  const saldo = pagas>=N ? 0 : i>0 ? P*Math.pow(1+i,pagas) - pmt*(Math.pow(1+i,pagas)-1)/i : P*(1-pagas/N);
  return {saldo:Math.max(0,saldo), pmt, pagas, N};
}
function balSaldo(conta, ym){ // último valor informado até o mês (vale até ser atualizado); antes do primeiro, vale o primeiro informado no mesmo ano
  let best=null, prox=null; const fim=(ym.endsWith("-12")&&conta!=="caixa"?+ym.slice(0,4)+1:+ym.slice(0,4))+"-12";
  for(const s of (LIVE.bal||[])) if(s.tipo==="saldo" && s.conta===conta){ if(s.ym<=ym){ if(!best||s.ym>best.ym) best=s; } else if(s.ym<=fim && (!prox||s.ym<prox.ym)) prox=s; }
  const b=best||prox; return b ? {v:+b.valor, ym:b.ym, exato:b.ym===ym, antes:!best} : null;
}
function cxAno(ano){ // o que se sabe do caixa no ano: saldo de abertura e saldo no fim de cada mês (null = não informado)
  const F=fluxoDe(ano), d=manDoc("caixa",ano), L=l=>{ const x=F&&F.find(x=>x.l.startsWith(l)); return x?x.r:zeros(); };
  const rec=L("Total de Recebimentos"), pag=L("Total de Pagamentos"), si=L("Saldo do Mês Anterior"), sf=L("Saldo Final"), mov=zeros().map((_,k)=>!!(rec[k]||pag[k]));
  const dig=k=>{ const s=balSaldo("caixa",ymAno(ano,k)); return s&&s.exato?s.v:null; };
  return {mov, ini:d&&d.si!=null?+d.si:mov[0]?si[0]:null, fim:mov.map((m,k)=>m?sf[k]:dig(k))};
}
function balSerie(ano){ // posição patrimonial na abertura (k=-1) e no fim de cada mês (k=0..11)
  const Bl=LIVE.bal||[], parc=balParcelas(), {R,closed:cl}=realYear(ano), ll=line(dreFrom(R),"(=) LUCRO LÍQUIDO").v, cx=cxAno(ano), KS=[-1,...zeros().map((_,k)=>k)], ini=ymAno(ano,-1);
  const bensC=Bl.filter(b=>b.tipo==="bem"), divC=Bl.filter(d=>d.tipo==="divida"), socC=Bl.filter(d=>d.tipo==="socio");
  const pts=KS.map(k=>{ const ym=ymAno(ano,k);
    const S={}; for(const c of Object.keys(BAL_CONTAS)) if(c!=="caixa") S[c]=balSaldo(c,ym);
    if(!(S.receber&&S.receber.exato)) S.receber=balReceber(parc,ym)||S.receber;
    if(S.lucros_ant && (S.lucros_ant.ym<ini || S.lucros_ant.ym>=ymAno(ano,11))) S.lucros_ant=null;   // só vale o informado para este ano
    const bens=bensC.map(b=>balBem(b,ym)).filter(Boolean), imob={bruto:sum(bens.map(b=>b.bruto)), dep:sum(bens.map(b=>b.dep))}; imob.liq=imob.bruto-imob.dep;
    const divs=divC.map(d=>({a:balDivida(d,ym), f:balDivida(d,ymAdd(ym,12))})).filter(x=>x.a), divT=sum(divs.map(x=>x.a.saldo)), divCP=sum(divs.map(x=>x.a.saldo-(x.f?x.f.saldo:0)));
    const v=c=>S[c]?S[c].v:0, bm=k<0?[]:bensC.map(b=>balBemMes(b,ym)), sm=mov=>k<0?0:sum(socC.filter(d=>d.mov===mov&&String(d.data).slice(0,7)===ym).map(d=>d.valor));
    return {comp:sum(bm.map(b=>b.comp)), venda:sum(bm.map(b=>b.venda)), depM:sum(bm.map(b=>b.dep)), ganho:sum(bm.map(b=>b.ganho)), ret:sm("retirada"), apo:sm("aporte"), k, ym, S, v, imob, divT, divCP, nBens:bens.length, nDivs:divs.length, fechado:k>=0&&cl[k], res:k>=0&&cl[k]?ll[k]||0:0,
      outrosA:v("receber")+v("estoque")+v("outros_ativos"), contas:v("fornecedores")+v("folha")+v("impostos")+v("outros_passivos")}; });
  // caixa conhecido, com a abertura vinda do fechamento do ano anterior e dezembro vindo da abertura do ano seguinte
  const cxs=[cx.ini,...cx.fim], cxO=cxs.map(v=>v==null?null:"real");
  if(cxs[0]==null && !cx.mov[0] && ano>2000 && realYear(ano-1).closed.some(Boolean)){ const a=balSerie(ano-1); if(a.ancorado){ cxs[0]=a.pts[12].caixa; cxO[0]=a.pts[12].cxO; } }
  if(cxs[12]==null){ const p=cxAno(ano+1); if(p.ini!=null){ cxs[12]=p.ini; cxO[12]="real"; } }
  const ancorado=cxs.some(v=>v!=null);
  const flx=i=>{ const a=pts[i-1], b=pts[i]; return b.res-(b.outrosA-a.outrosA)-b.comp+b.venda+b.apo-b.ret+(b.contas-a.contas)+(b.divT-a.divT)+(b.v("capital")-a.v("capital")); };   // caixa gerado no mês
  const pri=cxs.findIndex(v=>v!=null);
  for(let i=pri-1;i>=0;i--){ cxs[i]=cx.mov[i]&&i===0?0:cxs[i+1]-flx(i+1); cxO[i]="est"; }
  if(cxs[0]==null){ cxs[0]=0; cxO[0]="est"; }
  for(let i=1;i<=12;i++) if(cxs[i]==null){ cxs[i]=cxs[i-1]+flx(i); cxO[i]="est"; }
  let res=0, meses=0, depA=0, gan=0, soc=0;
  pts.forEach((p,i)=>{ p.caixa=cxs[i]; p.cxO=cxO[i]; res+=p.res; depA+=p.depM; gan+=p.ganho; soc+=p.apo-p.ret; if(p.fechado) meses++;
    p.AC=p.caixa+p.outrosA; p.ANC=p.imob.liq; p.AT=p.AC+p.ANC; p.PC=p.contas+p.divCP; p.PNC=p.divT-p.divCP; p.PT=p.PC+p.PNC; p.PL=p.AT-p.PT;
    p.meses=meses; p.depAno=depA; p.ganAno=gan; p.soc=soc; p.resAno=res-depA+gan; p.capital=p.v("capital");
    p.lucros=pts[0].S.lucros_ant?pts[0].S.lucros_ant.v:pts[0].PL-pts[0].capital; p.lucrosInf=!!pts[0].S.lucros_ant;
    p.aj=p.PL-p.capital-p.lucros-p.resAno-p.soc; if(Math.abs(p.aj)<1) p.aj=0; });
  const y=new Date().getFullYear(), dado=Math.max(cl.lastIndexOf(true), cx.fim.findLastIndex(v=>v!=null), pts.findLastIndex(p=>Object.values(p.S).some(s=>s&&s.exato))-1);
  const ult=ano<y?11:ano===y&&!cl.some(Boolean)?Math.max(dado,new Date().getMonth()):Math.max(0,dado);
  const mv=pts.slice(1).map((p,i)=>{ const a=pts[i], cap=p.capital-a.capital, r=p.PL-a.PL-p.res+p.depM-p.ganho-p.apo+p.ret-cap; return {ini:a.PL, res:p.res, dep:-p.depM, ganho:p.ganho, apo:p.apo, ret:-p.ret, cap, aj:Math.abs(r)<1?0:r, fim:p.PL}; });
  return {ano, pts, mv, ult, ancorado, cl, semIni:!ancorado||(cxO[0]==="real"&&!cxs[0]&&!(manDoc("caixa",ano)||{si:0}).si&&(manDoc("caixa",ano)||{}).si!==0)};
}
const nd = v => (v<0?"−":"")+nf0.format(Math.abs(v));
function balLinhas(p){ // {l:rótulo, v:valor (null = não informado), c:classe, o:origem, go:aba, est, conf}
  const mm=ym=>`${M[+ym.slice(5)-1]}/${ym.slice(2,4)}`, S=(c)=>{ const s=p.S[c]; return {l:BAL_CONTAS[c].n, v:s?s.v:null, o:!s?"não informado (conta como zero)":s.auto?"parcelas dos contratos ainda não recebidas":s.exato?"informado no mês":s.antes?`primeiro saldo informado: ${mm(s.ym)}`:`último saldo informado: ${mm(s.ym)}`, go:c}; };
  return [
    {l:"ATIVO", v:p.AT, c:"tot"},
    {l:"Ativo circulante", v:p.AC, c:"sub"},
    {l:"Caixa e bancos", v:p.caixa, est:p.cxO==="est", o:p.cxO==="est"?"estimado pelo resultado do DRE e pela variação das outras contas":"Fluxo de caixa ou saldo informado", go:"caixa"},
    ...["receber","estoque","outros_ativos"].map(S),
    {l:"Ativo não circulante", v:p.ANC, c:"sub"},
    {l:"Bens e equipamentos (valor de compra)", v:p.nBens?p.imob.bruto:null, o:p.nBens?`${p.nBens} ${p.nBens===1?"bem cadastrado":"bens cadastrados"}`:"nenhum bem cadastrado", go:"bens"},
    {l:"(−) Depreciação acumulada", v:p.nBens?-p.imob.dep:null, o:"calculada pela vida útil de cada bem"},
    {l:"PASSIVO", v:p.PT, c:"tot"},
    {l:"Passivo circulante", v:p.PC, c:"sub"},
    ...["fornecedores","folha","impostos","outros_passivos"].map(S),
    {l:"Empréstimos: próximos 12 meses", v:p.nDivs?p.divCP:null, o:p.nDivs?`${p.nDivs} ${p.nDivs===1?"contrato cadastrado":"contratos cadastrados"}`:"nenhum contrato cadastrado", go:"dividas"},
    {l:"Passivo não circulante", v:p.PNC, c:"sub"},
    {l:"Empréstimos: após 12 meses", v:p.nDivs?p.PNC:null, o:"saldo devedor dos contratos"},
    {l:"PATRIMÔNIO LÍQUIDO", v:p.PL, c:"tot", o:"ativo − passivo"},
    S("capital"),
    {l:"Lucros de anos anteriores", v:p.lucros, o:p.lucrosInf?"informado":"calculado: ativo − passivo − capital no início do ano", go:"lucros_ant"},
    {l:"Resultado do ano (DRE)", v:p.resAno, o:p.k<0?"":`DRE realizado, ${p.meses} ${p.meses===1?"mês":"meses"}${p.depAno?`, menos ${brl(p.depAno)} de depreciação`:""}${Math.abs(p.ganAno)>=1?`, ${p.ganAno>0?"mais":"menos"} ${brl(Math.abs(p.ganAno))} na baixa de bens`:""}`},
    {l:"Aportes e retiradas dos sócios", v:p.soc, o:"movimentos do ano", go:"socios"},
    {l:"Diferença a conferir", v:p.aj, conf:!!p.aj, o:p.aj?"mudança sem explicação: retirada ou aporte não registrado, ou saldo a conferir":"nada a conferir"}
  ];
}
const balKSel = (T,P) => P.m==="mes" ? P.k : T.cl.lastIndexOf(true)>=0 ? T.cl.lastIndexOf(true) : T.ult;
function balTudo(){ const T=balSerie(ANO), ks=M.map((_,k)=>k).filter(k=>k<=T.ult), P=perGet("balanco",ks); if(P.k==null||P.k>T.ult) P.k=T.ult; return {T,ks,P,k:balKSel(T,P)}; }
function balResumo(){ // faixa que acompanha os cadastros: mostra o efeito de cada lançamento na hora
  const {T,k}=balTudo(), p=T.pts[k+1], a=T.pts[0], d=p.PL-a.PL;
  return `<span>${MF[k]} de ${ANO}</span><span>Ativo <b>${brl(p.AT)}</b></span><span>Passivo <b>${brl(p.PT)}</b></span><span>Patrimônio líquido <b class="${p.PL<0?"neg":""}">${brl(p.PL)}</b></span><span class="dim">${d>=0?"+":"−"}${brl(Math.abs(d))} no ano</span>`;
}
V.balanco = () => {
  if(LIVE.bal===undefined || LIVE.bal===null) return carregando("Balanço");
  const {T,ks,P,k:kSel}=balTudo(), isM=P.m==="mes", aba=ui.balAba||"bal";
  const ctl=`<div class="ctl">${perSel("balanco",ks,P,[["mes","Mês"],["ano","Ano"]])}${anoSel()}</div>`;
  const tabs=`<div class="seg baltabs" role="tablist" aria-label="Balanço">${[["bal","Balanço"],["bens","Bens e equipamentos"],["dividas","Empréstimos e financiamentos"],["socios","Sócios"],["saldos","Outros saldos"]].map(([v,n])=>`<button role="tab" data-balaba="${v}" aria-pressed="${aba===v}">${n}</button>`).join("")}</div>`;
  const corpo = aba==="bens"?balBensView(kSel):aba==="dividas"?balDividasView(kSel):aba==="socios"?balSociosView():aba==="saldos"?balSaldosView(T):balView(T,ks,kSel,isM);
  return head(`Balanço: ${isM?MF[kSel].toLowerCase()+" de "+ANO:ANO}`, "O que a empresa tem (ativo), o que deve (passivo) e o que é dos sócios (patrimônio líquido). Tudo é recalculado a cada informação salva.", ctl) + tabs + (aba==="bal"?"":`<div class="balres" id="balRes" aria-live="polite">${balResumo()}</div>`) + corpo;
};
function balView(T,ks,kSel,isM){
  const p=T.pts[kSel+1], ant=T.pts[isM?kSel:0], L=balLinhas(p), LA=balLinhas(ant), noAno=T.pts[kSel+1].PL-T.pts[0].PL, resP=isM?T.mv[kSel].res:sum(T.mv.slice(0,kSel+1).map(m=>m.res));
  const kpi=(lab,val,sub,k)=>`<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${k?`<span class="pill p-${k}">${k==="fav"?"ok":k==="cri"?"crítico":"atenção"}</span> `:""}${sub}</span></div>`;
  const lc=p.PC>0?p.AC/p.PC:null, end=p.AT>0&&p.PT>0?p.PT/p.AT:null, mm=MF[kSel].toLowerCase(), dv=isM?p.PL-ant.PL:noAno, sg=v=>(v>0?"+":"")+brlK(v);
  const nInf=Object.keys(BAL_CONTAS).filter(c=>!["caixa","capital","lucros_ant","outros_ativos","outros_passivos"].includes(c)&&!p.S[c]).length+(p.S.capital?0:1), nEst=T.pts.slice(1,T.ult+2).filter(x=>x.cxO==="est").length;
  const pend=[T.semIni?`<button class="linkbtn" data-balgo="caixa">informar o saldo de caixa no início do ano</button>`:nEst?`${nEst===1?"1 mês está com o caixa estimado":nEst+" meses estão com o caixa estimado"}${permitido("caixa")?` (<a href="#caixa">preencher o Fluxo de caixa</a>)`:""}`:"", nInf?`<button class="linkbtn" data-balgo="receber">informar outros saldos</button> (${nInf})`:"", p.nBens?"":`<button class="linkbtn" data-balgo="bens">cadastrar bens e equipamentos</button>`].filter(Boolean);
  const dob=balDobros().length; if(dob) pend.push(`<button class="linkbtn" data-balgo="bens">conferir ${dob===1?"1 compra que pode estar contada duas vezes":dob+" compras que podem estar contadas duas vezes"}</button>`);
  const nSug=["folha","impostos"].flatMap(balSugMeses).filter(x=>x.k<=T.ult).length; if(nSug) pend.push(`<button class="linkbtn" data-balgo="folha">confirmar salários e impostos sugeridos pelo DRE</button> (${nSug})`);
  const neg=T.pts.slice(1,T.ult+2).some(x=>x.cxO==="est"&&x.caixa<-1);
  if(neg) pend.push("o caixa estimado ficou negativo: confira o saldo inicial e os empréstimos");
  const nome=l=>`${esc(l.l)}${l.conf?' <span class="pill p-ate">conferir</span>':l.est?' <span class="pill p-med">estimado</span>':""}`;
  let corpo;
  if(isM){
    const linha=(l,la)=>{ const d=l.v==null||la.v==null?null:l.v-la.v; return `<tr class="${l.c==="sub"?"grp":l.c||"sub"}"><td>${nome(l)}</td><td class="${l.v<0?"neg":""}">${l.v==null?'<span class="dim">—</span>':brl(l.v)}</td><td class="dim">${la.v==null?"—":brl(la.v)}</td><td class="${!d||Math.abs(d)<1?"dim":d<0?"neg":""}">${!d||Math.abs(d)<1?"—":(d>0?"+":"")+brl(d)}</td><td style="text-align:left" class="dim">${esc(l.o||"")}${l.go&&balPode()?` <button class="linkbtn" data-balgo="${l.go}">${l.v==null?"informar":"editar"}</button>`:""}</td></tr>`; };
    corpo=`<section class="panel"><h2>Posição em ${mm} de ${ANO} <small>comparada a ${ant.k<0?"abertura do ano":MF[ant.k].toLowerCase()}</small></h2><div class="tw"><table class="baltab"><thead><tr><th>Conta</th><th>${MF[kSel]}</th><th>${ant.k<0?"Abertura":MF[ant.k]}</th><th>Variação</th><th style="text-align:left">De onde vem</th></tr></thead><tbody>${L.map((l,i)=>linha(l,LA[i])).join("")}</tbody></table></div>`;
  } else {
    const on=k=>k<=T.ult, mv=T.mv, S=f=>sum(mv.filter((_,k)=>on(k)).map(f)), fim=T.pts[T.ult+1], cel=(v,vis=true)=>`<td class="${!vis||!v?"dim":v<0?"neg":""}">${!vis?"—":nd(v)}</td>`;
    const cab=(x="")=>`<thead><tr><th>Valores em R$</th>${x}${M.map(m=>`<th>${m}</th>`).join("")}<th>Ano</th></tr></thead>`;
    const lm=(n,f,ano,cls="",t="")=>`<tr class="${cls}"><td${t?` title="${t}"`:""}>${n}</td>${mv.map((m,k)=>cel(f(m),on(k))).join("")}${cel(ano)}</tr>`;
    const Ls=T.pts.map(balLinhas), tem=c=>S(m=>Math.abs(m[c]))>=1, temAj=S(m=>Math.abs(m.aj))>0, temCap=S(m=>Math.abs(m.cap))>0;
    corpo=`<section class="panel dreano"><h2>Patrimônio líquido mês a mês <small>o resultado de cada mês vem do DRE realizado</small></h2>
      <div class="chart">${chart({labels:M,w:largo(),h:210,active:kSel,bars:[{n:"Patrimônio líquido",c:"var(--accent)",v:T.pts.slice(1).map((x,k)=>on(k)?x.PL:null)}]})}</div>
      <div class="tw"><table>${cab()}<tbody>
        ${lm("No início do mês",m=>m.ini,T.pts[0].PL)}
        ${lm("Resultado do mês (DRE)",m=>m.res,S(m=>m.res),"sub")}
        ${lm("(−) Depreciação dos bens",m=>m.dep,S(m=>m.dep),"sub")}
        ${temCap?lm("Aumento de capital",m=>m.cap,S(m=>m.cap),"sub"):""}
        ${tem("ganho")?lm("Ganho ou perda na baixa de bens",m=>m.ganho,S(m=>m.ganho),"sub"):""}
        ${tem("apo")?lm("Aportes dos sócios",m=>m.apo,S(m=>m.apo),"sub"):""}
        ${tem("ret")?lm("(−) Retiradas dos sócios",m=>m.ret,S(m=>m.ret),"sub"):""}
        ${temAj?lm('Diferença <span class="pill p-ate">conferir</span>',m=>m.aj,S(m=>m.aj),"sub","Mudança sem explicação: retirada ou aporte não registrado, ou saldo a conferir"):""}
        ${lm("PATRIMÔNIO LÍQUIDO",m=>m.fim,fim.PL,"tot")}
      </tbody></table></div>${T.cl.slice(0,T.ult+1).some(c=>!c)?`<p class="src">Meses ainda sem resultado no DRE entram com resultado zero até o fechamento em Realização.</p>`:""}</section>
    <section class="panel dreano"><h2>Balanço de ${ANO} <small>saldo no fim de cada mês; “Abertura” é o fechamento de ${ANO-1}</small></h2><div class="tw"><table>${cab("<th>Abertura</th>")}<tbody>${Ls[0].map((l,i)=>`<tr class="${l.c==="sub"?"grp":l.c||"sub"}"><td title="${esc(Ls[kSel+1][i].o||"")}">${esc(l.l)}</td>${Ls.map((x,j)=>{ const y=x[i], vis=j<=T.ult+1&&y.v!=null; return `<td class="${!vis||!y.v?"dim":y.v<0?"neg":""}"${vis&&y.est?' title="Estimado"':""}>${vis?(y.est?"≈":"")+nd(y.v):"—"}</td>`; }).join("")}${(v=>`<td class="${v<0?"neg":!v?"dim":""}">${v==null?"—":nd(v)}</td>`)(Ls[T.ult+1][i].v)}</tr>`).join("")}</tbody></table></div>
      <p class="src">A coluna Ano traz a posição de ${MF[T.ult].toLowerCase()}, o último mês com dados.${nEst?" ≈ caixa estimado: caixa anterior mais o resultado do DRE, ajustado pela variação das outras contas.":""}</p>`;
  }
  return `<section class="grid g4">
    ${kpi("Patrimônio líquido", brlK(p.PL), `${sg(dv)} ${isM?"no mês":"no ano"} · ${mm}`, p.PL<0?"cri":null)}
    ${kpi(isM?"Resultado do mês (DRE)":"Resultado do ano (DRE)", brlK(resP), isM?(p.fechado?"lucro líquido realizado":"mês ainda sem realizado no DRE"):`${p.meses} ${p.meses===1?"mês fechado":"meses fechados"}`, null)}
    ${kpi("Endividamento", end==null?"—":pc(end,0), end==null?"sem dívidas nem contas a pagar informadas":`deve ${brlK(p.PT)} para um ativo de ${brlK(p.AT)}`, end==null?null:end<=0.5?"fav":end<=0.7?"ate":"cri")}
    ${kpi("Liquidez corrente", lc==null?"—":nf2.format(lc), lc==null?"sem obrigações de curto prazo informadas":`R$ ${nf2.format(lc)} para cada R$ 1 a pagar em 12 meses`, lc==null?null:lc>=1.2?"fav":lc>=1?"ate":"cri")}
  </section>
  ${pend.length&&balPode()?`<div class="note banner">Para um patrimônio mais exato: ${pend.join(" · ")}.</div>`:""}
  ${corpo}
    <div class="actions"><button class="btn" id="balCsv">Baixar balanço (CSV)</button><span id="liveStatus" class="status" role="status"></span></div></section>`;
}
const balPode = () => !readOnly();
function balBensView(kSel){
  const ym=ymK(kSel), L=(LIVE.bal||[]).filter(b=>b.tipo==="bem").map(b=>({b, x:balBem(b,ym)})).sort((a,b)=>String(a.b.data).localeCompare(String(b.b.data)));
  const T=L.filter(r=>r.x), tb=sum(T.map(r=>r.x.bruto)), td=sum(T.map(r=>r.x.dep)), tm=sum(T.map(r=>r.x.dm));
  const ed=ui.balEd&&L.map(r=>r.b).find(b=>b.id===ui.balEd), E=n=>ed?esc(ed[n]??""):"";
  const bx=ui.balBx&&L.map(r=>r.b).find(b=>b.id===ui.balBx), dob=Object.fromEntries(balDobros().map(r=>[r.b.id,r.x]));
  const st=(b,x)=>x?brl(x.dm):`<span class="dim">${b.baixa&&String(b.baixa).slice(0,7)<=ym?`baixado em ${fmtDate(b.baixa)}${+b.venda?` por ${brl(+b.venda)}`:", sem venda"}`:"ainda não comprado"}</span>`;
  return `${Object.keys(dob).length?`<section class="note banner"><b>Compra contada duas vezes?</b> Estes bens também parecem estar como despesa no DRE. Se for a mesma compra, exclua ou troque a conta do lançamento em ${permitido("realizacao")?'<a href="#realizacao">Realização</a>':"Realização"}.
    <ul>${L.filter(r=>dob[r.b.id]).map(({b})=>{ const x=dob[b.id]; return `<li>${esc(b.nome)} (${brl(+b.valor)}): conta “${esc(x.conta)}”, ${MF[x.k].toLowerCase()} de ${x.ano}, ${brl(x.v)}${x.desc?`, ${esc(x.desc)}`:""}${balPode()?` <button class="linkbtn" data-baldob="${esc(b.id)}">São compras diferentes</button>`:""}</li>`; }).join("")}</ul></section>`:""}
  ${bx&&balPode()?`<section class="panel"><h2>Dar baixa: ${esc(bx.nome)}</h2><p class="note">Use quando o bem for vendido, perdido ou descartado. Os meses anteriores não mudam.</p><form id="bxForm" class="cform">
      <label>Data da baixa<input name="data" type="date" required min="${esc(bx.data)}" value="${bx.baixa?esc(bx.baixa):today()}"></label>
      <label>Valor recebido (R$)<input name="venda" inputmode="decimal" placeholder="0,00 se não vendeu" style="width:150px" value="${+bx.venda?nf2.format(+bx.venda):""}"></label>
      <button class="btn pri" type="submit">Dar baixa</button><button class="btn" type="button" data-balbx="">Cancelar</button></form></section>`:""}
  <section class="panel"><h2>Bens e equipamentos <small>imobilizado e depreciação · posição em ${MF[kSel].toLowerCase()}/${ANO}</small></h2>
    ${balPode()?`<form id="balForm" class="cform" data-baltipo="bem">
      <label class="grow">Bem<input name="nome" required value="${E("nome")}" placeholder="${BAL_EX.bem}"></label>
      <label>Categoria<select name="cat">${BENS_CAT.map(([c,v])=>`<option data-vida="${v}" ${ed&&ed.cat===c?"selected":""}>${c}</option>`).join("")}</select></label>
      <label>Data de compra<input name="data" type="date" required value="${E("data")}"></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00" style="width:100px" value="${ed?nf2.format(+ed.valor):""}"></label>
      <label>Vida útil (meses)<input name="vida" type="number" min="12" max="600" value="${ed?+ed.vida:120}" style="width:80px"></label>
      <button class="btn pri" type="submit">${ed?"Salvar":"Adicionar"}</button>${ed?`<button class="btn" type="button" data-baled="">Cancelar</button>`:""}</form>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Bem</th><th style="text-align:left">Categoria</th><th>Compra</th><th>Valor</th><th>Vida útil</th><th>Depreciação/mês</th><th>Depreciação acumulada</th><th>Valor líquido</th>${balPode()?"<th></th>":""}</tr></thead><tbody>
      ${L.map(({b,x})=>`<tr><td>${esc(b.nome)}</td><td style="text-align:left" class="dim">${esc(b.cat||"")}</td><td>${fmtDate(b.data)}</td><td>${brl(+b.valor)}</td><td>${b.vida} meses</td><td>${st(b,x)}</td><td>${x?brl(x.dep):"—"}</td><td>${x?brl(x.liq):"—"}</td>${balPode()?`<td><button class="linkbtn" data-baled="${esc(b.id)}">Editar</button> ${b.baixa?`<button class="linkbtn" data-balbxdel="${esc(b.id)}">Desfazer baixa</button>`:`<button class="linkbtn" data-balbx="${esc(b.id)}">Dar baixa</button>`} <button class="linkbtn" data-baldel="${esc(b.id)}">Excluir</button></td>`:""}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td></td><td>${brl(tb)}</td><td></td><td>${brl(tm)}</td><td>${brl(td)}</td><td>${brl(tb-td)}</td>${balPode()?"<td></td>":""}</tr>
    </tbody></table></div>`:`<p class="note">Nenhum bem cadastrado. Cadastre ${BAL_EX.vazio}: o balanço passa a mostrar o imobilizado e a depreciação de cada mês.</p>`}
    <p class="src">Depreciação linear a partir do mês seguinte à compra. Vida útil sugerida por categoria (equipamentos, móveis e instalações 10 anos; veículos e informática 5 anos), ajustável. ${tm?`A depreciação de ${brl(tm)}/mês não está no DRE e é descontada no balanço.`:""} Bem cadastrado aqui não deve ser lançado também como despesa no DRE, para não contar duas vezes; a plataforma avisa quando encontra os dois. O valor recebido na venda do bem também não deve entrar como receita.</p>
    <span id="liveStatus" class="status" role="status"></span></section>`;
}
function balDividasView(kSel){
  const ym=ymK(kSel), L=(LIVE.bal||[]).filter(d=>d.tipo==="divida").map(d=>({d, x:balDivida(d,ym), f:balDivida(d,ymAdd(ym,12))})).sort((a,b)=>String(a.d.data).localeCompare(String(b.d.data)));
  const ts=sum(L.map(r=>r.x?r.x.saldo:0)), tcp=sum(L.map(r=>r.x?r.x.saldo-(r.f?r.f.saldo:0):0)), tp=sum(L.map(r=>r.x&&r.x.pagas<r.x.N?r.x.pmt:0));
  const ed=ui.balEd&&L.map(r=>r.d).find(d=>d.id===ui.balEd), E=n=>ed?esc(ed[n]??""):"";
  return `<section class="panel"><h2>Empréstimos e financiamentos <small>saldo devedor · posição em ${MF[kSel].toLowerCase()}/${ANO}</small></h2>
    ${balPode()?`<form id="balForm" class="cform" data-baltipo="divida">
      <label class="grow">Credor / contrato<input name="credor" required value="${E("credor")}" placeholder="${BAL_EX.div}"></label>
      <label>Contratação<input name="data" type="date" required value="${E("data")}"></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00" style="width:110px" value="${ed?nf2.format(+ed.valor):""}"></label>
      <label>Parcelas<input name="parcelas" type="number" min="1" max="360" required style="width:70px" value="${E("parcelas")}"></label>
      <label>Juros % a.m.<input name="taxa" inputmode="decimal" placeholder="opcional" style="width:80px" value="${ed&&ed.taxa?String(ed.taxa).replace(".",","):""}"></label>
      <label>Carência (meses)<input name="carencia" type="number" min="0" max="60" value="${ed?+ed.carencia||0:0}" style="width:70px"></label>
      <button class="btn pri" type="submit">${ed?"Salvar":"Adicionar"}</button>${ed?`<button class="btn" type="button" data-baled="">Cancelar</button>`:""}</form>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Contrato</th><th>Contratação</th><th>Valor</th><th>Parcela estimada</th><th>Parcelas pagas</th><th>Saldo devedor</th><th>Vence em 12 meses</th>${balPode()?"<th></th>":""}</tr></thead><tbody>
      ${L.map(({d,x,f})=>`<tr><td>${esc(d.credor)}</td><td>${fmtDate(d.data)}</td><td>${brl(+d.valor)}</td><td>${x?brl(x.pmt):"—"}</td><td>${x?`${x.pagas} de ${x.N}`:'<span class="dim">ainda não contratado</span>'}</td><td>${x?brl(x.saldo):"—"}</td><td>${x?brl(x.saldo-(f?f.saldo:0)):"—"}</td>${balPode()?`<td><button class="linkbtn" data-baled="${esc(d.id)}">Editar</button> <button class="linkbtn" data-baldel="${esc(d.id)}">Excluir</button></td>`:""}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td></td><td>${brl(tp)}</td><td></td><td>${brl(ts)}</td><td>${brl(tcp)}</td>${balPode()?"<td></td>":""}</tr>
    </tbody></table></div>`:`<p class="note">Nenhum contrato cadastrado. Cadastre empréstimos e financiamentos (banco, máquinas, veículos): o balanço separa o que vence em 12 meses (curto prazo) do restante.</p>`}
    <p class="src">Com juros informados, o saldo segue a tabela Price (parcelas iguais); sem juros, amortização linear. A primeira parcela vence no mês seguinte ao fim da carência. Para conferir, compare o saldo com o extrato do banco.</p>
    <span id="liveStatus" class="status" role="status"></span></section>`;
}
const balSoc = () => (LIVE.bal||[]).filter(d=>d.tipo==="socio");
function balSociosView(){
  const L=balSoc().filter(d=>+String(d.data).slice(0,4)===ANO).sort((a,b)=>String(a.data).localeCompare(String(b.data))), ed=ui.balEd&&balSoc().find(d=>d.id===ui.balEd), T=m=>sum(L.filter(d=>d.mov===m).map(d=>d.valor)), ret=T("retirada"), apo=T("aporte");
  return `<section class="panel"><h2>Retiradas e aportes dos sócios <small>${ANO}</small></h2>
    <p class="note"><b>Retirada:</b> lucro que a empresa distribuiu aos sócios. <b>Aporte:</b> dinheiro que os sócios colocaram na empresa. Pró-labore não entra aqui: ele é despesa e já está no DRE.</p>
    ${balPode()?`<form id="balForm" class="cform" data-baltipo="socio">
      <label>Tipo<select name="mov"><option value="retirada">Retirada de lucro</option><option value="aporte" ${ed&&ed.mov==="aporte"?"selected":""}>Aporte</option></select></label>
      <label>Data<input name="data" type="date" required value="${ed?esc(ed.data):""}"></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00" style="width:110px" value="${ed?nf2.format(+ed.valor):""}"></label>
      <label class="grow">Sócio ou observação<input name="obs" maxlength="80" placeholder="opcional" value="${ed?esc(ed.obs||""):""}"></label>
      <button class="btn pri" type="submit">${ed?"Salvar":"Adicionar"}</button>${ed?`<button class="btn" type="button" data-baled="">Cancelar</button>`:""}</form>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Data</th><th style="text-align:left">Tipo</th><th style="text-align:left">Sócio ou observação</th><th>Valor</th>${balPode()?"<th></th>":""}</tr></thead><tbody>
      ${L.map(d=>`<tr><td>${fmtDate(d.data)}</td><td style="text-align:left">${d.mov==="aporte"?"Aporte":"Retirada de lucro"}</td><td style="text-align:left" class="dim">${esc(d.obs||"—")}</td><td class="${d.mov==="aporte"?"":"neg"}">${brl(d.mov==="aporte"?+d.valor:-d.valor)}</td>${balPode()?`<td><button class="linkbtn" data-baled="${esc(d.id)}">Editar</button> <button class="linkbtn" data-baldel="${esc(d.id)}">Excluir</button></td>`:""}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td style="text-align:left">aportes ${brl(apo)} · retiradas ${brl(ret)}</td><td class="${apo-ret<0?"neg":""}">${brl(apo-ret)}</td>${balPode()?"<td></td>":""}</tr>
    </tbody></table></div>`:`<p class="note">Nenhuma retirada ou aporte registrado em ${ANO}.</p>`}
    <p class="src">Se o Fluxo de caixa do mês já estiver preenchido, a retirada ou o aporte também precisa estar lá. Se o aporte virou capital no contrato social, registre só em Outros saldos, na linha Capital social, e não aqui.</p>
    <span id="liveStatus" class="status" role="status"></span></section>`;
}
function balSugLinha(id){ // sugestão do DRE para confirmar, embaixo do nome da conta
  if(!["folha","impostos"].includes(id)||!balPode()) return "";
  const L=balSugMeses(id), u=L[L.length-1], n=(LIVE.bal||[]).filter(s=>s.tipo==="saldo"&&s.conta===id&&s.sug&&s.ym>=ymK(-1)&&s.ym<=ymK(11)).length;
  return `${u?`<br><button class="linkbtn" data-balsug="${id}" title="${esc(L.map(x=>`${x.k<0?"Abertura":M[x.k]}: ${brl(x.v)}`).join(" · "))}">Usar sugestão do DRE (${L.length===1?"1 mês":L.length+" meses"}; ${u.k<0?"abertura":M[u.k]}: ${brl(u.v)})</button>`:""}${n?`<br><button class="linkbtn" data-balsugdel="${id}">Desfazer sugestões (${n})</button>`:""}`;
}
function balCel(id,k,T){ // {v: valor digitado, ph: valor herdado ou automático, trava}
  if(id==="caixa"){ const p=T.pts[k+1], cx=cxAno(ANO); if(k<0){ const d=manDoc("caixa"); return {v:d&&d.si!=null?+d.si:null, ph:p.caixa}; }
    const s=balSaldo("caixa",ymK(k)); return cx.mov[k]?{v:null, ph:p.caixa, trava:"Vem do Fluxo de caixa"}:{v:s&&s.exato?s.v:null, ph:k<=T.ult?p.caixa:null}; }
  if(id==="lucros_ant"){ const s=T.pts[0].S.lucros_ant; return {v:s?s.v:null, ph:T.pts[0].lucros}; }
  const s=T.pts[k+1].S[id]; return {v:s&&s.exato?s.v:null, ph:s&&!s.exato?s.v:null};
}
const balPh = c => c.ph==null?"":nd(c.ph);
function balSaldosView(T){
  const cols=[-1,...M.map((_,k)=>k)], ro=!balPode();
  const grupos=[["ac","A empresa tem"],["pc","A empresa deve"],["pl","Sócios"]];
  return `<section class="panel"><h2>Outros saldos <small>saldo no fim de cada mês de ${ANO}</small></h2>
    <p class="note">Preencha só quando o valor mudar: ele vale para os meses seguintes até ser atualizado. Em cinza, o valor herdado ou calculado pela plataforma. “Abertura” é o saldo com que o ano começa (31/12/${ANO-1}). Para apagar, deixe a célula vazia.</p>
    <div class="tw"><table class="balgrid mgrid"><thead><tr><th>Conta</th>${cols.map(k=>`<th>${k<0?"Abertura":M[k]}</th>`).join("")}</tr></thead><tbody>
    ${grupos.map(([g,gn])=>`<tr class="sub"><td colspan="${cols.length+1}">${gn}</td></tr>`+Object.entries(BAL_CONTAS).filter(([,c])=>c.g===g).map(([id,c])=>`<tr><td title="${esc(c.d)}">${esc(c.n)}<br><small class="dim">${esc(c.d)}</small>${balSugLinha(id)}</td>${cols.map(k=>{ if(id==="lucros_ant"&&k>=0) return "<td></td>"; const ym=ymK(k), x=balCel(id,k,T);
      return `<td><input class="bcel" id="bc_${id}_${ym}" data-conta="${id}" data-ym="${id==="lucros_ant"&&T.pts[0].S.lucros_ant?T.pts[0].S.lucros_ant.ym:ym}" data-k="${k}" inputmode="decimal" ${ro||x.trava?"disabled":""} ${x.trava?`title="${x.trava}"`:""} value="${x.v==null?"":nf2.format(x.v).replace(/,00$/,"")}" placeholder="${balPh(x)}" aria-label="${esc(c.n)}, ${k<0?"abertura":MF[k]}"></td>`; }).join("")}</tr>`).join("")).join("")}
    </tbody></table></div><span id="liveStatus" class="status" role="status"></span>
    <p class="src">Onde encontrar: ${BAL_EX.fonte}; fornecedores, folha e impostos pelas contas a pagar do mês seguinte; capital social pelo contrato social.</p></section>`;
}
function balAtualiza(){ // recalcula a faixa e os valores em cinza sem mexer no que está sendo digitado
  const r=document.getElementById("balRes"); if(!r) return; r.innerHTML=balResumo();
  const T=balSerie(ANO); document.querySelectorAll(".bcel[data-conta]").forEach(i=>i.placeholder=balPh(balCel(i.dataset.conta,+i.dataset.k,T)));
}
const numBR = s => { s=String(s||"").trim(); if(!s) return null; const v=parseFloat(s.replace(/[R$\s]/g,"").replace(/\./g,"").replace(",",".")); return isNaN(v)?NaN:v; };
function bindBalanco(){
  const main=document.getElementById("main");
  main.querySelectorAll("[data-balaba]").forEach(b=>b.onclick=()=>{ ui.balAba=b.dataset.balaba; ui.balEd=ui.balBx=null; rerenderKeep(); });
  main.querySelectorAll("[data-balgo]").forEach(b=>b.onclick=()=>{ const g=b.dataset.balgo; ui.balEd=ui.balBx=null; ui.balAba=["bens","dividas","socios"].includes(g)?g:"saldos"; render(); if(ui.balAba==="saldos"){ const c=document.querySelector(`.bcel[data-conta="${g}"]:not(:disabled)`); if(c) c.focus(); } });
  main.querySelectorAll("[data-baled]").forEach(b=>b.onclick=()=>{ ui.balEd=b.dataset.baled||null; ui.balDel=ui.balBx=null; rerenderKeep(); const f=document.getElementById("balForm"); if(ui.balEd&&f){ f.scrollIntoView({block:"center"}); f.elements[0].focus(); } });
  const muda=(id,p,msg)=>write(async()=>{ await LIVE.db.doc("balanco/"+id).update({...p, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}); ui.balBx=null; rerenderKeep(); }, msg);
  main.querySelectorAll("[data-balbx]").forEach(b=>b.onclick=()=>{ ui.balBx=b.dataset.balbx||null; ui.balEd=ui.balDel=null; rerenderKeep(); const x=document.getElementById("bxForm"); if(x){ x.scrollIntoView({block:"center"}); x.elements.data.focus(); } });
  main.querySelectorAll("[data-balbxdel]").forEach(b=>b.onclick=()=>muda(b.dataset.balbxdel,{baixa:null,venda:null},"Baixa desfeita. Balanço recalculado."));
  main.querySelectorAll("[data-baldob]").forEach(b=>b.onclick=()=>muda(b.dataset.baldob,{semDobro:true},"Aviso retirado."));
  const bf=document.getElementById("bxForm");
  if(bf) bf.onsubmit=e=>{ e.preventDefault(); const v=numBR(bf.elements.venda.value)??0; if(!(v>=0)){ setStatus("Valor inválido: use números, ex.: 12.500,00", true); return; } muda(ui.balBx,{baixa:bf.elements.data.value,venda:v},"Baixa registrada. Balanço recalculado."); };
  main.querySelectorAll("[data-balsug]").forEach(b=>b.onclick=()=>{ const c=b.dataset.balsug, L=balSugMeses(c); b.disabled=true;
    write(async()=>{ for(const x of L) await LIVE.db.doc(`balanco/saldo_${c}_${x.ym}`).set({tipo:"saldo", conta:c, ym:x.ym, valor:x.v, sug:true, criadoEm:Date.now(), criadoPor:LIVE.me}); rerenderKeep(); }, "Sugestões salvas. Balanço recalculado."); });
  main.querySelectorAll("[data-balsugdel]").forEach(b=>b.onclick=()=>{ const c=b.dataset.balsugdel, L=(LIVE.bal||[]).filter(s=>s.tipo==="saldo"&&s.conta===c&&s.sug&&s.ym>=ymK(-1)&&s.ym<=ymK(11)); b.disabled=true;
    write(async()=>{ for(const s of L) await LIVE.db.doc("balanco/"+s.id).delete(); rerenderKeep(); }, "Sugestões desfeitas."); });
  const f=document.getElementById("balForm");
  if(f){ const cat=f.querySelector('[name="cat"]'), vida=f.querySelector('[name="vida"]'); if(cat&&vida) cat.onchange=()=>{ vida.value=cat.selectedOptions[0].dataset.vida; };
    f.onsubmit=e=>{ e.preventDefault(); const fd=Object.fromEntries(new FormData(f)); const t=f.dataset.baltipo, valor=numBR(fd.valor);
      if(!(valor>0)){ setStatus("Informe um valor válido.", true); return; }
      const d=t==="bem"?{tipo:"bem", nome:fd.nome.trim(), cat:fd.cat, data:fd.data, valor, vida:+fd.vida||120}
        :t==="socio"?{tipo:"socio", mov:fd.mov, data:fd.data, valor, obs:fd.obs.trim()}
        :{tipo:"divida", credor:fd.credor.trim(), data:fd.data, valor, parcelas:+fd.parcelas||1, taxa:numBR(fd.taxa)||0, carencia:+fd.carencia||0};
      const at=ui.balEd&&(LIVE.bal||[]).find(x=>x.id===ui.balEd);
      if(t==="bem"&&at&&at.baixa&&fd.data>at.baixa){ setStatus("A data de compra não pode ser depois da baixa.", true); return; }
      write(async()=>{ if(at){ const {id,...a}=at; await LIVE.db.doc("balanco/"+id).set({...a, ...d, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}); } else await LIVE.db.collection("balanco").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}); ui.balEd=null; rerenderKeep(); }, at?"Alteração salva. Balanço recalculado.":(t==="bem"?"Bem cadastrado":t==="socio"?"Movimento registrado":"Contrato cadastrado")+(t==="socio"&&+fd.data.slice(0,4)!==ANO?` em ${fd.data.slice(0,4)}: troque o ano no topo para ver.`:". Balanço recalculado.")); }; }
  main.querySelectorAll("[data-baldel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.baldel;
    if(ui.balDel!==id){ ui.balDel=id; b.textContent="Confirmar exclusão"; b.classList.add("danger"); return; }
    ui.balDel=null; write(async()=>{ await LIVE.db.doc("balanco/"+id).delete(); rerenderKeep(); }, "Excluído."); });
  main.querySelectorAll(".bcel").forEach(inp=>inp.onchange=()=>{ const v=numBR(inp.value), id=`saldo_${inp.dataset.conta}_${inp.dataset.ym}`;
    if(Number.isNaN(v)){ setStatus("Valor inválido: use números, ex.: 12.500,00", true); return; }
    if(inp.dataset.conta==="caixa"&&inp.dataset.k==="-1"){ manSalvar("caixa", d=>{ d.si=v; }, "Saldo salvo. Balanço recalculado.").then(balAtualiza); return; }
    write(()=> v==null ? LIVE.db.doc("balanco/"+id).delete() : LIVE.db.doc("balanco/"+id).set({tipo:"saldo", conta:inp.dataset.conta, ym:inp.dataset.ym, valor:v, criadoEm:Date.now(), criadoPor:LIVE.me}), "Saldo salvo. Balanço recalculado.").then(balAtualiza); });
  const cx=document.getElementById("balCsv");
  if(cx) cx.onclick=async()=>{ const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const T=balSerie(ANO), Ps=T.pts.slice(0,T.ult+2), Ls=Ps.map(balLinhas), mv=T.mv.slice(0,T.ult+1);
    const q=v=>`"${String(v??"").replace(/"/g,'""')}"`, n=v=>v==null?"":String(Math.round(v*100)/100).replace(".",",");
    const csv="\ufeff"+[["Conta","Abertura",...mv.map((_,k)=>MF[k])].map(q).join(";"), ...Ls[0].map((l,i)=>[q(l.l),...Ls.map(x=>n(x[i].v))].join(";")), "", q("Patrimônio líquido mês a mês"),
      ...[["No início do mês","ini"],["Resultado do mês (DRE)","res"],["(−) Depreciação dos bens","dep"],["Aumento de capital","cap"],["Ganho ou perda na baixa de bens","ganho"],["Aportes dos sócios","apo"],["(−) Retiradas dos sócios","ret"],["Diferença a conferir","aj"],["Patrimônio líquido","fim"]].map(([l,c])=>[q(l),"",...mv.map(m=>n(m[c]))].join(";"))].join("\n");
    try{ await dl.save({filename:`balanco-${slugId(CFG.empresa.nome)}-${ANO}.csv`, data:csv}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); } };
}
