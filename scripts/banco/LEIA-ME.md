# Banco de questões: como os dados foram gerados

Os arquivos em `src/bank/chapters/`, `src/bank/index.json` e `public/banco/` saem do PDF da coletânea
"UNO – Banco de Questões – Química" com os quatro scripts desta pasta. O PDF não fica no repositório.

Precisa de Python 3.11+ com `pymupdf` e `pillow`:

```
python -m venv venv
venv/Scripts/pip install pymupdf pillow        # no Linux/macOS: venv/bin/pip
```

Rode nesta ordem (as pastas `dados`, `final` e `figuras` são de trabalho, fora do repositório):

```
python -I extract.py  banco.pdf dados            # lê o PDF: texto, alternativas, gabarito e lista de recortes
python -I assemble.py dados final                # monta os dados do site e separa o que não dá para corrigir
python -I figs.py     banco.pdf dados figuras    # recorta as figuras em WebP
python -I install.py  final figuras ../..        # copia para src/bank e public/banco
```

Depois, `npm test` confere os dados: gabarito dentro do formato de cada questão, figuras existentes, índice
coerente.

## O que cada script decide

- **extract.py**: prosa limpa vira texto, com subscrito e sobrescrito. Tabela, fórmula estrutural, gráfico e
  equação montada em várias linhas viram recorte de imagem do próprio PDF. Quando as alternativas não podem ser
  lidas como texto (estão numa tabela ou são desenhos), a questão fica com as alternativas em figura e botões
  A–E.
- **assemble.py**: classifica cada questão pelo gabarito (letra, sequência V/F ou C/E, soma, resposta discursiva),
  padroniza o nome das instituições e deixa de fora as questões em que o gabarito não combina com o enunciado.
  A lista das excluídas, com o motivo, sai em `final/_excluded.json`.
- **figs.py**: renderiza os recortes a 2,5× e grava em WebP.
- **install.py**: copia só as figuras que alguma questão usa.

O gabarito é o do PDF. Cada questão mostra a página de origem para quem quiser conferir.
