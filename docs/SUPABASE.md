# Ligar as Turmas (Supabase + login Google)

As Turmas precisam de um banco de dados online para guardar contas, mural, atividades e materiais. O PDEQ usa o
[Supabase](https://supabase.com), que tem plano gratuito suficiente para algumas turmas. Sem esta configuração, o site
funciona normalmente e a página Turmas avisa que ainda não foi ativada.

São cinco passos, feitos uma vez só. Leva cerca de 30 minutos.

## 1. Criar o projeto no Supabase

1. Entre em https://supabase.com/dashboard com a conta do projeto e clique em **New project**.
2. Nome: `pdeq`. Região: **South America (São Paulo)**. Guarde a senha do banco num lugar seguro.
3. Quando o projeto terminar de ser criado, abra **Project Settings → API** e anote:
   - **Project URL**, algo como `https://abcdefgh.supabase.co`
   - a chave **anon** / **publishable**, que é pública por natureza: quem protege os dados são as regras do banco.

Não use a chave `service_role` / `secret` no site. Ela ignora todas as regras.

## 2. Criar as tabelas e as regras de acesso

1. No painel do Supabase, abra **SQL Editor → New query**.
2. Cole todo o conteúdo de [`supabase/migrations/0001_turmas.sql`](../supabase/migrations/0001_turmas.sql) e clique em
   **Run**.
3. Faça o mesmo com [`supabase/migrations/0002_materiais_storage.sql`](../supabase/migrations/0002_materiais_storage.sql).
   Ele cria o espaço de arquivos `materiais` (até 20 MB por arquivo).

Os dois arquivos devem rodar sem erro, nessa ordem. As regras deles são testadas a cada publicação
(`npm run test:db`).

## 3. Criar o login Google

No [Google Cloud Console](https://console.cloud.google.com), com a conta do projeto:

1. Crie um projeto (ex.: `PDEQ`).
2. Abra **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform**):
   - Tipo de usuário: **Externo**.
   - Nome do app: `PDEQ`, e-mail de suporte e e-mail do desenvolvedor: o do projeto.
   - Permissões: só as básicas (`email`, `profile`, `openid`). Elas não exigem verificação do Google.
   - Em **Público-alvo**, clique em **Publicar app** para que qualquer conta Google (inclusive as do IFMA) consiga
     entrar. Enquanto estiver em "Teste", só os e-mails cadastrados como testadores entram.
3. Abra **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**.
   - **Origens JavaScript autorizadas**: `https://ensinoquimicapdeq-code.github.io`
   - **URIs de redirecionamento autorizados**: `https://SEU-PROJETO.supabase.co/auth/v1/callback`
     (troque pelo Project URL do passo 1).
4. Copie o **ID do cliente** e a **Chave secreta do cliente**.

De volta ao Supabase:

5. **Authentication → Sign In / Providers → Google**: ative, cole o ID e a chave secreta e salve.

## 4. Dizer ao Supabase para onde voltar depois do login

Em **Authentication → URL Configuration**:

- **Site URL**: `https://ensinoquimicapdeq-code.github.io/PDEQ/`
- **Redirect URLs**, adicione:
  - `https://ensinoquimicapdeq-code.github.io/PDEQ/**`
  - `http://localhost:5173/PDEQ/**` (para testar no computador)

## 5. Passar os dados para o site

**No GitHub** (para o site publicado):

1. No repositório, abra **Settings → Secrets and variables → Actions → aba Variables → New repository variable**.
2. Crie duas variáveis:
   - `VITE_SUPABASE_URL` = o Project URL
   - `VITE_SUPABASE_ANON_KEY` = a chave anon / publishable
3. Abra **Actions → Publicar no GitHub Pages → Run workflow** (ou faça qualquer push na `main`).

Quando a publicação terminar, a página **Turmas** do site mostra o botão "Entrar com Google".

**No computador** (opcional, para desenvolver): copie `.env.example` para `.env.local`, preencha as mesmas duas
variáveis e rode `npm run dev`.

## Primeiro uso

1. O professor entra em **Turmas**, faz login e clica em **Criar turma**.
2. O código da turma aparece no topo da página (e o convite pronto, na aba **Pessoas**). Passe para os estudantes.
3. Os estudantes entram com a conta Google e usam **Entrar com código**.
4. Quem cria a turma pode tornar outros participantes professores (aba **Pessoas**), para dividir a turma com um
   colega ou monitor.

## Bom saber

- **Plano gratuito**: o Supabase pausa projetos gratuitos que ficam uma semana sem nenhum acesso. Se acontecer (nas
  férias, por exemplo), entre no painel do Supabase e clique em **Restore**. Nada é perdido.
- **Notas**: a correção roda no banco, a partir de um gabarito que estudantes não conseguem ler. O estudante entrega
  uma vez; só o professor libera uma nova tentativa.
- **Backup das notas**: o Painel de cada turma tem o botão "Baixar planilha (CSV)", que abre no Excel.
- **Testar sem servidor**: `VITE_PDEQ_DEMO=1 npm run dev` abre as Turmas com dados fictícios e uma barra para trocar
  entre professora e alunos. Esse modo nunca vai para o site publicado.
