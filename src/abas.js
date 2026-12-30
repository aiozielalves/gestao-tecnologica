/* ================= Telas longas em abas: nada sai da tela, só muda de lugar =================
   Cada tela lista as abas e o título das seções de cada uma. O que não se encaixa em nenhuma (cabeçalho, números do topo, formulários) fica sempre à vista. */
const ABAS = {
  config:[["Pessoas",/^Usuários/],["Empresa e metas",/^(Metas e limites|Empresa$)/],["Contas",/^Centros de custo/],["Linhas de receita",/^(Canais de venda|Linhas de receita)/],["Arquivos e modelos",/^(Contas aprendidas|Código da estrutura|Fichas técnicas)/]],
  pendencias:[["Pendências",/^(#|Em aberto)/],["Fluxo de dados e situação do ano",/^(Fluxo de dados|Status do fechamento)/]],
  portfolio:[["Carteira",/^(Carteira|Por arquitetura)/],["Receita e metas",/^(Receita da carteira|Plano plurianual|Metas)/],["Plano de ação",/^Plano de ação/],["Equipe e custo",/^Equipe e custo/]],
  orcamento:[["Meta por conta",/^(Meta aprovada|Clique numa célula|Centro de custo)/],["Receita dos contratos",/^Receita líquida dos contratos/],["Equipe",/^Equipe na meta/]],
  canais:[["Por contrato",/^(Receita mês a mês|Por projeto e serviço)/],["Margem por linha",/^Margem por linha/,true]],
  vendas:[["Esteira",/^Esteira/],["Previsão e perdas",/^(Previsão|Por que perdemos)/]]
};
function abaDe(r, el, atual){ const L=ABAS[r]; const h=el.matches("h2")?el:el.querySelector("h2,h3"), t=(el.id==="pendList"?"#":(h||el).textContent||"").trim().replace(/\s+/g," ");
  if (atual!=null && L[atual][2]) return atual;                                   // aba que leva tudo dali para baixo
  if (el.matches("header,style,.g4,.g3.kpis,[id$=FormBox],.metabar,.banner,p") || el.id==="liveStatus" || el.querySelector(":scope>#liveStatus")) return -1;
  return L.findIndex(a=>a[1].test(t)); }
function montaAbas(r, main){
  const L=ABAS[r], v=main.querySelector(".view"); if (!L || !v) return; const f=[...v.children], g=L.map(()=>[]); let resto=null;
  for (const el of f){ const i=abaDe(r,el,resto); if (i<0) continue; if (L[i][2]) resto=i; g[i].push(el); }
  if (g.filter(x=>x.length).length<2) return;
  if (!(ui.aba||={})[r] || !g[L.findIndex(a=>a[0]===ui.aba[r])]?.length) ui.aba[r]=L[g.findIndex(x=>x.length)][0];
  const nav=document.createElement("div"); nav.className="seg baltabs abas"; nav.setAttribute("role","group"); nav.setAttribute("aria-label","Partes desta tela");
  const ver=()=>{ g.forEach((x,i)=>x.forEach(e=>e.classList.toggle("foraAba",L[i][0]!==ui.aba[r]))); g.forEach((x,i)=>{ if (x.length===1 && x[0].tagName==="DETAILS" && L[i][0]===ui.aba[r]) x[0].open=true; }); nav.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.textContent===ui.aba[r])); };
  L.forEach((a,i)=>{ if (!g[i].length) return; const b=document.createElement("button"); b.type="button"; b.textContent=a[0]; b.onclick=()=>{ ui.aba[r]=a[0]; ver(); }; nav.append(b); });
  const prim=f.find(e=>g.some(x=>x.includes(e))); v.insertBefore(nav,prim); ver();
  main._verAba = el => { const i=g.findIndex(x=>x.some(e=>e.contains(el))); if (i>=0) { ui.aba[r]=L[i][0]; ver(); } };
}
/* leva até uma seção, abrindo a aba dela se for preciso */
function irSecao(el){ if (!el) return; const m=document.getElementById("main"); if (m._verAba) m._verAba(el); el.scrollIntoView({block:"start"}); }
