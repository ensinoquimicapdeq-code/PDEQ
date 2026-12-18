# Ligar as Turmas (Supabase + cadastro com e-mail e senha)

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
4. Faça o mesmo com [`supabase/migrations/0003_cadastro_email.sql`](../supabase/migrations/0003_cadastro_email.sql).
   Ele guarda o telefone do cadastro e coloca o estudante na turma escolhida no formulário.
5. Faça o mesmo com [`supabase/migrations/0004_tarefas.sql`](../supabase/migrations/0004_tarefas.sql).
   Ele permite a "Tarefa com arquivo ou link": o professor anexa arquivos e links, o estudante entrega arquivo, link
   ou comentário, e o professor dá a nota.
6. Faça o mesmo com [`supabase/migrations/0005_avaliacoes.sql`](../supabase/migrations/0005_avaliacoes.sql).
   Ele cria a avaliação anônima da aula, a opinião da semana e a autoavaliação do professor.
7. Faça o mesmo com [`supabase/migrations/0006_quiz.sql`](../supabase/migrations/0006_quiz.sql).
   Ele cria o quiz ao vivo: o professor projeta as perguntas e a turma responde pelo celular, com tempo e placar.
8. Faça o mesmo com [`supabase/migrations/0007_olimpiadas.sql`](../supabase/migrations/0007_olimpiadas.sql).
   Ele cria as olimpíadas (fases com datas, várias turmas, pontos, ofensiva e ranking opcional) e guarda o aceite
   do termo de uso, com o nome do responsável quando o estudante é menor de idade.
9. Faça o mesmo com [`supabase/migrations/0008_campanhas.sql`](../supabase/migrations/0008_campanhas.sql).
   Ele cria as campanhas (Semana da Química, seminários): programação com vagas, inscrição dos estudantes,
   chamada e relatório de horas de presença.
10. Faça o mesmo com [`supabase/migrations/0009_correcoes.sql`](../supabase/migrations/0009_correcoes.sql).
    São correções de segurança: esconde as questões das fases futuras da olimpíada, trava o gabarito depois das
    primeiras respostas, impede o estudante de apagar a entrega já corrigida, entre outras.

Os nove arquivos devem rodar sem erro, nessa ordem. As regras deles são testadas a cada publicação
(`npm run test:db`).

## 3. Ligar o cadastro com e-mail e senha

O login com e-mail e senha já vem no Supabase e não custa nada. Não é preciso Google Cloud.

1. Abra **Authentication → Sign In / Providers → Email** e confira que **Enable Email provider** está ligado.
2. Na mesma tela, **desligue "Confirm email"** e salve.
3. Em **Authentication → Policies** (ou **Password security**), coloque o tamanho mínimo da senha em **8**.

Por que desligar a confirmação: o e-mail gratuito do Supabase só entrega mensagens para os membros da equipe do
projeto e manda poucas por hora. Com a confirmação ligada, os estudantes não receberiam o link e não conseguiriam
entrar. Se um dia o projeto tiver um serviço de e-mail próprio (Brevo, Resend e outros têm plano gratuito), configure
em **Project Settings → Authentication → SMTP Settings** e ligue a confirmação de novo; o site já mostra o aviso
"Falta confirmar o e-mail" nesse caso.

**Senha esquecida:** sem serviço de e-mail, a troca é feita no painel, em **Authentication → Users**: abra o usuário,
escolha **Delete user** e peça para a pessoa criar a conta de novo. Configurar um
SMTP (acima) permite, no futuro, um botão "Esqueci a senha" no site.

## 4. Dizer ao Supabase para onde voltar depois do login

Em **Authentication → URL Configuration**:

- **Site URL**: o endereço do site no Netlify, por exemplo `https://pdeq.netlify.app/` (o endereço exato aparece no
  painel do Netlify; se depois ligar um domínio próprio, troque por ele).
- **Redirect URLs**, adicione:
  - `https://pdeq.netlify.app/**` (o mesmo endereço acima, com `**` no fim)
  - `https://*--pdeq.netlify.app/**` (prévias que o Netlify gera para branches e pull requests; troque `pdeq` pelo
    nome do site no Netlify)
  - `http://localhost:5173/**` (para testar no computador)

## 5. Passar os dados para o site

**No Netlify** (para o site publicado):

1. No site PDEQ do Netlify, abra **Site configuration → Environment variables → Add a variable**.
2. Crie duas variáveis (escopo **Builds**, todos os contextos):
   - `VITE_SUPABASE_URL` = o Project URL
   - `VITE_SUPABASE_ANON_KEY` = a chave anon / publishable

   Não marque **Contains secret values**: essas duas são públicas e precisam ir dentro do site.
3. Abra **Deploys → Trigger deploy → Deploy site**. As variáveis só entram no site numa publicação nova.

Quando a publicação terminar, a página **Turmas** do site mostra as abas **Entrar** e **Criar conta**.

**No computador** (opcional, para desenvolver): copie `.env.example` para `.env.local`, preencha as mesmas duas
variáveis e rode `npm run dev`.

## Primeiro uso

1. O professor abre **Turmas → Criar conta**, escolhe **Sou professor(a)** no campo Turma e, já dentro, clica em
   **Criar turma**.
2. O código da turma aparece no topo da página (e o convite pronto, na aba **Pessoas**). Passe para os estudantes.
3. Os estudantes abrem **Criar conta** e escolhem a turma na lista (nome, e-mail, turma, telefone, senha e
   confirmação). Quem não achar a turma escolhe **Minha turma não está na lista** e usa **Entrar com código** depois.
   A lista mostra todas as turmas ativas: quem não deveria estar na turma pode ser removido na aba **Pessoas**, e
   turmas encerradas devem ser arquivadas para sair da lista.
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
