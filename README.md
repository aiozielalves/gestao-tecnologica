# Gestão Tecnológica

Plataforma de gestão para empresas de tecnologia que vendem projetos e serviços recorrentes.
Fluxo: estrutura de contas → meta do ano (revista a cada trimestre) → projetos, serviços e funil → fechamento do mês pelos arquivos que a empresa já recebe → meta × realizado e farol → painel de gestão e plano de ação.

## Como está organizado
| Pasta | Conteúdo |
|---|---|
| `web/` | Site publicado (Cloudflare Pages). É gerado: não edite à mão, exceto `web/js/config.js` (URL e chave pública do Supabase) e `web/_headers`. `index.html` = app da empresa; `admin.html` = console; `entrar/` = login |
| `src/` | Código das telas e dos cálculos. Aparência em `tema.json` (azul ou verde), `tokens.css`, `shell.css` e `app.css` |
| `supabase/migrations/` | Banco: tabelas, isolamento por empresa (RLS), papéis, auditoria e cópias de segurança (`0007_copias.sql`) |
| `tools/` | `build.mjs` (gera `web/` a partir de `src/`), `gerar-seed.mjs`, `fake-supabase.js` (testes locais) |

Os arquivos da tela Realização são lidos no navegador (`src/leitores.js`): planilha, CSV, OFX, XML de nota e PDF com texto.

## Acesso e papéis
Cada empresa é isolada no banco. Papéis por empresa: **Administrador** (tudo, inclusive estrutura e usuários), **Gestor** (orçamento, ações, relatório), **Financeiro** (realização, pendências), **Leitor** (consulta). Módulos podem ser ajustados por pessoa. Administradores da plataforma (consultoria) veem todas as empresas e o console.

## Desenvolvimento
```bash
node tools/build.mjs        # depois de editar src/, regenera web/index.html e web/admin.html
```
Publicação: ver [SETUP.md](SETUP.md). Dados de clientes nunca entram no repositório (`seed-local/` e `*.seed.sql` são ignorados).
