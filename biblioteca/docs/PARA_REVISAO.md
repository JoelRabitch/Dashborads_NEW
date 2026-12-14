# Arquivos para revisão (possivelmente obsoletos)

Levantamento da v3.9 (Fase 4). **Nada foi apagado**: cada item precisa
de uma decisão do dono do repositório. A coluna "Usado por" diz o que
quebraria se o item sumisse.

## Fora de `/biblioteca`

| Item | Situação | Usado por | Sugestão |
|---|---|---|---|
| `src/`, `npm-package/`, `tools/`, `test/harness.html` (na raiz) | versionados; último commit em 2026-10-21, antes da biblioteca. Visualizações antigas (mapa, globo, tabela pivô) | nada da biblioteca (build, testes e URLs só usam `/biblioteca`) | arquivar ou apagar, se nenhum dashboard usa as URLs antigas |
| arquivo solto `de texto e HTML no cartao…` (raiz, nome com caractere estranho) | NÃO versionado, ~23 KB; parece a saída de um comando git colada por engano num arquivo | nada | apagar no computador (não está no Git) |
| `.vscode/` (raiz) | NÃO versionado (configuração local do editor) | nada | manter fora do Git |

## Dentro de `/biblioteca`

| Item | Situação | Usado por | Sugestão |
|---|---|---|---|
| `_arquivados/` (32 gráficos, `dist/`, `src/`, `test/`, `config/`) | fora do build e dos testes desde 2026-10-27; o estado anterior está na tag `antes-da-limpeza` | nada (a tag guarda tudo) | apagar a pasta, se nenhum dashboard usa as URLs antigas desses 32 gráficos |
| `docs/RELATORIO_CORRECOES.md` | histórico das correções v2 (2026-10-27) | só leitura; o CHANGELOG resume | manter como histórico ou mover para uma pasta `docs/historico/` |
| `docs/RELATORIO_MELHORIAS.md` | histórico das melhorias v3 | só leitura; o CHANGELOG resume | idem |
| `docs/opcoes/*.antes.json` (23) | linha de base das opções antes das melhorias v3 | **`test/opcoes.test.mjs`** (garante que nenhum id antigo sumiu nem mudou) | **manter** |
| `test/gerado/` | gerado pelo build a cada `npm run build` | os testes | manter (é regerado) |
| `test/arvores_visual.html`, `test/venn_visual.html`, `test/harness.html` | páginas de conferência visual (abrir no navegador) | ninguém automaticamente | manter |
| seção "Correções v2" do cabeçalho de alguns gráficos (`src/charts/*/index.js`) | comentários longos de histórico | nada (comentário) | encurtar numa próxima mexida em cada gráfico |

## Como decidir

- Antes de apagar uma visualização antiga, confira no Admin do Looker
  (Visualizations) se alguma URL ainda aponta para ela.
- Apagar arquivos versionados não apaga o histórico: tudo continua
  acessível pelas tags.
