/* ================= Primeiros passos: aparece no Painel de Gestão enquanto a empresa não tem nenhum mês realizado ================= */
const temPlano = ano => { const {P:Pl}=planYear(ano); return B.contas.some(c=>Pl[c.id]&&Pl[c.id].some(Boolean)); };
const empresaNova = () => !(LIVE.lanc||[]).length && !Object.values(LIVE.hist||{}).some(h=>h&&h.real&&Object.values(h.real).some(v=>v&&v.some(Boolean)));
function primeirosPassos(){
  const plano=anosDisponiveis().some(temPlano), canais=CANAIS.length, papel=window.GNS&&!GNS.adminPlataforma?GNS.papel:"admin_empresa";
  const P=[
    ["config","Confira as contas",`A empresa já tem ${B.contas.length} contas e ${canais} ${canais===1?"linha de receita":"linhas de receita"}. Ajuste os nomes em Administração e convide a equipe.`,"Abrir Administração",plano,"o administrador da empresa"],
    ["projetos","Cadastre projetos e serviços","Os contratos ativos alimentam a receita prevista no Planejamento.","Abrir Projetos",(LIVE.projetos||[]).length+(LIVE.servicos||[]).length>0,"o gestor"],
    ["orcamento","Monte a meta do ano","Quanto a empresa espera receber e gastar por mês, em cada conta. É a base da comparação.","Abrir Planejamento",plano,"o gestor"],
    ["realizacao","Lance o primeiro mês","Envie os arquivos do mês (Excel, extrato do banco, notas) ou lance à mão. O que é reconhecido entra sozinho.","Abrir Realização",false,"o financeiro"],
    ["relatorio","Veja o resultado","Com o primeiro mês lançado, esta tela passa a mostrar a saúde da empresa, os desvios e o plano de ação.","",false,""]];
  const prox=P.findIndex(p=>!p[4]);
  return `<section class="panel" id="passos"><h2>Primeiros passos <small>do cadastro ao primeiro resultado</small></h2><ol class="passos1">${P.map(([r,t,d,b,ok,quem],i)=>`<li class="${ok?"ok":i===prox?"agora":""}"><span class="n" aria-hidden="true">${ok?"✓":i+1}</span><div><b>${t}${ok?` <span class="pill p-fav">feito</span>`:""}</b><span class="dim">${d}${b&&!permitido(r)?` Quem faz: ${quem}.`:""}</span></div>${b&&permitido(r)?`<a class="btn ${i===prox?"pri":""}" href="#${r}">${b}</a>`:""}</li>`).join("")}</ol></section>`;
}
