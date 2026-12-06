# PDEQ · Plataforma digital no ensino técnico de Química

Plataforma web do Projeto de Inovação **14394/2026** do IFMA Campus São Luís–Monte Castelo. Complementa as aulas
presenciais de Química dos cursos técnicos com:

- **Conteúdos por tema** (Química Geral, Físico-Química, Orgânica e Laboratório), com exemplos resolvidos e a
  aplicação no curso técnico.
- **Exercícios comentados**: a explicação aparece logo depois de cada resposta.
- **Simulados** sorteados por área, com cronômetro opcional e correção ao final.
- **Simulações**: balanceador de equações, titulação ácido-base com indicadores, calculadora de massa molar e
  tabela periódica.
- **Painel de desempenho** com domínio por tema, histórico de simulados e sugestões do que revisar.
- **Orientações para professores** sobre como usar a plataforma em sala.

Funciona no celular e no computador, sem cadastro. O progresso fica salvo no navegador do estudante.

## Rodar no computador

Requer Node.js 22.

```bash
npm install
npm run dev
```

Abra http://localhost:5173/PDEQ/.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm test` | Testes de química, de conteúdo e de progresso |
| `npm run lint` | Verificação de código (oxlint) |
| `npm run build` | Gera o site final em `dist/` |
| `npm run preview` | Serve o `dist/` para conferência |
| `npm run check` | Lint, tipos e testes de uma vez |

## Publicação

Cada `push` na branch `main` roda os testes e publica o site no GitHub Pages
(`.github/workflows/deploy.yml`). Na primeira vez, ative em **Settings → Pages → Source: GitHub Actions**.
O endereço fica `https://<usuário>.github.io/PDEQ/`.

Pull requests e outras branches rodam só a verificação (`.github/workflows/ci.yml`).

## Organização do código

```
src/
  content/          Conteúdos: temas, aulas e questões (um arquivo por área)
  domain/           Regras sem interface, todas testadas
    chemistry/      Tabela periódica, fórmulas, balanceamento, pH, distribuição eletrônica
    quiz.ts         Embaralhamento e montagem de simulados
    progress.ts     Progresso do estudante (funções puras)
  services/         Onde o progresso é guardado (hoje: localStorage)
  components/       Peças de interface reutilizadas
  simulations/      As quatro simulações (carregadas sob demanda)
  pages/            Uma tela por rota
  styles/           Tokens de design e estilos
```

O progresso passa pela interface `ProgressRepository` (`src/services/progress-store.ts`). Para guardar os dados num
servidor e criar o painel do professor com a turma inteira, basta uma nova implementação dessa interface: as telas
não mudam.

## Incluir conteúdo

Veja [CONTRIBUINDO.md](CONTRIBUINDO.md). Os testes conferem automaticamente se toda questão nova está bem formada.

## Identidade visual

- Fundo de papel milimetrado, como um caderno de laboratório.
- Temas apresentados como etiquetas de frasco de reagente.
- Cores das áreas tiradas do indicador universal de pH: cobalto (Geral), âmbar (Físico-Química), verde (Orgânica)
  e violeta (Laboratório).
- Tipos: Big Shoulders Display (títulos), Atkinson Hyperlegible (texto, pensada para leitura fácil) e IBM Plex Mono
  (números e fórmulas). As fontes são servidas pelo próprio site.
