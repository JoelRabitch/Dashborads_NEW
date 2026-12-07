# Guia do HTML do LookML no Cartão Multi-Valores

Como fazer o `html:` de um campo do LookML aparecer no `cartao_multivalor`
como nas visualizações nativas do Looker. Vale a partir da **v3.5**. Tudo
aqui foi conferido no código (`src/core/html-seguro.js`,
`src/charts/cartao_multivalor/index.js`). O comportamento é coberto por
`test/html_nativo_looker.test.mjs`.

## 1. Ligar no painel

| Opção (aba) | O que faz | Padrão |
|---|---|---|
| **Cartão · HTML do LookML** (Estilo) | usa o `html:` em TODOS os campos | desligada |
| **Campo X · Usar HTML do LookML** (Estilo) | usa o `html:` só no campo X | desligada |
| **Imagens externas** (Mais) | libera imagens de fundo `url(https://…)` e `data:image` | desligada |
| **Diagnóstico do HTML** (Mais) | mostra no cartão o que aconteceu com o HTML de cada campo | desligada |

Com tudo desligado, o cartão fica exatamente igual à v3.4.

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
jeito. Consultas com pivô não são aceitas pelo cartão.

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

Ligue **Diagnóstico do HTML** (aba Mais). O cartão mostra no topo um quadro
pequeno com rolagem e um botão **copiar**. Para cada campo da primeira
linha aparecem:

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
