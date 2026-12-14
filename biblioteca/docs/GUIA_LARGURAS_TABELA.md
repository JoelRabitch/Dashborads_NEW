# Guia de larguras da Tabela Completa (v3.8)

Como controlar a largura das colunas da `tabela_completa` no painel Edit do
Looker: largura fixa, mínima e máxima, largura exata, arrastar com o mouse,
o que fazer com o texto que não cabe e o layout **Super compacto**.

Tudo o que está aqui é opcional. Com as opções no padrão, a tabela fica
exatamente como na v3.7.

## 1. Onde ficam as opções

| Opção no painel | Aba | Vale para |
|---|---|---|
| Coluna X · Largura (px) | Estilo | a coluna X |
| Coluna X · Largura máxima | Estilo | a coluna X |
| Coluna X · Largura mínima | Estilo | a coluna X |
| Coluna X · Se não couber | Estilo | a coluna X |
| Largura máx. das colunas de texto (px) | Estilo | dimensões e campos de texto sem máximo próprio |
| Usar largura exata das colunas | Estilo | a tabela |
| Linhas máx. ao quebrar | Estilo | colunas com "Se não couber" = Quebrar linha |
| Layout → Super compacto | Estilo | a tabela |
| Largura mínima da coluna | Estilo | só no Super compacto |
| Super compacto sem cabeçalho | Estilo | só no Super compacto |
| Clique · Redimensionar colunas | Mais | arrastar a borda do cabeçalho |
| Limpar larguras arrastadas | Mais | descarta o que foi arrastado |

As opções por coluna só existem para as 20 primeiras colunas (limite do
painel). Com o **Modo debug** ligado, o console mostra quais colunas ficaram
sem opção.

## 2. Largura fixa de uma coluna

"Coluna X · Largura (px)": 0 usa a largura padrão. Com um valor, a coluna
fica com **essa largura**, mesmo que o texto seja maior: o texto longo
termina em reticências e o texto inteiro aparece ao passar o mouse.

- Se a soma das colunas for **menor** que o gráfico, a sobra vai para as
  colunas **sem** largura própria. As que você configurou ficam exatas.
- Se **todas** as colunas tiverem largura própria e sobrar espaço, a tabela
  estica até a borda do gráfico, como sempre fez. Para não esticar, ligue
  **Usar largura exata das colunas**.
- Se a soma for **maior** que o gráfico, aparece a rolagem horizontal.

> Mudança da v3.8: antes a tabela usava o layout automático do navegador e a
> largura da opção quase não fazia diferença (a coluna não ficava menor que o
> texto e a sobra era repartida entre todas). Isso foi corrigido. Assim que
> uma coluna tem largura configurada (ou arrastada), o conteúdo longo deixa
> de alargar as outras colunas.

## 3. Largura exata

"Usar largura exata das colunas" (desligada por padrão):

- **desligada**: a tabela ocupa pelo menos a largura do gráfico (estica);
- **ligada**: a tabela tem exatamente a soma das larguras, alinhada à
  esquerda. Se for menor que o gráfico, sobra espaço vazio à direita. Se for
  maior, rola na horizontal.

## 4. Largura máxima e mínima

- "Coluna X · Largura máxima" (0 = sem limite): a coluna nunca passa disso,
  nem com a largura fixa, nem arrastando.
- "Coluna X · Largura mínima" (0 = padrão): a coluna nunca fica menor.
- "Largura máx. das colunas de texto (px)": vale para todas as dimensões e
  campos de texto que não têm máximo próprio. O máximo da coluna vence o
  global.
- Mínimo maior que o máximo na mesma coluna: a coluna fica **no máximo**, e
  o Modo debug avisa.

**Números nunca são cortados com reticências.** Numa coluna de número com
máximo ou mínimo, a coluna cresce até caber o número inteiro (sem passar do
máximo). Se nem no máximo couber, só as células que não cabem mostram o
número abreviado (1.2K, 3.4M, 5.6B). O texto completo continua no balão ao
passar o mouse, na busca, na cópia e no CSV.

Células com **HTML do LookML** são cortadas na largura da coluna.

## 5. Arrastar a borda com o mouse

Com "Clique · Redimensionar colunas" ligada (padrão), passe o mouse na borda
direita do cabeçalho: aparece uma faixa azul. Arraste para alargar ou
estreitar.

- A coluna muda enquanto você arrasta. Soltar **não** ordena a coluna.
- **Duplo clique** na faixa: a coluna volta à largura da opção (ou à padrão).
- O arraste respeita a mínima e a máxima da coluna (e nunca fica abaixo de 50 px
  se a coluna não tiver mínimo).
- Funciona nos layouts Tabela, Planilha, Relatório financeiro, Ranking e
  Super compacto, também com colunas congeladas e com pivô.
- O arraste vale só nesta sessão do dashboard (não é salvo no Looker).
- Se você mudar a "Largura (px)" da coluna no painel depois de arrastá-la, a
  opção nova vence.
- "Limpar larguras arrastadas" ligada descarta todos os arrastes.

## 6. Texto que não cabe

A opção global "Texto que não cabe" (Truncar com reticências | Quebrar
linha) continua valendo. Cada coluna pode escolher a sua em "Coluna X · Se
não couber":

| Escolha | O que acontece |
|---|---|
| Herdar da tabela (padrão) | usa a opção global |
| Truncar com reticências | uma linha, "…" no fim |
| Quebrar linha | até N linhas ("Linhas máx. ao quebrar", 1 a 6, padrão 2); o que passar termina em "…" |
| Só o início do texto | uma linha, cortada sem reticências |

Com alguma coluna em **Quebrar linha**, TODAS as linhas da tabela ficam com
`altura da linha × N` (a altura precisa ser igual em todas para a rolagem
continuar rápida com milhares de linhas). A linha de totais fica com a
altura normal. Sem nenhuma coluna em Quebrar linha, a altura é a de sempre.
Com HTML do LookML, a "Altura da linha (HTML)" vence.

O texto inteiro sempre aparece ao passar o mouse e é o que a busca, a
ordenação, a cópia e o CSV usam.

## 7. Layout Super compacto

"Layout" → **Super compacto**: as colunas se ajustam à largura do gráfico,
sem rolagem horizontal. A conta é refeita a cada atualização e quando o tile
muda de tamanho.

1. Cada coluna tem um mínimo: a "Largura mínima" dela ou a global
   **Largura mínima da coluna** (padrão 48 px). Em número, o mínimo é pelo
   menos o necessário para o formato abreviado.
2. A largura preferida vem do conteúdo (o maior texto entre o cabeçalho e
   uma amostra das linhas), limitada à máxima. "Coluna X · Largura (px)" vale
   como preferida (pode encolher até o mínimo). Uma coluna arrastada fica
   exata.
3. Se sobrar espaço, ele é repartido entre as colunas. As que chegam ao
   máximo passam o resto para as que não têm máximo. Se todas tiverem máximo,
   a tabela fica mais estreita, à esquerda.
4. Se faltar espaço, as colunas encolhem até o mínimo, primeiro as de texto,
   depois as de número.
5. Se nem no mínimo couber, aparece a rolagem horizontal (último recurso, o
   Modo debug avisa). Nenhuma coluna some.

Visual denso (linha de 20 px, cabeçalho de 24 px, fonte menor, sem bordas
verticais): só quando "Altura da linha", "Altura do cabeçalho", "Densidade"
e o tamanho da fonte estão no padrão. Se você mudou algum, vale o seu.

"Super compacto sem cabeçalho" esconde a linha de cabeçalho.

## 8. Modo debug

Com **Modo debug** ligado (aba Mais), o console do navegador mostra
`[tabela_completa] debug — larguras`: uma linha por coluna com a largura
configurada, a efetiva e a origem (opção, arraste, padrão, máximo, mínimo),
mais os avisos (chaves de opção que colidiam, colunas sem opção pelo limite
de 20, mínimo maior que o máximo, Super compacto que não coube).

## 9. Para quem mantém o código

- `src/charts/tabela_completa/larguras.js`: `larguraEfetiva` (a função
  única de largura de uma coluna), `prepararArrastes`, `limitesDaColuna`,
  `planejarLarguras` (modos `auto`, `fixo`, `exato` e `super`).
- `render.js`: `<col>`, largura da tabela, `left` das congeladas, alça de
  arraste (`ligarAlca`, `criarControleDoArraste`), "Se não couber"
  (`aplicarExcesso`, `aplicarQuebraNaAltura`).
- `colunas.js`: `mapaDeChaves`. Quando duas colunas caíam na mesma chave
  `col_<id>_…` (corte em 40 caracteres, comum com pivô), a primeira mantém a
  chave antiga e as seguintes ganham um sufixo estável.
- Testes: `test/tabela_larguras_v38.test.mjs` (jsdom),
  `test/tabela_larguras_navegador_v38.test.mjs` (Chrome/Edge headless; é
  pulado sem navegador) e `test/garantias_v38.test.mjs`.
