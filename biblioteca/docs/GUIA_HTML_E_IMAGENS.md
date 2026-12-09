# Guia de HTML e imagens (v3.9)

Imagens ao lado do nome/valor e tooltip rico em quatro gráficos:
`bar_race`, `barras_ranking_denso`, `kpi_vivo` e `cartao_multivalor`.
Tudo vem **desligado**: sem mexer no painel, os gráficos ficam iguais à
versão anterior. Conferido no código (`src/core/imagem-do-item.js`,
`src/core/tooltip-rico.js`, `src/core/html-seguro.js`) e nos testes
`test/imagem_do_item_v39`, `test/bar_race_imagem_v39`,
`test/barras_ranking_v39`, `test/kpi_vivo_v39`, `test/cartao_v39` e
`test/tooltip_rico_v39`.

Os exemplos usam nomes genéricos (`vendas.serie`, `img.example.com`).
Troque pelos seus.

## 1. Imagem ao lado do nome (bar_race, barras_ranking_denso, kpi_vivo)

Opções (aba **Estilo**):

| Opção | O que faz | Padrão |
|---|---|---|
| **Imagem ao lado do nome** | Nenhuma / HTML do LookML / Campo com URL / URL por modelo (no kpi_vivo, sem "HTML do LookML") | Nenhuma |
| **Campo com a URL da imagem** | campo (ex.: `vendas.logo_url`) com a URL; modo "Campo" | vazio |
| **Modelo da URL ({iso}, {valor})** | ex.: `https://img.example.com/flags/{iso}.png`; modo "Modelo" | vazio |
| **Tabela de países ({iso})** | traduz nomes de países para o código ISO de 2 letras | ligada |
| **Códigos: Nome=cod; Nome=cod** | seu mapa, com prioridade sobre a tabela: `Série A=aa; Série B=bb` | vazio |
| **Altura da imagem (px, 0 = linha)** | 0 = altura da linha menos 4 px | 0 |
| **Forma da imagem** | Retângulo (4:3) / Arredondada / Círculo | Retângulo |
| **Posição da imagem** | Antes do nome / Dentro da barra / Na ponta (não existe no kpi_vivo) | Antes |
| **Folga da imagem (px)** | espaço entre imagem e texto | 4 |

E na aba **Mais**: **Imagens externas**. Sem ela, só `data:image` (png,
jpeg, gif, webp) é aceita; com ela, também `https://…`. SVG e
`javascript:` nunca entram.

### Os modos

- **HTML do LookML**: usa o `html:` do campo da série. O primeiro `<img>`
  vira a imagem; sem `<img>`, o texto do HTML sanitizado (um emoji, por
  exemplo). Com pivô, o Looker **nem sempre** manda o `html` do campo do
  pivô: se não aparecer nada, use "Campo" ou "Modelo".
- **Campo com URL**: um campo da consulta com a URL (dimensão comum ou,
  com pivô, uma dimensão do pivô).
- **URL por modelo**: `{iso}` = código do país (tabela + seu mapa);
  `{valor}` = valor da série (codificado para URL). Item sem código, com
  `{iso}` no modelo: fica sem imagem. Só `https`.

### Bandeiras no bar_race

Sem pivô (tempo + país como dimensões):

```
dimension: pais { sql: ${TABLE}.pais ;; }
```

"Imagem ao lado do nome" = **URL por modelo**, "Modelo da URL" =
`https://img.example.com/flags/{iso}.png`, "Imagens externas" ligada. A
tabela tem 41 países com nome em inglês (mais "Brasil"), sem diferenciar
maiúsculas nem acentos: `Japan` → `jp`, `United Kingdom` → `gb`. Para
outros nomes: `Códigos: Série A=aa; Série B=bb`.

Com pivô em `pais`: a mesma configuração funciona (o nome vem da coluna
do pivô). Para usar a URL de um campo, ponha esse campo **também no
pivô** (ex.: `pais` e `pais_bandeira_url`) e informe-o em "Campo com a
URL da imagem". Com o **Modo debug** ligado, o console mostra
`[bar_race] estrutura do pivô e da série` (só chaves e tipos) e
`[bar_race] imagens` (quantas séries ficaram sem imagem).

Uma imagem que falha some e não é pedida de novo na mesma página. Listas
virtualizadas (ranking denso) só carregam as linhas visíveis.

### kpi_vivo

- **HTML do LookML (KPI)** (Estilo): com UMA linha no período atual, o
  número vira o `html:` da medida, sanitizado e estático (sem contagem).
  Variação, meta e sparkline continuam pelos números. Mais de uma linha
  (valor somado): texto normal.
- A imagem fica antes do **título**. Modo "Campo": a 1ª linha da consulta.
  Modo "Modelo": `{valor}` = o título.

## 2. Imagem por campo (cartao_multivalor)

Para cada campo (aba **Estilo**, `Campo X · …`):

| Opção | O que faz | Padrão |
|---|---|---|
| **Imagem ao lado do valor** | Nenhuma / URL do próprio valor / URL por modelo | Nenhuma |
| **Modelo da URL** | como acima, `{iso}` e `{valor}` = o valor do campo | vazio |

"URL do próprio valor": o campo traz a URL, e a imagem fica **no lugar**
do texto da URL (se ela falhar, o texto volta). "URL por modelo": a
imagem fica ao lado do valor. Vale a opção **Imagens externas** do cartão
(a mesma da v3.5). O HTML do LookML do cartão (v3.5/v3.6) não mudou: veja
`docs/GUIA_HTML_LOOKML.md`.

## 3. Domínio da imagem e o Looker

A visualização roda dentro do Looker. Uma imagem `https` de outro
domínio só aparece se o Looker **permitir** esse domínio (política de
segurança de conteúdo da instância). Se a imagem não aparece e o console
do navegador mostra um bloqueio de política de conteúdo, peça ao
administrador do Looker para liberar o domínio das imagens. A biblioteca
não faz nenhum pedido por conta própria: sem "Imagens externas" ligada,
nenhuma URL `https` vira imagem. As imagens saem com
`referrerpolicy="no-referrer"`.

## 4. Tooltip rico (bar_race, barras_ranking_denso, cartao_multivalor)

Aba **Mais** (a opção "Tooltip · Mostrar tooltip" precisa estar ligada;
no bar_race ela vem desligada):

| Opção | O que faz | Padrão |
|---|---|---|
| **Tooltip com HTML completo** | "Tooltip · Modelo" passa a ser HTML (sanitizado) | desligada |
| **Tooltip · Campo do tooltip (HTML)** | o tooltip mostra o `html:` deste campo (na linha do item) | vazio |

Modelo de exemplo:

```html
<div style="font-weight:600">{{ vendas.serie }}</div>
<div><small>Valor: {{ vendas.total._rendered_value }}</small></div>
<div title="{{ categoria }}">{{ valor }}</div>
```

Variáveis: as do tooltip (`{{categoria}}`, `{{valor}}`, `{{serie}}`,
`{{percentual}}` e os rótulos das linhas) e os campos da linha do item:
`{{ view.campo }}`, `{{ view.campo._value }}`,
`{{ view.campo._rendered_value }}`, `{{ campo }}` (nome sem a view, rótulo
curto ou rótulo).

**Regra de ouro**: o modelo é sanitizado PRIMEIRO; as variáveis entram
DEPOIS, só como texto (nos nós de texto e no `title`). Um dado com
`<img src=x onerror=…>` ou `<script>` aparece como texto, nunca como HTML.

Para o HTML do LookML no tooltip, use "Campo do tooltip (HTML)" com um
campo que tenha `html:`:

```
dimension: serie_com_destaque {
  sql: ${serie} ;;
  html: <span style="color:#0a7">{{ rendered_value }}</span> ;;
}
```

No cartão, "Tooltip com HTML" (v3.6) continua igual. Ele só age quando o
tooltip rico não foi aplicado.

## 5. Tags e atributos aceitos

Tags: `span div b strong i em u small br p sup sub img a table thead
tbody tfoot tr td th caption ul ol li h1–h6 hr center font s strike del
ins mark code pre blockquote abbr wbr`.

Atributos: `style title class align valign width height`; `img`: `src
alt`; `a`: `href`; `font`: `color size face`; `td/th`: `colspan rowspan`.

Removidos sempre: `script iframe object embed style link form input svg
math template …`, atributos `on…`, `javascript:` e CSS perigoso
(`position: fixed/absolute`, `z-index`, `expression(…)`, `@import`).

## 6. Limites por gráfico

| Gráfico | Imagem | Onde | HTML do LookML | Tooltip rico |
|---|---|---|---|---|
| bar_race | HTML, campo, modelo | antes / dentro / ponta da barra | só na imagem | sim |
| barras_ranking_denso | HTML, campo, modelo | antes / dentro / ponta da barra | só na imagem | sim |
| kpi_vivo | campo, modelo | antes do título | no valor (1 linha) | não |
| cartao_multivalor | valor, modelo (por campo) | ao lado do valor | no valor (v3.5) | sim |
| outros 19 | não | — | não | não |

## 7. O que NÃO dá para fazer

- **HTML em rótulos e eixos SVG** (nomes de eixo, rótulos de dados em
  SVG): SVG não renderiza HTML; o texto é sempre texto.
- **Liquid no modelo do tooltip**: o Looker processa o Liquid do `html:`
  no servidor, antes de os dados chegarem à visualização. O modelo do
  tooltip é só `{{ variável }}`, sem `if`, `for` nem filtros.
- Imagem SVG ou de `http` sem "s" no modo modelo; imagem sem "Imagens
  externas" (exceto `data:image`).
- Bandeiras por nome em outras línguas sem o mapa de códigos.
