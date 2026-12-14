# Índice da biblioteca

Os 23 gráficos publicados na tag **v3.11** e a documentação.

## Gráficos

`<base>` = `https://cdn.jsdelivr.net/gh/<dono>/<repositório>`, com o dono e o repositório de [`config/repo.json`](../config/repo.json). As URLs completas (tag e hash) estão em [`dist/URLS.md`](../dist/URLS.md). No cadastro do Looker: ID e Label da tabela, Main = a URL, Dependencies vazio.

| # | ID | Label | Como montar o Explore (formato dos dados) | Main (tag) |
|---|---|---|---|---|
| 1 | `tabela_completa` | Tabela Completa | 1 ou mais dimensões e 1 ou mais medidas. Aceita pivô (vira cabeçalho de dois níveis). | `<base>@v3.11/biblioteca/dist/tabela_completa.js` |
| 2 | `diagrama_venn` | Diagrama de Venn | Uma dimensão com os conjuntos ("A", "A,B"), ou duas dimensões (item e conjunto), ou várias colunas sim/não. Não aceita pivô. | `<base>@v3.11/biblioteca/dist/diagrama_venn.js` |
| 3 | `quadrant_scatter` | Dispersão com Quadrantes | 1 dimensão (o nome de cada ponto) e pelo menos 2 medidas (eixos X e Y). Opcionalmente mais medidas para tamanho e cor. Não aceita pivô. | `<base>@v3.11/biblioteca/dist/quadrant_scatter.js` |
| 4 | `matriz_2x2` | Matriz 2x2 | 1 dimensão (o nome do item) e 2 medidas (os dois eixos). Opcionalmente uma terceira para o tamanho. Não aceita pivô. | `<base>@v3.11/biblioteca/dist/matriz_2x2.js` |
| 5 | `matriz_bcg` | Matriz BCG | 1 dimensão (o produto ou unidade), 1 medida de participação (eixo X), 1 de crescimento (eixo Y) e opcionalmente 1 de receita (tamanho). Não aceita pivô. | `<base>@v3.11/biblioteca/dist/matriz_bcg.js` |
| 6 | `arvores_multiplas` | Múltiplas Árvores | Varias dimensoes (uma por nivel) ou um par de campos id/superior, mais uma medida para o tamanho. | `<base>@v3.11/biblioteca/dist/arvores_multiplas.js` |
| 7 | `org_chart` | Organograma | Um par de campos id/superior (ou varias dimensoes, uma por nivel), mais uma medida opcional para o cartao. | `<base>@v3.11/biblioteca/dist/org_chart.js` |
| 8 | `upset_plot` | UpSet Plot | Uma dimensao com os conjuntos, ou duas dimensoes (item e conjunto), ou varias colunas sim/nao. | `<base>@v3.11/biblioteca/dist/upset_plot.js` |
| 9 | `drawdown` | Drawdown | 1 dimensao temporal ORDENADA e 1 medida. Aceita pivo (uma curva de drawdown por serie). | `<base>@v3.11/biblioteca/dist/drawdown.js` |
| 10 | `pareto` | Pareto | 1 dimensao (as categorias) e 1 medida. Nao aceita pivo. | `<base>@v3.11/biblioteca/dist/pareto.js` |
| 11 | `treemap_carteira` | Treemap de Carteira | 1 ou mais dimensoes (uma por nivel), 1 medida de tamanho e opcionalmente uma segunda medida para a cor. | `<base>@v3.11/biblioteca/dist/treemap_carteira.js` |
| 12 | `risco_retorno` | Risco x Retorno | 1 dimensao (o ativo) e 2 medidas (risco e retorno). Opcionalmente uma terceira para o tamanho. Nao aceita pivo. | `<base>@v3.11/biblioteca/dist/risco_retorno.js` |
| 13 | `grafico_controle` | Grafico de Controle | 1 dimensao temporal (os periodos, em ordem) e 1 medida. | `<base>@v3.11/biblioteca/dist/grafico_controle.js` |
| 14 | `heatmap_denso` | Heatmap Denso | 2 dimensoes (linhas e colunas) e 1 medida; ou 1 dimensao, 1 pivo e 1 medida. | `<base>@v3.11/biblioteca/dist/heatmap_denso.js` |
| 15 | `barras_ranking_denso` | Barras de Ranking Denso | 1 dimensao (o nome) e 1 medida (a barra). | `<base>@v3.11/biblioteca/dist/barras_ranking_denso.js` |
| 16 | `dot_plot_denso` | Dot Plot Denso | 1 dimensao (o nome) e 1 ou mais medidas. | `<base>@v3.11/biblioteca/dist/dot_plot_denso.js` |
| 17 | `bump_chart` | Bump Chart | 1 dimensao no eixo (de preferencia temporal) e varias series (pivo, 2a dimensao ou varias medidas). | `<base>@v3.11/biblioteca/dist/bump_chart.js` |
| 18 | `slope_chart` | Slope Chart | 1 dimensao no eixo (usa o primeiro e o ultimo periodo) e varias series (pivo, 2a dimensao ou varias medidas). | `<base>@v3.11/biblioteca/dist/slope_chart.js` |
| 19 | `bar_race` | Bar Chart Race | 1 dimensao no eixo (os periodos) e varias series (pivo, 2a dimensao ou varias medidas). | `<base>@v3.11/biblioteca/dist/bar_race.js` |
| 20 | `kpi_vivo` | KPI Vivo | 1 medida. Opcionalmente 1 dimensao de tempo para a comparacao e a sparkline. | `<base>@v3.11/biblioteca/dist/kpi_vivo.js` |
| 21 | `dumbbell` | Halteres | 1 dimensao (o nome) e 2 medidas (o antes e o depois). | `<base>@v3.11/biblioteca/dist/dumbbell.js` |
| 22 | `marimekko` | Marimekko | 2 dimensoes (as colunas e o empilhamento) e 1 medida. | `<base>@v3.11/biblioteca/dist/marimekko.js` |
| 23 | `cartao_multivalor` | Cartão Multi-Valores | 1+ medidas e, se quiser, dimensões de texto. "Um cartão" usa a primeira linha (filtre para 1 linha); "Um cartão por linha" monta a grade (ex.: uma linha por cliente). Não aceita pivô. | `<base>@v3.11/biblioteca/dist/cartao_multivalor.js` |

## Documentação

| Documento | Para quê |
|---|---|
| [ARQUITETURA.md](ARQUITETURA.md) | Como o projeto é organizado e por quê |
| [COMO_ADICIONAR_GRAFICO.md](COMO_ADICIONAR_GRAFICO.md) | Passo a passo para criar um gráfico novo |
| [COMPAT.md](COMPAT.md) | O que fazer quando a versão do Looker mudar |
| [MIGRACAO.md](MIGRACAO.md) | Trocar de repositório ou de hospedagem das URLs |
| [CHANGELOG.md](CHANGELOG.md) | O que mudou em cada tag (v3.1 em diante) |
| [TESTE_NO_LOOKER.md](TESTE_NO_LOOKER.md) | Checklist manual no Looker real, por versão |
| [GUIA_FORMULAS.md](GUIA_FORMULAS.md) | Colunas calculadas por fórmula na tabela_completa |
| [GUIA_HTML_LOOKML.md](GUIA_HTML_LOOKML.md) | `html:` do LookML no cartão e na tabela |
| [GUIA_HTML_E_IMAGENS.md](GUIA_HTML_E_IMAGENS.md) | Imagens ao lado do nome/valor e tooltip rico (v3.9) |
| [GUIA_LARGURAS_TABELA.md](GUIA_LARGURAS_TABELA.md) | Larguras de coluna da tabela_completa (v3.8) |
| [GUIA_VENN_ESTILOS.md](GUIA_VENN_ESTILOS.md) | Estilos visuais do diagrama_venn (v3.9) |
| [SEGURANCA_REPOSITORIO.md](SEGURANCA_REPOSITORIO.md) | E-mail nos commits e passos manuais no GitHub |
| [RELATORIO_CORRECOES.md](RELATORIO_CORRECOES.md) | Histórico: correções v2 |
| [RELATORIO_MELHORIAS.md](RELATORIO_MELHORIAS.md) | Histórico: melhorias v3 |
| [PARA_REVISAO.md](PARA_REVISAO.md) | Arquivos que parecem obsoletos (para decidir) |
| [opcoes/ABAS.md](opcoes/ABAS.md) | Todas as opções de cada gráfico, por aba |
