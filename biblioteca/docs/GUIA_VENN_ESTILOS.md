# Guia dos estilos do Diagrama de Venn (v3.9)

O `diagrama_venn` ganhou estilos visuais prontos e controles finos. Tudo
vale só no layout **Moderno** (o padrão). O **Clássico** não mudou.
Código: `src/charts/diagrama_venn/estilos.js` e `moderno.js`. Testes:
`test/venn_estilos_v39.test.mjs`. Galeria para ver os 7 estilos lado a
lado: abra `test/venn_visual.html` no navegador depois de `npm run build`.

## 1. Sem mexer em nada

"Estilo visual do Venn" = **Atual** e todas as opções novas em
**Automático**: o desenho é o mesmo de antes, idêntico (testado contra o
bundle publicado anterior, no Moderno e no Clássico, tema claro e escuro).

## 2. Os estilos

Aba **Estilo**, opção **Estilo visual do Venn**:

| Estilo | Paleta | Preenchimento | Contorno | Efeitos | Números | Nomes | Fundo |
|---|---|---|---|---|---|---|---|
| Atual | a do painel | sólido 0,4 | 1,5 | — | halo | na cor | do tema |
| Suave | Brisa | gradiente 0,3 | 1 | sombra suave, multiplicar | halo | na cor | do tema |
| Vívido | Joias | sólido 0,62 | sem | sombra suave, multiplicar | pílula | etiqueta | do tema |
| Contorno | a do painel | nenhum | 2,5 | — | simples | na cor | do tema |
| Vidro | Brisa | gradiente 0,26 | 1,2 | sombra suave, brilho | pílula | na cor | cartão |
| Escuro | Joias | sólido 0,5 | 1,5 | brilho, tela (clareia) | halo | na cor | escuro |
| Editorial | Editorial | sólido 0,16 | 1,2 | — | simples | maiúsculas | papel claro |

Todos os estilos menos o Contorno têm efeito de entrada (Crescer ou
Surgir).

## 3. Quem vence (precedência)

1. **Opção existente que você mudou vence o estilo.** Um estilo só muda
   "Cor · Opacidade do preenchimento", "Cor · Espessura do contorno" e
   "Cor · Paleta de cores" se elas estiverem no **padrão** (0,4; 1,5;
   Looker). Ex.: opacidade 0,7 salva + estilo Suave → 0,7. Atenção: se
   você escolheu de propósito um valor igual ao padrão, ele conta como
   "não mexido".
2. **Opção nova escolhida vence o estilo.** Cada opção nova tem
   "Automático (do estilo)". Com outro valor, vale o valor escolhido. Ex.:
   Suave + "Sombra do Venn" = Nenhuma → Suave sem sombra.
3. **`Cor · <conjunto>` vence qualquer paleta**, como antes.
4. **"Rótulo · Cor do rótulo" escolhida vence o ajuste de contraste**
   (a cor é sua; confira a leitura).

Uma opção nova escolhida com o estilo **Atual** também liga o modo de
estilos (ex.: só "Paleta do Venn" = Editorial).

## 4. As opções (aba Estilo)

| Opção | Valores | O que faz |
|---|---|---|
| **Estilo visual do Venn** | Atual · Suave · Vívido · Contorno · Vidro · Escuro · Editorial | o conjunto de escolhas da tabela acima |
| **Paleta do Venn** | Automático · Do painel · Brisa · Joias · Editorial | três paletas curadas de 5 cores |
| **Preenchimento do Venn** | Automático · Sólido · Gradiente · Nenhum | gradiente radial (centro mais claro); "Nenhum" = só contorno |
| **Sombra do Venn** | Automático · Nenhuma · Suave · Forte | sombra das formas (filtro SVG) |
| **Brilho nas bordas** | Automático · Não · Sim | halo luminoso em volta das formas (filtro SVG) |
| **Mistura das interseções** | Automático · Nenhuma · Multiplicar · Tela | como as cores se misturam onde as formas se cruzam |
| **Fundo do Venn** | Automático · Do tema · Papel claro · Escuro · Cartão | fundo da área do diagrama (a legenda acompanha) |
| **Estilo dos números** | Automático · Halo · Pílula · Simples | halo na cor do fundo, pílula atrás do bloco, ou texto puro |
| **Estilo dos nomes** | Automático · Na cor do conjunto · Etiqueta · Maiúsculas | nome colorido, etiqueta na cor do conjunto ou caixa-alta |
| **Efeito de entrada** | Automático · Nenhum · Crescer · Surgir | só na 1ª renderização |
| **Áreas pelo total (aprox.)** | ligado/desligado (padrão: desligado) | o raio de cada conjunto segue √(total ÷ maior total), entre 0,6 e 1 |

"Áreas pelo total" é uma **aproximação**: os centros não mudam, então as
áreas das interseções não são proporcionais aos valores. Ela independe do
estilo (vale também com Atual).

## 5. Garantias

- **Contraste ≥ 4,5:1** de todo texto (números, percentuais e nomes) com o
  que está atrás dele: o halo, a pílula, a etiqueta ou a cor da região
  misturada sobre o fundo. Quando a cor do conjunto não dá contraste, ela
  é escurecida (ou clareada, no fundo escuro) só o necessário. Testado nos
  6 estilos, tema claro e escuro, 2, 3 e 5 conjuntos, nomes dentro e fora.
- **Nenhum texto sobre outro nem fora da área**: a folga da pílula e da
  etiqueta entra na caixa de cada texto, e o anti-colisão de sempre a
  considera. Testado com 2 a 5 conjuntos, tile grande e pequeno.
- **Filtros SVG**: se o navegador não conseguir criar o filtro, as formas
  são desenhadas sem sombra/brilho; nada mais muda. Alguns exportadores de
  PDF ignoram filtros: o diagrama sai sem eles.
- **Hover e seleção** funcionam em todos os estilos (destaque, clique fixa,
  Esc solta).
- **Movimento**: sem efeito de entrada com "Animação · Ativar animações"
  desligado ou com "reduzir movimento" no sistema (prefers-reduced-motion).

## 6. Limites

- Só no layout Moderno.
- A mistura (Multiplicar/Tela) usa `mix-blend-mode`. O cálculo de
  contraste considera a mistura, mas é uma aproximação da cor real na tela.
- O tamanho das letras em Maiúsculas é medido no texto já em caixa-alta;
  sem espaçamento extra entre letras (para a medida bater).
