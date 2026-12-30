/* ================= Estrutura da empresa (vem da base de cada empresa) e motor de cálculo ================= */
const PAPEIS = [["receita","Receita"],["imposto","Impostos sobre vendas"],["cmv","Custo da mercadoria / serviço"],["fixa","Despesa operacional"],["financeira","Despesa financeira"]];
const PAPEL_DRE = {receita:"RECEITA BRUTA", imposto:"(-) Impostos", cmv:"(-) Custo dos Serviços Prestados (CSP)", financeira:"(-) Despesas Financeiras"};
const CORES = ["var(--c1)","var(--c2)","var(--c3)","var(--c4)","var(--c5)"];
let CFG = null;                 // {empresa, estrutura, regras, mapCA, fichas}
let B = {contas:[], ca:{}, cost:{}};
let GRUPOS = [], GN = {}, G2DRE = {}, CONTA = {}, DERIVED = new Set(), LANC_CONTAS = [], ROW2CONTA = {}, CANAIS = [], ANO_HIST = new Date().getFullYear(), FICHA = null;
let COMPRAS = {id:"compras", g:"", n:"Compras de materiais e licenças"};
let CATS = [];
function applyConfig(){
  const E = CFG.estrutura || {grupos:[],contas:[]};
  GRUPOS = E.grupos.map(g=>[g.id, g.nome]); GN = Object.fromEntries(GRUPOS);
  G2DRE = Object.fromEntries(E.grupos.map(g=>[g.id, PAPEL_DRE[g.papel] || g.dre || g.nome]));
  B = {contas: E.contas.filter(c=>!c.inativa), ca: (CFG.mapCA && CFG.mapCA.map) || {}, cost: (CFG.fichas && CFG.fichas.custos) || {}};
  CONTA = Object.fromEntries(B.contas.map(c=>[c.id,c]));
  CANAIS = (E.canais||[]).filter(c=>CONTA[c.receita]).map((c,i)=>({...c, cor: CORES[i%CORES.length]}));
  FICHA = E.cmvFicha && E.cmvFicha.ativo ? E.cmvFicha : null;
  DERIVED = new Set(FICHA ? [...CANAIS.map(c=>c.cmv).filter(Boolean), FICHA.estoque].filter(Boolean) : []);
  const cmvG = E.grupos.find(g=>g.papel==="cmv");
  COMPRAS = {id:"compras", g: cmvG ? cmvG.id : "", n:"Compras de materiais e licenças"};
  LANC_CONTAS = [...B.contas.filter(c=>!DERIVED.has(c.id)), ...(FICHA ? [COMPRAS] : [])];
  ROW2CONTA = Object.fromEntries(B.contas.filter(c=>c.row).map(c=>[c.row, FICHA && c.id===FICHA.estoque ? "compras" : c.id]));
  ANO_HIST = +(CFG.empresa && CFG.empresa.anoInicial) || new Date().getFullYear();
  const fixas = E.grupos.filter(g=>g.papel==="fixa").map(g=>G2DRE[g.id]);
  CATS = [...fixas, PAPEL_DRE.cmv, PAPEL_DRE.financeira, PAPEL_DRE.receita, PAPEL_DRE.imposto];
  Object.keys(_realCache).forEach(k=>delete _realCache[k]); Object.keys(_planCache).forEach(k=>delete _planCache[k]);
}
const contaNome = id => id==="compras" ? COMPRAS.n : (CONTA[id] ? CONTA[id].n : "");
const pad2 = n => String(n).padStart(2,"0");
const ymKey = (ano,m) => ano+"-"+pad2(m);
const r2 = v => Math.round((+v||0)*100)/100;
const zeros = () => Array(12).fill(0);
const METODOS = [["media","Média da janela"],["sazonal","Mesmo mês do ano anterior"],["ultimo","Último mês realizado"],["pct","% da receita"],["fixo","Valor fixo mensal"],["contratos","Contratos: receita líquida (automático)"],["equipe","Equipe (automático)"],["zero","Zerado"]];
/* Equipe → Planejamento: todo o time entra na meta pela conta de cada pessoa (custo integral).
   Cada pessoa tem um período total e períodos em projeto; com "expurgar" ligado, sai do orçamento só o custo pago pelas bolsas dos projetos. */
const EQ_FIXAS = ["Despesa fixa","A2 · Equipe"];
const eqYm = d => d ? (+d.slice(0,4))*12 + (+d.slice(5,7)-1) : null;
function eqPeriodos(e){
  if (Array.isArray(e.periodos)) return e.periodos.filter(p=>p && p.alvo && p.alvo!=="estrutura");
  return e.alvo && e.alvo!=="estrutura" ? [{alvo:e.alvo, inicio:e.inicio||null, fim:e.fim||null}] : [];
}
const eqFixo = e => !!e && !eqPeriodos(e).length;   // nunca coberto por projeto
const eqExpurga = () => (LIVE.pfDoc||{}).expurgarProjetos !== false;
const eqContasOpc = () => B.contas.filter(c=>["fixa","cmv"].includes(grupoPapel(c.g)));
function eqContaPadrao(e){
  if (e.conta && CONTA[e.conta]) return e.conta;
  const fx = B.contas.filter(c=>grupoPapel(c.g)==="fixa");
  const dir = /\b(ceo|cto|cfo|coo|diretor|diretora|s[oó]cio|s[oó]cia|presidente)\b/i.test(e.funcao||"") ? fx.find(c=>/pr[oó][\s-]?labore/i.test(c.n)) : null;
  const bol = /bolsa/i.test((e.rubrica||"")+" "+(e.funcao||"")) ? fx.find(c=>/bolsa/i.test(c.n)) : null;
  return (dir || bol || fx.find(c=>/sal[aá]rio/i.test(c.n)) || fx[0] || {}).id || null;
}
/* 12 meses do ano: null fora do período da pessoa; senão {v, alvo} (alvo = projeto ou serviço do mês, ou "estrutura"; prj = está em projeto; quanto a bolsa paga vem de eqBolsa). Time de serviço não é expurgado: quem paga é a receita do contrato */
function eqMeses(e, ano){
  const a=eqYm(e.inicio), b=eqYm(e.fim), ps=eqPeriodos(e);
  return Array.from({length:12},(_,i)=>{ const k=ano*12+i; if (!((a==null||k>=a) && (b==null||k<=b))) return null;
    const p=ps.find(p=>{ const x=eqYm(p.inicio||e.inicio), y=eqYm(p.fim||e.fim); return (x==null||k>=x) && (y==null||k<=y); });
    return {v:+e.mensal||0, alvo:p?p.alvo:"estrutura", prj:!!p && p.tipo!=="servico"}; });
}
/* Quanto do time de um projeto a bolsa paga (0 a 1): verba da rubrica A ÷ custo do time no projeto inteiro.
   Se a margem da rubrica A é dinheiro (contrato direto), não há bolsa: o time fica no orçamento, porque a receita entra em dinheiro. O que passa da verba também fica. */
let _bolKey=null, _bol={};
function eqBolsa(id){
  const key=(LIVE.eqVer||0)+"|"+(LIVE.ctVer||0);
  if (key!==_bolKey){ _bolKey=key; _bol={}; }
  if (_bol[id]) return _bol[id];
  const p=(LIVE.projetos||[]).find(x=>x.id===id) || (LIVE.servicos||[]).find(x=>x.id===id); if (!p) return {verba:0, custo:0, f:0};
  const verba=(pfLiquida(p.ficha, +p.valor||0).benL.find(b=>b.k==="A")||{v:0}).v;
  let a=null, b=null;
  for (const e of (LIVE.equipe||[])) for (const q of eqPeriodos(e)) if (q.alvo===id){ const x=eqYm(q.inicio||e.inicio||p.inicio), y=eqYm(q.fim||e.fim||p.fim); if (x!=null) a=a==null?x:Math.min(a,x); if (y!=null) b=b==null?y:Math.max(b,y); }
  let custo=0; if (a!=null) for (let k=a; k<=Math.min(b??a+11, a+119); k++) custo+=custoTimeMes(id,k);
  return (_bol[id] = {verba, custo, f: custo>0 ? Math.min(1, verba/custo) : 0});
}
const eqCoberto = m => m && m.alvo!=="estrutura" ? m.v*eqBolsa(m.alvo).f : 0;
const eqSai = m => { const c=eqCoberto(m); return c && benExp((LIVE.projetos||[]).find(x=>x.id===m.alvo) || (LIVE.servicos||[]).find(x=>x.id===m.alvo)) ? c : 0; };   // expurgado junto com a receita da bolsa
function eqPlanAno(ano){
  const out = {};
  for (const e of (LIVE.equipe||[])){ const id=eqContaPadrao(e); if (!id) continue; const ms=eqMeses(e,ano), v=(out[id] ||= zeros());
    ms.forEach((m,i)=>{ if (m) v[i] += m.v - eqSai(m); }); }
  for (const id of Object.keys(out)) if (!out[id].some(Boolean)) delete out[id];
  return out;
}
function eqResumoAno(ano){
  const integral=zeros(), coberto=zeros(), sai=zeros();
  for (const e of (LIVE.equipe||[])) eqMeses(e,ano).forEach((m,i)=>{ if(!m) return; integral[i]+=m.v; coberto[i]+=eqCoberto(m); sai[i]+=eqSai(m); });
  const t=a=>a.reduce((s,x)=>s+x,0), it=t(integral), ct=t(coberto), st=t(sai);
  return {integral, coberto, sai, it, ct, st, lancado: it-st};
}
/* Contratos → Planejamento: só a receita líquida (soma das margens, pfLiquida). Dinheiro entra sempre, pela vigência.
   Benefício entra junto com a despesa dele, ou os dois saem (benExp). Bolsa: vale o que o time alocado usa, nos mesmos meses do custo; o que sobra da verba é saldo a usar. */
const contaDespBen = canal => { const cs=B.contas.filter(c=>grupoPapel(c.g)==="cmv"); return (cs.find(c=>/licen|infra|software/i.test(c.n)) || cs.find(c=>c.id===(canal||{}).cmv) || cs[0] || B.contas.find(c=>grupoPapel(c.g)==="fixa") || {}).id || null; };
function ctContratos(ano){
  if (LIVE.projetos==null || LIVE.servicos==null) return [];
  const soma=a=>a.reduce((s,v)=>s+v,0);
  return pfItens(true).filter(x=>x.tipo==="ativo" && !["proposta","cancelado"].includes(x.d.status)).map(x=>{
    const q=pfLiquida(x.f, x.valor, x.serv), bruto=pfReceitaAno(x,ano), parte=t=>(bruto||zeros()).map(v=>x.valor?v*t/x.valor:0);
    const outros=q.benL.filter(b=>b.k!=="A"), verba=(q.benL.find(b=>b.k==="A")||{v:0}).v, bol=eqBolsa(x.id), bolsa=zeros();
    if (verba) for (const e of (LIVE.equipe||[])) eqMeses(e,ano).forEach((m,i)=>{ if (m && m.alvo===x.id) bolsa[i]+=eqCoberto(m); });
    const din=parte(q.din), benO=parte(outros.reduce((s,b)=>s+b.v,0)), despO=parte(outros.reduce((s,b)=>s+b.desp,0)), exp=benExp(x.d);
    const ben=benO.map((v,i)=>v+bolsa[i]), desp=despO.map((v,i)=>v+bolsa[i]), m=din.map((v,i)=>v+(exp?0:ben[i]));
    const canal=CANAIS.find(c=>c.id===x.d.linha) || CANAIS.find(c=>c.id===(x.serv?linhaServico():linhaProjeto()));
    return {x, q, exp, semVig:!bruto, din, ben, desp, despO, m, dinAno:soma(din), benAno:soma(ben), despAno:soma(desp), ano:soma(m), saldoBolsa:Math.max(0,verba-bol.custo*bol.f), conta:(canal||{}).receita||null, contaDesp:contaDespBen(canal)}; });
}
function ctPlanAno(ano){
  const rec={}, ben={}, desp=[], add=(o,k,m)=>{ const v=(o[k] ||= zeros()); m.forEach((x,i)=>v[i]+=x); };
  for (const c of ctContratos(ano)) if (c.conta){
    if (c.ano) add(rec, c.conta, c.m);
    if (!c.exp && c.benAno) add(ben, c.conta, c.ben);
    if (!c.exp && c.contaDesp && c.despO.some(Boolean)) desp.push({conta:c.contaDesp, rev:c.conta, m:c.despO}); }
  return {rec, ben, desp};
}
const grupoPapel = g => ((CFG.estrutura.grupos.find(x=>x.id===g))||{}).papel;
const recOperacionais = () => { const ids = CANAIS.map(c=>c.receita); return ids.length ? ids : B.contas.filter(c=>grupoPapel(c.g)==="receita" && !c.naoOperacional).map(c=>c.id); };
const PCT_REF = id => { const c=CONTA[id]; if (c && c.ref && c.ref.length) return c.ref; const ch=CANAIS.find(k=>k.cmv===id||(k.deducoes||[]).includes(id)); return ch ? [ch.receita] : recOperacionais(); };
const defMetodo = id => { const c=CONTA[id]; if (c && c.met) return c.met; const p=grupoPapel(c && c.g); if (p==="receita") return "media"; if (p==="imposto") return "pct"; if (CANAIS.some(k=>k.cmv===id||(k.deducoes||[]).includes(id))) return "pct"; return "media"; };

/* Realizado: histórico importado da planilha (por ano) sobreposto, conta a conta e mês a mês, pelos lançamentos */
const _realCache = {};
function realYear(ano){
  const key = ano+"|"+(LIVE.lancVer||0)+"|"+(LIVE.cfgVer||0);
  if (_realCache[key]) return _realCache[key];
  const H = (LIVE.hist[ano] && LIVE.hist[ano].real) || {};
  const R={}, imp={};
  for (const c of B.contas){ R[c.id] = H[c.id] ? H[c.id].slice() : zeros(); imp[c.id]=Array(12).fill(false); }
  const acc={};
  for (const l of (LIVE.lanc||[])){ if (+l.ano!==ano) continue; const i=(+l.mes)-1; if(i<0||i>11) continue; (acc[l.conta] ||= Array(12).fill(null)); acc[l.conta][i]=(acc[l.conta][i]||0)+(+l.valor||0); }
  for (const [id,arr] of Object.entries(acc)){ if (!R[id]) continue; arr.forEach((v,i)=>{ if(v!=null){ R[id][i]=r2(v); imp[id][i]=true; } }); }
  if (FICHA){
    const chs = CANAIS.filter(c=>c.cmv && R[c.cmv]);
    for (let i=0;i<12;i++){
      const s = LIVE.saipos && LIVE.saipos[ymKey(ano,i+1)], comp = acc.compras ? acc.compras[i] : null;
      if (s && chs.length){ const T=+s.teorico||0, tot=chs.reduce((t,c)=>t+R[c.receita][i],0);
        chs.forEach(c=>{ R[c.cmv][i]=r2(tot?T*R[c.receita][i]/tot:T/chs.length); imp[c.cmv][i]=true; }); }
      if (comp!=null && FICHA.estoque && R[FICHA.estoque]){ R[FICHA.estoque][i]=r2(comp-chs.reduce((t,c)=>t+R[c.cmv][i],0)); imp[FICHA.estoque][i]=true; }
    }
  }
  const ops = recOperacionais();
  const closed = zeros().map((_,i)=>ops.reduce((t,id)=>t+(R[id]?R[id][i]:0),0)>0);
  const parcial = zeros().map((_,i)=>!closed[i] && B.contas.some(c=>R[c.id]&&R[c.id][i]));
  return (_realCache[key] = {R, imp, closed, parcial, compras: acc.compras||Array(12).fill(null)});
}

/* Meta: orçamento importado da planilha (se houver) ou projeção pelo histórico; depois método por conta, ajuste % e valores manuais */
function planCfg(ano){ return (LIVE.planos && LIVE.planos[ano]) || {}; }
function contaCfg(ano,id){ return (LIVE.planContas[ano] && LIVE.planContas[ano][id]) || {}; }
function baseWindow(ano, n){
  const pts=[];
  for (let y=ano-1; y>=ANO_HIST-1 && pts.length<n; y--){ const {R,closed}=realYear(y); for (let i=11;i>=0 && pts.length<n;i--) if (closed[i]) pts.push({y,i,R}); }
  return pts.reverse();
}
const _planCache = {};
function planCalc(ano){
  const key = ano+"|"+(LIVE.planVer||0)+"|"+(LIVE.lancVer||0)+"|"+(LIVE.cfgVer||0)+"|"+(LIVE.eqVer||0)+"|"+(LIVE.ctVer||0)+"|"+eqExpurga();
  if (_planCache[key]) return _planCache[key];
  const P=planCfg(ano), n=+P.janela||6, W=baseWindow(ano,n);
  const orcBase = LIVE.hist[ano] && LIVE.hist[ano].orc;
  const g = Object.fromEntries(CANAIS.map(c=>[c.receita, (+((P.cresc||{})[c.id] ?? (c.id==="ifood"?P.cresc_ifood:c.id==="anota"?P.cresc_anota:0))||0)/100]));
  const gGeral = (+P.cresc_geral||0)/100, tv = P.aprovada ? +P.travado||0 : 0;
  const out={}, meta={};
  const avg = id => W.length ? W.reduce((s,p)=>s+p.R[id][p.i],0)/W.length : 0;
  const last = id => W.length ? W[W.length-1].R[id][W[W.length-1].i] : 0;
  const prevYear = realYear(ano-1);
  const EQP = eqPlanAno(ano), {rec:CTR, ben:CTB, desp:CTD} = ctPlanAno(ano), benIn={};
  const methodOf = id => contaCfg(ano,id).metodo || (EQP[id] ? "equipe" : CTR[id] ? "contratos" : orcBase ? "planilha" : defMetodo(id));
  const lastIdx = W.length ? (W[W.length-1].y-(ano-1))*12 + W[W.length-1].i : 11;
  const steps = i => (i+12) - lastIdx;
  const order = [...B.contas.filter(c=>grupoPapel(c.g)==="receita"), ...B.contas.filter(c=>grupoPapel(c.g)!=="receita")];
  for (const c of order){
    const id=c.id, cfg=contaCfg(ano,id), met=methodOf(id); let v;
    const gr = grupoPapel(c.g)==="receita" ? (g[id] ?? gGeral) : 0;
    if (met==="planilha") v = (orcBase && orcBase[id]) ? orcBase[id].slice() : zeros();
    else if (met==="media"){ const a=avg(id); v = zeros().map((_,i)=>a*Math.pow(1+gr,steps(i))); }
    else if (met==="sazonal"){ const a=avg(id); v = zeros().map((_,i)=>{ const s=prevYear.closed[i]?prevYear.R[id][i]:null; return (s==null?a:s)*Math.pow(1+gr,12); }); }
    else if (met==="ultimo"){ const a=last(id); v = zeros().map(()=>a); }
    else if (met==="pct"){
      const refs=PCT_REF(id).filter(r=>CONTA[r]); const num=W.reduce((s,p)=>s+p.R[id][p.i],0), den=W.reduce((s,p)=>s+refs.reduce((t,r)=>t+p.R[r][p.i],0),0);
      const pct = cfg.pct!=null && cfg.pct!=="" ? (+cfg.pct)/100 : (den?num/den:0); meta[id]={pct};
      v = zeros().map((_,i)=>pct*refs.reduce((t,r)=>t+(out[r]?out[r][i]:0)-(benIn[r]?benIn[r][i]:0),0));   // imposto e custo em % não incidem sobre benefício
    }
    else if (met==="equipe") v = (EQP[id]||zeros()).slice();
    else if (met==="contratos") v = (CTR[id]||zeros()).slice();
    else if (met==="fixo") v = zeros().map(()=>+cfg.fixo||0);
    else v = zeros();
    // despesa dos benefícios incluídos (equipamento, software, custeio): só quando a receita deles também entrou
    for (const d of CTD) if (d.conta===id && (meta[d.rev]||{}).met==="contratos") v=v.map((x,i)=>x+d.m[i]);
    const aj=(+cfg.ajuste||0)/100; if (aj) v=v.map(x=>x*(1+aj));
    const ov=cfg.ov||{}; v=v.map((x,i)=>ov[i]!=null&&ov[i]!=="" ? +ov[i] : x);
    if (met==="contratos" && CTB[id]) benIn[id]=CTB[id].map((x,i)=>ov[i]!=null&&ov[i]!=="" ? 0 : x*(1+aj));
    if (tv) v=v.map((x,i)=>i<tv?((P.aprovada[id]||[])[i]||0):x);   // meses de trimestres já revisados não mudam
    out[id]=v.map(r2); meta[id]=Object.assign(meta[id]||{}, {met, man:Object.keys(ov).length, aj:cfg.ajuste||0});
  }
  return (_planCache[key] = {P:out, meta, W, orcBase:!!orcBase});
}
const grpSum = (M_,g) => zeros().map((_,i)=>B.contas.filter(c=>c.g===g).reduce((s,c)=>s+(M_[c.id]?M_[c.id][i]:0),0));
const papelSum = (M_,p) => { const gs=CFG.estrutura.grupos.filter(g=>g.papel===p).map(g=>g.id); return zeros().map((_,i)=>B.contas.filter(c=>gs.includes(c.g)).reduce((s,c)=>s+(M_[c.id]?M_[c.id][i]:0),0)); };

/* DRE gerencial a partir das contas, pelo papel de cada centro de custo */
function dreFrom(M_){
  const add=(...a)=>zeros().map((_,i)=>a.reduce((s,x)=>s+x[i],0)), neg=a=>a.map(x=>-x), div=(a,b)=>a.map((x,i)=>b[i]?x/b[i]:0);
  const rb=papelSum(M_,"receita"), imp=papelSum(M_,"imposto"), rl=add(rb,neg(imp)), cmv=papelSum(M_,"cmv"), lb=add(rl,neg(cmv));
  const fixG=CFG.estrutura.grupos.filter(g=>g.papel==="fixa"); const fx=fixG.map(g=>grpSum(M_,g.id)); const df=fx.length?add(...fx):zeros(); const lo=add(lb,neg(df)); const fin=papelSum(M_,"financeira"); const ll=add(lo,neg(fin));
  const L=(l,v,rev,extra={})=>({l,v:v.map(r2),rev,...extra});
  return [L("RECEITA BRUTA",rb,true),L("(-) Impostos",imp,false),L("RECEITA LÍQUIDA",rl,true),L("(-) Custo dos Serviços Prestados (CSP)",cmv,false),L("LUCRO BRUTO",lb,true),{l:"Margem de Contribuição %",v:div(lb,rb),rev:true},L("(-) DESPESAS FIXAS",df,false),
    ...fixG.map((g,i)=>L(G2DRE[g.id],fx[i],false,{g:g.id})),
    L("(=) LUCRO OPERACIONAL",lo,true),{l:"Margem Operacional %",v:div(lo,rb),rev:true},L("(-) Despesas Financeiras",fin,false),L("(=) LUCRO ANTES DO IMPOSTO DE RENDA",ll,true),L("(=) LUCRO LÍQUIDO",ll,true)];
}
function canalFrom(M_){
  const L=(l,v,rev)=>({l,v:v.map(r2),rev}), z=zeros();
  return CANAIS.map(ch=>{
    const r=M_[ch.receita]||z, ded=(ch.deducoes||[]).filter(id=>M_[id]), cmv=ch.cmv&&M_[ch.cmv]?M_[ch.cmv]:z;
    const rl=r.map((x,i)=>x-ded.reduce((t,id)=>t+M_[id][i],0)), lb=rl.map((x,i)=>x-cmv[i]);
    return {ch, linhas:[L("RECEITA BRUTA",r,true),...ded.map(id=>L("(-) "+contaNome(id),M_[id],false)),L("RECEITA LIQUIDA",rl,true),L("(-) Custo dos Serviços Prestados (CSP)",cmv,false),L("LUCRO BRUTO",lb,true),{l:"Margem de Contribuição %",v:lb.map((x,i)=>r[i]?x/r[i]:0),rev:true}]};
  });
}
