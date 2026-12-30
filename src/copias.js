/* ---------- cópias de segurança (funções copia_* do banco; só o administrador geral) ---------- */
const CP={lista:null, err:null, conf:null, aberta:null, ocup:false};
const cpQuando = s => new Date(s).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
const cpTam = b => b>=1e6?(b/1e6).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(b/1e3))+" KB";
const CP_TIPO={diaria:"automática", manual:"manual", antes_de_restaurar:"antes de restaurar"};
async function cpCarrega(){ const {data,error}=await GNS.sb.rpc("copias_lista"); CP.lista=error?[]:data||[]; CP.err=error?error.message:null; if(location.hash==="#copias") render(); }
V.copias = () => {
  const topo=head("Cópias de segurança","Todo dia, às 3h, a plataforma guarda uma cópia dos dados de cada empresa.",`<div class="ctl"><button class="btn" id="cpAgora" ${CP.ocup?"disabled":""}>Copiar agora</button><button class="btn pri" id="cpTudo" ${CP.ocup||!(CP.lista||[]).length?"disabled":""}>Baixar tudo</button></div>`)+`<div class="actions"><span id="liveStatus" class="status" role="status"></span></div>`;
  if(CP.lista==null) return topo+`<div class="empty">Carregando cópias…</div>`;
  if(CP.err&&/copias_lista|schema cache|does not exist/i.test(CP.err)) return head("Cópias de segurança","")+`<div class="empty">A cópia diária ainda não foi ligada no banco. Rode <code>supabase/migrations/0007_copias.sql</code> no Supabase (veja SETUP.md).</div>`;
  if(CP.err) return topo+`<p class="status err">Não foi possível ler as cópias (${esc(CP.err)}).</p>`;
  const G={}; CP.lista.forEach(c=>(G[c.empresa_id] ||= []).push(c)); const E=Object.values(G).sort((a,b)=>a[0].plataforma-b[0].plataforma||a[0].nome.localeCompare(b[0].nome));
  const vivas=E.filter(L=>L[0].existe), vista=vivas.length?Math.min(...vivas.map(L=>+new Date(L[0].vista_em))):0, velha=Date.now()-vista>36*36e5, baixou=+localStorage.getItem("gt_copia_baixada")||0, dias=baixou?Math.floor((Date.now()-baixou)/864e5):null;
  const kpi=(l,v,s,k)=>`<div class="panel kpi"><span class="lab">${l}</span><span class="val">${v}</span><span class="sub">${k?`<span class="pill p-${k}">${k==="fav"?"ok":"atenção"}</span> `:""}${s}</span></div>`;
  return topo+`<section class="grid g3">
    ${kpi("Última verificação",vista?cpQuando(vista):"—",!vista?"nenhuma cópia ainda":velha?"mais de um dia sem rodar":"rotina em dia",velha?"ate":"fav")}
    ${kpi("Cópias guardadas",CP.lista.length,`${E.length} espaços · ${cpTam(CP.lista.reduce((t,c)=>t+(c.bytes||0),0))}`)}
    ${kpi("Último arquivo baixado",baixou?new Date(baixou).toLocaleDateString("pt-BR"):"nunca","neste navegador",dias==null||dias>35?"ate":"fav")}</section>
  <section class="panel"><h2>Por empresa</h2><div class="tw"><table><thead><tr><th>Empresa</th><th style="text-align:left">Cópia</th><th>Registros</th><th>Tamanho</th><th></th></tr></thead><tbody>
    ${E.map(L=>(CP.aberta===L[0].empresa_id?L:L.slice(0,1)).map((c,i)=>`<tr><td>${i?"":`<b>${esc(c.plataforma?"Console":c.nome)}</b>${c.existe?"":`<div class="dim" style="font-size:12px">empresa apagada</div>`}${L.length>1?`<button class="linkbtn" data-cpabre="${c.empresa_id}">${CP.aberta===c.empresa_id?"Mostrar só a última":`Ver as ${L.length} cópias`}</button>`:""}`}</td>
      <td style="text-align:left">${cpQuando(c.em)}<div class="dim" style="font-size:12px">${CP_TIPO[c.tipo]||""}${+new Date(c.vista_em)-+new Date(c.em)>6e4?` · sem mudanças até ${cpQuando(c.vista_em)}`:""}</div></td><td>${c.n_docs}</td><td>${cpTam(c.bytes)}</td>
      <td><button class="btn sm" data-cpbaixa="${c.id}">Baixar</button> <button class="btn sm ${CP.conf===c.id?"dan":""}" data-cprest="${c.id}" ${CP.ocup?"disabled":""}>${CP.conf===c.id?"Confirmar restauração":"Restaurar"}</button>${CP.conf===c.id?`<div class="dim" style="font-size:12px;white-space:normal;text-align:left;max-width:300px;margin:6px 0 0 auto">Os dados de ${esc(c.nome)} voltam para ${cpQuando(c.em)}. O que foi lançado depois sai da tela, mas fica guardado numa cópia “antes de restaurar”. <button class="linkbtn" data-cpcanc>Cancelar</button></div>`:""}</td></tr>`).join("")).join("")||`<tr><td class="dim">Nenhuma cópia ainda. Use “Copiar agora”.</td></tr>`}
  </tbody></table></div>
  <p class="src">Só entra cópia nova quando algo mudou. Ficam 35 dias completos e, depois, uma por mês durante 13 meses. As cópias ficam no mesmo banco da plataforma: baixe o arquivo completo uma vez por mês e guarde em outro lugar, como o Google Drive. O arquivo tem dados financeiros dos clientes, então não envie por e-mail.</p></section>`;
};
function cpSalva(nome,obj){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:"application/json"})); a.download=nome; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000); }
async function cpBaixa(id){ const {data,error}=await GNS.sb.rpc("copia_baixar",{copia:id}); if(error||!data) throw new Error(error?error.message:"cópia não encontrada"); return data; }
function bindCopias(){
  if(CP.lista==null&&!CP.lendo){ CP.lendo=true; cpCarrega().finally(()=>CP.lendo=false); }
  const m=document.getElementById("main"), $=id=>document.getElementById(id), hoje=()=>new Date().toLocaleDateString("sv-SE");
  const faz=async(txt,fn)=>{ CP.ocup=true; render(); setStatus(txt); let ok,err; try{ ok=await fn(); }catch(e){ err=e; } CP.ocup=false; CP.conf=null; await cpCarrega(); setStatus(err?"Não deu certo ("+(err.message||err)+").":ok,!!err); };
  const rpc=async(n,a)=>{ const {data,error}=await GNS.sb.rpc(n,a); if(error) throw error; return data; };
  if(!$("cpAgora")) return;
  $("cpAgora").onclick=()=>faz("Copiando…",async()=>{ await rpc("copia_agora"); return "Cópia feita. Empresas sem mudança mantêm a cópia anterior."; });
  $("cpTudo").onclick=()=>faz("Preparando o arquivo…",async()=>{ const vistos=new Set(), L=CP.lista.filter(c=>c.existe&&!vistos.has(c.empresa_id)&&vistos.add(c.empresa_id)), empresas=[]; for(const c of L) empresas.push(await cpBaixa(c.id)); cpSalva(`gestao-tecnologica-copia-${hoje()}.json`,{formato:"gt-copia-1", gerado:new Date().toISOString(), empresas}); localStorage.setItem("gt_copia_baixada",Date.now()); return `Arquivo baixado com ${empresas.length} espaços. Guarde fora deste computador.`; });
  m.querySelectorAll("[data-cpabre]").forEach(b=>b.onclick=()=>{ CP.aberta=CP.aberta===b.dataset.cpabre?null:b.dataset.cpabre; render(); });
  m.querySelectorAll("[data-cpcanc]").forEach(b=>b.onclick=()=>{ CP.conf=null; render(); });
  m.querySelectorAll("[data-cpbaixa]").forEach(b=>b.onclick=()=>faz("Preparando o arquivo…",async()=>{ const d=await cpBaixa(+b.dataset.cpbaixa); cpSalva(`${d.slug}-copia-${String(d.em).slice(0,10)}.json`,{formato:"gt-copia-1", gerado:new Date().toISOString(), empresas:[d]}); return "Arquivo baixado."; }));
  m.querySelectorAll("[data-cprest]").forEach(b=>b.onclick=()=>{ const id=+b.dataset.cprest; if(CP.conf!==id){ CP.conf=id; render(); return; }
    faz("Restaurando…",async()=>{ const r=await rpc("copia_restaurar",{copia:id}); return `${r.nome} restaurada${r.recriada?" e recriada":""}: ${r.gravados} registros devolvidos, ${r.apagados} retirados.`; }); });
}
