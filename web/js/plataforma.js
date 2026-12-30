/* Gestão Tecnológica — adaptador Supabase.
   Oferece ao código da plataforma a mesma interface que ele usava no claude.ai
   (claude.use("db" | "user" | "sample" | "downloads")), agora sobre Supabase:
   login, empresa ativa, base de documentos com tempo real, IA no servidor. */
(function () {
  const CFG = window.GN_CONFIG || {};
  const MODO = window.GN_MODO || "empresa";          // "empresa" (app) ou "plataforma" (console)
  const PAPEIS = { admin_empresa: "Administrador", gestor: "Gestor", financeiro: "Financeiro", leitor: "Leitor" };
  const MODULOS_PADRAO = {
    admin_empresa: null,
    gestor: ["relatorio","painel","dre","balanco","portfolio","vendas","projetos","servicos","canais","orcamento","fluxo","acompanhamento","caixa","pendencias","acoes","arquitetura"],
    financeiro: ["relatorio","painel","dre","balanco","portfolio","vendas","projetos","servicos","fluxo","caixa","realizacao","acompanhamento","pendencias","acoes"],
    leitor: ["relatorio","painel","dre","balanco","portfolio","vendas","projetos","servicos","canais","fluxo","acompanhamento","caixa"]
  };
  if (!CFG.supabaseUrl) { location.replace("entrar/"); return; }   // sem banco ligado, a entrada avisa
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
  /* mensagem pronta para quem foi convidado: o convite libera o acesso, mas não envia e-mail sozinho */
  const textoConvite = (empresa, email, slug) => `Olá! Seu acesso à Gestão Tecnológica está liberado para a empresa ${empresa}.

1. Abra ${location.origin}/entrar/
2. Toque em "Primeiro acesso ou esqueci a senha" e informe este e-mail: ${email}
3. Você vai receber um link para criar a sua senha. Se não chegar em alguns minutos, olhe a caixa de spam.
4. Depois é só entrar com o e-mail e a senha.

Endereço direto da empresa, para salvar nos favoritos:
${location.origin}/?empresa=${slug}`;
  const GN = window.GNS = { sb, textoConvite, empresa: null, papel: null, adminPlataforma: false, user: null, modulos: null, PAPEIS, MODULOS_PADRAO };

  /* ---------- telas de entrada (antes do app) ---------- */
  const tela = html => { let o = document.getElementById("gnGate"); if (!o) { o = document.createElement("div"); o.id = "gnGate"; document.body.appendChild(o); } o.innerHTML = html; o.hidden = false; return o; };
  const fechaTela = () => { const o = document.getElementById("gnGate"); if (o) o.hidden = true; };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const caixa = (titulo, corpo) => `<div class="gate"><div class="gatebox"><div class="gatebrand"><span class="gt-logo"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="18" width="6" height="10" rx="1.5" fill="currentColor"/><rect x="13" y="11" width="6" height="17" rx="1.5" fill="currentColor"/><rect x="22" y="4" width="6" height="24" rx="1.5" fill="#3d7dff"/></svg>Gestão Tecnológica</span><b>${esc(titulo)}</b></div>${corpo}</div></div>`;

  /* O login é único e fica em /entrar/. O app só manda a pessoa para lá, lembrando empresa e motivo. */
  function irParaEntrada(extra) {
    const q = new URLSearchParams(extra), emp = new URLSearchParams(location.search).get("empresa");
    if (emp) q.set("empresa", emp);
    if (MODO === "plataforma") q.set("console", "1");
    location.replace("entrar/?" + q);
  }
  /* Senha própria: depois do primeiro acesso por link, o login não depende mais de e-mail. */
  function telaSenha(obrigatoria) {
    return new Promise(res => {
      const o = tela(caixa(obrigatoria ? "Crie sua senha" : "Alterar senha", `<p>${obrigatoria ? "Para os próximos acessos, crie uma senha. Assim você entra direto com e-mail e senha, sem esperar e-mail." : "Escolha a nova senha."}</p>
        <form id="gnSetForm" class="gform"><input type="password" id="gnP1" required minlength="8" placeholder="nova senha (mín. 8 caracteres)" autocomplete="new-password" aria-label="Nova senha"><input type="password" id="gnP2" required minlength="8" placeholder="repita a senha" autocomplete="new-password" aria-label="Repita a senha"><button class="btn pri" type="submit">Salvar senha</button></form>
        <p class="status" id="gnMsg" role="status"></p><p class="note"><button class="linkbtn" type="button" id="gnDepois">${obrigatoria ? "Agora não" : "Cancelar"}</button></p>`));
      const m = o.querySelector("#gnMsg");
      o.querySelector("#gnDepois").onclick = () => { if (obrigatoria) localStorage.setItem("gn_senha_adiada_" + GN.user.id, String(Date.now())); res(false); };
      o.querySelector("#gnSetForm").onsubmit = async e => { e.preventDefault(); const p1 = o.querySelector("#gnP1").value, p2 = o.querySelector("#gnP2").value;
        if (p1 !== p2) { m.textContent = "As senhas não conferem."; return; }
        m.textContent = "Salvando…"; const { data, error } = await sb.auth.updateUser({ password: p1, data: { senha_definida: true } });
        if (error) { m.textContent = "Não foi possível salvar (" + (/weak|short|characters/i.test(error.message) ? "senha fraca: use letras e números, mín. 8" : /reauth/i.test(error.message) ? "entre de novo pelo link e tente outra vez" : error.message) + ")."; return; }
        if (data && data.user) GN.user = data.user; m.textContent = "Senha salva."; setTimeout(() => res(true), 600); };
    });
  }
  function telaEscolha(lista) {
    const o = tela(caixa("Escolha a empresa", `<ul class="glist">${lista.map(e => `<li><a href="./?empresa=${encodeURIComponent(e.slug)}">${esc(e.nome)}<span>${esc(PAPEIS[e.papel] || (e.papel === "plataforma" ? "Administrador da plataforma" : ""))}</span></a></li>`).join("")}</ul>
      ${GN.adminPlataforma ? `<p class="note"><a href="admin.html">Abrir o console do administrador</a></p>` : ""}
      <p class="note"><button class="linkbtn" id="gnSair">Sair</button></p>`));
    o.querySelector("#gnSair").onclick = () => GN.sair();
  }
  function telaSemAcesso(txt) {
    const o = tela(caixa("Sem acesso", `<p>${esc(txt)}</p><p class="note">Peça ao administrador um convite para o seu e-mail (${esc(GN.user && GN.user.email)}) e entre de novo.</p><p class="note"><button class="linkbtn" id="gnSair">Sair e entrar com outro e-mail</button></p>`));
    o.querySelector("#gnSair").onclick = () => GN.sair();
  }

  /* ---------- sessão e empresa ativa ---------- */
  let resolveReady; const ready = new Promise(r => (resolveReady = r));
  async function iniciar() {
    await new Promise(r => document.readyState !== "loading" ? r() : document.addEventListener("DOMContentLoaded", r));
    if (!CFG.supabaseUrl || /COLE_AQUI/.test(CFG.supabaseUrl)) { tela(caixa("Configuração pendente", `<p>Preencha <code>web/js/config.js</code> com a URL e a chave pública do projeto Supabase (veja SETUP.md).</p>`)); return; }
    const { data: { session } } = await sb.auth.getSession();
    const erroUrl = new URLSearchParams(location.hash.slice(1) || location.search).get("error_description");
    if (erroUrl) history.replaceState(null, "", location.pathname + location.search.replace(/[?&](error|error_code|error_description)=[^&]*/g, ""));
    if (!session) { irParaEntrada(erroUrl ? { erro: "link" } : {}); return; }
    GN.user = session.user;
    const adiada = +localStorage.getItem("gn_senha_adiada_" + GN.user.id) || 0;
    if (!(GN.user.user_metadata && GN.user.user_metadata.senha_definida) && Date.now() - adiada > 7 * 864e5) await telaSenha(true);
    try { await sb.rpc("aceitar_convites"); } catch (e) {}
    const adm = await sb.from("plataforma_admins").select("user_id").eq("user_id", GN.user.id).maybeSingle();
    GN.adminPlataforma = !!(adm.data);
    if (MODO === "plataforma") {
      if (!GN.adminPlataforma) { telaSemAcesso("O console é exclusivo dos administradores da plataforma."); return; }
      const { data } = await sb.from("empresas").select("*").eq("plataforma", true).maybeSingle();
      if (!data) { telaSemAcesso("Espaço do console não encontrado. Rode a migração do banco (SETUP.md)."); return; }
      GN.empresa = data; GN.papel = "admin_empresa"; fechaTela(); resolveReady(); return;
    }
    const { data: emps } = await sb.from("empresas").select("id,slug,nome,plataforma").eq("plataforma", false).order("nome");
    const { data: mem } = await sb.from("membros").select("empresa_id,papel,modulos,ativo").eq("user_id", GN.user.id);
    const minhas = (emps || []).map(e => { const m = (mem || []).find(x => x.empresa_id === e.id && x.ativo); return m ? { ...e, papel: m.papel, modulos: m.modulos } : (GN.adminPlataforma ? { ...e, papel: "plataforma" } : null); }).filter(Boolean);
    const pedida = new URLSearchParams(location.search).get("empresa");
    let alvo = pedida ? minhas.find(e => e.slug === pedida) : (minhas.length === 1 ? minhas[0] : null);
    if (!alvo) {
      if (pedida && !minhas.length) { telaSemAcesso("Você ainda não tem acesso a nenhuma empresa."); return; }
      if (!minhas.length) { if (GN.adminPlataforma) { location.replace("admin.html"); return; } telaSemAcesso("Você ainda não tem acesso a nenhuma empresa."); return; }
      telaEscolha(minhas); return;
    }
    GN.empresa = alvo;
    GN.papel = alvo.papel === "plataforma" ? "admin_empresa" : alvo.papel;
    GN.modulos = alvo.papel === "plataforma" ? null : (alvo.modulos && alvo.modulos.length ? alvo.modulos : MODULOS_PADRAO[GN.papel]);
    window.GN_PERM = GN.modulos;                          // o app esconde módulos fora da lista
    fechaTela(); resolveReady();
  }

  /* ---------- base de documentos (interface da v1) ---------- */
  const listeners = {};       // col -> Set(fn)
  const docListeners = {};    // col|id -> Set(fn)
  const cache = {};           // col -> Map(id -> data)
  let canal = null;
  const erroDb = (error) => { const code = /row-level security|permission denied|violates row-level/i.test(error && error.message || "") ? "not_granted" : "unavailable"; const e = new Error(error && error.message || code); e.code = code; return e; };
  const snapCol = col => { const m = cache[col] || new Map(); const docs = [...m.entries()].map(([id, data]) => ({ id, exists: true, data: () => JSON.parse(JSON.stringify(data)), metadata: { fromCache: false, hasPendingWrites: false } })); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } }; };
  const emitir = col => { (listeners[col] || new Set()).forEach(fn => { try { fn(snapCol(col)); } catch (e) { console.error(e); } }); const m = cache[col] || new Map();
    Object.keys(docListeners).filter(k => k.startsWith(col + "|")).forEach(k => { const id = k.slice(col.length + 1); const d = m.get(id); docListeners[k].forEach(fn => fn({ id, exists: !!d, data: () => d ? JSON.parse(JSON.stringify(d)) : undefined, metadata: {} })); }); };
  function garantirCanal() {
    if (canal) return;
    canal = sb.channel("docs-" + GN.empresa.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: "empresa_id=eq." + GN.empresa.id }, p => {
        const r = p.new && p.new.col ? p.new : p.old; if (!r || !r.col || !cache[r.col]) return;
        if (p.eventType === "DELETE") cache[r.col].delete(r.id); else cache[r.col].set(r.id, p.new.data);
        emitir(r.col);
      }).subscribe();
  }
  async function carregarCol(col) {
    // o banco devolve no máximo 1.000 linhas por consulta: lê em páginas até acabar
    const m = new Map(), PAG = 1000;
    for (let de = 0; ; de += PAG) {
      const { data, error } = await sb.from("docs").select("id,data").eq("empresa_id", GN.empresa.id).eq("col", col).order("id").range(de, de + PAG - 1);
      if (error) throw erroDb(error);
      (data || []).forEach(r => m.set(r.id, r.data));
      if (!data || data.length < PAG) break;
    }
    cache[col] = m;
  }
  const novoId = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 20) : Math.random().toString(36).slice(2, 12) + Date.now().toString(36));
  function partes(path) { const a = path.split("/"); const id = a.pop(); return { col: a.join("/"), id }; }
  async function gravar(col, id, data) {
    const { error } = await sb.from("docs").upsert({ empresa_id: GN.empresa.id, col, id, data, atualizado_em: new Date().toISOString(), atualizado_por: GN.user.id }, { onConflict: "empresa_id,col,id" });
    if (error) throw erroDb(error);
    if (cache[col]) { cache[col].set(id, data); emitir(col); }
  }
  function docRef(path) {
    const { col, id } = partes(path);
    return {
      id, path,
      async get() { if (!cache[col]) await carregarCol(col); const d = cache[col].get(id); return { id, exists: !!d, data: () => d ? JSON.parse(JSON.stringify(d)) : undefined }; },
      set: data => gravar(col, id, data),
      async update(patch) { if (!cache[col]) await carregarCol(col); const cur = cache[col].get(id); if (!cur) { const e = new Error("Documento não existe"); e.code = "invalid_argument"; throw e; } await gravar(col, id, { ...cur, ...patch }); },
      async delete() { const { error } = await sb.from("docs").delete().eq("empresa_id", GN.empresa.id).eq("col", col).eq("id", id); if (error) throw erroDb(error); if (cache[col]) { cache[col].delete(id); emitir(col); } },
      onSnapshot(next, err) { const k = col + "|" + id; (docListeners[k] ||= new Set()).add(next); garantirCanal(); (cache[col] ? Promise.resolve() : carregarCol(col)).then(() => emitir(col)).catch(e => err && err(e)); return () => docListeners[k].delete(next); },
      collection: sub => colRef(path + "/" + sub)
    };
  }
  function colRef(col) {
    return {
      path: col,
      doc: id => docRef(col + "/" + (id || novoId())),
      async add(data) { const id = novoId(); await gravar(col, id, data); return docRef(col + "/" + id); },
      // grava ou apaga muitos de uma vez, em blocos: cada bloco entra inteiro ou não entra
      async addVarios(lista) { for (let i = 0; i < lista.length; i += 200) { const bl = lista.slice(i, i + 200).map(data => ({ id: novoId(), data })), em = new Date().toISOString();
        const { error } = await sb.from("docs").upsert(bl.map(d => ({ empresa_id: GN.empresa.id, col, id: d.id, data: d.data, atualizado_em: em, atualizado_por: GN.user.id })), { onConflict: "empresa_id,col,id" }); if (error) throw erroDb(error);
        if (cache[col]) { bl.forEach(d => cache[col].set(d.id, d.data)); emitir(col); } } },
      async apagarVarios(ids) { for (let i = 0; i < ids.length; i += 100) { const bl = ids.slice(i, i + 100);
        const { error } = await sb.from("docs").delete().eq("empresa_id", GN.empresa.id).eq("col", col).in("id", bl); if (error) throw erroDb(error);
        if (cache[col]) { bl.forEach(id => cache[col].delete(id)); emitir(col); } } },
      async get() { await carregarCol(col); return snapCol(col); },
      onSnapshot(next, err) { (listeners[col] ||= new Set()).add(next); garantirCanal(); (cache[col] ? Promise.resolve() : carregarCol(col)).then(() => next(snapCol(col))).catch(e => err && err({ code: e.code || "unavailable", message: e.message })); return () => listeners[col].delete(next); },
      where() { return this; }, orderBy() { return this; }, limit() { return this; }
    };
  }
  const db = { doc: docRef, collection: colRef };

  /* ---------- usuário ---------- */
  let membrosCache = null;
  async function membros() { if (membrosCache) return membrosCache; const { data } = await sb.rpc("membros_da_empresa", { emp: GN.empresa.id }); membrosCache = data || []; return membrosCache; }
  const user = {
    id: async () => GN.user.id,
    me: async () => ({ id: GN.user.id, name: (GN.user.user_metadata && (GN.user.user_metadata.full_name || GN.user.user_metadata.name)) || GN.user.email, email: GN.user.email, isMe: true }),
    isOwner: async () => GN.adminPlataforma,
    canEdit: async () => GN.adminPlataforma || GN.papel === "admin_empresa",
    can: async cap => cap === "data.write" ? (GN.adminPlataforma || GN.papel !== "leitor") : null,
    profiles: async ids => { const ms = await membros(); const out = {}; ids.forEach(id => { const m = ms.find(x => x.user_id === id); out[id] = { id, name: m ? (m.nome || m.email || "") : (id === GN.user.id ? "Você" : ""), isMe: id === GN.user.id }; }); return out; },
    search: async q => (await membros()).filter(m => m.ativo && (!q || (m.nome || m.email || "").toLowerCase().includes(String(q).toLowerCase()))).map(m => ({ id: m.user_id, name: m.nome || m.email }))
  };

  /* ---------- IA no servidor (Edge Function "ia") ---------- */
  const b64 = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = ko; r.readAsDataURL(blob); });
  async function chamarIA(input, opts = {}) {
    const prompt = typeof input === "string" ? input : input.map(t => t.content).join("\n\n");
    const imgs = opts.images ? await Promise.all([...(opts.images.length != null ? opts.images : [opts.images])].map(async b => ({ media_type: b.type || "image/jpeg", data: await b64(b) }))) : [];
    const { data, error } = await sb.functions.invoke("ia", { body: { empresa_id: GN.empresa.id, prompt, images: imgs } });
    if (error) { let code = "upstream_error"; try { const j = await error.context.json(); code = j.code || code; } catch (e) {} const e = new Error(error.message); e.code = code; throw e; }
    if (data && data.code) { const e = new Error(data.message || data.code); e.code = data.code; throw e; }
    if (opts.onText) opts.onText({ text: data.text, delta: data.text });
    return { text: data.text, truncated: data.stop_reason === "max_tokens" };
  }
  const sample = (input, opts) => chamarIA(input, opts);
  sample.json = async (input, opts) => { const { text } = await chamarIA(input, opts); const t = String(text).trim(); try { return JSON.parse(t); } catch (e) {} const f = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (f) { try { return JSON.parse(f[1]); } catch (e) {} } const a = t.search(/[\[{]/), z = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")); if (a >= 0 && z > a) return JSON.parse(t.slice(a, z + 1)); const e = new Error("Resposta sem JSON"); e.code = "invalid_json"; throw e; };
  sample.limits = async () => ({ images: { maxCount: 5, maxBytes: 4.5e6, mediaTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"] } });

  /* ---------- downloads ---------- */
  const downloads = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data], { type: /\.html$/.test(filename) ? "text/html" : "application/octet-stream" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); } };

  window.claude = { use: async name => { await ready; return ({ db, user, sample, downloads })[name] || null; } };
  GN.alterarSenha = () => telaSenha(false).then(() => fechaTela());
  GN.sair = () => sb.auth.signOut().then(() => location.replace("entrar/?sair=1"));
  GN.ready = ready;
  iniciar().catch(e => { console.error(e); tela(caixa("Erro", `<p>Não foi possível iniciar: ${esc(e.message)}</p>`)); });
})();
