# Guia do HTML do LookML no Cartão Multi-Valores e na Tabela Completa

Como fazer o `html:` de um campo do LookML aparecer no `cartao_multivalor`
(desde a **v3.5**) e na `tabela_completa` (desde a **v3.6**; em todos os
layouts desde a **v3.7**) como nas
visualizações nativas do Looker. Tudo aqui foi conferido no código
(`src/core/html-seguro.js`, `src/core/diagnostico-html.js`,
`src/charts/cartao_multivalor/index.js`, `src/charts/tabela_completa/html.js`).
Testes: `test/html_nativo_looker.test.mjs`, `test/cartao_html_v36.test.mjs`,
`test/tabela_html_v36.test.mjs`, `test/garantias_html_v36.test.mjs`,
`test/tabela_v37.test.mjs` e `test/garantias_v37.test.mjs`.

Os dois gráficos usam o MESMO sanitizador (seções 3 a 5) e o MESMO formato
de diagnóstico (seção 6). O cartão está na seção 1; a tabela, na seção 7.

## 1. Cartão: ligar no painel

| Opção (aba) | O que faz | Padrão |
|---|---|---|
| **Cartão · HTML do LookML** (Estilo) | usa o `html:` em TODOS os campos | desligada |
| **Campo X · Usar HTML do LookML** (Estilo) | usa o `html:` só no campo X | desligada |
| **Cartão · Alinhar HTML** (Estilo) | Esquerda / Centro / Direita, só para valores em HTML (v3.6) | Esquerda |
| **Tooltip com HTML** (Mais) | o tooltip do campo em HTML mostra o HTML sanitizado (v3.6) | desligada |
| **Imagens externas** (Mais) | libera imagens de fundo `url(https://…)` e `data:image`; desde a v3.9, também as imagens `https` de "Campo X · Imagem ao lado do valor" | desligada |
| **Diagnóstico do HTML** (Mais) | mostra no cartão o que aconteceu com o HTML de cada campo | desligada |

Com "HTML do LookML" desligado, o cartão fica exatamente igual à v3.5 (que
já era igual à v3.4).

**v3.9:** o cartão ganhou imagem por campo ("Campo X · Imagem ao lado do
valor") e o tooltip rico ("Tooltip com HTML completo" e "Tooltip · Campo
do tooltip (HTML)"). O que está nesta página não mudou; quando o tooltip
rico é aplicado, o "Tooltip com HTML" (v3.6) não age (sem duplicar). Ver
[`GUIA_HTML_E_IMAGENS.md`](GUIA_HTML_E_IMAGENS.md).

**Como o valor em HTML aparece no cartão (v3.6):**

- **Sublinhado:** o cartão não sublinha o valor em HTML, nem quando o campo
  tem `links` de drill. Quem decide o sublinhado é o `<a>` do próprio HTML.
  O clique no valor continua abrindo o drill (cursor de mãozinha).
- **Alinhamento:** à esquerda, como no Looker nativo, mesmo que o item do
  cartão esteja centralizado. "Alinhar HTML" muda isso. Valores sem HTML
  seguem o alinhamento do campo, como antes.
- **Tooltip:** nunca mostra o texto cru do campo (por exemplo,
  `12|8|7.8|…`). Com "Tooltip com HTML" desligada, mostra só o rótulo do
  campo. Ligada, mostra o rótulo e o HTML sanitizado; se o HTML ficar vazio
  depois da limpeza, só o rótulo. Os links relativos não ficam clicáveis no
  tooltip. Campo sem HTML: tooltip igual ao de antes (rótulo e valor).

## 2. Escrever o `html:` no LookML

```lookml
measure: status_atual {
  type: string
  sql: ${TABLE}.status ;;
  html:
    {% if value == "Ativo" %}
      <span style="background:#e6f4ea;color:#137333;border-radius:8px;padding:2px 8px">{{ rendered_value }}</span>
    {% else %}
      <font color="#b3261e">{{ rendered_value }}</font>
    {% endif %} ;;
}

measure: total_vendas {
  type: sum
  sql: ${TABLE}.valor ;;
  value_format_name: decimal_0
  html: <div style="display:flex;gap:8px;justify-content:center">
          <b>{{ rendered_value }}</b>
          <small style="opacity:.6">no período</small>
        </div> ;;
}

dimension: produto {
  sql: ${TABLE}.produto ;;
  html: {{ linked_value }} ;;
}
```

**O campo precisa estar na consulta.** O Looker só manda o HTML renderizado
dos campos que estão no Explore/tile. Se o `html:` usa outro campo
(`{{ outro_campo._value }}`), esse outro campo também precisa estar na
consulta, ou em `required_fields:` do campo que tem o `html:`.

O Looker renderiza o Liquid e entrega o resultado na célula (`html`). O
cartão usa esse HTML direto. Só quando a célula não tem `html` e o
`rendered` já vem com HTML é que ele pergunta ao Looker
(`LookerCharts.Utils.htmlForCell`), e usa a resposta só se ela tiver HTML.

O cartão de mais de uma linha ("Um cartão por linha"), o layout "Destaque
grande + lista" e as medidas de texto (`type: string`) usam o HTML do mesmo
jeito. Consultas com pivô não são aceitas pelo cartão (a tabela aceita: ver
seção 7).

## 3. O que é aceito

**Tags:** `span, div, p, b, strong, i, em, u, small, br, sup, sub, img, a,
table, thead, tbody, tfoot, tr, td, th, caption, ul, ol, li, h1–h6, hr,
center, font, s, strike, del, ins, mark, code, pre, blockquote, abbr, wbr`.

**Atributos:**

| Onde | Atributos |
|---|---|
| qualquer tag aceita | `style`, `title`, `class`, `align` (left/right/center/justify), `valign` (top/middle/bottom/baseline), `width` e `height` (só número ou %, ex.: `120`, `50%`) |
| `td`, `th` | `colspan`, `rowspan` (número) |
| `font` | `color` (#hex, nome ou rgb()), `size` (1 a 7, ou +1/-1), `face` (nomes de fonte) |
| `img` | `src`, `alt` |
| `a` | `href` |

**CSS no `style`:** quase tudo (cores, fundo, borda, `border-radius`,
`padding`, `margin`, `display:flex`, `gap`, `font-size`, `text-align`…).

**Bloco `<style>`:** não é inserido como bloco, mas regras com seletor
simples viram estilo inline nos elementos:

```html
<style>.alerta { color:#b3261e; font-weight:700 } b { color:#1a73e8 }</style>
<span class="alerta">Atenção</span> <b>{{ rendered_value }}</b>
```

Seletor simples = tag (`b`), classe (`.alerta`) ou os dois (`span.alerta`).
Se um elemento tiver `style` próprio, o dele vale por último.

## 4. O que é removido

| Removido | Detalhe |
|---|---|
| `script, iframe, object, embed, style, link, form, input, button, select, textarea, svg, math, template, noscript, meta, base, frame, frameset, applet` | somem **com** o conteúdo |
| outras tags (ex.: `section`, `article`, `label`) | somem, o **texto** de dentro fica |
| atributos `on…` (`onclick`, `onerror`…) | sempre |
| `javascript:`, `vbscript:`, `data:` em links | sempre |
| CSS `position:fixed`, `position:absolute`, `z-index`, `expression(`, `behavior`, `-moz-binding`, `image-set(`, `\` | a declaração inteira |
| CSS `url(…)` | ver seção 5 |
| seletores complexos no `<style>` (`div > span`, `a:hover`, `#id`, `[attr]`) e `@media`/`@font-face` | ignorados (aparecem no diagnóstico) |

Se depois da limpeza não sobrar nada visível (texto ou imagem), o cartão
mostra o valor normal, como sem HTML.

## 5. Imagens e links

**`<img src>`**: `https://…` (e `http://…`) aparece sempre, como na v3.4,
com `referrerpolicy="no-referrer"` e `loading="lazy"`. `data:image/png`,
`jpeg`, `gif` e `webp` só com **Imagens externas** ligada. Caminho relativo
(`/imagem.png`) é removido.

**Fundo com imagem** (`background` / `background-image`): só com
**Imagens externas** ligada, e só `url(https://…)` ou `data:image/…`
(png, jpeg, gif, webp). Sem a opção, a declaração é removida e o resto do
`style` fica. `url(…)` em qualquer outra propriedade é sempre removido.

O Looker também tem política de imagens: um administrador pode bloquear
domínios externos, e a imagem precisa ser pública (sem login). Se a
imagem não aparece nem no tile nativo, o problema não é o cartão.

**Links:**

- `https://…`: abrem em nova aba (`target="_blank"`,
  `rel="noopener noreferrer"`).
- relativos do Looker (`/dashboards/12`, `/explore/…`, o que
  `{{ linked_value }}` gera): abrem pelo menu do Looker, como num tile
  nativo. Se o Looker não oferecer o menu (`openDrillMenu`), o link vira só
  texto.
- `//host…`, `javascript:` e `data:` nunca viram link.

## 6. "Diagnóstico do HTML"

Ligue **Diagnóstico do HTML** (aba Mais; no cartão é `diagnosticoDoHtmlMV`,
na tabela `diagnosticoDoHtmlTab`). O gráfico mostra no topo um quadro
pequeno com rolagem e um botão **copiar**. Para cada campo (cartão) ou
coluna visível (tabela, até 20) da primeira linha aparecem:

- se o HTML está ligado para o campo;
- se a célula trouxe `html` (e o tamanho);
- a origem usada (`celula.html`, `ponte (htmlForCell)` ou nenhuma);
- tags encontradas e tags descartadas;
- atributos descartados (ex.: `span[onclick]`) e propriedades CSS
  descartadas (ex.: `z-index`);
- seletores de `<style>` ignorados;
- os 200 primeiros caracteres do HTML, com dígitos trocados por `#` e
  e-mails por `[e-mail]`;
- o resultado: `inseriu`, ou `false` com o motivo.

Como ler:

| O diagnóstico diz | Causa provável | O que fazer |
|---|---|---|
| `celula.html presente: não` | o campo não tem `html:`, ou o campo/dependência não está na consulta | conferir o LookML; incluir o campo ou usar `required_fields` |
| `HTML ligado para o campo: não` | opção desligada | ligar "HTML do LookML" (todos) ou a do campo |
| tag ou CSS importante em "descartadas" | fora da lista (seção 3) | trocar por uma equivalente aceita (ex.: `class` + `<style>` simples) |
| `false: sem conteúdo visível` | sobrou só o que é removido | revisar o HTML |

Com o **Modo debug** também ligado, o mesmo texto vai para o console do
navegador. Desligue o diagnóstico depois: ele é só para conferir.

## 7. Tabela Completa (v3.6, v3.7)

### Ligar

| Opção (aba) | O que faz | Padrão |
|---|---|---|
| **HTML do LookML (todas)** (Estilo) | usa o `html:` em TODAS as colunas | desligada |
| **Coluna X · HTML do LookML** (Estilo) | usa o `html:` só na coluna X (`col_<id>_usarHtml`) | desligada |
| **Altura da linha (HTML)** (Estilo) | altura das linhas quando há HTML; 0 = automática | 0 |
| **HTML maior que a linha** (Estilo) | Cortar / Rolar dentro da célula | Cortar |
| **Alinhar HTML** (Estilo) | Esquerda / Centro / Direita, só nas células em HTML | Esquerda |
| **Diagnóstico do HTML** (Mais) | quadro no topo da tabela (seção 6) | desligada |

A coluna mostra HTML se a opção global OU a dela estiver ligada E a célula
trouxer `html`. A coluna só conta como "com HTML" se alguma célula dela
trouxer `html`. Sem nenhuma coluna assim, a tabela é exatamente a da v3.5,
inclusive a altura das linhas.

Vale em **todos os layouts** desde a v3.7 (antes, só nos de tabela):

| Layout | Como o HTML ocupa o espaço |
|---|---|
| Tabela, Planilha, Relatório financeiro, Ranking | linha de altura fixa (abaixo), com "HTML maior que a linha" |
| Transposta | a grade inteira usa a mesma altura fixa, com "HTML maior que a linha" |
| Cartões, Lista de app, Mestre e detalhe, Seções | sem corte forçado: o campo com HTML ganha a altura medida (ou a da opção) e o item cresce para caber |

Nos layouts de item, todos os itens continuam com a MESMA altura (a lista
desenha só o que está na tela). "Alinhar HTML" vale em todos.

### O que muda na célula

- Mostra o HTML reconstruído pelo mesmo sanitizador do cartão. Se nada
  visível sobrar depois da limpeza, ou se algo falhar, a célula mostra o
  texto de sempre.
- Busca, ordenação, filtros por coluna, seleção, cópia (Ctrl+C e menu),
  exportação CSV e soma da seleção continuam usando o **texto puro**
  (`value`/`rendered`), nunca o HTML. Buscar uma palavra que só existe no
  HTML não acha nada, e o realce da busca não entra nas células em HTML.
- As células em HTML não piscam quando o valor muda, e as linhas entram sem
  animação quando há HTML na tabela.
- O `title` da célula (dica do navegador) é o texto já limpo do HTML, sem o
  texto cru.
- Um `<a>` dentro da célula não seleciona a linha nem abre o drill da
  célula. Link relativo do Looker abre pelo menu do Looker; `https://` abre
  em nova aba. Clicar fora do `<a>` abre o drill da célula, como antes.
- **Alinhamento:** à esquerda por padrão, mesmo em coluna de medida (sem a
  fonte de números alinhados das medidas). "Alinhar HTML" muda isso.
  Colunas sem HTML seguem como antes.

### Altura da linha

A tabela desenha só as linhas visíveis (virtualização) e, para isso, todas
as linhas precisam ter a MESMA altura. Por isso:

- com "Altura da linha (HTML)" maior que 0, todas as linhas (e as de
  grupo) ficam com essa altura;
- com 0 (automática), a altura é medida UMA vez a cada atualização: o HTML
  das 4 primeiras linhas é desenhado fora da tela e vale o maior, com teto
  de 240 px. Se o navegador não conseguir medir (por exemplo, tile oculto),
  vale 110 px;
- o conteúdo que não cabe é cortado ("Cortar") ou ganha rolagem própria
  ("Rolar dentro da célula");
- as células em HTML ficam alinhadas ao topo; as outras continuam
  centralizadas na vertical;
- cabeçalho, linha de totais e colunas congeladas não mudam de altura.

Dica: para cards de altura conhecida (por exemplo, ~110 px), defina a
altura fixa. É mais rápido (nada é medido) e não depende das primeiras
linhas.

### Pivô

Cada célula pivotada é lida na própria coluna do pivô
(`linha[campo][chave do pivô]`): com `html`, mostra o HTML; sem, texto. A
opção da coluna usa o id com a chave do pivô (ex.:
`col_med_campo_A_usarHtml`). A coluna de **total de linha** não tem célula do
Looker e fica sempre em texto.

### Desempenho

- Só as linhas visíveis, mais cerca de 120 px de margem, são sanitizadas.
- Cada célula sanitizada fica num cache por (coluna, linha, hash do HTML),
  com no máximo 1.500 células, refeito a cada atualização de dados. Rolar
  de volta só copia do cache.

Medido no Chrome com 5.000 linhas × 8 colunas de cards
(`node test/desempenho_tabela_html.mjs`, só o JS do `updateAsync`):

- desligado: cerca de 11 ms;
- ligado: de 18 a 23 ms (de 1,4× a 2,0×, variando entre execuções);
- cada salto grande de rolagem: cerca de 50 ms de JS (55 cards novos).

O critério de 1,5× não é atingido de forma estável (ver LOG/TAREFAS). O
custo vem de reconstruir cerca de 56 cards visíveis (aproximadamente 0,1 ms
cada).

### Limitações

- **Altura da linha:** é uma só para a tabela inteira. Um card muito mais
  alto que os das primeiras linhas é cortado (ou rola, com "Rolar dentro da
  célula").
- **Layouts de item:** a altura do campo com HTML é uma só (medida nas
  primeiras linhas). Um card bem mais alto que esses é cortado no item.
- **Texto puro:** a busca, a ordenação e o CSV não veem o texto que só
  existe no HTML.

## 8. Outras opções da Tabela Completa (v3.7)

Larguras de coluna, arrastar com o mouse, "Se não couber" e o layout Super
compacto (v3.8): ver `docs/GUIA_LARGURAS_TABELA.md`.

### Campos ocultos pelo Looker

| Opção (aba) | O que faz | Padrão |
|---|---|---|
| **Respeitar ocultos do Looker** (Dados) | campo oculto no painel de dados (ícone de ocultar) não vira coluna | ligada |

- Ligada: um campo listado em `hidden_fields` não aparece como coluna (nem
  em nenhuma coluna de pivô) e fica fora da busca, ordenação, totais,
  cópia e CSV. Uma fórmula (Fórmula 1 a 8) que cita o campo continua lendo
  o valor; a coluna calculada não some.
- Pivô oculto (`hidden_pivots`): some só aquela coluna pivotada.
- A opção da própria coluna ("Mostrar esta coluna") continua valendo: o
  oculto do Looker só esconde, nunca reexibe.
- Desligada: nenhum oculto do Looker é aplicado e todas as colunas
  aparecem.

**Confira no Looker real.** No simulador, a tabela já escondia
`config.hidden_fields` antes da v3.7, e mesmo assim a coluna aparecia no
Looker. Então o Looker entrega os ocultos de outro jeito, ainda não
confirmado. A tabela aceita, na defensiva, as chaves `hidden_fields` (lista,
texto JSON ou "a, b"), `query_fields_hidden` e `hidden_pivots` (objeto por
chave do pivô, lista de chaves ou texto JSON). Se a coluna oculta continuar
aparecendo:

1. Ligue **Modo debug** (aba Mais) e abra o console do navegador (F12).
2. Procure a linha `[tabela_completa] debug — ocultos do Looker`. Ela lista
   toda chave com "hidden" que chegou do Looker (só nomes de campo e chaves
   de pivô).
3. Mande essa saída para ajustar a leitura.

### Contagem de linhas e aviso de totais

| Opção (aba) | O que faz | Padrão |
|---|---|---|
| **Mostrar contagem de linhas** (Estilo) | "N linha(s)", "N resultado(s) para …", "· N selecionada(s)" | ligada |
| **Mostrar aviso de totais** (Dados) | aviso "O Looker não enviou os totais…" | ligada |

Desligadas, o texto some em todos os layouts e o espaço é liberado. Se a
barra ficar vazia (sem busca, sem "Exportar CSV" e, nos layouts
alternativos, sem "Ordenar por"), ela sai e a tabela cresce. A linha de
totais continua; só o aviso some.
