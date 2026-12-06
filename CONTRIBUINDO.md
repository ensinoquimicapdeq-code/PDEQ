# Como incluir conteúdo

Todo o conteúdo fica em `src/content/topics/`, um arquivo por área:

| Arquivo | Área |
| --- | --- |
| `geral.ts` | Química Geral |
| `fisico-quimica.ts` | Físico-Química |
| `organica.ts` | Química Orgânica |
| `laboratorio.ts` | Laboratório |

Cada arquivo tem duas listas: `topics` (os temas com as aulas) e `questions` (as questões).

## Incluir uma questão

Copie uma questão existente para o fim da lista `questions` e altere:

```ts
{
  id: 'es-08',                 // único; use a sigla do tema e o próximo número
  topic: 'estequiometria',     // o id do tema
  difficulty: 2,               // 1 básica, 2 intermediária, 3 desafio
  prompt: 'Quantos mols há em 88 g de CO₂? (C = 12, O = 16)',
  options: ['1 mol', '2 mol', '3 mol', '4 mol'],
  answer: 1,                   // posição da correta, contando do 0: aqui é '2 mol'
  explanation: 'M(CO₂) = 44 g/mol. n = 88 / 44 = 2 mol.',
},
```

- Escreva a resposta certa em qualquer posição: a plataforma embaralha as alternativas para cada estudante.
- A explicação deve mostrar o raciocínio, não só repetir a resposta.
- Use índices subscritos (CO₂, H₂SO₄) e sobrescritos (10²³, Ca²⁺). Dá para copiar os caracteres de
  questões já existentes.

## Incluir ou editar um tema

Um tema tem título, resumo, a aplicação no curso técnico (`inPractice`) e seções. Cada seção tem blocos:

| Bloco | Uso |
| --- | --- |
| `{ kind: 'p', text }` | Parágrafo. `**palavra**` vira negrito. |
| `{ kind: 'list', items, ordered? }` | Lista com marcadores ou numerada. |
| `{ kind: 'key', text }` | Destaque "Atenção" para um erro comum. |
| `{ kind: 'formula', text, caption? }` | Fórmula em destaque. |
| `{ kind: 'example', title, steps }` | Exemplo resolvido passo a passo. |
| `{ kind: 'table', head, rows }` | Tabela. |

### Anexar uma videoaula

No tema, inclua `youtubeId` com o código do vídeo (o trecho depois de `watch?v=` no endereço do YouTube):

```ts
youtubeId: 'AbCdEf12345',
```

O vídeo aparece no início da aula.

## Conferir antes de enviar

```bash
npm test
```

Os testes avisam se uma questão tem `id` repetido, tema inexistente, alternativas repetidas, resposta fora das
alternativas ou explicação vazia, e se algum tema ficou com menos de 5 questões.
