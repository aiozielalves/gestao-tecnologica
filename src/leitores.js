/* ================= Leitores de arquivos do mês (sem IA) =================
   Cada leitor recebe o conteúdo já aberto e devolve {tipo, lines, alertas?}.
   Linha: {data:"dd/mm/aaaa", desc, valor (positivo), dir:"rec"|"desp"|null, cat?, forma, fonte:"extrato"|"venda"|"nf"|"doc"|"plan", incerto?, fitid?} */
const LER = (() => {
  const p2 = n => String(n).padStart(2,"0"), sem = s => String(s??"").normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim();
  const MES3 = {jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};
  const okD = (d,m,a) => { d=+d; m=+m; a=+a; if(a<100) a+=2000; const x=new Date(a,m-1,d); return a>=2000&&a<=2100&&x.getMonth()===m-1&&x.getDate()===d ? `${p2(d)}/${p2(m)}/${a}` : null; };
  /* data em qualquer formato comum → dd/mm/aaaa. comp = {ano, mes} resolve datas sem ano */
  function data(v, comp){
    if (v==null || v==="") return null;
    if (v instanceof Date) return okD(v.getDate(), v.getMonth()+1, v.getFullYear());
    if (typeof v==="number") { if (v<30000||v>70000) return null; const x=new Date(Date.UTC(1899,11,30)+Math.floor(v)*864e5); return okD(x.getUTCDate(), x.getUTCMonth()+1, x.getUTCFullYear()); }
    const s=sem(v); let m;
    const semAno = (d,mm) => okD(d, mm, comp ? comp.ano-(comp.mes<=2&&+mm>=11?1:0)+(comp.mes>=11&&+mm<=2?1:0) : new Date().getFullYear());
    if ((m=s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})/))) return okD(m[3],m[2],m[1]);
    if ((m=s.match(/(?:^|\D)(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/))) return okD(m[1],m[2],m[3]);
    if ((m=s.match(/(?:^|\D)(\d{1,2})[ \/\-]?(?:de )?(jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec)(?:eiro|ereiro|co|il|o|ho|osto|embro|ubro)?(?![a-z])\.?(?:[ \/\-](?:de )?(\d{4}|\d{2})(?!\d))?/))) return m[3] ? okD(m[1],MES3[m[2]],m[3]) : semAno(m[1],MES3[m[2]]);
    if ((m=s.match(/^(\d{1,2})\/(\d{1,2})(?!\d|[\/,.])/))) return semAno(m[1],m[2]);
    return null;
  }
  /* número brasileiro ou americano, com sinal, parênteses, R$ e sufixo D/C → número com sinal, ou null */
  function num(v){
    if (typeof v==="number") return isFinite(v)?v:null;
    let s=String(v??"").replace(/[−–]/g,"-").replace(/r\$|brl|\s/gi,""); if (!s) return null;
    let sg=1; if (/^\(.*\)$/.test(s)) { sg=-1; s=s.slice(1,-1); }
    const suf=s.match(/([dc])$/i); if (suf) { if (/d/i.test(suf[1])) sg=-1; s=s.slice(0,-1); }
    if (/-$/.test(s)) { sg=-1; s=s.slice(0,-1); } if (/^-/.test(s)) { sg=-1; s=s.slice(1); } s=s.replace(/^\+|\+$/g,"");
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
    const v_=s.lastIndexOf(","), p=s.lastIndexOf(".");
    if (v_>p) s = /,\d{3}$/.test(s) && p<0 && (s.match(/,/g)||[]).length>1 ? s.replace(/,/g,"") : s.replace(/\./g,"").replace(",",".");
    else if (p>v_) s = v_>=0 ? s.replace(/,/g,"") : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g,"") : s);
    const n=parseFloat(s); return isFinite(n) && (s.match(/\./g)||[]).length<2 ? sg*n : null;
  }
  function csv(txt){
    txt=String(txt).replace(/^﻿/,""); const am=txt.split(/\r?\n/).slice(0,30).join("\n"), cont=c=>am.split(c).length-1;
    const sep=[";","\t","|"].map(c=>[cont(c),c]).sort((a,b)=>b[0]-a[0])[0], d=sep[0]>=2?sep[1]:",";
    const rows=[]; let r=[], c="", q=false;
    for (let i=0;i<txt.length;i++){ const x=txt[i];
      if (q) { if (x==='"') { if (txt[i+1]==='"') { c+='"'; i++; } else q=false; } else c+=x; }
      else if (x==='"' && !c.trim()) { q=true; c=""; } else if (x===d) { r.push(c); c=""; } else if (x==="\n") { r.push(c.replace(/\r$/,"")); rows.push(r); r=[]; c=""; } else c+=x; }
    if (c||r.length) { r.push(c); rows.push(r); }
    return rows;
  }

  /* ---------- planilha ou CSV com cabeçalho ---------- */
  const COL = {
    dataPg:/^(data (d[eoa] )?(pagamento|pagto|recebimento|baixa|quitacao|liquidacao|movimento|movimentacao|lancamento|transacao|credito)|pago em|recebido em|pagamento|dt\.? ?(pagto|pag|mov|lanc|baixa).*)$/,
    data:/^(data|dt|date|dia|data e hora|data\/hora|data (da |de )?(venda|competencia|emissao|compra|operacao|nota)|competencia|emissao|dt\.? ?(emissao|venda|compet).*)$/,
    dataVc:/^(data (de |do )?vencimento|vencimento|vcto|dt\.? ?venc.*)$/,
    cred:/^(credito|creditos|entrada|entradas|valor (de )?(credito|entrada)|recebimentos?|receitas?)( \(?r\$\)?)?$/,
    deb:/^(debito|debitos|saida|saidas|valor (de )?(debito|saida)|pagamentos?|despesas?)( \(?r\$\)?)?$/,
    valorPg:/^(valor (pago|recebido|liquidado|baixado|efetivo)|total (pago|recebido))( \(?r\$\)?)?$/,
    valor:/^(valor|amount|quantia|montante|total|preco total|vlr\.?|valor (total|bruto|liquido|final|original|da (parcela|venda|nota|transacao|operacao)|do (lancamento|documento|titulo)|lancado)|valor \(?r\$\)?|total geral|vl\.? ?(total|pago)?)( \(?(r\$|brl)\)?)?$/,
    desc:/^(descricao|historico|lancamento|lancamentos|memo|detalhes?|title|titulo|description|descricao d[oa].*|estabelecimento|identificacao|observac(ao|oes)|historico \/ .*|movimentacao|transacao)$/,
    parte:/^(fornecedor|cliente|favorecido|beneficiario|destinatario|pagador|recebedor|nome|razao social|contato|origem \/ destino|fornecedor ?\/ ?cliente|cliente ?\/ ?fornecedor|pessoa|parceiro)$/,
    cat:/^(categoria|conta|conta contabil|plano de contas?|centro de custos?|classificacao|natureza|natureza financeira|grupo|category|categoria \d|conta financeira)$/,
    tipo:/^(tipo|d\/c|c\/d|dc|deb\/cred|natureza da operacao|tipo (de |do )?(lancamento|movimento|movimentacao|transacao|operacao)|entrada\/saida|receita\/despesa|operacao)$/,
    status:/^(status|situacao|estado)$/
  };
  const dirDe = t => { t=sem(t); return /^(c|cr|cred.*|entrada.*|receita.*|receb.*|a receber|venda.*|\+)$/.test(t)?"rec" : /^(d|db|deb.*|saida.*|despesa.*|pag.*|a pagar|compra.*|custo.*|-)$/.test(t)?"desp" : null; };
  function cabecalho(rows){
    let best=null;
    rows.slice(0,40).forEach((r,i)=>{ if(!r) return; const c={}; r.forEach((x,j)=>{ if(x==null||typeof x==="number") return; const h=sem(x); if(!h||h.length>40) return; for (const k in COL) if (c[k]==null && COL[k].test(h)) { c[k]=j; break; } });
      const v=c.valor!=null||c.valorPg!=null||c.cred!=null||c.deb!=null, n=Object.keys(c).length, extra=c.desc!=null||c.parte!=null||c.cat!=null||c.dataPg!=null||c.data!=null||c.dataVc!=null;
      if (v && extra && n>=2 && (!best || n>best.n)) best={i,c,n,txt:r.map(sem).join(" ")}; });
    return best;
  }
  function tabela(rows, nome, comp, dirConta){
    const h=cabecalho(rows); if (!h) return null; const c=h.c, g=(r,k)=>c[k]==null?null:r[c[k]], fim=`${p2(new Date(comp.ano,comp.mes,0).getDate())}/${p2(comp.mes)}/${comp.ano}`;
    const temPar=c.cred!=null&&c.deb!=null, ctx=sem(nome).replace(/[_\-.]/g," ")+" "+h.txt, saldo=/\bsaldo\b/.test(h.txt), cartao=/fatura|cartao/.test(sem(nome).replace(/[_\-]/g," "))||/^date title amount$|^date category title amount$/.test(h.txt.trim());
    let L=[], aberto=0, semValor=0, ult=null;
    rows.slice(h.i+1).forEach(r=>{ if(!r||!r.some(x=>x!=null&&String(x).trim()!=="")) return;
      const desc=String(g(r,"desc")??"").trim(), parte=String(g(r,"parte")??"").trim(), cat=String(g(r,"cat")??"").trim(), rot=sem(desc||cat||parte||r.find(x=>x!=null&&x!=="")||"");
      if (/^(sub ?total|total|saldo|s a l d o)\b/.test(rot)) return;
      const st=sem(g(r,"status")); if (/cancel|estornad|recusad|devolvid/.test(st)) return;
      if (/em aberto|abert[oa]|pendente|a pagar|a receber|previst|agendad|atrasad|vencid|nao pag/.test(st) && !/^(pago|recebido)/.test(st)) { aberto++; return; }
      let v=null, dir=null;
      if (c.cred!=null||c.deb!=null) { const cr=num(g(r,"cred")), db=num(g(r,"deb")); if (cr) { v=Math.abs(cr); dir="rec"; } else if (db) { v=Math.abs(db); dir="desp"; } }
      if (v==null) v=num(g(r,"valorPg")??g(r,"valor")); if (v==null && c.valorPg!=null) v=num(g(r,"valor"));
      if (!v) { semValor++; return; }
      const dBruta=[g(r,"dataPg"),g(r,"data"),g(r,"dataVc")].map(x=>data(x,comp)).find(Boolean); if (dBruta) ult=dBruta;
      const temCol=c.dataPg!=null||c.data!=null||c.dataVc!=null;
      if (temCol && !dBruta && !cat && !desc) return;
      L.push({data:dBruta||(temCol&&ult)||fim, semData:!dBruta, desc:[parte,desc].filter((x,i,a)=>x&&a.indexOf(x)===i).join(" · ")||cat, valor:v, dir:dir||dirDe(g(r,"tipo")), cat}); });
    if (!L.length) return {tipo:"Planilha", lines:[], alertas:[aberto?`${aberto} linha(s) em aberto: só entram contas já pagas ou recebidas.`:"O arquivo tem cabeçalho, mas nenhuma linha com valor."]};
    const neg=L.some(l=>l.valor<0), pos=L.some(l=>l.valor>0), nomeR=/recebiment|receita|a receber|receber|vendas?\b|faturament|pedidos?\b/.test(ctx), nomeD=/despesa|a pagar|pagar|pagament|fornecedor|compras?\b|gastos?|custos?/.test(ctx);
    const geral = !neg||!pos ? (cartao?"desp":neg?"desp":nomeR&&!nomeD?"rec":nomeD&&!nomeR?"desp":null) : null;
    const extrato=saldo||(neg&&pos&&!cartao);
    L.forEach(l=>{ if (!l.dir) l.dir = cartao ? (l.valor<0?"rec":"desp") : neg&&pos ? (l.valor<0?"desp":"rec") : (l.cat&&dirConta&&dirConta(l.cat)) || geral; l.valor=Math.abs(l.valor); l.fonte=extrato?"extrato":cartao?"doc":l.dir==="rec"?"venda":"plan"; l.forma=extrato?"extrato":cartao?"fatura":"planilha"; if (!l.cat) delete l.cat; });
    const al=[]; if (aberto) al.push(`${aberto} linha(s) em aberto não entraram: só contam contas já pagas ou recebidas.`);
    const sd=L.filter(l=>l.semData).length; if (sd && sd<L.length) al.push(`${sd} linha(s) sem data ficaram com a data da linha anterior.`);
    return {tipo:extrato?"Extrato bancário":cartao?"Fatura de cartão":"Planilha", lines:L, alertas:al};
  }

  /* ---------- extrato OFX (qualquer banco) ---------- */
  function ofx(t){
    if (!/<OFX>|OFXHEADER/i.test(t)) return null; const L=[], card=/<CCSTMTRS>|<CREDITCARDMSGSRS/i.test(t), desf=s=>s.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim();
    const cta=((t.match(/<ACCTID>([^<\r\n]+)/i)||[])[1]||"").trim().slice(-4);
    for (const b of t.split(/<STMTTRN>/i).slice(1)){ const c=k=>desf((b.match(new RegExp("<"+k+">([^<\\r\\n]*)","i"))||[])[1]||""); const d=c("DTPOSTED"), v=num(c("TRNAMT")); if (!v||!/^\d{8}/.test(d)) continue;
      const nm=c("NAME"), me=c("MEMO"); L.push({data:okD(d.slice(6,8),d.slice(4,6),d.slice(0,4)), desc:[nm,me].filter((x,i,a)=>x&&a.indexOf(x)===i).join(" · ")||c("TRNTYPE"), valor:Math.abs(v), dir:v<0?"desp":"rec", forma:card?"fatura":"extrato", fonte:card?"doc":"extrato", fitid:c("FITID")?cta+"|"+c("FITID"):null}); }
    return {tipo:card?"Fatura de cartão":"Extrato bancário", lines:L.filter(l=>l.data)};
  }

  /* ---------- XML de nota fiscal (NF-e, NFC-e e NFS-e) ---------- */
  const pal = s => new Set(sem(s).replace(/[^a-z0-9 ]/g," ").split(" ").filter(w=>w.length>2&&!/^(ltda|eireli|mei|epp|comercio|servicos?|empresa|industria|brasil|cia|dos|das|para)$/.test(w)));
  const mesmo = (a,b) => { const A=pal(a), B_=pal(b); if(!A.size||!B_.size) return false; const n=[...A].filter(w=>B_.has(w)).length; return n>=Math.min(2,A.size,B_.size) && n/Math.min(A.size,B_.size)>.6; };
  function xml(t, empresa){
    if (!/<\w/.test(t)) return null; if (/procEventoNFe|<envEvento|<evento /i.test(t) && !/<infNFe/i.test(t)) throw new Error("Este XML é um evento (cancelamento ou carta de correção), não a nota.");
    const bloco=(s,n)=>(s.match(new RegExp("<(?:\\w+:)?"+n+"(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?"+n+">","i"))||[])[1]||"", v=(s,...ns)=>{ for(const n of ns){ const x=bloco(s,n).trim(); if(x&&!/</.test(x)) return x.replace(/&amp;/g,"&"); } return ""; };
    const L=[]; let dev=false; const pf=b=>/<(?:\w+:)?cpf>/i.test(b)&&!/<(?:\w+:)?cnpj>/i.test(b);
    const add=(n,em,de,dt,val,k)=>{ const e=mesmo(empresa,em), d=mesmo(empresa,de), dir=e&&!d?"rec":d&&!e?"desp":null; const x=num(val), dd=data(dt); if(!x||!dd) return;
      L.push({data:dd, desc:`${k} ${n} · ${dir==="rec"?de||"consumidor":dir==="desp"?em:[em,de].filter(Boolean).join(" → ")}`, valor:Math.abs(x), dir, forma:"nf", fonte:"nf", fitid:"nf|"+n+"|"+sem(em).slice(0,30)}); };
    for (const m of t.matchAll(/<(?:\w+:)?infNFe[\s\S]*?<\/(?:\w+:)?infNFe>/gi)){ const b=m[0], id=bloco(b,"ide"), em=bloco(b,"emit"), de=bloco(b,"dest"); if (v(id,"finNFe")==="4") dev=true;
      add(v(id,"nNF"), v(em,"xNome"), pf(de)?"consumidor":v(de,"xNome"), v(id,"dhEmi","dEmi"), v(bloco(b,"ICMSTot"),"vNF"), v(id,"mod")==="65"?"NFC-e":"NF-e"); }
    if (!L.length) for (const m of t.matchAll(/<(?:\w+:)?(InfNfse|infNFSe)\b[\s\S]*?<\/(?:\w+:)?\1>/gi)){ const b=m[0], em=bloco(b,"PrestadorServico")||bloco(b,"Prestador")||bloco(b,"emit")||bloco(b,"prest"), de=bloco(b,"TomadorServico")||bloco(b,"Tomador")||bloco(b,"toma");
      add(v(b,"Numero","nNFSe"), v(em,"RazaoSocial","xNome"), pf(de)?"cliente pessoa física":v(de,"RazaoSocial","xNome"), v(b,"DataEmissao","dhEmi","dhProc","Competencia","dCompet"), v(b,"ValorServicos","vServ","vLiq","ValorLiquidoNfse"), "NFS-e"); }
    if (!L.length) return null;
    return {tipo:"Nota fiscal", lines:L.map(l=>dev?{...l,incerto:"nota de devolução"}:l), alertas:L.some(l=>!l.dir)?["Não deu para saber se a empresa emitiu ou recebeu a nota: escolha a conta de receita ou de despesa. Fica guardado para as próximas."]:[]};
  }

  /* ---------- PDF com texto: comprovante, extrato ou conta ---------- */
  const VAL = "(?:[-+−]\\s?)?(?:R\\$\\s?)?(?:[-−]\\s?)?\\d{1,3}(?:\\.\\d{3})*,\\d{2}(?:\\s?[-+]|\\s?[DC]\\b)?";
  function pdf(linhas, nome, comp){
    const tx=linhas.join("\n"), s=sem(tx), S=linhas.map(sem);
    if (s.replace(/\s/g,"").length<30) return null;
    const comprov=/comprovante|pix (enviado|recebido|realizado)|transferencia (realizada|enviada|recebida)|pagamento (realizado|efetuado|efetivado)/.test(s);
    // extrato: várias linhas com data e valor
    const re=new RegExp("("+VAL+")(?:\\s+("+VAL+"))?\\s*$","i"), L=[]; let dt=null, sAnt=null, sd=0, tot=0;
    for (const l0 of linhas){ const l=l0.replace(/\s+/g," ").trim(), m=l.match(re), ini=l.match(/^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{1,2} (?:de )?[A-Za-zç]{3,9}\.?(?: (?:de )?\d{4})?)(?=\s|$)/), d=ini&&data(ini[1],comp);
      if (d) dt=d; if (!m) continue;
      const corpo=l.slice(d?ini[1].length:0, m.index).replace(/^[\s·\-]+|[\s·\-]+$/g,"").replace(/^\d{1,2}\/\d{1,2}(\/\d{2,4})?\s+/,""), r=sem(corpo);
      if (/^(saldo|total|sub ?total|s a l d o|limite)|saldo (do dia|anterior|final|em conta|atual)/.test(r)) { const x=num((m[2]||m[1]).replace(/\s/g,"")); if (/saldo/.test(r)&&x!=null) sAnt=x; continue; }
      if (!dt||!corpo) continue; tot++;
      const bruto=m[1], v=num(bruto.replace(/\s/g,"")), sal=m[2]?num(m[2].replace(/\s/g,"")):null; if (!v) continue;
      let dir=v<0?"desp":/[C+]\s*$/i.test(bruto)||/^\s*\+/.test(bruto)?"rec":null;
      if (!dir&&sal!=null&&sAnt!=null){ const df=Math.round((sal-sAnt)*100)/100; if (Math.abs(df-Math.abs(v))<.01) dir="rec"; else if (Math.abs(df+Math.abs(v))<.01) dir="desp"; }
      if (!dir) { if (/recebid|credito em conta|deposito|rendimento/.test(r)) dir="rec"; else if (/enviad|pagamento|pagto|debito|compra|tarifa|saque|boleto/.test(r)) dir="desp"; }
      if (sal!=null) { sAnt=sal; sd++; } if (dir) L.push({data:dt,desc:corpo,valor:Math.abs(v),dir,forma:"extrato",fonte:"extrato"}); else L.push({data:dt,desc:corpo,valor:Math.abs(v),dir:null,forma:"extrato",fonte:"extrato"}); }
    const fatura=/fatura/.test(s)&&/cartao|limite|melhor dia/.test(s);
    if (L.length>=3 && !(/comprovante/.test(s)&&L.length<5&&sd<2) && (sd>=2||/extrato|movimentac|lancamentos|periodo/.test(s)||fatura)) return {tipo:fatura?"Fatura de cartão":"Extrato bancário", lines:L.map(l=>fatura?{...l,dir:l.dir==="rec"&&!/pagamento|estorno|credito/.test(sem(l.desc))?"desp":l.dir||"desp",forma:"fatura",fonte:"doc"}:l), alertas:["Extrato em PDF: confira a soma com o do banco. O arquivo OFX, do mesmo banco, é mais seguro."]};
    // documento único: acha o valor e a data pelos rótulos
    const perto=(rots,rx)=>{ for (const rt of rots) for (let i=0;i<S.length;i++){ const m=S[i].match(rt); if(!m) continue; const resto=linhas[i].replace(/\s+/g," ").slice(m.index+m[0].length), x=resto.match(rx)||(linhas[i+1]||"").match(rx); if (x) return x[1]||x[0]; } return null; };
    const rv=new RegExp("("+VAL+")","i"), vtx=perto([/valor (total )?(pago|do pagamento|da transferencia|do pix|transferido|cobrado|da transacao)/,/total (a pagar|pago|da fatura|da nota)/,/valor (total|a pagar|liquido|do documento|da nota|dos servicos)/,/(^|\s)valor\b/,/(^|\s)total\b/],rv);
    let v=vtx&&num(vtx.replace(/\s/g,"")); if (!v){ const u=[...new Set((tx.match(new RegExp("R\\$\\s?\\d{1,3}(?:\\.\\d{3})*,\\d{2}","g"))||[]))]; if (u.length===1) v=num(u[0]); }
    if (!v) return {tipo:"Documento", lines:[], alertas:["O texto foi lido, mas o valor não foi encontrado."]};
    const rd=/(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2} (?:de )?[a-zç]{3,9}\.?(?: de)? \d{4})/i, dts=perto([/data (d[aoe] )?(pagamento|transacao|transferencia|operacao|movimento|debito)|pago em|realizad[oa] em|efetuad[oa] em/,/vencimento/,/data( e hora)?/,/emissao/],rd)||(tx.match(rd)||[])[1];
    const rot=/^(?:nome( do)? )?(para|favorecido|destinatario|recebedor|beneficiario( final)?|nome|razao social|empresa|estabelecimento|quem recebeu|convenio)\s*:?\s*/, rec=/pix recebido|transferencia recebida|voce recebeu|deposito recebido/.test(s);
    let quem=""; for (let i=0;i<S.length&&!quem;i++){ const m=S[i].match(rot); if(!m) continue; const x=linhas[i].replace(/\s+/g," ").trim().slice(m[0].length).trim()||(linhas[i+1]||"").trim(); if (/[a-z]{3}/i.test(x)&&!/^(cpf|cnpj|agencia|conta|banco|valor)/i.test(x)) quem=x.replace(/^nome:?\s*/i,"").slice(0,80); }
    const guia=(s.match(/\b(simples nacional|fgts|darf|gps|inss|iptu|issqn?|icms)\b/)||[])[1];
    return {tipo:comprov?"Comprovante":"Conta ou boleto", lines:[{data:data(dts,comp)||null, desc:[guia&&guia.toUpperCase(),quem].filter(Boolean).join(" · ")||nome.replace(/\.pdf$/i,""), valor:Math.abs(v), dir:rec?"rec":"desp", forma:/\bpix\b/.test(s)?"pix":comprov?"comprovante":"boleto", fonte:"doc", incerto:comprov?null:"confira se já foi pago"}]};
  }

  /* ---------- palavras que indicam a conta ---------- [termo no lançamento, trecho do nome da conta, só despesa?] */
  const PISTAS = [
    [/^das\b|\b(simples nacional|pgdas|(guia|boleto|pagamento|pagto|imposto) das)\b/, ["simples nacional"]], [/\bfgts\b/, ["fgts"]], [/\b(inss|gps|previdencia social)\b/, ["inss"]],
    [/\b(enel|cemig|cpfl|light|coelba|celpe|cosern|neoenergia|equatorial|energisa|copel|celesc|edp|energia)\b/, ["energia eletrica","energia"]],
    [/\b(sabesp|caern|cagece|compesa|embasa|copasa|sanepar|cedae|saneago|casan|saneamento|agua e esgoto)\b/, ["agua"]],
    [/\b(vivo|claro|telefonica|internet|brisanet|algar|telecom)\b/, ["telefonia","internet"]], [/\b(aluguel|locacao de imovel|imobiliaria)\b/, ["aluguel"]], [/\biptu\b/, ["iptu"]],
    [/\b(salario|salarios|folha de pagamento|folha pagto|adiantamento salarial)\b/, ["salario"]], [/\b(pro ?labore)\b/, ["pro labore"]], [/\b(ferias|13o? salario|decimo terceiro)\b/, ["ferias"]], [/\brescisao\b/, ["rescis"]],
    [/\b(vale transporte)\b/, ["vale transporte"]], [/\b(vale alimentacao|vale refeicao|alelo|sodexo|pluxee)\b/, ["vale alimentacao"]], [/\b(unimed|hapvida|plano de saude|amil|bradesco saude)\b/, ["plano de saude"]],
    [/\b(contabil|contabilidade|contador)\b/, ["contabilidade"]], [/\b(advocacia|advogados?|juridico)\b/, ["juridico"]],
    [/\b(google ads|facebk|facebook|meta ads|instagram|tiktok ads|marketing)\b/, ["marketing e publicidade","marketing"]],
    [/\b(tarifa|tar|cesta de servicos|manutencao de conta|pacote de servicos)\b/, ["tarifas bancarias"]], [/\b(taxa cartao|taxa maquininha|mdr|antecipacao de recebiveis)\b/, ["tarifas de cartao"]],
    [/\b(juros|iof|encargos|parcela emprestimo|parcela financiamento)\b/, ["juros"]], [/\b(posto|combustivel|gasolina|ipiranga|shell)\b/, ["combustivel"]]
  ];
  const NEUTRO = /aplicac(ao|oes) (financ|autom|em|cdb|rdb)|\b(rdb|cdb|resgate)\b|transferencia entre contas|mesma titularidade|entre contas proprias|pagamento (de |da )?(fatura|cartao)|liberacao (de )?emprestimo|credito (de )?emprestimo|contratacao (de )?credito|aporte|integralizacao|saldo anterior/;
  const LIXO = new Set("pix ted doc tef enviado enviada recebido recebida recebimento transferencia transf pagamento pagto pag pgto boleto compra compras cartao debito deb credito cred conta qr code qrcode via de do da dos das para por em no na com e a o ltda me sa eireli epp cnpj cpf ref referente nf nfe nfse nfc parcela parc titulo bancario efetuado realizado agencia banco nota fiscal".split(" "));
  /* o que sobra do texto depois de tirar números e palavras de banco: identifica quem ou o quê */
  const chave = (desc,dir) => { const w=sem(desc).replace(/\[c(pf|npj)\]/g," ").replace(/[^a-z0-9 ]/g," ").split(" ").filter(x=>x.length>1&&!/\d/.test(x)&&!LIXO.has(x)&&!/^(jan(eiro)?|fev(ereiro)?|mar(co)?|abr(il)?|maio?|jun(ho)?|jul(ho)?|ago(sto)?|set(embro)?|out(ubro)?|nov(embro)?|dez(embro)?)$/.test(x)); const k=w.slice(0,6).join("_"); return k.length>=4 ? (dir==="rec"?"r_":"d_")+k : null; };
  return {sem, data, num, csv, tabela, ofx, xml, pdf, chave, PISTAS, NEUTRO, mesmo};
})();
if (typeof module!=="undefined") module.exports=LER;
