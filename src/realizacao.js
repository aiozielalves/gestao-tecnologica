/* ================= Realização: arquivos do mês → lançamentos =================
   Os arquivos são lidos no navegador (leitores.js). O que é reconhecido entra direto no realizado;
   o que gera dúvida fica na conferência. Nada depende de IA e o arquivo em si não é guardado. */
const LIBS = { xlsx:"https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js", pdf:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", pdfw:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js" };
const _libs={};
const loadScript = src => _libs[src] ||= new Promise((ok,ko)=>{ const s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=()=>{ delete _libs[src]; ko(new Error("Não foi possível carregar "+src.split("/").pop()+". Confira a internet e envie de novo.")); }; document.head.appendChild(s); });
const maskDoc = s => String(s??"").replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g,"[CPF]").replace(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g,"[CNPJ]");
const IMP = { files:[], lines:[], saipos:null, ym:null, caTodos:false, auto:store.get("impAuto",true), gravando:false };
const MESES_UP = ["JAN","FEV","MAR","ABR","MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ"];
const slugKey = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,120) || "x";
function impYM(){ if (!IMP.ym){ const d=new Date(); let y=d.getFullYear(), m=d.getMonth(); if (d.getDate()<=10){ m-=1; if(m<0){m=11;y--;} } IMP.ym={ano:y, mes:m+1}; } return IMP.ym; }
const lastDay = (a,m) => `${pad2(new Date(a,m,0).getDate())}/${pad2(m)}/${a}`;
const dateYM = s => { const m=String(s||"").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); if(!m) return null; let y=m[3]?+m[3]:impYM().ano; if(y<100) y+=2000; return {d:+m[1], mes:+m[2], ano:y}; };
const impOcupado = () => IMP.gravando || IMP.files.some(f=>f.st==="fila"||f.st==="lendo");
const nomeRealizado = "Meta × realizado";

/* ---------- em que conta entra ---------- */
function contaPorNome(cat){ const n=slugKey(String(cat).replace(/^\d[\d.]*\s*[-–.]?\s*/,"")), c=LANC_CONTAS.filter(c=>slugKey(c.n)===n); if (c.length===1) return c[0].id;
  const cod=(String(cat).match(/^(\d[\d.]*)/)||[])[1], x=cod&&LANC_CONTAS.filter(c=>c.cod!=null&&String(c.cod)===cod); return x&&x.length===1?x[0].id:""; }
function sugerirConta(cat){
  const n=slugKey(cat); if (!n) return "";
  const cs=LANC_CONTAS.map(c=>[c.id, slugKey(c.n)]);
  const hit=cs.find(([,x])=>x===n) || cs.find(([,x])=>x.length>3 && (n.includes(x)||x.includes(n))); if (hit) return hit[0];
  const w=n.split("_").filter(t=>t.length>3); let best="",bs=0; for (const [id,x] of cs){ const sc=w.filter(t=>x.includes(t)).length; if (sc>bs){bs=sc;best=id;} } return best;
}
function indicePassado(){ const m=new Map(); for (const l of (LIVE.lanc||[])){ const k=l.chv||LER.chave(l.desc,ehReceita(l.conta)?"rec":"desp"); if (!k||!l.conta) continue; (m.get(k)||m.set(k,new Set()).get(k)).add(l.conta); } return m; }
function classificar(l, passado){
  const cabe = id => !!id && (id==="ignorar" || (LANC_CONTAS.some(c=>c.id===id) && (!l.dir || ehReceita(id)===(l.dir==="rec"))));
  const por = (id,como) => { if (!cabe(id)) return false; l.conta=id; l.conf="alta"; l.como=como; if (!l.dir && id!=="ignorar") l.dir=ehReceita(id)?"rec":"desp"; return true; };
  l.chv = l.chv || (l.cat ? slugKey(l.cat) : LER.chave(l.desc,l.dir));
  if (l.conta && cabe(l.conta)) { l.conf=l.conf||"alta"; return l; }
  const mp=(LIVE.maps||{})[l.chv] || Object.values(LIVE.maps||{}).find(m=>m.categoria&&slugKey(m.categoria)===l.chv);
  if (mp && por(mp.conta,"já ensinado")) return l;
  if (l.cat && (por(B.ca[l.cat],"plano de contas") || por(contaPorNome(l.cat),"nome da conta"))) return l;
  const ant=!l.cat && l.chv && passado.get(l.chv); if (ant && ant.size===1 && por([...ant][0],"igual a lançamento anterior")) return l;
  const t=LER.sem([l.cat,l.desc].filter(Boolean).join(" "));
  if (l.dir!=="rec") for (const [rx,nomes] of LER.PISTAS){ if (!rx.test(t)) continue; for (const nm of nomes){ const c=LANC_CONTAS.filter(c=>!ehReceita(c.id)&&LER.sem(c.n).includes(nm)); if (c.length===1 && por(c[0].id,"pela descrição")) return l; } }
  const s=l.cat?sugerirConta(l.cat):""; l.conta=cabe(s)&&s!=="ignorar"?s:""; l.conf="baixa"; return l;
}
/* muitos recebimentos: junta por dia e por conta, para não criar centenas de lançamentos */
function agrupar(ls){
  const alvo=ls.filter(l=>l.dir==="rec"&&["extrato","venda"].includes(l.fonte)&&!LER.NEUTRO.test(LER.sem(l.desc))&&l.conta!=="ignorar"&&!(l.cat&&!l.conta)); if (alvo.length<=40) return {ls,n:0};
  const g={}; for (const l of alvo){ const c=l.conf==="alta"?l.conta:"", k=l.data+"|"+c; (g[k]||=[]).push(l); }
  const S=new Set(alvo), novos=Object.values(g).map(x=>x.length===1?x[0]:({...x[0], cat:undefined, chv:"r_por_dia_"+x[0].fonte, desc:`${x[0].fonte==="extrato"?"Recebimentos":"Vendas"} do dia · ${x.length} lançamentos`, valor:r2(sum(x.map(l=>l.valor))), fitid:null, conta:x[0].conf==="alta"?x[0].conta:"", conf:x[0].conf}));
  const mp=(LIVE.maps||{}); novos.forEach(l=>{ if (!l.conta && mp[l.chv] && CONTA[mp[l.chv].conta]) { l.conta=mp[l.chv].conta; l.conf="alta"; l.como="já ensinado"; } });
  return {ls:[...ls.filter(l=>!S.has(l)), ...novos], n:alvo.length};
}

/* ---------- abrir cada tipo de arquivo ---------- */
function decodeText(buf){ let t=new TextDecoder("utf-8").decode(buf); if (t.includes(String.fromCharCode(0xFFFD))) t=new TextDecoder("windows-1252").decode(buf); return t; }
function parseContaAzul(text, fname){
  const rows=text.split(/\r?\n/).map(l=>l.split(";").map(c=>c.replace(/^"|"$/g,""))); const {ano,mes}=impYM();
  const hdr=rows.findIndex(r=>String(r[0]).trim().toUpperCase()==="CATEGORIAS"); if (hdr<0) return null;
  const H=rows[hdr].map(c=>String(c).trim().toUpperCase());
  const meses=[]; H.forEach((c,i)=>{ const m=c.match(/^([A-Z]{3})\/(\d{4})$/); if(m && H.indexOf(c)!==i){ meses.push({mes:MESES_UP.indexOf(m[1])+1, ano:+m[2], col:i}); } });
  const alvo = IMP.caTodos ? meses : meses.filter(x=>x.ano===ano&&x.mes===mes);
  if (!alvo.length) throw new Error(`O arquivo não tem a coluna ${MESES_UP[mes-1]}/${ano}. Confira o mês escolhido.`);
  const out=[]; let sec="";
  for (const r of rows.slice(hdr+1)){
    const cat=String(r[0]||"").trim(); if(!cat) continue;
    if (/^Total de Recebimentos/i.test(cat)){ sec="rec"; continue; } if (/^Total de Pagamentos/i.test(cat)){ sec="desp"; continue; } if (/^Total de Transfer/i.test(cat)||/^Saldo/i.test(cat)){ sec="x"; continue; }
    if (sec!=="desp" && sec!=="rec") continue;
    let conta=(LIVE.maps[slugKey(cat)]||{}).conta || B.ca[cat]; const cod=String(r[1]||"").trim();
    if (!conta && /^\d+$/.test(cod)) { const c=B.contas.find(x=>String(x.cod)===cod); if (c) conta=c.id; }
    if (!conta && (/^\d+\.\d+/.test(cat)||(sec==="rec"&&/transfer|empr[eé]st|aporte/i.test(cat)))) continue;
    if (conta==="ignorar") continue;
    for (const m of alvo){ const v=Math.abs(parseBR(r[m.col])||0); if (!v) continue;
      out.push({data:lastDay(m.ano,m.mes), desc:"Conta Azul · "+cat, valor:r2(v), conta:conta||"", dir:sec, forma:"conta_azul", fonte:sec==="rec"?"extrato":"plan", cat, fixo:true, ano:m.ano, mes:m.mes}); }
  }
  return {tipo:"Fluxo de caixa Conta Azul", lines:out, resumo: IMP.caTodos ? `${alvo.length} meses do arquivo` : ""};
}
const dirDaCategoria = cat => { const id=((LIVE.maps||{})[slugKey(cat)]||{}).conta||contaPorNome(cat); return id&&id!=="ignorar" ? (ehReceita(id)?"rec":"desp") : null; };
async function readXlsx(file){
  await loadScript(LIBS.xlsx);
  let wb; try { wb=XLSX.read(await file.arrayBuffer(),{type:"array"}); } catch(e){ throw new Error(/password|encrypt/i.test(e.message)?"A planilha tem senha. Salve uma cópia sem senha e envie de novo.":"Não foi possível abrir a planilha. Salve como .xlsx ou .csv e envie de novo."); }
  const sheets=wb.SheetNames.map(n=>({n, rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null})})), first=sheets[0], comp=impYM(), {ano,mes}=comp;
  if (CFG.estrutura.conectores && CFG.estrutura.conectores.saipos && SAIPOS.isSaipos(first.rows)){
    const {out,unk}=SAIPOS.convert(SAIPOS.parse(first.rows));
    let teo=0, semCusto=[]; for (const [k,q] of Object.entries(out)){ const c=B.cost[k]; if (c==null){ if(q) semCusto.push(k); continue; } teo+=q*c; }
    return {tipo:"Itens vendidos Saipos", lines:[], saipos:{qtd:Object.fromEntries(Object.entries(out).map(([k,v])=>[k,r2(v)])), teorico:r2(teo), itens:r2(Object.values(out).reduce((s,x)=>s+x,0)), unk:Object.keys(unk).slice(0,20), semCusto}};
  }
  const lanc=sheets.find(s=>/lan[cç]amentos/i.test(s.n));
  if (lanc && Object.keys(ROW2CONTA).length && String((lanc.rows[0]||[])[0]||"").match(/linha/i)){
    const lines=[]; for (const r of lanc.rows.slice(1)){ if(!r||r[4]==null) continue; const conta=ROW2CONTA[+r[0]]||""; lines.push({data:LER.data(r[2],comp)||String(r[2]||""), desc:maskDoc(r[3]||r[1]||""), valor:r2(+r[4]), conta, forma:String(r[5]||"auditoria"), fonte:"plan"}); }
    return {tipo:"Planilha de auditoria de despesas", lines};
  }
  for (const s of sheets){
    const h=s.rows.findIndex(r=>r&&r.some(c=>/status/i.test(String(c)))&&r.some(c=>/valor total/i.test(String(c))));
    if (h>=0 && s.rows.slice(h+1).some(r=>r&&r.some(c=>/^finaliz/i.test(String(c))))){ const H=s.rows[h].map(c=>String(c||"").toLowerCase()); const iS=H.findIndex(c=>c.includes("status")), iV=H.findIndex(c=>c.includes("valor total"));
      let tot=0,n=0; for (const r of s.rows.slice(h+1)){ if(r&&/finaliz/i.test(String(r[iS]))){ tot+=LER.num(r[iV])||0; n++; } }
      const cx=(CFG.estrutura.conectores||{}).pedidosXls||""; return {tipo:"Relatório de pedidos", lines:[{data:lastDay(ano,mes), desc:`Pedidos finalizados (${n})`, chv:"r_pedidos_finalizados", valor:r2(tot), conta:CONTA[cx]?cx:"", dir:"rec", forma:"relatorio", fonte:"venda"}]}; }
  }
  const T=sheets.map(s=>({s, t:LER.tabela(s.rows, file.name+" "+s.n, comp, dirDaCategoria)})).filter(x=>x.t).sort((a,b)=>b.t.lines.length-a.t.lines.length);
  if (!T.length) throw new Error(NAO_LI);
  const t=T[0].t; if (T.filter(x=>x.t.lines.length).length>1) t.alertas.push(`A planilha tem mais de uma aba com valores: foi lida só a aba “${T[0].s.n}”.`);
  return t;
}
const NAO_LI = "Não encontrei as colunas do arquivo. Ele precisa ter uma linha de títulos com pelo menos Valor e Data, Descrição ou Conta. Se preferir, baixe a planilha modelo.";
async function pdfLinhas(file){
  await loadScript(LIBS.pdfw); await loadScript(LIBS.pdf);
  let doc; try { doc=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false}).promise; } catch(e){ throw new Error(e.name==="PasswordException"?"O PDF tem senha. Salve uma cópia sem senha e envie de novo.":"Não foi possível abrir o PDF."); }
  const L=[]; for (let p=1;p<=Math.min(doc.numPages,60);p++){ const tc=await (await doc.getPage(p)).getTextContent(), its=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({x:i.transform[4], y:i.transform[5], w:i.width, s:i.str})).sort((a,b)=>b.y-a.y||a.x-b.x);
    let cur=null; for (const i of its){ if (!cur||Math.abs(cur.y-i.y)>3) { cur={y:i.y, it:[]}; L.push(cur); } cur.it.push(i); } }
  return L.map(l=>{ l.it.sort((a,b)=>a.x-b.x); let t="", fim=null; for (const i of l.it){ t+=(fim!=null&&i.x-fim>1.2?" ":"")+i.s; fim=i.x+i.w; } return t.replace(/\s+/g," ").trim(); }).filter(Boolean);
}
const SEM_TEXTO = "É uma imagem (foto ou documento escaneado), sem texto para ler. Lance à mão pelo botão ao lado ou envie o PDF original do banco ou do fornecedor.";
async function lerArquivo(file){
  const nome=file.name, comp=impYM(), texto=async()=>decodeText(await file.arrayBuffer());
  if (/\.(png|jpe?g|webp|heic|gif)$/i.test(nome)) throw Object.assign(new Error(SEM_TEXTO),{foto:true});
  if (/\.ofx$/i.test(nome)) { const r=LER.ofx(await texto()); if (!r) throw new Error("O arquivo OFX está vazio ou incompleto. Baixe de novo no site do banco."); return r; }
  if (/\.xml$/i.test(nome)) { const r=LER.xml(await texto(), (CFG.empresa||{}).nome||""); if (!r) throw new Error("XML não reconhecido. São lidas notas NF-e, NFC-e e NFS-e."); return r; }
  if (/\.(csv|txt|tsv)$/i.test(nome)) { const t=await texto(), r=LER.ofx(t)||parseContaAzul(t,nome)||LER.tabela(LER.csv(t),nome,comp,dirDaCategoria); if (!r) throw new Error(NAO_LI); return r; }
  if (/\.(xlsx|xls|xlsm|ods)$/i.test(nome)) return readXlsx(file);
  if (/\.pdf$/i.test(nome)||file.type==="application/pdf") { const r=LER.pdf(await pdfLinhas(file), nome, comp); if (!r) throw Object.assign(new Error(SEM_TEXTO),{foto:true}); if (!r.lines.length) throw Object.assign(new Error(r.alertas[0]+" Lance à mão pelo botão ao lado."),{foto:true}); return r; }
  throw new Error("Tipo de arquivo não aceito. Envie planilha, CSV, OFX, XML ou PDF.");
}
async function processFile(entry){
  const file=entry.file; Object.assign(entry,{st:"lendo", err:"", foto:false}); renderImport();
  try{
    const r=await lerArquivo(file), passado=indicePassado(), {ano,mes}=impYM(); entry.tipo=r.tipo; entry.resumo=r.resumo||""; entry.alertas=(r.alertas||[]).slice();
    if (r.saipos){ IMP.saipos={...r.saipos, arquivo:file.name}; entry.resumo=`${nf0.format(r.saipos.itens)} itens · CMV teórico ${brl(r.saipos.teorico)}`; if(r.saipos.unk.length) entry.alertas.push("Itens não reconhecidos: "+r.saipos.unk.slice(0,5).join(", ")); }
    let ls=r.lines.map(l=>classificar({...l, desc:maskDoc(l.desc).slice(0,300), valor:r2(l.valor), data:l.data||lastDay(ano,mes)},passado));
    const ig=ls.filter(l=>l.conta==="ignorar").length; ls=ls.filter(l=>l.conta!=="ignorar"); if (ig) entry.alertas.push(`${ig} linha(s) ignoradas, como você já tinha definido.`);
    const ja=new Set((LIVE.lanc||[]).map(l=>l.fitid).filter(Boolean)), rp=ls.filter(l=>l.fitid&&ja.has(l.fitid)).length; ls=ls.filter(l=>!(l.fitid&&ja.has(l.fitid))); if (rp) entry.alertas.push(rp===1?"1 lançamento já estava no realizado e não foi repetido.":`${rp} lançamentos já estavam no realizado e não foram repetidos.`);
    const g=agrupar(ls); if (g.n) entry.alertas.push(`${g.n} recebimentos foram somados por dia.`);
    entry.n=g.ls.length; entry.st="ok"; g.ls.forEach(l=>IMP.lines.push({...l, origem:file.name, arq:entry, key:Math.random().toString(36).slice(2), inc:true}));
  }catch(e){ entry.st="erro"; entry.err=e.message||String(e); entry.foto=!!e.foto; }
  flagLines(); renderImport();
}

/* ---------- alertas: o que impede de entrar sozinho ---------- */
const fonteDe = x => x.fonte || (x.forma==="relatorio"?"venda":x.forma==="extrato"?"extrato":x.forma==="nf"?"nf":x.forma==="manual"?"manual":"plan");
function flagLines(){
  const {ano,mes}=impYM(), usados=new Set(), seen={}, VEN=["extrato","venda","nf"], todos=LIVE.lanc||[], dn=s=>{ const d=dateYM(s); return d?Date.UTC(d.ano,d.mes-1,d.d)/864e5:0; };
  const porMes={}; for (const x of todos) (porMes[x.ano+"-"+x.mes]||=[]).push(x);
  for (const l of IMP.lines){
    const d=dateYM(l.data); if (!l.fixo) { l.ano=IMP.caTodos&&d?d.ano:ano; l.mes=IMP.caTodos&&d?d.mes:mes; }
    const ex=porMes[l.ano+"-"+l.mes]||[], A=[], add=(t,n,fora)=>A.push({t,n,fora}), rec=l.dir==="rec", bate=x=>(ehReceita(x.conta)===rec||!l.dir)&&Math.abs(x.valor-l.valor)<.01;
    if (d && (d.mes!==l.mes||d.ano!==l.ano)) add("outro mês","ate",true);
    const igual=(l.fitid&&todos.find(x=>x.fitid===l.fitid&&!usados.has(x.id)))||ex.find(x=>!usados.has(x.id)&&bate(x)&&x.data===l.data&&(["extrato","nf","doc"].includes(l.fonte)||x.conta===l.conta));
    if (igual) { usados.add(igual.id); add("já lançado","ate",true); }
    else if (l.valor>=1) { const p=(l.fonte==="nf"||todos.some(x=>x.fonte==="nf")?todos:ex).find(x=>bate(x)&&fonteDe(x)!==l.fonte&&!usados.has(x.id)&&(ex.includes(x)||((fonteDe(x)==="nf"||l.fonte==="nf")&&Math.abs(dn(x.data)-dn(l.data))<=60))); if (p) add(`parecido com “${String(p.desc||"").slice(0,40)}”`,"ate",true); }
    const k=`${l.dir}|${l.valor.toFixed(2)}|${l.data}|${["extrato","nf","doc"].includes(l.fonte)?"":l.conta}`;
    if (seen[k]&&seen[k]!==l.origem) add("repetido em outro arquivo","ate",true); seen[k]=seen[k]||l.origem;
    if (rec && VEN.includes(l.fonte) && [...ex,...IMP.lines.filter(x=>x!==l&&x.ano===l.ano&&x.mes===l.mes&&x.inc)].some(x=>(x.dir==="rec"||ehReceita(x.conta))&&VEN.includes(fonteDe(x))&&fonteDe(x)!==l.fonte)) add("a receita do mês já veio de outro arquivo","ate",true);
    const ca=x=>x.forma==="conta_azul"; if (l.conta && !igual && ex.some(x=>x.conta===l.conta&&ca(x)!==ca(l))) add(ca(l)?"a conta já tem outros lançamentos no mês":"a conta já veio do Conta Azul","ate",true);
    if (LER.NEUTRO.test(LER.sem(l.desc))) add("não é receita nem despesa","ate",true);
    if (l.incerto) add(l.incerto,"ate");
    const H=((LIVE.hist||{})[l.ano]||{}).real; if (l.conta && H && H[l.conta] && H[l.conta][l.mes-1] && !ex.some(x=>x.conta===l.conta)) add("substitui o valor do histórico","ate");
    if (typeof fechDoc==="function" && LIVE.bal && fechDoc(ymKey(l.ano,l.mes))) add("mês já concluído","ate");
    if (!l.conta) { if (!A.some(a=>a.fora)) add("escolha a conta","cri"); } else if (l.conf==="baixa") add("confira a conta","ate");
    l.alert=A; if (l.touched!==true) l.inc=!A.some(a=>a.fora);
  }
}
const prontos = () => IMP.lines.filter(l=>l.inc&&l.conta&&l.conf==="alta"&&!l.alert.length);

/* ---------- gravar ---------- */
async function gravarLinhas(ls, auto, saipos){
  const {ano,mes}=impYM(), db=LIVE.db, porArq=new Map(); ls.forEach(l=>(porArq.get(l.arq)||porArq.set(l.arq,[]).get(l.arq)).push(l));
  if (saipos){ const f=IMP.files.find(f=>f.file.name===saipos.arquivo); if (!porArq.has(f)) porArq.set(f,[]); }
  let n=0; lastLocalWrite=Date.now();
  for (const [f,x] of porArq){
    const rec=r2(sum(x.filter(l=>ehReceita(l.conta)).map(l=>l.valor))), desp=r2(sum(x.filter(l=>!ehReceita(l.conta)).map(l=>l.valor))), sp=saipos&&f&&saipos.arquivo===f.file.name?saipos:null;
    const meses=[...new Set(x.map(l=>l.ano+"-"+l.mes))], nome=f?f.file.name:x[0].origem;
    const ref=await db.collection("importacoes").add({ano, mes, meses:meses.length?meses:[ano+"-"+mes], arquivos:[{nome, tipo:f&&f.tipo||"", n:x.length, total:r2(rec+desp)}], n:x.length, total:r2(rec+desp), rec, desp, auto:!!auto, saipos:!!sp, criadoEm:Date.now(), criadoPor:LIVE.me});
    try {
      await db.collection("lancamentos").addVarios(x.map(l=>({ano:l.ano, mes:l.mes, conta:l.conta, valor:l.valor, data:l.data, desc:l.desc, forma:l.forma||"", fonte:l.fonte||"plan", origem:nome, ...(l.fitid?{fitid:l.fitid}:{}), ...(l.chv?{chv:l.chv, catg:l.cat||l.desc}:{}), importacao:ref.id, criadoEm:Date.now(), criadoPor:LIVE.me})));
      if (sp) { await db.doc("saipos/"+ymKey(ano,mes)).set({...sp, importacao:ref.id, criadoEm:Date.now()}); IMP.saipos=null; }
    } catch(e){ // não deixa lançamento pela metade nem importação vazia
      try { const ids=(LIVE.lanc||[]).filter(l=>l.importacao===ref.id).map(l=>l.id); if (ids.length) await db.collection("lancamentos").apagarVarios(ids); await db.doc("importacoes/"+ref.id).delete(); } catch(_){}
      throw e; }
    const ens={}; x.filter(l=>l.learn&&l.chv).forEach(l=>ens[l.chv]=l); for (const [k,l] of Object.entries(ens)) await db.doc("mapeamentos/"+k).set({categoria:(l.cat||l.desc).slice(0,120), conta:l.conta});
    const S=new Set(x); IMP.lines=IMP.lines.filter(l=>!S.has(l)); n+=x.length;
    if (f) { const g=f.gravou||={n:0,rec:0,desp:0,ids:[]}; g.n+=x.length; g.rec+=rec; g.desp+=desp; g.ids.push(ref.id); if (sp) g.saipos=true; }
  }
  return n;
}
const erroGravar = e => e&&e.code==="not_granted" ? "O seu perfil não grava lançamentos. Peça a um administrador ou ao financeiro." : "Não foi possível gravar ("+(e&&e.code||e.message)+"). Nada deste arquivo ficou pela metade: tente de novo.";
async function autoGravar(){
  if (!IMP.auto || IMP.gravando || !podeLancar()) return; IMP.gravando=true; let n=0, erro=null;
  try { for (const f of IMP.files){ flagLines(); const ls=prontos().filter(l=>l.arq===f), {ano,mes}=impYM(), s=IMP.saipos, sp=s&&s.arquivo===f.file.name&&!s.unk.length&&!s.semCusto.length&&!(LIVE.saipos||{})[ymKey(ano,mes)]&&!(LIVE.bal&&fechDoc(ymKey(ano,mes)))?s:null; if (ls.length||sp) { renderImport(); n+=await gravarLinhas(ls,true,sp); if (sp&&!ls.length) n++; } } }
  catch(e){ erro=e; }
  IMP.gravando=false; flagLines();
  if (curRoute()==="realizacao" && !document.getElementById("lmForm")) rerenderKeep(); else renderImport();
  if (erro) setStatus(erroGravar(erro),true); else if (n) setStatus(`Realizado atualizado. ${nomeRealizado}, DRE e Painel de Gestão já mostram os novos valores.${IMP.lines.length?` ${IMP.lines.length} lançamento(s) esperam a sua conferência.`:""}`);
}
async function commitImport(){
  const ls=IMP.lines.filter(l=>l.inc&&l.conta), sp=IMP.saipos; IMP.gravando=true; const b=document.getElementById("impGo"); if (b) { b.disabled=true; b.textContent="Gravando…"; }
  let erro=null, n=0; try { n=await gravarLinhas(ls,false,sp); } catch(e){ erro=e; }
  IMP.gravando=false; flagLines(); rerenderKeep();
  setStatus(erro?erroGravar(erro):`${n} lançamento(s) gravados. ${nomeRealizado}, DRE e Painel de Gestão já foram atualizados.`, !!erro);
}
async function undoImport(id){
  try{ lastLocalWrite=Date.now(); await LIVE.db.collection("lancamentos").apagarVarios((LIVE.lanc||[]).filter(l=>l.importacao===id).map(l=>l.id));
    for (const [ym,s] of Object.entries(LIVE.saipos||{})) if (s.importacao===id) await LIVE.db.doc("saipos/"+ym).delete();
    await LIVE.db.doc("importacoes/"+id).delete();
    IMP.files=IMP.files.filter(f=>!(f.gravou&&f.gravou.ids.includes(id))); IMP.lines=IMP.lines.filter(l=>IMP.files.includes(l.arq)); flagLines(); rerenderKeep(); setStatus("Importação desfeita: os lançamentos dela saíram do realizado."); }
  catch(e){ setStatus("Não foi possível desfazer ("+(e&&e.code||"erro")+").", true); }
}
function baixarModelo(){
  const {ano,mes}=impYM(), q=s=>/[;"\n]/.test(s)?`"${String(s).replace(/"/g,'""')}"`:s, dt=lastDay(ano,mes);
  const L=["Data;Tipo;Conta;Descrição;Valor", ...GRUPOS.flatMap(([g])=>LANC_CONTAS.filter(c=>c.g===g)).map(c=>[dt,ehReceita(c.id)?"Receita":"Despesa",q(c.n),"",""].join(";"))];
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["﻿"+L.join("\r\n")],{type:"text/csv;charset=utf-8"})); a.download=`modelo-realizado-${ymKey(ano,mes)}.csv`; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

/* ---------- tela ---------- */
V.realizacao = () => {
  const {ano,mes}=impYM(), ym=ymKey(ano,mes), pode=podeLancar();
  const imps=(LIVE.imps||[]).filter(i=>(+i.ano===ano&&+i.mes===mes)||(i.meses||[]).includes(ano+"-"+mes)).sort((a,b)=>(b.criadoEm||0)-(a.criadoEm||0));
  const {R}=realYear(ano), tem=rec=>B.contas.some(c=>ehReceita(c.id)===rec&&R[c.id]&&R[c.id][mes-1]);
  const have = t => t.some(x=>/^Receita/.test(x))?tem(true) : t.includes("Itens vendidos Saipos")?!!(LIVE.saipos||{})[ym] : t.some(x=>/despesa|Conta Azul/i.test(x))?tem(false) : imps.some(i=>(i.arquivos||[]).some(a=>t.includes(a.tipo)));
  return head("Realização", `Envie os arquivos do mês ou lance à mão. O que é reconhecido entra direto no realizado e atualiza o ${nomeRealizado}, o DRE e o Painel de Gestão.`,
    `<div class="ctl"><label for="impMes">Competência</label><select id="impMes">${anosDisponiveis().flatMap(y=>M.map((m,i)=>`<option value="${y}-${i+1}" ${y===ano&&i+1===mes?"selected":""}>${MF[i]} ${y}</option>`)).join("")}</select></div>`) +
  `${liveBanner()}<span class="status" id="liveStatus" role="status"></span>
  ${pode?`<section class="grid gmain">
    <div class="panel"><h2>Arquivos de ${MF[mes-1].toLowerCase()} de ${ano}</h2>
      <label class="drop" id="drop" for="impInput" tabindex="0"><b>Arraste os arquivos aqui</b><span>ou clique para escolher · Excel, CSV, OFX do banco, XML de nota e PDF</span></label><input type="file" id="impInput" multiple accept=".csv,.txt,.xlsx,.xls,.ofx,.xml,.pdf" hidden>
      <div class="actions"><label class="chk"><input type="checkbox" id="impAuto" ${IMP.auto?"checked":""}> Gravar direto o que for reconhecido</label><label class="chk"><input type="checkbox" id="caTodos" ${IMP.caTodos?"checked":""}> Aceitar outros meses do arquivo</label></div>
      <div id="impFiles"></div>
    </div>
    <div class="panel"><h2>O que enviar</h2><ul class="check">
      ${(CFG.estrutura.checklist||[]).map(c=>`<li><span class="dot ${have(c.tipos||[])?"ok":"no"}"></span> <b>${esc(c.nome)}</b> <span class="dim">${esc(String(c.desc||"").replace("PDF, imagem ou planilha","PDF ou planilha").replace("CSV do Conta Azul ou comprovantes (Pix, boletos, guias, NFs)","Extrato do banco (OFX), CSV do Conta Azul, notas em XML, planilhas ou comprovantes em PDF"))}</span></li>`).join("")}
    </ul><p class="note">Sem relatório pronto? <button class="linkbtn" id="impModelo">Baixe a planilha modelo</button> com as suas contas, preencha os valores e envie. Fotos e documentos escaneados não são lidos: lance à mão. O arquivo é lido no seu computador e não fica guardado aqui.</p></div>
  </section>`:`<p class="note banner">O seu perfil consulta esta tela. Quem envia arquivos e lança valores é o financeiro ou o administrador.</p>`}
  <section class="panel" id="impReview" hidden></section>
  ${lancMesView(ano,mes)}
  ${imps.length?`<section class="panel"><h2>Arquivos gravados <small>${MF[mes-1].toLowerCase()} de ${ano} · desfazer apaga os lançamentos daquele arquivo</small></h2><div id="impHist" class="tw"><table><thead><tr><th>Quando</th><th style="text-align:left">Arquivo</th><th>Lançamentos</th><th>Receitas</th><th>Despesas</th><th></th></tr></thead><tbody>${imps.map(i=>`<tr><td>${new Date(i.criadoEm||0).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</td><td class="wrap">${(i.arquivos||[]).map(a=>esc(a.nome)).join(", ")}${(i.meses||[]).length>1?` <span class="chip">${i.meses.length} meses</span>`:""}${i.auto?` <span class="chip">automático</span>`:""}</td><td>${nf0.format(i.n||0)}</td><td>${i.rec!=null?brl(i.rec):"—"}</td><td>${brl(i.desp!=null?i.desp:i.total||0)}</td><td>${pode?`<button class="linkbtn danger" data-undo="${esc(i.id)}">desfazer</button>`:""}</td></tr>`).join("")}</tbody></table></div></section>`:""}
  ${fechView(ano,mes)}
  <details class="panel" ${ui.stAberto?"open":""} id="impStatus"><summary><h2>Realizado por mês <small>${ano}</small></h2></summary>${statusTable(ano)}</details>`;
};
function statusTable(ano){
  const {R,closed}=realYear(ano); const D_=dreFrom(R); const g=l=>line(D_,l).v;
  const nl=M.map((_,i)=>(LIVE.lanc||[]).filter(l=>+l.ano===ano&&+l.mes===i+1).length);
  const H=(LIVE.hist[ano]&&LIVE.hist[ano].real)||{}; const temH=i=>B.contas.some(c=>H[c.id]&&H[c.id][i]);
  const fonte=i=> nl[i]||LIVE.saipos[ymKey(ano,i+1)] ? (temH(i)?"histórico + lançamentos":"lançamentos") : (temH(i)?"histórico":"—");
  return `<div class="tw"><table><thead><tr><th>Mês</th><th>Receita</th><th>Custo serv.</th><th>Despesas fixas</th><th>Lucro líquido</th><th>Lançamentos</th><th style="text-align:left">Fonte</th></tr></thead><tbody>${M.map((m,i)=>`<tr><td>${MF[i]}</td><td>${closed[i]?brl(g("RECEITA BRUTA")[i]):"—"}</td><td>${closed[i]||nl[i]?brl(g(PAPEL_DRE.cmv)[i]):"—"}</td><td>${closed[i]||nl[i]?brl(g("(-) DESPESAS FIXAS")[i]):"—"}</td><td class="${g("(=) LUCRO LÍQUIDO")[i]<0?"neg":""}">${closed[i]?brl(g("(=) LUCRO LÍQUIDO")[i]):"—"}</td><td>${nl[i]||""}</td><td style="text-align:left" class="dim">${fonte(i)}</td></tr>`).join("")}</tbody></table></div>`;
}
function renderImport(){
  const fl=document.getElementById("impFiles"); if(!fl) return;
  const pend=f=>IMP.lines.filter(l=>l.arq===f).length;
  fl.innerHTML = IMP.files.length ? `<ul class="files">${IMP.files.map((f,i)=>{ const p=pend(f), g=f.gravou, st=f.st==="fila"?["med","Na fila"]:f.st==="lendo"?["med","Lendo…"]:f.st==="erro"?["cri","Não lido"]:IMP.gravando&&!g&&!p?["med","Gravando…"]:g&&!p?["fav","Gravado"]:g?["ate","Gravado em parte"]:p?["ate","Conferir"]:["med","Nada novo"];
    return `<li class="st-${f.st}"><div><b>${esc(f.file.name)}</b> <span class="dim">${esc(f.tipo||"")}</span>${f.resumo?`<div class="dim">${esc(f.resumo)}</div>`:""}${g?`<div>${g.n} no realizado${g.rec?` · receitas ${brl(g.rec)}`:""}${g.desp?` · despesas ${brl(g.desp)}`:""}</div>`:""}${p?`<div class="dim">${p} para conferir abaixo</div>`:""}${(f.alertas||[]).map(a=>`<div class="dim">${esc(a)}</div>`).join("")}${f.err?`<div class="warn">${esc(f.err)}</div>`:""}</div><div class="actions"><span class="pill p-${st[0]}">${st[1]}</span>${f.foto?`<button class="btn sm" data-amao="${i}">Lançar à mão</button>`:""}${f.st!=="lendo"&&f.st!=="fila"&&!IMP.gravando?`<button class="btn sm" data-rmf="${i}">${g&&!p?"Ocultar":"Remover"}</button>`:""}</div></li>`; }).join("")}</ul>` : "";
  fl.querySelectorAll("[data-rmf]").forEach(b=>b.onclick=()=>{ const f=IMP.files[+b.dataset.rmf]; IMP.lines=IMP.lines.filter(l=>l.arq!==f); if (IMP.saipos&&IMP.saipos.arquivo===f.file.name) IMP.saipos=null; IMP.files.splice(+b.dataset.rmf,1); flagLines(); renderImport(); });
  fl.querySelectorAll("[data-amao]").forEach(b=>b.onclick=()=>{ const f=IMP.files[+b.dataset.amao]; lmForm(null,"despesa",{desc:f.file.name.replace(/\.\w+$/,"").replace(/[_-]+/g," ").slice(0,120)}); });
  renderReview();
}
const opcoesConta = (sel,dir) => `<option value="">— escolha —</option>`+GRUPOS.filter(([g])=>!dir||(grupoPapel(g)==="receita")===(dir==="rec")).map(([g,gn])=>{ const cs=LANC_CONTAS.filter(c=>c.g===g); return cs.length?`<optgroup label="${esc(gn)}">${cs.map(c=>`<option value="${c.id}" ${c.id===sel?"selected":""}>${esc(c.n)}</option>`).join("")}</optgroup>`:""; }).join("")+`<optgroup label="Outros"><option value="ignorar">Não lançar (ignorar sempre)</option></optgroup>`;
/* linhas da mesma origem recebem a mesma conta */
const irmas = l => l.chv ? IMP.lines.filter(x=>x.chv===l.chv&&x.dir===l.dir) : [l];
async function escolherConta(ls, conta, ensinar=true){
  if (conta==="ignorar") { const ens={}; ls.forEach(l=>{ if (l.chv) ens[l.chv]=l; }); IMP.lines=IMP.lines.filter(l=>!ls.includes(l)); flagLines(); renderImport(); if (ensinar) await write(async()=>{ for (const [k,l] of Object.entries(ens)) await LIVE.db.doc("mapeamentos/"+k).set({categoria:(l.cat||l.desc).slice(0,120), conta:"ignorar"}); }, "Ignorado. Nos próximos arquivos, essas linhas não aparecem."); return; }
  ls.forEach(l=>{ l.conta=conta; l.conf=conta?"alta":"baixa"; l.learn=ensinar&&!!conta; if (conta&&!l.dir) l.dir=ehReceita(conta)?"rec":"desp"; }); flagLines(); renderReview();
}
function renderReview(){
  const box=document.getElementById("impReview"); if(!box) return; const ls=IMP.lines, s=IMP.saipos; box.hidden=!ls.length&&!s; if (box.hidden) { box.innerHTML=""; return; }
  if (IMP.gravando) { box.innerHTML=`<h2>Conferência</h2><p class="note">Gravando os lançamentos reconhecidos…</p>`; return; }
  const {ano,mes}=impYM(), inc=ls.filter(l=>l.inc&&l.conta), sem=d=>ls.filter(l=>!l.conta&&l.dir===d), LIM=150, busy=impOcupado(), ord=ls.slice().sort((a,b)=>(!!b.inc-!!a.inc)||(!!a.conta-!!b.conta)||b.valor-a.valor);
  const lote=(d,t)=>{ const n=sem(d).length; return n>2?`<label>${n} ${t} sem conta: <select class="inl" data-lote="${d}">${opcoesConta("",d).replace("Não lançar (ignorar sempre)","Não lançar desta vez")}</select></label>`:""; };
  box.innerHTML = `<h2>Conferência <small>${ls.length} lançamento(s) que precisam do seu olhar antes de entrar no realizado</small></h2>
   ${s?`<p class="note">Saipos: ${nf0.format(s.itens)} itens vendidos, CMV por ficha técnica de ${brl(s.teorico)}, rateado entre os canais pela receita do mês.${(LIVE.saipos||{})[ymKey(ano,mes)]?" Substitui o arquivo do Saipos já gravado neste mês.":""}${s.semCusto.length?` Sem custo na ficha: ${esc(s.semCusto.slice(0,5).join(", "))}.`:""}</p>`:""}
   ${lote("rec","receitas")||lote("desp","despesas")?`<div class="ctl" style="gap:14px">${lote("rec","receitas")}${lote("desp","despesas")}</div>`:""}
   ${ls.length?`<div class="tw rolar"><table class="rev"><thead><tr><th><input type="checkbox" id="revAll" ${ls.every(l=>l.inc)?"checked":""} aria-label="Selecionar todos"></th><th style="text-align:left">Data</th><th style="text-align:left">Descrição</th><th style="text-align:left">Conta</th><th>Valor</th><th style="text-align:left">Por que está aqui</th></tr></thead><tbody>
   ${ord.slice(0,LIM).map(l=>`<tr class="${l.inc?"":"off"}"><td><input type="checkbox" data-inc="${l.key}" ${l.inc?"checked":""} aria-label="Incluir ${esc(l.desc)}"></td><td style="text-align:left"><input class="inl" data-dt="${l.key}" value="${esc(l.data)}" aria-label="Data" style="width:92px"></td><td class="wrap" title="Arquivo: ${esc(l.origem)}">${esc(l.desc)}${l.cat&&!l.desc.includes(l.cat)?` <span class="chip">${esc(l.cat)}</span>`:""}</td><td style="text-align:left"><select class="inl" data-ct="${l.key}" aria-label="Conta" style="max-width:230px">${opcoesConta(l.conta,l.dir)}</select></td><td><div style="white-space:nowrap"><span class="dim">${l.dir==="rec"?"entrou":l.dir==="desp"?"saiu":""}</span> <input class="inl num" data-vl="${l.key}" value="${nf2.format(l.valor)}" aria-label="Valor" style="width:92px"></div></td><td style="text-align:left" class="wrap">${l.alert.length?l.alert.map(a=>`<span class="pill p-${a.n}">${esc(a.t)}</span>`).join(" "):`<span class="pill p-fav">pronto</span>`}</td></tr>`).join("")}
   </tbody></table></div>${ls.length>LIM?`<p class="note">Mostrando ${LIM} de ${ls.length}. Os demais aparecem conforme você grava.</p>`:""}`:""}
   <div class="actions"><button class="btn pri" id="impGo" ${busy||(!inc.length&&!s)?"disabled":""}>Gravar ${inc.length?`${inc.length} no realizado`:"no realizado"}</button><button class="btn" id="impClear">Descartar o que sobrou</button><span class="dim">${inc.length?`${brl(sum(inc.filter(l=>l.dir==="rec").map(l=>l.valor)))} de receita · ${brl(sum(inc.filter(l=>l.dir!=="rec").map(l=>l.valor)))} de despesa. `:""}A conta escolhida fica guardada para os próximos arquivos.</span></div>`;
  const find=k=>IMP.lines.find(l=>l.key===k), q=(s,f)=>box.querySelectorAll(s).forEach(f);
  q("[data-inc]",c=>c.onchange=()=>{ const l=find(c.dataset.inc); l.inc=c.checked; l.touched=true; flagLines(); renderReview(); });
  const all=document.getElementById("revAll"); if(all) all.onchange=()=>{ IMP.lines.forEach(l=>{l.inc=all.checked;l.touched=true;}); flagLines(); renderReview(); };
  q("[data-ct]",e=>e.onchange=()=>escolherConta(irmas(find(e.dataset.ct)),e.value));
  q("[data-lote]",e=>e.onchange=()=>e.value&&escolherConta(sem(e.dataset.lote),e.value,false));
  q("[data-vl]",i=>i.onchange=()=>{ const l=find(i.dataset.vl), v=parseBR(i.value); if(v>0) l.valor=r2(v); flagLines(); renderReview(); });
  q("[data-dt]",i=>i.onchange=()=>{ const l=find(i.dataset.dt), d=LER.data(i.value,impYM()); if (d) l.data=d; flagLines(); renderReview(); });
  document.getElementById("impClear").onclick=()=>{ IMP.lines=[]; IMP.saipos=null; IMP.files=IMP.files.filter(f=>f.gravou||f.st==="erro"); renderImport(); };
  document.getElementById("impGo").onclick=commitImport;
}
function bindRealizacao(){
  bindLanc(); const $=id=>document.getElementById(id);
  if ($("impAuto")) $("impAuto").onchange=e=>{ IMP.auto=e.target.checked; store.set("impAuto",IMP.auto); if (IMP.auto) autoGravar(); };
  if ($("caTodos")) $("caTodos").onchange=e=>{ IMP.caTodos=e.target.checked; const re=IMP.files.filter(f=>f.st==="ok"&&IMP.lines.some(l=>l.arq===f)||f.st==="erro"&&!f.foto); IMP.lines=IMP.lines.filter(l=>!re.includes(l.arq)); re.forEach(f=>{ f.st="fila"; queue.push(f); }); renderImport(); pump(); };
  if ($("impModelo")) $("impModelo").onclick=baixarModelo;
  if ($("impStatus")) $("impStatus").ontoggle=()=>{ ui.stAberto=$("impStatus").open; };
  const sel=$("impMes"); if(sel) sel.onchange=()=>{ const [a,m]=sel.value.split("-").map(Number); if (impOcupado()) { sel.value=impYM().ano+"-"+impYM().mes; setStatus("Aguarde terminar a leitura dos arquivos."); return; } IMP.files=[]; IMP.lines=[]; IMP.saipos=null; IMP.ym={ano:a,mes:m}; rerenderKeep(); };
  const inp=$("impInput"), drop=$("drop");
  const add = files => { for (const f of files){ const j=IMP.files.findIndex(x=>x.file.name===f.name&&x.file.size===f.size); if (j>=0) { const x=IMP.files[j]; if (x.st==="fila"||x.st==="lendo"||IMP.lines.some(l=>l.arq===x)) continue; IMP.files.splice(j,1); } const e={file:f, st:"fila"}; IMP.files.push(e); queue.push(e); } renderImport(); pump(); };
  if (inp) inp.onchange=()=>{ add([...inp.files]); inp.value=""; };
  if (drop){ drop.ondragover=e=>{e.preventDefault(); drop.classList.add("over");}; drop.ondragleave=()=>drop.classList.remove("over"); drop.ondrop=e=>{ e.preventDefault(); drop.classList.remove("over"); add([...e.dataTransfer.files]); }; drop.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); inp.click(); } }; }
  document.querySelectorAll("[data-undo]").forEach(b=>b.onclick=()=>confirma2(b,"confirmar: apagar os lançamentos",()=>undoImport(b.dataset.undo)));
  renderImport();
}
const queue=[]; let running=0;
function pump(){ while (running<2 && queue.length){ const e=queue.shift(); running++; processFile(e).finally(()=>{ running--; if (!running && !queue.length) autoGravar(); else pump(); }); } }
