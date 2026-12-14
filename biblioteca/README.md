# Biblioteca de visualizações customizadas para o Looker

Visualizações para o Looker (API `looker.plugins.visualizations.add`), onde
cada gráfico vira **um arquivo `.js` autocontido** — no cadastro do Looker, o
campo **Dependencies fica VAZIO**.

Esta pasta é independente do resto do repositório: nada fora de `/biblioteca`
é alterado (exceto um aviso no fim do `README.md` da raiz apontando para cá).

## Como cadastrar no Looker

**Admin > Visualizations > Add Visualization**

| Campo | O que preencher |
|---|---|
| **ID** | o ID do gráfico (ver `dist/MANIFEST.md`) |
| **Label** | o nome que aparece no Explore |
| **Main** | a URL do `dist/<id>.js` |
| **Dependencies** | **vazio** |

As URLs prontas para o campo Main estão em [`dist/URLS.md`](dist/URLS.md)
e [`dist/URLS.csv`](dist/URLS.csv), duas por gráfico: a **principal**, curta,
fixada numa tag de versão (`@v3.N`), e a **alternativa**, fixada no hash de
40 caracteres do mesmo commit (use-a se a tag falhar). Como montar o Explore
de cada gráfico: [`dist/MANIFEST.md`](dist/MANIFEST.md).

> Nunca use branch, `@main`, `@latest`, `raw.githubusercontent.com` ou
> `github.com/blob` (o Looker bloqueia essas respostas com
> `ERR_BLOCKED_BY_ORB`, e a visualização mudaria sozinha).

O dono e o nome do repositório ficam só em `config/repo.json`. **O jsDelivr,
pelo que se sabe, só serve repositórios PÚBLICOS do GitHub**: se o
repositório passar a ser privado ou ficar num servidor interno, use
`"hospedagem": "base-url"` e publique os `dist/*.js` num endereço que o
navegador dos usuários alcance. Passo a passo: [`docs/MIGRACAO.md`](docs/MIGRACAO.md).

## Fluxo de manutenção (nova versão)

1. Altere o código em `src/charts/<id>/` (ou no núcleo, `src/core/`).
2. `npm run build`, `npm test`, `npm run seguranca` (e, se mexer em
   pacotes, `npm run testar-sem-pacotes`). O build é determinístico: só
   regrava os bundles que mudaram de verdade.
3. Commite os `dist/*.js` alterados.
4. Crie uma tag NOVA nesse commit (`git tag v3.N+1`; confira as livres com
   `git tag -l "v3.*"`) e envie (`git push origin v3.N+1`). Nunca mova,
   recrie nem apague uma tag existente.
5. `npm run urls -- v3.N+1` e commite `dist/URLS.md`/`URLS.csv`.
6. No Admin do Looker, troque as URLs das visualizações que mudaram.

## Pacotes temáticos

`src/packs/<nome>/` (ex.: `cafe`) registra ícones, formas, paletas e
exibições de progresso com prefixo próprio (`cafe_...`). É opcional: a
opção "Pacote temático" = Nenhum tira os itens das listas; o build com
`BL_SEM_PACOTES=1` (ou apagar a pasta) gera tudo sem ele. Pacote novo =
uma pasta nova (e uma linha em `src/packs/index.js` para os testes em Node).

O painel de opções tem 4 abas (Dados, Estilo, Texto, Mais) e rótulos
curtos. A explicação completa de cada opção (o rótulo original, longo)
está em [`docs/opcoes/ABAS.md`](docs/opcoes/ABAS.md), coluna "explicação".

Depois de mudar opções, `npm run opcoes` regera `docs/opcoes/*.depois.json`
e `docs/opcoes/ABAS.md`; `test/opcoes.test.mjs` garante que nenhum id
antigo sumiu nem mudou de tipo ou default.

Para conferir no Looker real o que o teste automático não alcança, use o
checklist [`docs/TESTE_NO_LOOKER.md`](docs/TESTE_NO_LOOKER.md).

## Gráficos (23)

Versão atual: **v3.11**. `<base>` = `https://cdn.jsdelivr.net/gh/<dono>/<repositório>`, com o dono e o repositório de [`config/repo.json`](config/repo.json). As URLs completas (tag e hash) estão em [`dist/URLS.md`](dist/URLS.md). Índice com a documentação:
[`docs/INDEX.md`](docs/INDEX.md).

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

### Cartão Multi-Valores (`cartao_multivalor`) — como montar o Explore

- Escolha 1 ou mais medidas (e, se quiser, dimensões de texto, como nome
  do cliente e nível). Sem pivô.
- "Modo" = Um cartão: vale a PRIMEIRA linha (filtre para uma linha); a
  série de todas as linhas alimenta o tipo "Mini gráfico".
- "Modo" = Um cartão por linha: uma linha por cartão (ex.: um por loja).
- Cada campo ganha opções próprias na aba Estilo ("Campo <nome> · …"):
  tipo de exibição, formato, texto para zero/nulo, cores, ícone, meta.
- Faixas: "Nome|mín|máx|cor|ícone; …" (ex.:
  `Ouro|8.4||#B8860B|estrela; Prata|7|8.4|#9CA3AF|; Bronze|5.5|7|#B45309|; Sem nível||5.5|#94A3B8|`).

Outros 32 gráficos da primeira versão foram arquivados em
[`_arquivados/`](_arquivados/) (fora do build e dos testes). O estado antes
da limpeza está na tag Git `antes-da-limpeza`.

## Como trabalhar aqui

```bash
cd biblioteca
npm install          # só na primeira vez (dependências de build/teste)

npm run build        # gera dist/<id>.js, dist/MANIFEST.md e test/gerado/
npm test             # smoke test de todos os gráficos (jsdom + fixtures)
npm run seguranca    # varre src/ e dist/ pela lista proibida e e-mails no repositório
```

Para ver com os próprios olhos: abra `test/harness.html` no navegador
(duplo clique — não precisa de servidor nem de internet).

## Documentação

| Documento | Para quê |
|---|---|
| [`docs/INDEX.md`](docs/INDEX.md) | **Índice**: os 23 gráficos e todos os documentos |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Como o projeto é organizado e por quê |
| [`docs/COMPAT.md`](docs/COMPAT.md) | **O que fazer quando a versão do Looker mudar** |
| [`docs/COMO_ADICIONAR_GRAFICO.md`](docs/COMO_ADICIONAR_GRAFICO.md) | Passo a passo para criar um gráfico novo |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | O que mudou em cada versão |
| [`docs/RELATORIO_CORRECOES.md`](docs/RELATORIO_CORRECOES.md) | Correções v2: o que foi corrigido, testado e o que conferir no Looker |
| [`docs/TESTE_NO_LOOKER.md`](docs/TESTE_NO_LOOKER.md) | Checklist manual para o Looker real |
| [`docs/GUIA_FORMULAS.md`](docs/GUIA_FORMULAS.md) | Fórmulas da tabela_completa |
| [`docs/GUIA_HTML_LOOKML.md`](docs/GUIA_HTML_LOOKML.md) | `html:` do LookML no cartão e na tabela |
| [`docs/GUIA_HTML_E_IMAGENS.md`](docs/GUIA_HTML_E_IMAGENS.md) | Imagens e tooltip rico (v3.9) |
| [`docs/GUIA_LARGURAS_TABELA.md`](docs/GUIA_LARGURAS_TABELA.md) | Larguras de coluna da tabela_completa |
| [`docs/GUIA_VENN_ESTILOS.md`](docs/GUIA_VENN_ESTILOS.md) | Estilos visuais do diagrama_venn (v3.9) |
| [`docs/SEGURANCA_REPOSITORIO.md`](docs/SEGURANCA_REPOSITORIO.md) | E-mail nos commits e passos no GitHub |
| [`docs/opcoes/ABAS.md`](docs/opcoes/ABAS.md) | Abas do painel antes/depois e destino de cada opção |
| [`TAREFAS.md`](TAREFAS.md) | Lista de gráficos: pendente / em andamento / pronto |
| [`LOG.md`](LOG.md) | Decisões tomadas e o que ainda precisa de conferência |

## Princípios

1. **A API do Looker fica isolada** em dois arquivos (`looker-adapter.js` e
   `data-model.js`). Mudança de versão se corrige ali, não nos gráficos.
2. **Nada de dependência em tempo de execução.** O d3 entra só como
   ferramenta de build e é embutido no arquivo final.
3. **Segurança por padrão**: sem `fetch`, `eval`, `localStorage`,
   `window.open`, `innerHTML` com dado, nem URL externa no código.
   Exceção controlada: imagens `https` vindas dos DADOS ou de um modelo
   digitado pelo usuário, só com a opção "Imagens externas" ligada
   (`docs/GUIA_HTML_E_IMAGENS.md`); HTML do LookML sempre sanitizado.
   Conferido por script (`npm run seguranca`, que também barra e-mails).
4. **Muita opção de customização** — cores, rotação, eixos, rótulos,
   legenda, animação, tema — porque é isso que se espera na prática.
5. **Mensagem de erro é instrução**: quando o formato dos dados não serve, a
   visualização explica em português como montar o Explore.
6. **Acessibilidade mínima**: contraste razoável, animação desligável e
   respeito a `prefers-reduced-motion`.
