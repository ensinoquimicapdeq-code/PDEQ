# PDEQ · Plataforma digital no ensino técnico de Química

Plataforma web do Projeto de Inovação **14394/2026** do IFMA Campus São Luís–Monte Castelo. Complementa as aulas
presenciais de Química dos cursos técnicos com:

- **Conteúdos por tema** (Química Geral, Físico-Química, Orgânica e Laboratório), com exemplos resolvidos e a
  aplicação no curso técnico.
- **Exercícios comentados**: a explicação aparece logo depois de cada resposta.
- **Simulados** sorteados por área, com cronômetro opcional e correção ao final.
- **Banco de questões** de vestibular: 932 questões de 69 instituições, com filtro por assunto, instituição, tipo
  e situação (não resolvidas, acertei, errei), busca no enunciado e gabarito na hora.
- **Simulações**: balanceador de equações, titulação ácido-base com indicadores, calculadora de massa molar e
  tabela periódica.
- **Painel de desempenho** com domínio por tema, histórico de simulados e sugestões do que revisar.
- **Turmas**, com cadastro por e-mail e senha: mural com avisos, comentários e reações; atividades com prazo e correção automática;
  materiais por tema; e o painel do professor com notas, acerto por tema, questões mais erradas e planilha CSV.
- **Orientações para professores** sobre como usar a plataforma em sala.

Funciona no celular e no computador. Estudar não exige cadastro: o progresso fica salvo no navegador do estudante.
Só as Turmas usam conta e servidor (Supabase); veja [docs/SUPABASE.md](docs/SUPABASE.md).

## Rodar no computador

Requer Node.js 22.

```bash
npm install
npm run dev
```

Abra http://localhost:5173/.

Para testar as Turmas sem servidor, com dados fictícios e uma barra para trocar entre professora e alunos:

```bash
VITE_PDEQ_DEMO=1 npm run dev
```

Para usar o Supabase de verdade, copie `.env.example` para `.env.local` e preencha (veja
[docs/SUPABASE.md](docs/SUPABASE.md)).

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm test` | Testes de química, de conteúdo e de progresso |
| `npm run lint` | Verificação de código (oxlint) |
| `npm run build` | Gera o site final em `dist/` |
| `npm run preview` | Serve o `dist/` para conferência |
| `npm run test:db` | Testa as regras de acesso do banco (migrações em `supabase/`) num Postgres embutido |
| `npm run check` | Lint, tipos e todos os testes de uma vez |

## Publicação

O site é publicado pelo [Netlify](https://www.netlify.com), ligado a este repositório: cada `push` na `main` publica
o site, e cada branch ou pull request ganha um endereço de prévia. A configuração está em `netlify.toml` (comando de
build, rotas do app, cache das figuras e cabeçalhos de segurança).

Para ligar pela primeira vez:

1. Em https://app.netlify.com, entre com a conta do GitHub e clique em **Add new project → Import an existing
   project → GitHub**.
2. Escolha o repositório `ensinoquimicapdeq-code/PDEQ`. O Netlify lê o `netlify.toml`; deixe as opções de build como
   ele preencher (comando `npm run build`, pasta `dist`).
3. Antes de **Deploy**, clique em **Add environment variables** e crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
   (veja [docs/SUPABASE.md](docs/SUPABASE.md)). Sem elas, o site funciona com as Turmas desligadas.
4. Em **Site configuration → Change site name**, escolha o nome do endereço (ex.: `pdeq` → `pdeq.netlify.app`).
5. Atualize no Supabase o **Site URL** e as **Redirect URLs** com esse endereço (passo 4 de
   [docs/SUPABASE.md](docs/SUPABASE.md)).

Todo `push` e pull request também roda lint, tipos, testes e regras do banco no GitHub Actions
(`.github/workflows/ci.yml`). A publicação no GitHub Pages (`deploy.yml`) ficou só manual.

## Organização do código

```
src/
  content/          Conteúdos: temas, aulas e questões (um arquivo por área)
  bank/             Banco de questões de vestibular: dados, filtros, correção e histórico
  domain/           Regras sem interface, todas testadas
    chemistry/      Tabela periódica, fórmulas, balanceamento, pH, distribuição eletrônica
    quiz.ts         Embaralhamento e montagem de simulados
    progress.ts     Progresso do estudante (funções puras)
  services/         Progresso (localStorage), cliente Supabase e login
  classroom/        Turmas: tipos, acesso ao servidor, modo demonstração, painel e abas
  pages/classroom/  Telas das turmas
  components/       Peças de interface reutilizadas
  simulations/      As quatro simulações (carregadas sob demanda)
  pages/            Uma tela por rota
  styles/           Tokens de design e estilos
```

O progresso individual passa pela interface `ProgressRepository` (`src/services/progress-store.ts`).

As telas das turmas falam com o servidor pela interface `ClassroomApi` (`src/classroom/types.ts`), que tem duas
implementações: Supabase (produção) e demonstração em memória. Quem protege os dados são as regras do banco
(`supabase/migrations/`): cada consulta só devolve o que o usuário pode ver, e a nota é calculada no servidor, a
partir de um gabarito que estudantes não conseguem ler.

## Banco de questões

As questões ficam em `src/bank/chapters/` (um arquivo por assunto, carregado só quando é preciso) e as figuras em
`public/banco/`. O índice `src/bank/index.json` tem o suficiente para filtrar sem baixar os enunciados. Os filtros
ficam no endereço da página, então um link como `/questoes?assunto=termoquimica&situacao=erradas` pode ser
compartilhado. O histórico de respostas fica no navegador, como o resto do progresso.

Os dados foram extraídos de uma coletânea em PDF; o passo a passo está em
[scripts/banco/LEIA-ME.md](scripts/banco/LEIA-ME.md). Cada questão traz a instituição que a aplicou e a página da
coletânea. O gabarito é o da coletânea.

## Incluir conteúdo

Veja [CONTRIBUINDO.md](CONTRIBUINDO.md). Os testes conferem automaticamente se toda questão nova está bem formada.

## Identidade visual

- Fundo liso e claro, sem textura, para não cansar a vista em leituras longas.
- Temas apresentados como etiquetas de frasco de reagente.
- Cores das áreas tiradas do indicador universal de pH: cobalto (Geral), âmbar (Físico-Química), verde (Orgânica)
  e violeta (Laboratório).
- Tipos: Big Shoulders Display (títulos), Atkinson Hyperlegible (texto, pensada para leitura fácil) e IBM Plex Mono
  (números e fórmulas). As fontes são servidas pelo próprio site.
