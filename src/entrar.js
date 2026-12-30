/* Entrada única da Gestão Tecnológica: login, criação de senha e escolha da empresa. */
{
  const CFG = window.GN_CONFIG || {};
  const q = new URLSearchParams(location.search), empresa = q.get("empresa"), querConsole = q.get("console") === "1";
  const PAPEIS = { admin_empresa: "Administrador", gestor: "Gestor", financeiro: "Financeiro", leitor: "Leitor", plataforma: "Administrador da plataforma" };
  const volta = new URLSearchParams(location.hash.slice(1)), porLink = volta.has("access_token"), linkRuim = volta.has("error_description") || q.has("error_description");
  const $ = id => document.getElementById(id), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sb = CFG.supabaseUrl && window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
  const url = slug => "../?empresa=" + encodeURIComponent(slug), CONSOLE = "../admin.html";
  let acesso = null;   // { email, admin, falha, empresas } ou null, sem sessão

  const msg = (t, erro) => { $("msg").textContent = t || ""; $("msg").className = erro ? "erro" : ""; };
  const mostra = sec => ["secLogin", "secLink", "secSenha", "secLista"].forEach(s => { $(s).hidden = s !== sec; });
  const ocupado = (form, sim) => form.querySelectorAll("button").forEach(b => { b.disabled = sim; });
  const semRede = e => !e.status || e.status >= 500 || /fetch|network|timeout/i.test(e.message || "");

  /* o que a pessoa enxerga */
  async function lerTudo() {
    acesso = null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return;
    try { await sb.rpc("aceitar_convites"); } catch (e) {}
    const uid = session.user.id;
    const [adm, emps, mem] = await Promise.all([
      sb.from("plataforma_admins").select("user_id").eq("user_id", uid).maybeSingle(),
      sb.from("empresas").select("id,slug,nome").eq("plataforma", false).order("nome"),
      sb.from("membros").select("empresa_id,papel,ativo").eq("user_id", uid)]);
    const admin = !!adm.data, empresas = (emps.data || []).map(e => { const m = (mem.data || []).find(x => x.empresa_id === e.id && x.ativo !== false); return m || admin ? { slug: e.slug, nome: e.nome, papel: m ? m.papel : "plataforma" } : null; }).filter(Boolean);
    acesso = { email: session.user.email, admin, falha: !!(adm.error || emps.error || mem.error), empresas };
  }

  function escolha() {
    const L = acesso.empresas; $("quem").textContent = `Você entrou como ${acesso.email}.`;
    $("lista").innerHTML = acesso.falha ? `<p>Não respondeu agora. Tente de novo em alguns minutos.</p>` : `<div class="grupo"><ul>${L.map(e => `<li><a href="${esc(url(e.slug))}">${esc(e.nome)}<span>${esc(PAPEIS[e.papel] || "")}</span></a></li>`).join("")}${acesso.admin ? `<li><a href="${CONSOLE}">Console do administrador<span>Clientes e modelos</span></a></li>` : ""}</ul>${L.length || acesso.admin ? "" : "<p>Nenhuma empresa liberada para o seu e-mail. Peça um convite ao administrador.</p>"}</div>`;
    mostra("secLista"); msg("");
  }
  function login(texto, erro) {
    if (acesso && !$("email").value) $("email").value = acesso.email;
    $("irLista").hidden = !acesso; mostra("secLogin"); msg(texto, erro); ($("email").value ? $("senha") : $("email")).focus();
  }
  /* depois de entrar: vai direto quando só há um destino possível */
  function seguir() {
    if (!acesso || acesso.falha) return false;
    if (querConsole && acesso.admin) return location.assign(CONSOLE), true;
    if (empresa && acesso.empresas.some(e => e.slug === empresa)) return location.assign(url(empresa)), true;
    if (acesso.empresas.length === 1 && !acesso.admin) return location.assign(url(acesso.empresas[0].slug)), true;
    return false;
  }
  const seguirOuEscolher = () => { if (!acesso) return login("Não foi possível verificar seu acesso. Entre de novo.", true); if (!seguir()) escolha(); };

  $("fSenha").onsubmit = async e => { e.preventDefault(); const f = e.target; msg("Entrando…"); ocupado(f, true);
    const error = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("senha").value }).then(x => x.error, err => err);
    if (error) { ocupado(f, false);
      return msg(/not confirmed/i.test(error.message) ? "Este e-mail ainda não foi confirmado. Use o link de primeiro acesso."
        : /rate limit|security purposes/i.test(error.message) ? "Muitas tentativas. Aguarde alguns minutos."
        : semRede(error) ? "Não foi possível conectar. Verifique sua internet e tente de novo."
        : "E-mail ou senha incorretos. Se ainda não criou a senha, use o primeiro acesso.", true); }
    $("senha").value = ""; msg("Abrindo…"); await lerTudo(); ocupado(f, false); seguirOuEscolher(); };

  /* primeiro acesso ou senha esquecida: link por e-mail e, na volta, a criação da senha */
  const destino = () => { const u = new URL(location.pathname, location.origin); if (empresa) u.searchParams.set("empresa", empresa); return u.href; };
  function criarSenha() { $("emailSenha").value = acesso.email; mostra("secSenha"); msg(""); $("nova1").focus(); }
  $("irLink").onclick = () => { $("emailLink").value = $("email").value; $("fCod").hidden = true; mostra("secLink"); msg(""); };
  $("irSenha").onclick = () => login();
  $("irLista").onclick = escolha;
  $("google").hidden = !CFG.google;
  $("google").onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: destino() } }); if (error) msg("Não foi possível abrir o login do Google.", true); };
  $("fLink").onsubmit = async e => { e.preventDefault(); const f = e.target, email = $("emailLink").value.trim(); msg("Enviando…"); ocupado(f, true);
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: destino() } }); ocupado(f, false);
    if (error) return msg(/signups not allowed|user not found/i.test(error.message) ? "Este e-mail ainda não tem convite. Peça acesso ao administrador." : /rate limit|security purposes/i.test(error.message) ? "Muitas tentativas. Aguarde alguns minutos." : "Não foi possível enviar o link. Tente de novo.", true);
    $("fCod").hidden = false; msg(`Link enviado para ${email}. Abra o e-mail mais recente neste aparelho (veja também o spam).`); };
  $("fCod").onsubmit = async e => { e.preventDefault(); msg("Verificando…");
    const { error } = await sb.auth.verifyOtp({ email: $("emailLink").value.trim(), token: $("codigo").value.replace(/\D/g, ""), type: "email" });
    if (error) return msg("Código inválido ou vencido. Confira o último e-mail ou peça um novo link.", true);
    await lerTudo(); if (!acesso) return seguirOuEscolher(); criarSenha(); };
  $("fNova").onsubmit = async e => { e.preventDefault(); const f = e.target, senha = $("nova1").value, data = { senha_definida: true };
    if (senha !== $("nova2").value) return msg("As senhas não conferem.", true);
    msg("Salvando…"); ocupado(f, true); let { error } = await sb.auth.updateUser({ password: senha, data });
    if (error && error.code === "same_password") ({ error } = await sb.auth.updateUser({ data }));
    ocupado(f, false);
    if (error) return msg(/weak|short|characters/i.test(error.message) ? "Senha fraca. Use letras e números, com 8 caracteres ou mais." : `Não foi possível salvar (${error.message}).`, true);
    f.reset(); msg("Senha salva."); seguirOuEscolher(); };
  $("depois").onclick = seguirOuEscolher;
  const sair = async () => { await sb.auth.signOut().catch(() => {}); acesso = null; login("Você saiu."); };
  $("sair").onclick = () => { msg("Saindo…"); sair(); };

  (async () => {
    if (!CFG.supabaseUrl) { mostra(""); return msg("A plataforma está em configuração. Volte em breve.", true); }
    if (q.get("sair")) { history.replaceState(null, "", location.pathname); return sair(); }
    await lerTudo();
    if (linkRuim) history.replaceState(null, "", location.pathname);
    if (linkRuim || q.get("erro") === "link") return login("O link do e-mail venceu ou já foi usado. Peça um novo em “Primeiro acesso”.", true);
    if (!acesso) return login();
    if (porLink) return criarSenha();
    if ((empresa || querConsole) && seguir()) return;
    escolha();
  })().catch(e => { console.error(e); acesso = null; login("Não foi possível verificar seu acesso. Entre de novo.", true); });
}
