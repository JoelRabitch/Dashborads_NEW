# Guia de fórmulas (Tabela completa)

Guia prático das colunas calculadas e da formatação por fórmula. Tudo aqui foi
conferido no código: `src/core/formulas.js` (interpretador) e
`src/charts/tabela_completa/calculadas.js` (espaços do painel). Os exemplos
são verificados por `test/guia_formulas.test.mjs`.

Nos exemplos, a linha de dados é sempre esta:

| Campo | Valor |
|---|---|
| `${vendas}` | 1200 |
| `${meta}` | 1000 |
| `${qty}` | 0 |
| `${codigo}` | "ABCCODEXX" |
| `${descricao}` | "Plano code anual" |
| `${regiao}` | "Sul" |
| `${desconto}` | vazio (NULL) |
| `${jan}`, `${fev}`, `${mar}` | 10, 20, vazio (NULL) |

## 1. Onde criar e o que cada opção faz

No Looker: **Edit > aba Dados > seções "Fórmula 1" a "Fórmula 8"**. São 8
espaços fixos. Um espaço só vale se o campo **Fórmula** estiver preenchido.

| Opção no painel | O que faz |
|---|---|
| **Nome da coluna** | Título da coluna. Vazio: usa "Fórmula N". |
| **Fórmula** | A expressão (regras na seção 2). |
| **Uso** | "Coluna com o resultado" (padrão), "Colorir a linha se verdadeira" ou "Colorir células se verdadeira". |
| **Formato** | "Número" (padrão), "Moeda", "Percentual" ou "Texto". Só para o uso Coluna. |
| **Casas decimais** | Casas do formato (padrão 2; o formatador limita de 0 a 10). |
| **Tipo de célula** | Como desenhar a célula: "Automático (texto ou número)" (padrão), "Texto", "Número", "Barra de dados", "Barra de progresso (%)", "Anel de progresso (%)", "Medidor pequeno", "Badge colorido", "Semáforo" etc. (a mesma lista das colunas normais). |
| **Posição** | "Depois das medidas" (padrão) ou "Antes das medidas". |
| **Modo do pivô** | "Uma vez por valor do pivô" (padrão) ou "Só nas colunas sem pivô" (seção 7). |
| **Linha de totais** | "Recalcular sobre os totais" (padrão) ou "Vazio" (seção 7). |
| **Cor (uso colorir)** | Cor de fundo usada pelos usos de colorir (padrão `#FEF3C7`). |
| **Aplicar na coluna** | Só para "Colorir células": em qual coluna pintar. |

**Os 3 usos**

- **Coluna com o resultado**: cria uma coluna nova com o resultado de cada
  linha. Formato, Casas, Tipo de célula, Posição, Modo do pivô e Linha de
  totais só valem aqui.
- **Colorir a linha se verdadeira**: não cria coluna; pinta o fundo das
  células da linha com a **Cor** quando o resultado é "verdadeiro".
- **Colorir células se verdadeira**: igual, mas só nas células da coluna
  escrita em **Aplicar na coluna**. **Se "Aplicar na coluna" estiver vazio,
  nada é pintado.** O texto é comparado (sem diferenciar maiúsculas nem
  acentos) com o título da coluna, o rótulo original ou o nome do campo no
  Looker (`view.campo`).

Resultados de número aparecem com o Formato escolhido; `TRUE`/`FALSE`
aparecem como "Verdadeiro"/"Falso"; NULL aparece como célula vazia. Com
Formato "Texto" a coluna fica alinhada à esquerda e o valor sai sem
formatação numérica.

## 2. Regras de escrita

- **Campos**: `${nome}`. Aceita o nome do Looker (`${view.vendas}`), o nome
  sem a view (`${vendas}`), o rótulo curto ou o rótulo da coluna. Maiúsculas
  não importam (`${VENDAS}` = `${vendas}`) e espaços nas pontas são
  ignorados. Sem `${}` não funciona: `vendas` dá erro de "nome desconhecido".
- **Campo ambíguo**: se o mesmo nome curto ou rótulo servir para dois campos,
  dá `campo ambíguo: ... (use o nome completo)`. Use `${view.campo}`.
- **Texto**: entre aspas duplas: `"Alto"`. Para pôr aspas dentro do texto,
  dobre: `"diz ""oi"""`. Aspas simples não existem.
- **Números**: ponto decimal (`0.05`, `.5`, `1e3`). **Vírgula separa
  argumentos**, nunca é decimal: `1,5` sozinho dá `"," sobrando no fim`.
- **Constantes**: `TRUE`, `FALSE`, `NULL`.
- **Funções**: em inglês; maiúsculas não importam (`if` = `IF`).
- **Operadores**: `+ - * /`; `%` é **resto da divisão** (não é percentual);
  comparação `= <> < <= > >=` (`!=` também vale como `<>`); lógicos `AND`,
  `OR`, `NOT`. Não existe `&` para juntar texto: use `CONCAT`.
- **Comparação**: número com número; texto com texto (ordem alfabética,
  diferenciando maiúsculas). Texto que parece número é comparado como número
  (`"10" > 9` é TRUE).
- **Precedência** (da mais fraca para a mais forte): `OR`, `AND`, `NOT`,
  comparação, `+ -`, `* / %`, sinal (`-x`), valores/funções. Na dúvida, use
  parênteses. Ex.: `1 + 2 * 3` = 7; `TRUE OR FALSE AND FALSE` = TRUE.
- **Limites**: até 2000 caracteres e 500 elementos (números, campos,
  operadores, funções). A profundidade máxima interna é 40, e **na prática
  isso permite só 4 níveis de função ou parênteses um dentro do outro**:
  `IF(.., IF(.., IF(.., IF(.., 1, 0), 0), 0), 0)` funciona; com um quinto
  nível dá `fórmula aninhada demais`. Para muitas faixas, use `IFS` (não
  aninha).

## 3. Funções

| Função | O que faz e casos limite | Exemplo → resultado |
|---|---|---|
| `IF(cond, sim, não)` | Se `cond` é verdadeira, `sim`; senão `não`. Sem o 3º argumento, devolve NULL. Condição NULL conta como falsa. | `IF(${vendas} > ${meta}, "Alto", "Baixo")` → "Alto" |
| `IFS(c1, v1, c2, v2, ..., padrão)` | Primeira condição verdadeira vence. Número ímpar de argumentos: o último é o padrão. Sem padrão e nada verdadeiro: NULL. | `IFS(${vendas} >= 1000, "Alto", "Baixo")` → "Alto" |
| `CASE(valor, caso1, res1, ..., padrão)` | Compara `valor` com cada caso usando `=` (texto diferencia maiúsculas). Sem padrão e sem acerto: NULL. | `CASE(${regiao}, "Norte", 1, "Sul", 2, 0)` → 2 |
| `COALESCE(a, b, ...)` | Primeiro valor que não é NULL **nem texto vazio**. Todos vazios: NULL. | `COALESCE(${desconto}, 0)` → 0 |
| `ISBLANK(x)` | TRUE se `x` é NULL ou texto vazio. | `ISBLANK(${desconto})` → TRUE |
| `ROUND(x, casas)` | Arredonda; `casas` padrão 0, limitado a -10..10. Meio vai para cima: `ROUND(2.5)` = 3, `ROUND(-2.5)` = -2. NULL → NULL. | `ROUND(${vendas} / 7, 2)` → 171.43 |
| `ABS(x)` | Valor absoluto. NULL → NULL. | `ABS(${meta} - ${vendas})` → 200 |
| `MIN(...)` / `MAX(...)` | Menor/maior número; ignora NULL; todos NULL → NULL. | `MAX(${jan}, ${fev}, ${mar})` → 20 |
| `SUM(...)` | Soma, ignorando NULL; todos NULL → NULL. | `SUM(${jan}, ${fev}, ${mar})` → 30 |
| `AVG(...)` | Média só dos não-NULL. | `AVG(${jan}, ${fev}, ${mar})` → 15 |
| `CONTAINS(texto, trecho)` | TRUE se contém o trecho. **Diferencia maiúsculas.** Texto NULL → FALSE. | `CONTAINS(${descricao}, "code")` → TRUE |
| `LEFT(t, n)` | `n` primeiros caracteres. NULL → NULL. | `LEFT(${codigo}, 3)` → "ABC" |
| `RIGHT(t, n)` | `n` últimos caracteres (`n` = 0 → ""). NULL → NULL. | `RIGHT(${codigo}, 2)` → "XX" |
| `MID(t, início, n)` | `n` caracteres a partir da posição `início` (a 1ª é 1; menor que 1 vira 1). NULL → NULL. | `MID(${codigo}, 4, 4)` → "CODE" |
| `UPPER(t)` / `LOWER(t)` | Maiúsculas / minúsculas. NULL → NULL. | `UPPER(${regiao})` → "SUL" |
| `LEN(t)` | Número de caracteres. NULL → 0. | `LEN(${codigo})` → 9 |
| `CONCAT(...)` | Junta tudo como texto; NULL vira "". TRUE/FALSE viram "TRUE"/"FALSE". | `CONCAT(${regiao}, "-", ${codigo})` → "Sul-ABCCODEXX" |
| `TEXT(x, casas)` | Número como texto com casas fixas (ponto decimal, sem separador de milhar). `casas` pode ser número (`2`) ou modelo (`"0.00"`). NULL → "". Sem `casas`, ou se `x` não for número, devolve o valor como texto. | `TEXT(${vendas} / 7, 2)` → "171.43" |

## 4. Vazios (NULL) e erros

**NULL**

- Conta com NULL dá NULL: `${desconto} * 2` → NULL (célula vazia).
- Comparação com NULL é sempre FALSE, inclusive `NULL = NULL`. Para testar
  vazio, use `ISBLANK(x)`.
- `SUM`, `AVG`, `MIN`, `MAX` ignoram NULL; `${jan} + ${fev} + ${mar}` → NULL,
  mas `SUM(${jan}, ${fev}, ${mar})` → 30.
- Em condição (`IF`, `AND`, colorir), NULL conta como falso.

**Divisão por zero é ERRO**, não vazio: `${vendas} / ${qty}` mostra
`#ERRO: divisão por zero`. O mesmo vale para `%` com zero. Proteja com `IF`
(receita na seção 5).

**Onde o erro aparece**: na célula, como `#ERRO: <motivo>`; o resto da tabela
continua. Se a fórmula de um espaço de uso Coluna não compila, aparece também
um aviso amarelo `Fórmula N ("nome"): <motivo>`.

| Mensagem | Causa | O que fazer |
|---|---|---|
| `campo não encontrado: x` | Nenhum campo com esse nome/rótulo. | Confira o nome; use `${view.campo}`. |
| `campo ambíguo: x (use o nome completo)` | O nome curto/rótulo serve para mais de um campo. | Use `${view.campo}`. |
| `campo sem "}" de fechamento` | Faltou `}` em `${...`. | Feche o campo. |
| `campo vazio: ${}` | `${}` sem nome. | Escreva o nome do campo. |
| `texto sem aspas de fechamento` | Faltou a `"` final. | Feche as aspas. |
| `caractere inesperado "x"` | Símbolo que não existe (`#`, `&`, `'`, `[` ...). | Remova; texto vai entre aspas duplas. |
| `nome desconhecido "X" (campos vão entre ${...})` | Palavra solta, sem `${}` nem `(`. | Ponha o campo em `${X}` ou o texto entre aspas. |
| `função desconhecida "X"` | Função fora da lista da seção 3. | Use uma função da lista. |
| `X espera N argumento(s)` | Número errado de argumentos. | Veja a sintaxe na seção 3. |
| `falta ")"` / `falta ")" em X` | Parêntese não fechado. | Feche o parêntese. |
| `fórmula incompleta` | Acabou no meio (ex.: `1 +`). | Complete a expressão. |
| `"x" fora do lugar` | Símbolo onde se esperava um valor (ex.: `, 1`). | Corrija a ordem. |
| `"x" sobrando no fim` | Sobrou algo depois da expressão (ex.: `1 2`, `1,5`). | Use operador entre valores e ponto decimal. |
| `<op>: "x" não é número` | Conta (ou ROUND, ABS, SUM...) com texto que não é número. | Converta a lógica; para juntar texto use `CONCAT`. |
| `divisão por zero` | Divisor (ou `%`) igual a 0. | `IF(${b} = 0, NULL, ${a} / ${b})`. |
| `fórmula aninhada demais` | Mais de 4 níveis de funções/parênteses. | Use `IFS` em vez de `IF` dentro de `IF`. |
| `fórmula grande demais` | Mais de 500 elementos. | Simplifique ou divida em dois espaços. |
| `fórmula com mais de 2000 caracteres` | Texto longo demais. | Encurte. |
| `erro ao calcular` | Falha inesperada. | Simplifique a fórmula e teste por partes. |

## 5. Receitas

Resultados com a linha de exemplo do início.

| Para quê | Fórmula | Resultado |
|---|---|---|
| Faixas | `IFS(${vendas} >= 1000, "Alto", ${vendas} >= 500, "Médio", "Baixo")` | "Alto" |
| Comissão escalonada (5 faixas; a taxa da faixa vale sobre o valor todo) | `IFS(${vendas} >= 5000, ${vendas} * 0.05, ${vendas} >= 2000, ${vendas} * 0.04, ${vendas} >= 1000, ${vendas} * 0.03, ${vendas} >= 500, ${vendas} * 0.02, ${vendas} * 0.01)` | 36 |
| IF simples | `IF(${vendas} > ${meta}, "Alto", "Baixo")` | "Alto" |
| CASE com padrão | `CASE(${regiao}, "Norte", 1, "Sul", 2, 0)` | 2 |
| Trocar vazio por 0 | `COALESCE(${desconto}, 0)` | 0 |
| Arredondar | `ROUND(${vendas} / 7, 2)` | 171.43 |
| Percentual sem dividir por zero | `IF(${meta} = 0, NULL, ${vendas} / ${meta})` | 1.2 (Formato "Percentual", 1 casa: "120.0%") |
| Idem, quando o divisor é 0 | `IF(${qty} = 0, NULL, ${vendas} / ${qty})` | NULL (célula vazia) |
| Prefixo do código | `LEFT(${codigo}, 3)` | "ABC" |
| Miolo do código | `MID(${codigo}, 4, 4)` | "CODE" |
| Sufixo do código | `RIGHT(${codigo}, 2)` | "XX" |
| Contém, ignorando maiúsculas | `CONTAINS(UPPER(${descricao}), "CODE")` | TRUE (sem UPPER, `CONTAINS(${descricao}, "CODE")` dá FALSE) |
| Soma de várias colunas | `SUM(${jan}, ${fev}, ${mar})` | 30 |
| Média de várias colunas | `AVG(${jan}, ${fev}, ${mar})` | 15 |
| Texto com número | `CONCAT(${codigo}, " - ", TEXT(${vendas} / 7, 2))` | "ABCCODEXX - 171.43" |

Na comissão, o 1200 cai na faixa "≥ 1000", então 1200 × 0.03 = 36. Use
`ROUND(..., 2)` em volta se precisar de casas fixas no valor.

## 6. Colorir com fórmula

A fórmula deve dar TRUE quando for para pintar. Pinta quando o resultado
**não** é FALSE, 0, texto vazio, NULL nem erro (então um texto como "Baixo"
também pinta: prefira comparações).

- **Linha abaixo da meta** — Uso "Colorir a linha se verdadeira", Fórmula
  `${vendas} < ${meta}`, Cor à escolha.
- **Só a célula de vendas** — Uso "Colorir células se verdadeira", Fórmula
  `${vendas} >= ${meta}`, Aplicar na coluna `Vendas` (o título da coluna).
- **Código com um trecho** — `CONTAINS(UPPER(${codigo}), "CODE")`.

Fórmula com erro de escrita num espaço de colorir simplesmente não pinta
nada. Com pivô, cada célula é avaliada com os valores do valor de pivô da
própria coluna; nas colunas sem pivô (as dimensões) as medidas vêm do total
da linha, quando o Looker manda, senão ficam NULL. O "Modo do pivô" não se
aplica aos usos de colorir.

## 7. Pivô e totais

**Modo do pivô** (só uso Coluna, só quando a exploração tem pivô):

- **Uma vez por valor do pivô** (padrão): a coluna se repete dentro de cada
  valor do pivô. As medidas são lidas **naquele valor do pivô**; as
  dimensões, na linha.
- **Só nas colunas sem pivô**: uma coluna só, junto das dimensões. As
  medidas vêm do **total da linha** (quando o Looker manda os totais de
  linha); senão ficam NULL.

Sem pivô, os dois modos dão o mesmo: uma coluna.

**Linha de totais** (rodapé da coluna calculada):

- **Recalcular sobre os totais** (padrão): roda a mesma fórmula usando o
  total de cada campo usado: o total do Looker; se o Looker não mandou, o
  mesmo total que a tabela calcula nas linhas visíveis. Ex.:
  `${vendas} / ${meta}` no rodapé = total de vendas ÷ total de meta (não é a
  soma das linhas). Se a fórmula usa uma **dimensão** (que não tem total), o
  rodapé fica vazio. Erro aparece como `#ERRO: ...`.
- **Vazio**: rodapé sempre em branco.

## 8. O que as fórmulas não fazem

A fórmula só enxerga os campos **da própria linha** (e, no pivô, da própria
coluna de pivô). Ela não lê outras linhas, então não faz acumulado, ranking,
diferença para a linha anterior, percentual do total da coluna, média
móvel etc. Para isso, use o **cálculo de tabela do Looker** (table
calculation).

## 9. Formato "Percentual"

**O valor É multiplicado por 100** na exibição (formato `%` do d3). A
fórmula deve devolver a fração, não o percentual pronto:

- `${vendas} / ${meta}` = 1.2 → com "Percentual" e 1 casa: **"120.0%"**.
- 0.256 com 1 casa → "25.6%".
- Se a fórmula já fizer `* 100` (resultado 120), aparece "12,000.0%".

Os formatos usam separador de milhar `,` e decimal `.`; "Moeda" usa o
símbolo `$` (1200 com 2 casas → "$1,200.00"). `TEXT()` dentro da fórmula
**não** multiplica por 100.
