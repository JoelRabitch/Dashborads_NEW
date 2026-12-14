# TAREFAS

Legenda: `[ ]` pendente · `[~]` em andamento · `[x]` pronta · `[!]` bloqueada

**Resumo atual (2026-12-09):** versão publicada **v3.11**, 23 gráficos.
Fases 1–3 da v3.9 prontas (tags v3.9, v3.10, v3.11); Fase 4 (higiene do
repositório e documentação) pronta, sem tag. Pendências do dono: passos
manuais no GitHub (`docs/SEGURANCA_REPOSITORIO.md`) e decisões em
`docs/PARA_REVISAO.md`. A lista histórica continua abaixo.

Uma visualização só vira `[x]` quando cumpre a seção 9 do `PROMPT_AGENTE.md`
(renderiza no harness e no smoke test com todas as fixtures, passa no grep de
segurança, tem cabeçalho + linha no MANIFEST, e está commitada e enviada).

## TIER 0 — infraestrutura

- [x] T0.1 Esqueleto de `/biblioteca` + branch `agente/novas-viz`
- [x] T0.2 Conferir node/npm e versões (esbuild, módulos d3) + `package.json`
- [x] T0.3 `src/core/dom.js`, `errors.js`, `theme.js`, `format.js`
- [x] T0.4 `src/core/looker-adapter.js` (único arquivo que toca a API do Looker)
- [x] T0.5 `src/core/data-model.js` (modelo interno estável)
- [x] T0.6 `src/core/options-kit.js` (kit de opções da seção 6)
- [x] T0.7 `src/core/define-viz.js` (fábrica que liga viz ao adapter)
- [x] T0.8 `src/core/scales.js`, `shapes.js`, `animate.js`, `tooltip.js`, `legend.js`, `interaction.js`
- [x] T0.9 `src/charts/_template/` (modelo de gráfico novo)
- [x] T0.10 `config/charts.json` + `build/build.mjs` (gera `dist/<id>.js` e `dist/MANIFEST.md`)
- [x] T0.11 `test/fixtures/` (com/sem pivô, nulos, vazio, 5.000 e 50.000 linhas)
- [x] T0.12 `test/smoke.test.mjs` + `test/harness.html`
- [x] T0.13 `docs/ARQUITETURA.md`, `COMPAT.md`, `COMO_ADICIONAR_GRAFICO.md`, `CHANGELOG.md`
- [x] T0.14 `README.md` da biblioteca + aviso no `README.md` da raiz

## TIER 1 — pedidos diretos

- [x] 1. `tabela_completa` — "Tabela Completa" (seção 8 do prompt)
- [x] 2. `diagrama_venn` — "Diagrama de Venn"
- [x] 3. `quadrant_scatter` — "Dispersão com Quadrantes"
- [x] 4. `matriz_2x2` — "Matriz 2x2"
- [x] 5. `matriz_bcg` — "Matriz BCG"
- [x] 6. `theme_river` — "ThemeRiver"
- [x] 7. `funil_variacoes` — "Funis (Estilos)"
- [x] 8. `funil_comparativo` — "Funil Comparativo"
- [x] 9. `gauge_variacoes` — "Medidores (Estilos)"
- [x] 10. `gauge_grid` — "Medidores em Grade"
- [x] 11. `arvore_radial` — "Árvore Radial"
- [x] 12. `arvores_multiplas` — "Múltiplas Árvores"
- [x] 13. `org_chart` — "Organograma"
- [x] 14. `upset_plot` — "UpSet Plot" (opcional)

## TIER 2 — financeiros

- [x] 15. `candlestick_ohlc` — "Candlestick / OHLC"
- [x] 16. `linha_bandas` — "Linha com Bandas"
- [x] 17. `drawdown` — "Drawdown"
- [x] 18. `retorno_acumulado` — "Retorno Acumulado (Base 100)"
- [x] 19. `fluxo_caixa` — "Fluxo de Caixa"
- [x] 20. `pareto` — "Pareto"
- [x] 21. `lorenz_gini` — "Curva de Lorenz / Gini"
- [x] 22. `treemap_carteira` — "Treemap de Carteira"
- [x] 23. `ponte_variacao` — "Ponte de Variação"
- [x] 24. `risco_retorno` — "Risco x Retorno"

## TIER 3 — estatística

- [x] 25. `violin` · [x] 26. `ridgeline` · [x] 27. `beeswarm`
- [x] 28. `grafico_controle` · [x] 29. `dispersao_regressao` · [x] 30. `qq_plot`
- [x] 31. `densidade_ecdf` · [x] 32. `intervalo_confianca` · [x] 33. `matriz_dispersao`
- [x] 34. `correlacao_matriz` · [x] 35. `boxplot_avancado`

## TIER 4 — muitas informações (canvas/virtualizado)

- [x] 36. `heatmap_denso` · [x] 37. `small_multiples` · [x] 38. `barras_ranking_denso`
- [x] 39. `dot_plot_denso` · [x] 40. `parallel_coords` · [x] 41. `bump_chart`
- [x] 42. `slope_chart` · [x] 43. `horizon_chart`

## TIER 5 — demais

- [x] 44. `bar_race` · [x] 45. `motion_bubbles` · [x] 46. `kpi_vivo`
- [x] 47. `parallel_sets` · [x] 48. `arc_diagram` · [x] 49. `nightingale`
- [x] 50. `radial_bar` · [x] 51. `lollipop` · [x] 52. `waffle`
- [x] 53. `dumbbell` · [x] 54. `marimekko`

## Correções (PROMPT_AGENTE v2)

A lista anterior de 54 foi substituída. Os 32 gráficos abaixo foram
arquivados em `_arquivados/` e não devem ser retomados:

- [-] arquivado: theme_river, funil_variacoes, funil_comparativo, gauge_variacoes, gauge_grid, arvore_radial, candlestick_ohlc, linha_bandas, retorno_acumulado, fluxo_caixa, lorenz_gini, ponte_variacao, violin, ridgeline, beeswarm, dispersao_regressao, qq_plot, densidade_ecdf, intervalo_confianca, matriz_dispersao, correlacao_matriz, boxplot_avancado, small_multiples, parallel_coords, horizon_chart, motion_bubbles, parallel_sets, arc_diagram, nightingale, radial_bar, lollipop, waffle

### Fase A
- [x] A.0 Tag `antes-da-limpeza` + arquivamento dos 32 (seção 5)
- [x] A.1 Opções "antes" em `docs/opcoes/<id>.antes.json` (22 gráficos)
- [x] 2.1 Rótulos (função única)
- [x] 2.2 Aba Cores
- [x] 2.3 Tooltip no padrão do Looker
- [x] 2.4 Marcadores (formas)
- [x] A.2 `docs/TESTE_NO_LOOKER.md`

### Fase B
- [x] 2.5 Aviso amarelo
- [x] 2.6 Interação do mouse
- [x] 2.7 Animação
- [x] 2.8 Painel de opções (abas consolidadas)

### Fase C — por gráfico
- [x] tabela_completa
- [x] diagrama_venn
- [x] upset_plot
- [x] treemap_carteira
- [x] kpi_vivo
- [x] heatmap_denso
- [x] dumbbell
- [x] drawdown
- [x] dot_plot_denso
- [x] bump_chart
- [x] slope_chart
- [x] bar_race
- [x] barras_ranking_denso
- [x] arvores_multiplas
- [x] org_chart
- [x] pareto
- [x] marimekko
- [x] quadrant_scatter
- [x] matriz_2x2
- [x] matriz_bcg
- [x] risco_retorno
- [x] grafico_controle

### Fase D
- [x] 2.9 Build determinístico e URLs
- [x] D.1 `docs/RELATORIO_CORRECOES.md`

## Melhorias v3 (PROMPT_AGENTE v3)

### Fase 0
- [x] 0.1 Linha de base das opções (`docs/opcoes/<id>.antes.json` regenerado do estado atual)

### FASE 1 — módulos compartilhados
- [x] 5.1 Tooltip preso (drill)
- [x] 5.2 Tabela: rolagem e animação ao rolar
- [x] 5.1b Painel: 4 abas e rótulos curtos
- [x] 5.1c Título, subtítulo e nota explicativa

### FASE 2 — tabela_completa
- [x] 5.3 Busca "contém"
- [x] 5.4 Colunas calculadas com fórmulas
- [x] 5.5 Layouts da tabela

### FASE 3 — bump_chart e diagrama_venn
- [x] 5.6 bump_chart: alinhamento
- [x] 5.7 diagrama_venn: layout e hover

### FASE 4 — árvores e organograma
- [x] 5.8 Base compartilhada das árvores
- [x] 5.9 Animação ao abrir e fechar
- [x] 5.10 Centralizar
- [x] 5.11 Texto longo
- [x] 5.12 arvores_multiplas: grade
- [x] 5.13 org_chart
- [x] 5.13b dot_plot_denso: rótulos nas margens + auditoria

### FASE 5 — cartao_multivalor
- [x] 5.14 Cartão Multi-Valores

### FASE 5b — pacotes temáticos
- [x] 5.14b Infraestrutura de pacotes
- [x] 5.14c Pacote Café: regras de conteúdo
- [x] 5.14d Ícones do pacote Café
- [x] 5.14e Paletas
- [x] 5.14f Ícone por valor
- [x] 5.14g Progresso em xícara
- [x] 5.14h Formas de marcador do pacote
- [ ] 5.14i (opcional) Cardápio, Comanda, vapor

### FASE 6 — fechamento
- [x] 5.15 Build, testes, tag v3.N, URLs, docs, relatório
- [x] 5.15b Portabilidade do repositório

### v3.2 — tarefa avulsa
- [x] v3.2 Espaçamento dos níveis e tamanho do ícone nas árvores (arvores_multiplas, _arvore, org_chart); tag v3.2

### v3.3 — tarefa avulsa
- [x] v3.3 Árvores se ajustam ao limite da célula (arvores_multiplas, _arvore, org_chart); tag v3.3
- [x] Guia de fórmulas (docs/GUIA_FORMULAS.md) com teste dos exemplos (test/guia_formulas.test.mjs)

### v3.4 — tarefa avulsa
- [x] v3.4 Correções: tabela_completa (grupos expandem com "começam abertos" desligado), cartao_multivalor (medida de texto; HTML do LookML opcional); garantias contra tela em branco; tag v3.4

### v3.5 — tarefa avulsa (HTML do LookML no cartao_multivalor igual ao Looker nativo)
- [x] 3.1 Diagnóstico do HTML visível no cartão (opção `diagnosticoDoHtmlMV`)
- [x] 3.2 `htmlDoCampo` prefere `celula.html`; ponte só se devolver HTML
- [x] 3.3 Sanitizador mais compatível (tags, atributos, CSS, `<style>`, links relativos, `imagensExternas`)
- [x] 3.4 Layout `mv-com-html` sem cortar nem forçar alinhamento
- [x] 3.5 test/html_nativo_looker.test.mjs
- [x] Garantias, build, tag, URLs, docs/GUIA_HTML_LOOKML.md

### v3.6 — tarefa avulsa (HTML do LookML: ajustes do cartão e tabela_completa)
- [x] A1 Cartão: sem sublinhado forçado quando o valor é HTML
- [x] A2 Cartão: `alinhamentoDoHtmlMV` (Esquerda padrão, só HTML)
- [x] A3 Cartão: tooltip sem texto cru; `tooltipComHtmlMV`
- [x] B1 Tabela: opções (`usarHtmlDoLookerTab`, `col_<id>_usarHtml`, `alturaDaLinhaComHtml`, `corteDoHtml`, `alinhamentoDoHtmlTab`)
- [x] B2 Tabela: célula com HTML sanitizado (busca/ordem/cópia/CSV no texto puro)
- [x] B3 Tabela: altura FIXA da linha com HTML (medida uma vez por update)
- [x] B4 Tabela: pivô
- [!] B5 Tabela: cache e desempenho (5.000 linhas × 8 colunas HTML) — cache, janela e medição feitos; o critério "updateAsync ≤ 1,5× do desligado" não foi atingido de forma estável no Chrome (1,4×–2,0×; ~0,1 ms por card visível). Ver LOG
- [x] C Tabela: `diagnosticoDoHtmlTab`
- [x] Garantias, build, tag v3.6, URLs, docs

### v3.7 — tarefa avulsa (tabela_completa: ocultos do Looker, HTML em todos os layouts, contagem de linhas)
- [x] 3.1 Colunas ocultas pelo Looker (com e sem pivô); `respeitarOcultosDoLooker`; debug dos ocultos
- [x] 3.2 HTML do LookML em TODOS os layouts
- [x] 3.3 `mostrarResumoDeLinhas` e `mostrarAvisoDeTotais`
- [x] Garantias, build, tag v3.7, URLs, docs

### v3.8 — tarefa avulsa (tabela_completa: larguras, máximo/mínimo, arraste, "se não couber", super compacto)
- [x] 3.1 Larguras por coluna (bug): função única de largura efetiva; arraste × opção; `redefinirLarguras`; `larguraExataDasColunas`; chaves únicas; debug
- [x] 3.2 Largura máxima e mínima por coluna e global de texto
- [x] 3.3 Redimensionar com o mouse (bug)
- [x] 3.4 "Se não couber" por coluna; `linhasMaximasAoQuebrar`
- [x] 3.5 Layout "Super compacto"
- [x] Garantias, build, tag v3.8, URLs, docs (GUIA_LARGURAS_TABELA.md)

### v3.9+ — tarefa avulsa (bar_race acumulado e bandeiras; imagens e tooltip rico; estética do diagrama_venn; higiene do repositório)
Base: v3.8. Quatro fases; as três primeiras com tag própria (próximas livres).
- [x] Fase 1 — bar_race (tag v3.9)
  - [x] 1A Acumular ao longo do tempo (`src/core/acumular-series.js`)
  - [x] 1B Imagem (bandeira) ao lado do nome da série + debug do pivô
  - [x] 1C Tooltip padrão no bar_race
  - [x] 1D Testes, garantias, build, tag, URLs
- [x] Fase 2 — imagem-do-item.js, barras_ranking_denso, tooltip rico, kpi_vivo, cartao_multivalor, GUIA_HTML_E_IMAGENS.md (tag v3.10)
- [x] Fase 3 — estética do diagrama_venn (estilos, controles, pré-visualização) (tag v3.11)
- [x] Fase 4 — higiene do repositório (e-mail) e documentação (sem tag, sem dist)

### Tarefa avulsa — bar_race: valor e bandeira "na ponta" estouram a margem (reserva fixa de 64 px)
Base: v3.11. Só o bar_race.
- [x] 3.1 Reserva automática pela largura real do maior rótulo (medidor com cache; escala fixa = o maior de todos; senão o do quadro, suavizado)
- [x] 3.2 Opção `reservaParaOValor` (0 = automático)
- [x] 3.3 Garantias de layout (nunca passa do tile; barra mínima 20 px; reticências + debug)
- [x] 3.4 Testes, fumaça, 22 bundles iguais à base
- [x] 4 Verificação, tag v3.12, URLs, docs
