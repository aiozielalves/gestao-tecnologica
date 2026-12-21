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
const PF_FONTES = ["Contrato","EMBRAPII","MOVER","PROCEL","Lei de Informática","ANEEL","ANP","INOVAR PE","FINEP","FACEPE","CNPq","BNDES","Recursos próprios","Investidores"];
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
const pfPill = c => c.avaliado ? `<span class="pill p-${c.dec.k==="top"?"fav":c.dec.k}" title="E ${c.E} · N ${c.N}">${c.dec.k==="top"?"★ ":""}${c.nota} · ${c.dec.t}</span>` : `<span class="pill" style="opacity:.7">sem análise</span>`;

/* itens da carteira: projetos ativos + oportunidades abertas do funil */
function pfItens(){
  const P = (LIVE.projetos||[]).filter(p=>PRJ_ATIVO(p.status)).map(p=>({tipo:"ativo", col:"projetos", d:p, id:p.id, nome:p.nome, cliente:p.cliente, valor:pfN(p.valor), prob:1, ini:p.inicio||(p.ficha||{}).inicio, fim:p.fim||(p.ficha||{}).fim, f:p.ficha||{}}));
  const O = (LIVE.oport||[]).filter(o=>VD_ABERTAS.includes(o.etapa)).map(o=>{ const c=vdCalc(o); return {tipo:"neg", col:"oportunidades", d:o, id:o.id, nome:o.titulo, cliente:o.cliente, valor:c.total, prob:c.prob, etapa:o.etapa, ini:(o.ficha||{}).inicio, fim:(o.ficha||{}).fim, f:o.ficha||{}}; });
  return [...P, ...O].map(x=>({...x, c:pfCalc(x.f, x.valor)}));
}
/* receita linear pela vigência, por mês do ano */
function pfReceitaAno(it, ano){
  const a=pfYm(it.ini), b=pfYm(it.fim); if (a==null || b==null || b<a || !it.valor) return null;
  const mensal = it.valor/(b-a+1);
  return Array.from({length:12},(_,i)=>{ const k=ano*12+i; return k>=a && k<=b ? mensal : 0; });
}
/* meses de sobreposição entre dois períodos */
function pfOverlap(i1,f1,i2,f2){ const a=Math.max(pfYm(i1)??-1e9, pfYm(i2)??-1e9), b=Math.min(pfYm(f1)??1e9, pfYm(f2)??1e9); return b>=a && a>-1e9 && b<1e9 ? b-a+1 : 0; }
const pfEqMensalAno = (e, ano) => Array.from({length:12},(_,i)=>{ const k=ano*12+i, a=pfYm(e.inicio), b=pfYm(e.fim); return (a==null||k>=a) && (b==null||k<=b) ? pfN(e.mensal) : 0; });

V.portfolio = () => {
  const ro = readOnly()||!LIVE.db;
  const head_ = head("Portfólio de projetos", "Visão integrada da carteira: projetos ativos e propostas em negociação, estrutura financeira por rubrica, nota de viabilidade, receita pela vigência, metas e equipe.",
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
  // tabela consolidada
  const row = x => { const c=x.c, arq=PF_ARQ.find(a=>a.k===x.f.arq);
    return `<tr><td><b>${esc(x.nome||"")}</b><div class="dim" style="font-size:12px">${esc(x.cliente||"")}${x.tipo==="neg"?` · ${esc(vdEtapa(x.etapa).t)} (${pc(x.prob,0)})`:""}</div></td>
      <td style="text-align:left">${arq?`${arq.k} · ${esc(arq.t)}`:`<span class="dim">A definir</span>`}</td><td style="text-align:left">${esc(x.f.fonte||"—")}</td><td>${pfVig(x.ini,x.fim)}</td>
      <td>${brlK(x.valor)}${c.difValor && Math.abs(c.difValor)>1?`<div class="dim" style="font-size:11px" title="Soma das rubricas diferente do valor">rubricas ${brlK(c.tot)}</div>`:""}</td>
      <td class="${c.mexec<0?"neg":""}">${c.temFin?brlK(c.mexec):"—"}</td><td>${c.temFin?brlK(c.neg):"—"}</td><td class="${c.margem<0?"neg":""}"><b>${c.temFin?brlK(c.margem):"—"}</b></td><td>${c.pct!=null&&c.temFin?pc(c.pct,0):"—"}</td>
      <td>${c.avaliado?`<span class="dim" style="font-size:12px">E ${c.E} · N ${c.N}</span>`:""}</td><td>${pfPill(c)}</td>
      <td style="text-align:left;font-size:12px" class="wrap">${esc(x.f.acao||"")}</td>
      <td>${ro?"":`<button class="linkbtn" data-pfv="${x.col}|${x.id}">viabilidade</button>`}</td></tr>`; };
  const subt = (lab, arr) => { const v=sum(arr.map(x=>x.valor)), me=sum(arr.map(x=>x.c.mexec)), n=sum(arr.map(x=>x.c.neg)), m=me+n, p=wPct(arr), nt=wNota(arr);
    return `<tr class="tot"><td>${lab} · ${arr.length}</td><td></td><td></td><td></td><td>${brlK(v)}</td><td class="${me<0?"neg":""}">${brlK(me)}</td><td>${brlK(n)}</td><td>${brlK(m)}</td><td>${p!=null?pc(p,0):"—"}</td><td></td><td>${nt!=null?`${nf0.format(nt)} <span class="dim" style="font-size:11px">média pond.</span>`:""}</td><td></td><td></td></tr>`; };
  const thead = `<thead><tr><th>Projeto / parceiro</th><th style="text-align:left">Arquitetura</th><th style="text-align:left">Fonte</th><th>Vigência</th><th>Valor</th><th>Margem execução</th><th>Negócio (tipo 2)</th><th>Margem total</th><th>%</th><th>E · N</th><th>Nota · decisão</th><th style="text-align:left">Estratégia</th><th></th></tr></thead>`;
  const ord = arr => arr.slice().sort((a,b)=>(b.c.avaliado-a.c.avaliado)||(b.c.nota-a.c.nota)||(b.valor-a.valor));
  const tabela = I.length ? `<div class="tw"><table>${thead}<tbody>
      <tr><td colspan="13" style="text-align:left" class="dim"><b>Ativos · em execução</b></td></tr>${ord(at).map(row).join("")||`<tr><td colspan="13" class="dim" style="text-align:left">Nenhum projeto ativo.</td></tr>`}${at.length?subt("Carteira ativa", at):""}
      <tr><td colspan="13" style="text-align:left" class="dim"><b>Em negociação · não contratados</b></td></tr>${ord(ng).map(row).join("")||`<tr><td colspan="13" class="dim" style="text-align:left">Nenhuma oportunidade aberta no funil.</td></tr>`}${ng.length?subt("Em negociação", ng):""}
    </tbody></table></div>` : `<div class="empty">Nenhum projeto ativo nem oportunidade aberta. Cadastre em Projetos e no Funil de vendas.</div>`;
  // matriz Execução × Negócio
  const av = I.filter(x=>x.c.avaliado), vmax = Math.max(1, ...av.map(x=>x.valor));
  const grupos = Object.values(av.reduce((m,x)=>{ const k=x.c.E+"|"+x.c.N; (m[k] ||= {E:x.c.E, N:x.c.N, nota:x.c.nota, xs:[]}).xs.push(x); return m; },{}));
  const W=520, H=300, pl=40, pb=30, pt=12, pr=12, sx=v=>pl+(W-pl-pr)*v/100, sy=v=>H-pb-(H-pb-pt)*v/100;
  const cor = k => k==="top"||k==="fav" ? "var(--good)" : k==="ate" ? "var(--warn)" : "var(--bad)";
  const matriz = av.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:620px;height:auto" role="img" aria-label="Matriz execução por negócio">
      <rect x="${sx(60)}" y="${sy(100)}" width="${sx(100)-sx(60)}" height="${sy(50)-sy(100)}" fill="var(--good)" opacity=".08"/>
      <rect x="${sx(0)}" y="${sy(100)}" width="${sx(60)-sx(0)}" height="${sy(0)-sy(100)}" fill="var(--bad)" opacity=".06"/>
      <line x1="${sx(60)}" y1="${sy(0)}" x2="${sx(60)}" y2="${sy(100)}" stroke="var(--line)" stroke-dasharray="4 3"/><line x1="${sx(0)}" y1="${sy(50)}" x2="${sx(100)}" y2="${sy(50)}" stroke="var(--line)" stroke-dasharray="4 3"/>
      <line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(100)}" y2="${sy(0)}" stroke="var(--muted)"/><line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(0)}" y2="${sy(100)}" stroke="var(--muted)"/>
      ${[0,25,50,75,100].map(v=>`<text x="${sx(v)}" y="${H-pb+14}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${v}</text><text x="${pl-6}" y="${sy(v)+3}" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">${v}</text>`).join("")}
      <text x="${(W+pl)/2}" y="${H-2}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".75">Execução (E) · atende o projeto</text>
      <text x="12" y="${(H-pb)/2}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".75" transform="rotate(-90 12 ${(H-pb)/2})">Negócio (N) · fica para a empresa</text>
      <text x="${sx(98)}" y="${sy(96)}" font-size="10" text-anchor="end" fill="var(--good)">aprovar / prioridade</text><text x="${sx(2)}" y="${sy(96)}" font-size="10" fill="var(--bad)">E &lt; 60: não aprovar</text>
      ${grupos.map(g=>{ const cx=sx(Math.min(100,g.E)), cy=sy(Math.min(100,g.N)), lado=g.E>70?-1:1;
        const bol=g.xs.map((x,j)=>{ const r=5+14*Math.sqrt(x.valor/vmax), dx=(j-(g.xs.length-1)/2)*6; return `<circle cx="${cx+dx}" cy="${cy}" r="${r}" fill="${cor(x.c.dec.k)}" fill-opacity="${x.tipo==="neg"?".18":".45"}" stroke="${cor(x.c.dec.k)}" ${x.tipo==="neg"?'stroke-dasharray="3 2"':""}><title>${esc(x.nome)} · E ${x.c.E} · N ${x.c.N} · nota ${x.c.nota} · ${brlK(x.valor)}</title></circle>`; }).join("");
        const nomes=g.xs.map(x=>String(x.nome||"").split(" (")[0].slice(0,26)), lin=nomes.length>4?[...nomes.slice(0,3), `+${nomes.length-3}`]:nomes, ty=cy-((lin.length-1)*11)/2;
        const tx=cx+lado*26; return `<g>${bol}<text x="${tx}" y="${ty}" font-size="10" fill="currentColor" text-anchor="${lado<0?"end":"start"}">${lin.map((t,k)=>`<tspan x="${tx}" dy="${k?11:3}">${esc(t)}</tspan>`).join("")}</text><text x="${cx}" y="${cy+3}" font-size="9" text-anchor="middle" fill="currentColor" font-weight="600">${g.nota}</text></g>`; }).join("")}
    </svg><p class="src">Bolha cheia: ativo; tracejada: em negociação. Tamanho = valor. Faixa verde: E ≥ 60 e N ≥ 50.</p>` : `<div class="empty">Nenhum projeto com nota ainda. Use “viabilidade” na tabela para avaliar.</div>`;
  // por arquitetura
  const porArq = [...PF_ARQ.map(a=>a.k), ""].map(k=>{ const xs=I.filter(x=>(x.f.arq||"")===k); return {k, a:PF_ARQ.find(a=>a.k===k), xs, v:sum(xs.map(x=>x.valor)), m:sum(xs.map(x=>x.c.margem)), nt:wNota(xs)}; }).filter(x=>x.xs.length);
  // receita do ano pela vigência
  const linhasRec = I.map(x=>({x, r:pfReceitaAno(x, ano)}));
  const semVig = linhasRec.filter(l=>!l.r).map(l=>l.x);
  const recAt = Array.from({length:12},(_,i)=>sum(linhasRec.filter(l=>l.r&&l.x.tipo==="ativo").map(l=>l.r[i])));
  const recNg = Array.from({length:12},(_,i)=>sum(linhasRec.filter(l=>l.r&&l.x.tipo==="neg").map(l=>l.r[i]*l.x.prob)));
  let orc=null; try{ const {P:Pl}=planYear(ano); orc=Array.from({length:12},(_,i)=>sum(CANAIS.map(ch=>(Pl[ch.receita]||[])[i]||0))); if(!orc.some(v=>v)) orc=null; }catch(e){}
  const tMax = Math.max(1, ...recAt.map((v,i)=>v+recNg[i]), ...(orc||[0]));
  const totAno = sum(recAt)+sum(recNg);
  let queda=null; for (let i=1;i<12;i++){ const a=recAt[i-1]+recNg[i-1], b=recAt[i]+recNg[i]; if (a>0 && b < a*0.6 && (!queda || (a-b)/a > queda.p)) queda={i, p:(a-b)/a}; }
  const barras = `<div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;align-items:end;height:180px;margin-top:8px">${recAt.map((v,i)=>`<div style="display:flex;flex-direction:column;justify-content:flex-end;height:100%;position:relative" title="${MF[i]}: contratada ${brl(v)} · negociação ponderada ${brl(recNg[i])}${orc?` · orçado ${brl(orc[i])}`:""}">
      ${orc?`<div style="position:absolute;left:-2px;right:-2px;bottom:${100*orc[i]/tMax}%;border-top:2px dashed var(--fg);opacity:.6"></div>`:""}
      <div style="height:${100*recNg[i]/tMax}%;background:var(--accent);opacity:.35;border-radius:3px 3px 0 0"></div><div style="height:${100*v/tMax}%;background:var(--accent);border-radius:${recNg[i]?0:"3px 3px"} 0 0"></div></div>`).join("")}</div>
    <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;font-size:11px;text-align:center" class="dim">${M.map((m,i)=>`<div>${m}<br>${brlK(recAt[i]+recNg[i])}</div>`).join("")}</div>`;
  // metas
  const doc = LIVE.pfDoc || {}, metas = doc.metas || {}, anos = doc.anos || [2027,2028,2029];
  const enc = (LIVE.oport||[]).filter(o=>["ganho","perdido"].includes(o.etapa) && (o.encerradoEm||0) >= Date.now()-365*864e5);
  const atual = {receita:vAt, projetos:at.length, margem: wPct(at)!=null ? wPct(at)*100 : null, conv: enc.length ? 100*enc.filter(o=>o.etapa==="ganho").length/enc.length : null};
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
  const prjNome = id => id==="estrutura" ? "Estrutura" : ((LIVE.projetos||[]).find(p=>p.id===id)||{}).nome || "—";
  const tri = e => { const m=pfEqMensalAno(e, ano); return [0,1,2,3].map(q=>sum(m.slice(q*3,q*3+3))); };
  const alvo1 = e => (eqPeriodos(e)[0]||{}).alvo || "estrutura";
  const eqOrd = EQ.slice().sort((a,b)=>(alvo1(a)==="estrutura"?0:1)-(alvo1(b)==="estrutura"?0:1) || prjNome(alvo1(a)).localeCompare(prjNome(alvo1(b))) || String(a.pessoa).localeCompare(String(b.pessoa)));
  const alocTxt = e => { const ps=eqPeriodos(e); if (!ps.length) return "Estrutura";
    const tudo = ps.length===1 && !(ps[0].inicio && ps[0].inicio!==e.inicio) && !(ps[0].fim && ps[0].fim!==e.fim);
    return ps.map(p=>`${esc(prjNome(p.alvo))} <span class="dim">${pfVig(p.inicio||e.inicio,p.fim||e.fim)}</span>`).join("<br>") + (tudo?"":`<br><span class="dim">Estrutura no restante</span>`); };
  const eqR = eqResumoAno(ano);
  const expBtn = id => ro ? `<span class="pill ${eqR.exp?"p-fav":"p-ate"}">${eqR.exp?"Expurgo ligado":"Custo integral"}</span>` : `<button class="btn sm ${eqR.exp?"pri":""}" id="${id}" aria-pressed="${eqR.exp}" title="Liga/desliga a retirada, do orçamento, dos meses em que a pessoa está coberta por projeto">${eqR.exp?"Expurgo ligado: só meses fora de projeto":"Expurgo desligado: custo integral do time"}</button>`;
  const eqTri = [0,1,2,3].map(q=>sum(EQ.map(e=>tri(e)[q])));
  const eqTab = EQ.length ? `<div class="tw"><table><thead><tr><th style="text-align:left">Pessoa</th><th style="text-align:left">Função</th><th style="text-align:left">Alocação</th><th style="text-align:left">Rubrica</th><th style="text-align:left">Planejamento</th><th>R$/mês</th><th>Período</th>${[1,2,3,4].map(q=>`<th>${q}T${String(ano).slice(2)}</th>`).join("")}<th>Total ${ano}</th><th></th></tr></thead><tbody>
      ${eqOrd.map(e=>{ const t=tri(e); return `<tr><td style="text-align:left"><b>${esc(e.pessoa)}</b></td><td style="text-align:left">${esc(e.funcao||"")}</td><td style="text-align:left;font-size:12px">${alocTxt(e)}</td><td style="text-align:left">${esc(e.rubrica||"")}</td><td style="text-align:left;font-size:12px">${esc((CONTA[eqContaPadrao(e)]||{}).n||"sem conta")}${(()=>{ const n=eqMeses(e,ano).filter(m=>m&&m.alvo!=="estrutura").length; return n?`<div class="dim">${n} ${n===1?"mês":"meses"} em projeto${eqR.exp?" (expurgado)":""}</div>`:""; })()}</td>
        <td>${brl(pfN(e.mensal))}${e.estimado?`<span class="dim" title="custo estimado, a ajustar">*</span>`:""}</td><td>${pfVig(e.inicio,e.fim).replace("? – ?","contínuo")}</td>${t.map(v=>`<td>${v?brlK(v):"—"}</td>`).join("")}<td><b>${brlK(sum(t))}</b></td>
        <td>${ro?"":`<button class="linkbtn" data-pfee="${e.id}">editar</button> <button class="linkbtn danger" data-pfed="${e.id}">excluir</button>`}</td></tr>`; }).join("")}
      <tr class="tot"><td colspan="5" style="text-align:left">Custo do time · ${EQ.length} pessoa${EQ.length===1?"":"s"}</td><td>${brlK(sum(EQ.filter(e=>pfEqMensalAno(e,ano).some(Boolean)).map(e=>pfN(e.mensal))))}<span class="dim">/mês</span></td><td></td>${eqTri.map(v=>`<td>${brlK(v)}</td>`).join("")}<td>${brlK(sum(eqTri))}</td><td></td></tr>
    </tbody></table></div>
    <div class="actions" style="align-items:center">${expBtn("eqExp2")}<span style="font-size:13px">No <a href="#orcamento">Planejamento de ${ano}</a>: custo integral ${brlK(eqR.it)} · coberto por projetos ${brlK(eqR.ct)} · <b>lançado ${brlK(eqR.lancado)}</b></span></div>
    <p class="src">* custo estimado, a ajustar. Valores por trimestre do ano selecionado, pelo período total de cada pessoa. Todo o time entra no orçamento pela conta indicada; com o expurgo ligado, os meses em projeto saem do orçamento (são pagos pelo projeto).</p>` : `<div class="empty">Nenhuma pessoa alocada. Use “Adicionar pessoa” para montar o time por projeto.</div>`;
  // verba de equipe (rubrica A: margem na execução + A2) × consumo do time no período do projeto
  const verba = at.map(x=>{ const A=x.c.R.find(r=>r.k==="A")||{m:0,n:0}; const vb=pfN(A.m)+pfN(A.n); const ps=EQ.filter(e=>eqPeriodos(e).some(p=>p.alvo===x.id));
      const cons=sum(ps.map(e=>sum(eqPeriodos(e).filter(p=>p.alvo===x.id).map(p=>pfN(e.mensal)*pfOverlap(p.inicio||e.inicio,p.fim||e.fim,x.ini,x.fim))))); return {x, vb, ps, cons, saldo:vb-cons}; }).filter(v=>v.vb||v.ps.length);
  const verbaTab = verba.length ? `<div class="tw"><table><thead><tr><th>Projeto</th><th>Verba de equipe (A)</th><th>Pessoas</th><th>R$/mês do time</th><th>Consumo no período</th><th>Saldo</th><th style="text-align:left">Leitura</th></tr></thead><tbody>${verba.map(v=>`<tr>
      <td><b>${esc(v.x.nome)}</b><div class="dim" style="font-size:12px">${pfVig(v.x.ini,v.x.fim)}</div></td><td>${brlK(v.vb)}</td><td>${v.ps.length}</td><td>${brl(sum(v.ps.map(e=>pfN(e.mensal))))}</td><td>${brlK(v.cons)}</td>
      <td class="${v.saldo<0?"neg":"pos"}"><b>${brlK(v.saldo)}</b></td>
      <td style="text-align:left;font-size:13px" class="wrap">${!v.ps.length?"Verba sem pessoas alocadas.":!v.vb?"Time sem rubrica de equipe definida na ficha.":v.saldo<0?`Excedente de ${brlK(-v.saldo)}: cobrir via aditivo ou E2.`:v.saldo>v.vb*0.2?`Folga de ${brlK(v.saldo)}: cabe mais gente no projeto.`:"Time dentro da verba."}</td></tr>`).join("")}</tbody></table></div>
    <p class="src">Verba de equipe = rubrica A da ficha (margem na execução + A2). Consumo = R$/mês de cada pessoa × meses dentro da vigência do projeto.</p>` : "";
  return head_ + `${liveBanner()}
  <section class="grid g4">
    ${kpi("Carteira ativa", brlK(vAt), `${at.length} projeto${at.length===1?"":"s"} em execução`)}
    ${kpi("Em negociação", brlK(vNg), `${ng.length} proposta${ng.length===1?"":"s"} no funil · ponderado ${brlK(sum(ng.map(x=>x.valor*x.prob)))}`)}
    ${kpi("Carteira total", brlK(vAt+vNg), `${I.length} projeto${I.length===1?"":"s"}${semFicha?` · ${semFicha} sem análise de viabilidade`:""}`)}
    ${kpi("Margem identificada", brlK(mAt+mNg), `ativos ${brlK(mAt)} · negociação ${brlK(mNg)}${b2?` · ativos incorporados (B2) ${brlK(b2)}`:" · nenhum ativo incorporado (B2)"}`)}
  </section>
  <div id="pfFormBox"></div>
  <section class="panel"><h2>Carteira consolidada <small>margem e nota por projeto · margem total = margem na execução + itens tipo 2 que ficam na empresa</small></h2>
    <div class="actions"><span id="liveStatus" class="status" role="status"></span></div>${tabela}</section>
  <section class="grid g2">
    <div class="panel"><h2>Matriz execução × negócio <small>onde está cada projeto</small></h2>${matriz}</div>
    <div class="panel"><h2>Por arquitetura de financiamento</h2>${porArq.length?`<div class="tw"><table><thead><tr><th style="text-align:left">Arquitetura</th><th>Projetos</th><th>Valor</th><th>Margem</th><th>Nota média</th></tr></thead><tbody>${porArq.map(p=>`<tr><td style="text-align:left">${p.a?`${p.a.k} · ${esc(p.a.t)}`:`<span class="dim">A definir</span>`}</td><td>${p.xs.length}</td><td>${brlK(p.v)}</td><td>${brlK(p.m)}</td><td>${p.nt!=null?nf0.format(p.nt):"—"}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">Sem projetos.</div>`}
      <details style="margin-top:10px"><summary class="dim" style="cursor:pointer">Referência: as cinco arquiteturas e o perfil por rubrica</summary><div class="tw"><table><thead><tr><th style="text-align:left">Arquitetura</th><th style="text-align:left">Fonte</th><th>Bolsas</th><th>Equip.</th><th>Software</th><th>Custeio</th><th>Terceiros</th><th style="text-align:left">Itens tipo 2 mais fortes</th></tr></thead><tbody>${PF_ARQ.map(a=>`<tr><td style="text-align:left"><b>${a.k} · ${esc(a.t)}</b><div class="dim" style="font-size:11px">${esc(a.logica)} · ${esc(a.neg)}</div></td><td style="text-align:left;font-size:12px">${esc(a.fonte)}</td>${a.perfil.map(p=>`<td style="font-size:12px">${p}</td>`).join("")}<td style="text-align:left;font-size:12px">${esc(a.fortes)}</td></tr>`).join("")}</tbody></table></div>
      <p class="src">Decisão: abaixo de 55 não aprovar · 55 a 69 ajustar · 70 a 84 aprovar · 85 ou mais prioridade máxima. Premissas: E &lt; 60 não aprova; N &lt; 50 no máximo ajustar; sem E2 completo não há prioridade máxima.</p></details></div>
  </section>
  <section class="panel"><h2>Receita da carteira em ${ano} <small>linear pela vigência · cheia: contratada · clara: negociação × probabilidade${orc?" · tracejado: receita orçada no Planejamento":""}</small></h2>
    <div class="grid g4" style="margin-bottom:6px">
      ${kpi(`Receita ${ano}`, brlK(totAno), `contratada ${brlK(sum(recAt))} + negociação ponderada ${brlK(sum(recNg))}`)}
      ${kpi("Já contratada", totAno?pc(sum(recAt)/totAno,0):"—", `da receita prevista no ano`)}
      ${kpi("Maior queda", queda?`−${pc(queda.p,0)}`:"—", queda?`em ${MF[queda.i].toLowerCase()}: contratos terminando sem reposição`:"sem quedas fortes no ano")}
      ${kpi("Orçado no Planejamento", orc?brlK(sum(orc)):"—", orc?`diferença ${totAno-sum(orc)>=0?"+":""}${brlK(totAno-sum(orc))}`:`sem orçamento de ${ano}`)}
    </div>${barras}
    ${semVig.length?`<p class="src">Sem vigência definida (fora do gráfico): ${semVig.map(x=>esc(x.nome)).join(", ")}. Informe início e fim em “viabilidade”.</p>`:""}</section>
  <section class="panel"><h2>Metas ${anos[0]}–${anos[anos.length-1]} <small>${gap!=null?`meta de receita ${ano}: ${brlK(metaAno)}`:"defina as metas da carteira"}</small></h2>
    ${gap!=null?`<div class="grid g3" style="margin-bottom:10px">${kpi(`Gap de ${ano}`, gap>0?brlK(gap):"meta coberta", gap>0?`a captar além da carteira ativa e das propostas (valor cheio)`:`carteira ativa + negociação ≥ meta`)}${kpi("Equivale a", vAt&&gap>0?`${nf2.format(gap/vAt).replace(/0$/,"")}×`:"—", "a carteira ativa de hoje")}${kpi("Para zerar o gap", gap>0?`${brlK(gap/12)}/mês`:"—", "de contratos novos ao longo do ano")}</div>`:""}
    ${metasTab}</section>
  <section class="panel"><h2>Plano de ação para ampliar a carteira <small>${acoes.filter(a=>a.status!=="resolvida").length} em aberto</small></h2>
    <div id="pfAcaoBox"></div>${acoesTab}${ro?"":`<div class="actions"><button class="btn sm" id="pfAcaoNova">Nova ação</button></div>`}</section>
  <section class="panel"><h2>Equipe e custo por projeto <small>alocação ao longo de ${ano}</small></h2>
    <div id="pfEqBox"></div>${eqTab}${ro?"":`<div class="actions"><button class="btn sm" id="pfEqNova">Adicionar pessoa</button></div>`}
    ${verbaTab?`<h3 style="margin-top:14px">Verba de equipe × consumo do time</h3>${verbaTab}`:""}</section>
  <p class="src">A carteira usa os projetos ativos (Projetos) e as oportunidades abertas (Funil de vendas). A ficha de cada projeto separa o que atende o projeto (execução, tipo 1) do que fica para a empresa (negócio, tipo 2). A receita e os custos que entram no DRE continuam vindo de Realização.</p>`;
};

/* formulário de viabilidade: estrutura financeira por rubrica + critérios E/N */
function pfForm(col, d, boxId){
  const box=document.getElementById(boxId); if(!box||!d) return;
  const f = JSON.parse(JSON.stringify(d.ficha||{})); f.rub ||= {}; f.crit ||= {};
  const valor = col==="projetos" ? pfN(d.valor) : vdCalc(d).total;
  const ini0 = col==="projetos" ? (d.inicio||f.inicio||"") : (f.inicio||""), fim0 = col==="projetos" ? (d.fim||f.fim||"") : (f.fim||"");
  const money = v => v!=null && v!=="" && +v ? nf2.format(+v) : "";
  const opt = (code,val) => `<select data-cr="${code}" class="inl"><option value="">—</option><option value="2" ${String(val)==="2"?"selected":""}>Atende</option><option value="1" ${String(val)==="1"?"selected":""}>Parcial</option><option value="0" ${String(val)==="0"?"selected":""}>Não atende</option></select>`;
  box.innerHTML = `<form class="panel" id="pfForm" autocomplete="off"><h2>Viabilidade e estrutura financeira <small>${esc(d.nome||d.titulo||"")} · valor ${brl(valor)}</small></h2>
    <div class="form">
      <label>Arquitetura<select id="pfArq"><option value="">A definir</option>${PF_ARQ.map(a=>`<option value="${a.k}" ${f.arq===a.k?"selected":""}>${a.k} · ${esc(a.t)}</option>`).join("")}</select></label>
      <label>Fonte do recurso<input id="pfFonte" list="pfFontes" value="${esc(f.fonte||"")}" maxlength="60"><datalist id="pfFontes">${PF_FONTES.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></label>
      <label>Início da vigência<input id="pfIni" type="date" value="${esc(ini0)}"></label>
      <label>Fim da vigência<input id="pfFim" type="date" value="${esc(fim0)}"></label>
    </div>
    <p class="note" id="pfArqHint"></p>
    <h3>Estrutura financeira por rubrica <small class="dim">valores do contrato ou plano de trabalho, em R$</small></h3>
    <div class="tw"><table><thead><tr><th style="text-align:left">Rubrica</th><th>Execução<div class="dim" style="font-size:11px;font-weight:400">itens tipo 1 consumidos</div></th><th>Margem na execução<div class="dim" style="font-size:11px;font-weight:400">sobra nos itens tipo 1</div></th><th>Negócio<div class="dim" style="font-size:11px;font-weight:400">itens tipo 2 que ficam</div></th><th>Total da rubrica</th></tr></thead><tbody>
      ${PF_RUB.map(r=>{ const x=f.rub[r.k]||{}; return `<tr><td style="text-align:left">${r.k} · ${r.t}</td>${["e","m","n"].map(c=>`<td><input class="inl num" data-rb="${r.k}|${c}" value="${money(x[c])}" inputmode="decimal" style="width:120px"></td>`).join("")}<td data-rt="${r.k}"></td></tr>`; }).join("")}
      <tr class="tot"><td style="text-align:left">Total do projeto</td><td id="pfTe"></td><td id="pfTm"></td><td id="pfTn"></td><td id="pfTt"></td></tr></tbody></table></div>
    <h3>Nota de viabilidade <small class="dim">atende: peso cheio · parcial: metade · não atende: 0 · nota = 50% E + 50% N</small></h3>
    <div class="tw"><table><thead><tr><th style="text-align:left">Rubrica</th><th style="text-align:left">Execução (E) · atende o projeto</th><th>Peso</th><th></th><th style="text-align:left">Negócio (N) · fica para a empresa</th><th>Peso</th><th></th></tr></thead><tbody>
      ${PF_RUB.map(r=>`<tr><td style="text-align:left">${r.k} · ${r.t}<div class="dim" style="font-size:11px">${esc(r.q)}</div></td><td style="text-align:left">${r.e[0]} · ${r.e[1]}</td><td>${r.e[2]}</td><td>${opt(r.e[0],f.crit[r.e[0]])}</td><td style="text-align:left">${r.n[0]} · ${r.n[1]}</td><td>${r.n[2]}</td><td>${opt(r.n[0],f.crit[r.n[0]])}</td></tr>`).join("")}
      <tr><td colspan="4" style="text-align:left"><label style="display:inline-flex;gap:6px;align-items:center;flex-direction:row"><input type="checkbox" id="pfPrazo" ${f.prazo?"checked":""}> Prazo pode mudar sem aditivo (−20 em E)</label></td><td colspan="3" class="dim" style="text-align:left">Pergunta-chave: o que fica quando o projeto acaba?</td></tr>
    </tbody></table></div>
    <div id="pfRes" class="panel" style="background:var(--sunk);margin-top:10px"></div>
    <div class="form"><label class="full">Estratégia / recomendação<input id="pfAcao" maxlength="200" value="${esc(f.acao||"")}" placeholder="Ex.: incluir E2 ou C2 além de pessoal antes de assinar"></label></div>
    <div class="actions"><button class="btn pri" type="submit">Salvar viabilidade</button><button class="btn" type="button" id="pfCanc">Cancelar</button></div></form>`;
  const $ = id => document.getElementById(id);
  const ler = () => { const x = {arq:$("pfArq").value, fonte:$("pfFonte").value.trim(), inicio:$("pfIni").value||null, fim:$("pfFim").value||null, prazo:$("pfPrazo").checked, acao:$("pfAcao").value.trim(), rub:{}, crit:{}};
    box.querySelectorAll("[data-rb]").forEach(i=>{ const [k,c]=i.dataset.rb.split("|"); (x.rub[k] ||= {})[c] = parseBR(i.value)||0; });
    box.querySelectorAll("[data-cr]").forEach(s=>{ if(s.value!=="") x.crit[s.dataset.cr]=+s.value; });
    return x; };
  const upd = () => { const x=ler(), c=pfCalc(x, valor);
    c.R.forEach(r=>{ const td=box.querySelector(`[data-rt="${r.k}"]`); if(td) td.textContent=brl(r.tot); });
    $("pfTe").textContent=brl(c.exec); $("pfTm").textContent=brl(c.mexec); $("pfTn").textContent=brl(c.neg); $("pfTt").textContent=brl(c.tot);
    const a=PF_ARQ.find(z=>z.k===x.arq); $("pfArqHint").textContent = a ? `${a.k} · ${a.t}: ${a.logica}. Negócio principal: ${a.neg}. Perfil por rubrica (bolsas, equipamentos, software, custeio, terceiros): ${a.perfil.join(", ")}. Itens tipo 2 mais fortes: ${a.fortes}.` : "";
    $("pfRes").innerHTML = `<div class="grid g4">
        <div><span class="dim" style="font-size:12px">Execução (E)</span><div style="font:600 22px var(--f-mono)">${c.E}</div></div>
        <div><span class="dim" style="font-size:12px">Negócio (N)</span><div style="font:600 22px var(--f-mono)">${c.N}</div></div>
        <div><span class="dim" style="font-size:12px">Nota · decisão</span><div style="margin-top:4px">${c.avaliado?pfPill(c):`<span class="dim">marque os critérios</span>`}</div></div>
        <div><span class="dim" style="font-size:12px">Margem total do projeto</span><div style="font:600 22px var(--f-mono)" class="${c.margem<0?"neg":""}">${brlK(c.margem)}</div><span class="dim" style="font-size:12px">${c.pct!=null&&c.temFin?`${pc(c.pct,0)} do valor`:""}</span></div></div>
      ${c.avaliado?`<p class="note" style="margin:8px 0 0">${esc(c.dec.d)}${c.motivos.length?" "+esc(c.motivos.join(" ")):""}</p>`:""}
      ${c.temFin&&valor&&Math.abs(c.difValor)>1?`<p class="note neg" style="margin:6px 0 0">A soma das rubricas (${brl(c.tot)}) difere do valor ${col==="projetos"?"do contrato":"da oportunidade"} (${brl(valor)}).</p>`:""}`; };
  box.oninput = upd; box.onchange = upd; upd();
  $("pfCanc").onclick = () => { box.innerHTML=""; };
  box.scrollIntoView({block:"start"}); $("pfArq").focus({preventScroll:true});
  $("pfForm").onsubmit = e => { e.preventDefault(); const x=ler();
    const ficha = {...x, avaliadoEm:Date.now(), avaliadoPor:LIVE.me};
    const extra = col==="projetos" ? {inicio:x.inicio||d.inicio||null, fim:x.fim||d.fim||null} : {};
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
function pfEqForm(e){
  const box=document.getElementById("pfEqBox"); if(!box) return; e = e || {rubrica:PF_EQ_RUB[0]};
  const pers = eqPeriodos(e).map(p=>({...p}));
  const prjs = (LIVE.projetos||[]).filter(p=>PRJ_ATIVO(p.status) || pers.some(x=>x.alvo===p.id));
  const linhaP = (p,i) => `<div class="actions" data-per="${i}" style="gap:8px;align-items:end">
      <label>Projeto<select class="inl" data-pa="${i}">${prjs.map(x=>`<option value="${x.id}" ${x.id===p.alvo?"selected":""}>${esc(x.nome)}</option>`).join("")}</select></label>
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
  <h3 style="margin:10px 0 4px">Períodos em projeto <small class="dim">fora desses períodos a pessoa é custo de estrutura; datas vazias = todo o período da pessoa</small></h3>
  <div id="pePers"></div>
  ${prjs.length?`<div class="actions"><button class="btn sm" type="button" id="peAdd">+ período em projeto</button></div>`:`<p class="dim" style="font-size:12px">Nenhum projeto ativo para alocar.</p>`}
  <div class="actions"><button class="btn pri sm" type="submit">Salvar</button><button class="btn sm" type="button" id="peC">Cancelar</button></div></form>`;
  const $=id=>document.getElementById(id);
  const ler = () => { box.querySelectorAll("[data-per]").forEach(r=>{ const i=+r.dataset.per; pers[i]={alvo:r.querySelector("[data-pa]").value, inicio:r.querySelector("[data-pi]").value||null, fim:r.querySelector("[data-pf]").value||null}; }); };
  const draw = () => { $("pePers").innerHTML = pers.length ? pers.map(linhaP).join("") : `<p class="dim" style="font-size:12px;margin:4px 0">Sem períodos em projeto: custo de estrutura o tempo todo.</p>`;
    box.querySelectorAll("[data-prm]").forEach(b=>b.onclick=()=>{ ler(); pers.splice(+b.dataset.prm,1); draw(); }); };
  draw();
  const ad=$("peAdd"); if(ad) ad.onclick=()=>{ ler(); pers.push({alvo:prjs[0].id, inicio:null, fim:null}); draw(); };
  $("peP").focus(); $("peC").onclick=()=>{ box.innerHTML=""; };
  $("pfEqForm").onsubmit=ev=>{ ev.preventDefault(); ler();
    const periodos = pers.filter(p=>p.alvo);
    const d={pessoa:$("peP").value.trim(), funcao:$("peF").value.trim(), rubrica:$("peR").value, conta:$("peC2").value||null, mensal:parseBR($("peM").value)||0,
      inicio:$("peI").value||null, fim:$("peE").value||null, estimado:$("peS").checked, periodos, alvo:(periodos[0]||{}).alvo||"estrutura", atualizadoEm:Date.now(), atualizadoPor:LIVE.me}; if(!d.pessoa) return; box.innerHTML="";
    if (e.id) write(()=>LIVE.db.doc("equipe/"+e.id).set({...e, ...d}), "Pessoa salva."); else write(()=>LIVE.db.collection("equipe").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}), "Pessoa adicionada."); };
}
const eqToggle = () => pfSaveDoc({expurgarProjetos: !eqExpurga()}, eqExpurga() ? "Expurgo desligado: orçamento com custo integral do time." : "Expurgo ligado: meses em projeto fora do orçamento.");
function bindPortfolio(){
  const main=document.getElementById("main"), $=id=>document.getElementById(id);
  const as=$("pfAno"); if(as) as.onchange=()=>{ ui6.pfAno=+as.value; store.set("pfAno",ui6.pfAno); rerenderKeep(); };
  main.querySelectorAll("[data-pfv]").forEach(b=>b.onclick=()=>{ const [col,id]=b.dataset.pfv.split("|"); const L=col==="projetos"?LIVE.projetos:LIVE.oport; pfForm(col, (L||[]).find(x=>x.id===id), "pfFormBox"); });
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
  const ex2=$("eqExp2"); if(ex2) ex2.onclick=()=>{ ex2.disabled=true; eqToggle(); };
  main.querySelectorAll("[data-pfee]").forEach(b=>b.onclick=()=>pfEqForm((LIVE.equipe||[]).find(e=>e.id===b.dataset.pfee)));
  main.querySelectorAll("[data-pfed]").forEach(b=>b.onclick=()=>{ const id=b.dataset.pfed; if(b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent="confirmar exclusão"; setTimeout(()=>{ b.dataset.c=""; b.textContent="excluir"; },4000); return; }
    write(()=>LIVE.db.doc("equipe/"+id).delete(), "Pessoa removida."); });
}
