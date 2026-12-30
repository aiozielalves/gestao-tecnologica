// Gera a pasta web/ (site publicado) a partir de src/. Uso: node tools/build.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const raiz = new URL("../", import.meta.url);
const rd = f => readFileSync(new URL(f, raiz), "utf8");
const wr = (f, s) => { const u = new URL("web/" + f, raiz); mkdirSync(new URL(".", u), { recursive: true }); writeFileSync(u, s); };
const SUPA = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js", NOME = "Gestão Tecnológica";
const SCRIPTS = ["graficos","abas","engine","metas","modules","leitores","lancamentos","realizacao","inicio","relatorio","manual","balanco","fechamento","projetos","servicos","vendas","portfolio","detalhe","fluxo"];

/* tema e nome */
const tema = JSON.parse(rd("src/tema.json")), cor = tema.paletas[tema.destaque];
if (!cor) throw new Error(`Destaque "${tema.destaque}" não existe em src/tema.json`);
const base = Object.entries(cor).reduce((t, [k, v]) => t.replaceAll(`__${k.toUpperCase()}__`, v), rd("src/tokens.css")), claro = base.match(/\/\*claro\*\/([\s\S]*?)\/\*fim\*\//)[1];
const tokens = `${base}@media print{${claro.replace(":root[data-tema=claro]", ":root")}}\n`;
const desenho = `<rect x="4" y="18" width="6" height="10" rx="1.5" fill="currentColor"/><rect x="13" y="11" width="6" height="17" rx="1.5" fill="currentColor"/><rect x="22" y="4" width="6" height="24" rx="1.5" fill="${cor.logo}"/>`;
const logo = `<span class="gt-logo"><svg viewBox="0 0 32 32" aria-hidden="true">${desenho}</svg>${NOME}</span>`;
wr("css/tokens.css", tokens); wr("css/entrar.css", rd("src/entrar.css"));
wr("css/simbolo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" color="#fff"><rect width="48" height="48" rx="11" fill="#101214"/><g transform="translate(8 8)">${desenho}</g></svg>\n`);

const cabeca = (titulo, b) => `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${titulo}</title>
<link rel="icon" href="${b}css/simbolo.svg" type="image/svg+xml"><meta name="theme-color" content="#101214">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..750&display=swap">
<link rel="stylesheet" href="${b}css/tokens.css">`;

/* app da empresa e console */
wr("js/plataforma.js", rd("src/supa-shim.js").replace("__LOGO_SVG__", () => logo));
/* tokens vão embutidos: o relatório baixado leva só os <style> da página */
const estilo = `<style>\n${tokens}\n${rd("src/shell.css")}\n${rd("src/gate.css")}\n${rd("src/app.css")}</style>`;
let body = rd("src/body.html");
for (const nome of SCRIPTS) {
  const marcador = `/*__${nome.toUpperCase()}__*/`; if (!body.includes(marcador)) throw new Error(`body.html não tem ${marcador}`);
  body = body.replace(marcador, () => rd(`src/${nome}.js`) + (nome === "modules" ? "\n" + rd("src/setup.js") : ""));
}
const setup = rd("src/setup.js"), corte = setup.indexOf("/* ---------- cadastro inicial");
if (corte < 0) throw new Error('setup.js sem o marcador "cadastro inicial"');
const painel = rd("src/console.js").replace("/*__SETUPBASE__*/", () => setup.slice(0, corte)).replace("/*__COPIAS__*/", () => rd("src/copias.js"));
const pagina = (titulo, modo, conteudo) => `${cabeca(titulo, "")}
${estilo}
<script src="${SUPA}"></script>
<script src="js/config.js"></script>
<script>window.GN_MODO=${JSON.stringify(modo)};</script>
<script src="js/plataforma.js"></script>
</head><body>
${conteudo.replaceAll("__LOGO_SVG__", logo)}
</body></html>
`;
wr("index.html", pagina(NOME, "empresa", body));
wr("admin.html", pagina(`Administração | ${NOME}`, "plataforma", painel));

/* entrada */
wr("entrar/index.html", `${cabeca(`Entrar | ${NOME}`, "../")}
<link rel="stylesheet" href="../css/entrar.css"><meta name="robots" content="noindex">
<script src="${SUPA}"></script>
<script src="../js/config.js"></script>
</head><body>
${rd("src/entrar.html").replace("__LOGO__", logo)}
<script>
${rd("src/entrar.js")}</script>
</body></html>
`);
/* o endereço de cada .js e .css muda quando o conteúdo muda; sem isso o navegador usa por horas a versão antiga */
for (const p of ["index.html", "admin.html", "entrar/index.html"])
  wr(p, rd("web/" + p).replace(/((?:src|href)=")((?:\.\.\/)?)((?:js|css)\/[\w-]+\.(?:js|css))"/g, (_, a, b, arq) => `${a}${b}${arq}?v=${createHash("sha256").update(rd("web/" + arq)).digest("hex").slice(0, 8)}"`));
console.log(`web/ gerado: app, admin, entrar (destaque ${tema.destaque})`);
