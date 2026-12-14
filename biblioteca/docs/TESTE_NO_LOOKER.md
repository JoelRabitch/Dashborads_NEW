# Teste no Looker real — checklist das correções v2

Tudo abaixo passou em teste automatizado (jsdom), mas o simulador não é o
Looker. Este checklist é para conferir no Looker de verdade, depois de
cadastrar as URLs novas de `dist/URLS.md`. Marque o que funcionou e anote o
que não funcionou (gráfico + opção + o que aconteceu).

Dica: ligue **Avançado · Modo debug** e abra o console do navegador (F12).
A visualização escreve "chaves do config": as opções registradas no painel
contra as que chegaram no config. Se uma opção "não tem efeito" e aparece
em `faltandoNoConfig`, o Looker não está mandando o valor.

## Em todos os gráficos (vale para os 22)

- [ ] **Abas:** o painel mostra no máximo 5 abas, nesta ordem: Dados · Visual · Texto · Interação · Avançado. Nenhuma fica cortada à direita.
- [ ] **Rótulos:** na aba Texto, mude "Rótulo · Tamanho do rótulo" para 20 e veja mudar; desligue "Rótulo · Mostrar rótulos" e veja sumir; troque "Casas decimais" para 0.
- [ ] **Tooltip único:** passe o mouse rápido por vários itens: só um tooltip na tela, que some ao sair do gráfico e ao rolar.
- [ ] **Valores formatados:** o tooltip mostra os números como o Looker (R$, %, separador), nunca "−6.18841".
- [ ] **Clique:** em item com drill, abre o menu do Looker; em item sem drill, o tooltip fica fixo (Esc ou clique fora solta). Shift+clique sempre fixa. Teste "Interação · Ação do clique = Nenhuma".
- [ ] **Hover:** o item sob o mouse fica destacado e os outros apagados; desligue "Destacar ao passar o mouse".
- [ ] **Aviso amarelo:** quando aparecer, tem um × que fecha; "Texto · Posição dos avisos" = Rodapé move para baixo; = Oculto esconde (e o aviso continua no console).
- [ ] **Animação:** ao carregar, os elementos surgem; mude a duração para 2000 e veja ficar lento; desligue "Ativar animações".
- [ ] **Cores do tema:** em Visual, preencha "Cor das linhas de grade" e "Cor das bordas" SEM trocar o tema: devem mudar.
- [ ] **Dashboards antigos:** um dashboard salvo antes das correções abre sem erro e com as mesmas escolhas.

## Por gráfico

- **tabela_completa**
  - [ ] Há rolagem vertical e horizontal com muitas linhas/colunas.
  - [ ] Ligue "Filtros por coluna", digite "abc" seguido: o cursor não sai do campo.
  - [ ] "Exportar CSV": o arquivo baixa OU abre o painel com o CSV e "Copiar" (anote qual dos dois aconteceu).
  - [ ] O aviso de totais tem ×.
- **diagrama_venn**
  - [ ] Passe o mouse em cada região, inclusive nas interseções: a região acende, as outras apagam, o tooltip mostra a região certa.
  - [ ] Clique numa região: fixa o tooltip (ou abre o drill).
- **matriz_2x2**
  - [ ] Visual · "Forma do ponto" = Quadrado: os pontos viram quadrados. Teste também Triângulo e Wye.
  - [ ] Texto · "Quadrantes · Nome do quadrante" e Visual · "Quadrantes · Cor do quadrante" mudam o desenho.
- **matriz_bcg / quadrant_scatter / risco_retorno**
  - [ ] Rótulos dos pontos mudam com tamanho, negrito, rotação e "O que mostrar".
  - [ ] Visual · "Cor · Inverter ordem das cores" e "Cor · Mostrar contorno" têm efeito.
- **grafico_controle**
  - [ ] Visual · "Cor · Paleta de cores" muda a linha.
  - [ ] O aviso amarelo fecha e vai para o rodapé.
- **upset_plot / treemap_carteira / marimekko**
  - [ ] Paleta, inverter, opacidade e contorno mudam o desenho.
  - [ ] Rótulos mudam com tamanho e "O que mostrar".
- **heatmap_denso**
  - [ ] As células escrevem o valor; tamanho e cor do rótulo funcionam (inclusive em grade grande, que é desenhada em canvas).
- **dumbbell / dot_plot_denso**
  - [ ] "Forma do ponto" muda as pontas; cores e contorno funcionam; guias na cor da grade.
- **drawdown / bump_chart / slope_chart**
  - [ ] Trocar a paleta muda as séries; a opção "Cor — <série>" aparece vazia e, preenchida, vence a paleta.
  - [ ] Rótulos de valor aparecem e somem com "Mostrar rótulos".
- **bar_race**
  - [ ] O aviso amarelo não cobre o botão de avançar.
  - [ ] Cada barra mostra o rank (1, 2, 3…); "Mostrar rank" desliga.
  - [ ] As linhas de grade usam a "Cor das linhas de grade".
- **barras_ranking_denso**
  - [ ] Linhas de grade com a cor escolhida; contorno das barras com a "Cor do contorno".
  - [ ] Passe o mouse rápido por 50 barras: um tooltip só.
- **org_chart**
  - [ ] Textos do cartão seguem tamanho/cor/negrito; os cartões surgem animados.
  - [ ] O botão +/− de recolher continua funcionando e não abre drill.
- **pareto**
  - [ ] Clique numa barra sem drill: o tooltip fica fixo (antes sumia).
  - [ ] Cada barra tem rótulo de valor.
- **arvores_multiplas**
  - [ ] Clique num nó com filhos: colapsa ("+") e expande ("−"), com animação.
  - [ ] Botões "Expandir tudo" e "Colapsar tudo"; "Níveis abertos no início" = 1.
  - [ ] Clique numa folha com drill abre o menu do Looker.
- **kpi_vivo**
  - [ ] "Minigráfico" = Barras / Linha / Área.
  - [ ] "Vários KPIs em grade" com 2+ medidas, e linhas/colunas.
  - [ ] "Barra de progresso até a meta" com um valor de meta.
  - [ ] "Formato do número" = Compacto (1,5M) e Moeda (símbolo escolhido).
  - [ ] Ícone, limites verde/amarelo/vermelho, layouts Compacto e Horizontal, subtítulo.
  - [ ] O título aparece UMA vez só.
  - [ ] Clique no cartão abre o drill.

## Melhorias v3

Cada item abaixo foi testado só em simulação (jsdom). Confira no Looker
real antes de considerar resolvido.

- **5.1 Tooltip preso (todos os gráficos com tooltip)**
  - [ ] Com "Ação do clique" = Drill (o valor salvo nos tiles), clique num ponto SEM link: o tooltip NÃO fica fixo (antes ficava).
  - [ ] Clique num ponto COM link: o tooltip some antes de o menu de drill aparecer; feche o menu (Esc ou clique fora): nada fica na tela.
  - [ ] Com o menu de drill aberto, leve o mouse para fora do gráfico: nenhum tooltip sobra.
  - [ ] Shift+clique (ou "Ação do clique" = Fixar tooltip): o tooltip fixa e mostra um "×"; o "×", Esc e clique fora soltam.
  - [ ] Clique em outra parte do dashboard (fora do iframe): o tooltip fixo some.
- **5.2 tabela_completa — rolagem**
  - [ ] Explore com até 500 linhas e 50 colunas: role com a roda e com a barra (vertical e horizontal). A tabela não fica em branco, não volta ao início e as linhas não "entram" animadas enquanto rola (mesmo com "Animar entrada das linhas" ligado e "Quando animar" = sempre).
  - [ ] Ordene uma coluna e faça uma busca: aí sim as linhas entram animadas.
  - [ ] Com o tile em atualização automática, a posição da rolagem se mantém e só os valores que mudaram piscam em verde/vermelho; rolar depois disso não pisca nada.
- **5.1b Painel de opções (todos os gráficos)**
  - [ ] Abra o editor de um tile: aparecem no máximo 4 abas (Dados, Estilo, Mais, Texto — provavelmente nessa ordem alfabética), todas inteiras na barra.
  - [ ] Percorra as abas: nenhum rótulo termina em "…". Na tabela, as opções por coluna aparecem como "Coluna <nome> · …".
- **5.1c Título, subtítulo e nota (todos os gráficos)**
  - [ ] Sem mexer em nada, o visual é o de antes: título e subtítulo à esquerda no topo, nota pequena e cinza no rodapé.
  - [ ] A nota fica ABAIXO do gráfico (não por cima): no bump_chart a última linha não encosta mais na nota; no bar_race a nota não cobre o botão de avançar.
  - [ ] Aba Texto: "Título · Posição" = Abaixo, "Alinhamento" = Centro, "Tamanho", "Cor", "Fonte", "Peso", "Deslocamento X/Y"; o gráfico se reajusta ao espaço.
  - [ ] "Nota · Posição" = Só no ícone ⓘ: aparece um ⓘ no canto superior direito; passar o mouse mostra o texto.
  - [ ] "Nota · Texto" = Só meu texto, com "Nota · Meu texto" preenchido; e = Nenhum.
  - [ ] Num tile bem pequeno, a nota some em vez de apertar o gráfico.
  - [ ] kpi_vivo: as opções de título (mostrar, cor, tamanho, alinhamento) valem no título dentro do cartão.
- **5.3 tabela_completa — busca "contém"**
  - [ ] Busque um trecho do MEIO e do FIM de um código (ex.: um código "XXXBLACKYY": busque "BLACK" e "YY"). As linhas aparecem. (Em simulação isso já funcionava antes; se no Looker real não funcionar, anote o código exato e se o campo usa `html:` no LookML.)
  - [ ] "black br" (todas as palavras), "\"frase exata\"", "black -br" (exclui); aba Mais → "Busca · Várias palavras" = Qualquer uma.
  - [ ] "Busca · Colunas" com um nome de coluna; "Busca · Procurar no" = Valor bruto.
  - [ ] O trecho aparece realçado em amarelo; a barra mostra "N resultado(s) para …"; o campo não perde o foco nem o cursor enquanto digita.
- **5.4 tabela_completa — colunas calculadas (aba Dados, "Fórmula 1" a "Fórmula 8")**
  - [ ] "Fórmula 1 · Nome" = Comissão; "Fórmula" = `IFS(${qty}<=10, 1*${qty}, ${qty}<=30, 2*${qty}, ${qty}<=50, 3*${qty}, ${qty}<=70, 4*${qty}, 5*${qty})` (troque `qty` pelo nome do seu campo, ex.: `${pedidos.quantidade}`). A coluna aparece com os valores certos.
  - [ ] `IF(CONTAINS(${codigo}, "BLACK"), "Black", "Other")` com Formato = Texto.
  - [ ] Erre a fórmula de propósito: a célula mostra "#ERRO: …" e um aviso amarelo diz qual espaço.
  - [ ] "Uso" = Colorir a linha se verdadeira, com `${qty} > 50`.
  - [ ] Com pivô: "Modo do pivô" = Uma vez por valor do pivô (uma coluna em cada grupo) e = Só nas colunas sem pivô.
  - [ ] Linha de totais: "Recalcular" mostra a fórmula aplicada aos totais; "Vazio" deixa em branco.
- **5.5 tabela_completa — layouts (aba Estilo → "Layout")**
  - [ ] Percorra os 9: Tabela, Cartões, Lista de app, Transposta, Planilha (letras A, B, C… e números de linha), Relatório financeiro (com "Agrupar linhas por": faixas, subtotais em negrito, total com linha dupla), Ranking (barras ao fundo dos números), Mestre e detalhe (clique na lista à esquerda), Seções.
  - [ ] Em cada um, com 500 linhas: busca, "Ordenar por" (ou clique no cabeçalho), seleção e rolagem rápida sem animação nem tela em branco.
  - [ ] Cartões: "Campos do cartão/lista" e "Cartões por linha". Seções: "Seções (Título: col1, col2; …)". Os temas de cor continuam valendo.
- **5.6 bump_chart**
  - [ ] Tile com ~11 séries e ~7 períodos, rótulos de valor ligados (com percentual): cada valor aparece AO LADO do seu círculo, na mesma altura, por cima das linhas (com contorno da cor do fundo).
  - [ ] A última coluna não encosta na borda direita; nenhum valor ou nome fica sobre um círculo.
  - [ ] A linha do rank mais baixo não encosta na nota (a nota está numa faixa própria embaixo).
  - [ ] Com "Suavização da linha" = Catmull-Rom (valor salvo no tile), as curvas não fazem mais "ondas" entre colunas; teste também "Bump (horizontal nas pontas)".
  - [ ] "Posição do valor" = Acima / Abaixo / Só no tooltip. Num tile estreito, a fonte diminui e os números viram 1.2M (o valor completo fica no tooltip).
- **5.7 diagrama_venn — layout Moderno (padrão)**
  - [ ] Com 3 conjuntos de nomes longos "(Yes / No)": o diagrama ocupa a área; os nomes aparecem DENTRO de cada conjunto, sem o "(Yes / No)", uma vez só (sem legenda repetida).
  - [ ] Os números ficam maiores, com contorno da cor do fundo, valor e percentual em linhas separadas (ligue "Mostrar o percentual"); regiões pequenas levam o número para fora, com linha-guia.
  - [ ] Passe o mouse: a região cresce um pouco, ganha contorno forte e as outras clareiam; tooltip com nome, valor e %. Clique fixa; Esc ou clique fora solta; com drill, o menu do Looker abre.
  - [ ] Teste tiles pequenos e grandes, 2 a 5 conjuntos, "Nomes dos conjuntos" = Fora / Só na legenda, "Apelidos", "Tamanho dos textos" = Fixo, e "Layout" = Clássico (o desenho anterior).
- **5.8/5.9 Árvores e organograma — abrir e fechar**
  - [ ] arvores_multiplas e org_chart: ao abrir um nó, os filhos saem do pai deslizando e aparecendo; ao fechar, voltam para ele; irmãos se reposicionam sem pulo. "Animar abrir/fechar" desligado (aba Mais) = sem animação. Rolar não anima nada.
- **5.10 Centralizar**
  - [ ] Ao carregar, o desenho fica centralizado; botão "Centralizar" ao lado de "Expandir tudo"/"Colapsar tudo". Árvore maior que a área: rola nas duas direções e o lado esquerdo não fica cortado. Teste "Centralizar · O que centralizar" = A raiz / O nó selecionado e "Quando" = Só no botão.
- **5.11 Texto longo (árvores, organograma)**
  - [ ] Com rótulos longos (nome + valor + %), "Texto longo · Modo" = Mostrar inteiro (padrão): nada é cortado; a árvore ganha rolagem horizontal; no organograma o cartão cresce. Teste os outros modos; "Cortar com reticências" usa o "Truncar rótulo" salvo (60).
  - [ ] Clique/duplo clique no gráfico não deixa texto selecionado em azul ("Permitir selecionar texto" desligado). "Símbolo da moeda" = $ troca o R$ dos rótulos.
- **5.12 arvores_multiplas — grade**
  - [ ] "Espaço entre colunas/linhas", "Linhas-guia da grade" e "Largura — <árvore>" / "Altura — <árvore>" na aba Estilo. (Arrastar a borda não foi feito.)
- **5.13 org_chart**
  - [ ] Os botões "Expandir tudo", "Colapsar tudo" e "Centralizar" aparecem (antes não apareciam mesmo com a opção ligada).
  - [ ] O contador "+20" fica dentro do círculo; teste "Estilo do contador" = Pílula/Oculto; "Cor do cartão por", sombra, fonte, alinhamento do texto, ligações (cor, espessura, cotovelo/reta/curva).
  - [ ] Sem barras de rolagem quando o organograma cabe na área.
- **5.13b dot_plot_denso (e família)**
  - [ ] Lista com valores em milhões e "Escrever os valores" ligado: o rótulo do MAIOR valor, no fim da escala, aparece inteiro (ex.: "74.05M (21.3%)"), à esquerda do ponto se não couber à direita. Teste "Rótulo na borda" = Reservar folga / Reduzir a fonte.
  - [ ] Os nomes não terminam mais em "…" ("South Ko…"): a coluna de nomes tem a largura do maior nome (até 35% do gráfico). Com "Texto longo · Modo" = Cortar com reticências, volta a valer a "Largura do nome" salva (80).
  - [ ] Com todos os valores positivos, o eixo não começa mais em negativo.
  - [ ] A última linha da lista não passa por baixo da régua do eixo (há uma linha separando).
  - [ ] heatmap_denso: os números da régua de cores à direita aparecem inteiros. barras_ranking_denso com "Posição do rótulo" = Fora e dumbbell: o rótulo do maior valor não é cortado.
- **5.14 cartao_multivalor (novo)**
  - [ ] Cadastre a URL nova (dist/URLS.md). Explore com 1 linha e medidas Visitas/Compras/Trocas: "Topo · Campos" = Visitas, Compras, Trocas mostra 10 e "6 + 3 + 1".
  - [ ] Zero e nulo: "Campo X · Texto para zero" e "Texto para nulo" (não aparece mais "0.0" quando configurado).
  - [ ] Tipos de exibição de um campo (selo, barra, anel, mini gráfico, seta, estrelas, semáforo, ícone, link) e formatos (K/M/B, moeda, %).
  - [ ] Faixas com selo e legenda; "Modo" = Um cartão por linha (grade); layouts dos itens; divisórias.
  - [ ] Passe o mouse (tooltip, destaque), clique num campo com link (drill), duplo clique copia o valor.
  - [ ] Animações (contador, cascata, barras crescendo, destaque quando muda, pulso em alerta) e "Ativar animações" desligado.
- **5.14b–h Pacote temático Café (opcional)**
  - [ ] Aba Estilo → "Tema · Pacote temático" = Café (padrão): paletas "Café · Espresso/Latte/Caramelo/Crema/Mocha", escalas "Café · Torra", formas Xícara/Grão/Copo em "Forma do ponto", ícones do Café no kpi_vivo ("Ícone"), no cartão, na tabela (tipo "Ícone por valor") e nos nós (Ícone por valor · Mapa).
  - [ ] "Pacote temático" = Nenhum: as listas param de mostrar os itens do Café (o painel é registrado de novo só nessa troca); um tile que já usava uma paleta do Café continua com ela.
  - [ ] "Estilo do ícone" = Preenchido. "Meta em xícara" no kpi_vivo (com meta); tipo "Progresso em xícara" no cartão e na tabela.
- **5.15 URLs da v3.1**
  - [ ] Abra uma URL principal de `dist/URLS.md` (com `@v3.1`) no navegador: o arquivo carrega. Se não carregar, use a alternativa (com o hash). Troque o Main de cada visualização e cadastre o `cartao_multivalor`.

## v3.2 — espaçamento dos níveis e ícone nas árvores

- [ ] arvores_multiplas com "Ícone por valor" ligado (pacote Café) e "Níveis abertos no início" = 1: anote onde estão os níveis, expanda UMA linha e confira que os níveis anteriores NÃO se movem, que os ícones dos filhos não caem no texto do pai e que nada fica menor.
- [ ] Expanda mais um nível (e use "Expandir tudo"): a célula ganha rolagem (horizontal e vertical) em vez de espremer; nenhum texto passa por cima de ícone ou círculo.
- [ ] "Árvore · Tamanho do ícone" = 20: os ícones crescem e o nome começa depois do ícone. "Árvore · Ajuste de escala" = Ajustar à área: o desenho reduz para caber, sem a letra ficar menor que "Fonte mínima".
- [ ] "Texto longo" = Quebrar em linhas / Reduzir a fonte / Cortar com reticências numa célula estreita: o texto se ajusta à célula sem sobrepor o ícone.
- [ ] org_chart com ícone por valor: o texto do cartão fica à direita do ícone; expanda um "+" e confira que os níveis já visíveis não se movem.

## v3.3 — árvores se ajustam ao limite da célula

Antes de cadastrar, dá para conferir no navegador: rode `npm run build` e
abra `test/arvores_visual.html` (largura do tile, colunas, fonte e modo;
linha de diagnóstico ligada).

- [ ] arvores_multiplas numa grade de células estreitas (~385 px, "Colunas" = 4, "Texto longo" = Mostrar inteiro, ícone ligado): NENHUM texto cortado na borda da célula. A nota mostra o ajuste ("Ajuste: fonte reduzida para 9 px · 2 linhas por rótulo · ..."). Se o tile tiver "Mostrar a nota" desligado, ligue para conferir.
- [ ] Ligue "Árvore · Diagnóstico do layout": a linha mostra célula, largura necessária, passo, fonte, colunas e escala. Confira que a largura da célula bate com o que se vê.
- [ ] Expanda uma linha (e use "Expandir tudo"/"Colapsar tudo"): os níveis já visíveis NÃO se movem e a fonte não muda ao abrir/fechar.
- [ ] Redimensione o tile (arrastar a borda no modo de edição do dashboard) e vá para tela cheia: o layout se refaz em ~0,1 s, sem piscar em laço; o que estava aberto continua aberto, a seleção continua, o tooltip fixo é solto.
- [ ] Barra de rolagem: com a árvore mais alta que a célula, a barra vertical aparece e NÃO surge barra horizontal (a largura da barra fica reservada).
- [ ] "Árvore · Quando não couber" = Rolar em tamanho real: volta ao visual da v3.2 (rolagem, e "Ajuste de escala" volta a valer).
- [ ] "Árvore · Ajuste: rolagem" ligado: quando nada resolve, a célula rola sem cortar texto; desligado (padrão), o rótulo é quebrado e cortado com "…", e o tooltip do nó mostra o texto completo.
- [ ] Baixe o dashboard em PDF / entrega agendada: as árvores aparecem ajustadas, sem nada cortado na borda (impressão usa sempre o ajuste automático).
- [ ] Fonte real × estimada: se algum rótulo ainda encostar na borda, aumente "Árvore · Folga do texto (%)" (padrão 10) e anote o valor que resolveu.
- [ ] org_chart estreito (esquerda → direita e de cima para baixo): o cartão cresce até o maior nome; se não cabe, fonte, quebra e escala; nenhum texto sai do cartão nem fica cortado na borda da área.
- [ ] dot_plot_denso e os outros gráficos: sem mudança visual.

## v3.8 — tabela_completa: larguras, arraste, "se não couber" e super compacto

Guia: `docs/GUIA_LARGURAS_TABELA.md`. Troque só o Main da `tabela_completa`
pela URL da v3.8.

- [ ] Sem mexer em nada: a tabela de um dashboard existente está igual à de antes.
- [ ] "Coluna X · Largura (px)" = 300 num tile largo: a coluna X fica com 300 px (as outras pegam a sobra). Mude para 80: a coluna fica estreita, com "…" e o texto inteiro ao passar o mouse.
- [ ] Ligue "Usar largura exata das colunas": a tabela para de esticar e sobra espaço à direita.
- [ ] Arraste a borda direita de um cabeçalho: a coluna acompanha o mouse, e soltar NÃO ordena. Duplo clique na borda: volta à largura da opção. Depois de arrastar, mude a "Largura (px)" no painel: vale a do painel.
- [ ] Arraste com colunas congeladas e numa tabela com pivô; repita em Planilha, Relatório financeiro e Ranking.
- [ ] "Largura máx. das colunas de texto (px)" = 150: as dimensões longas ficam com no máximo 150 px. "Coluna X · Largura máxima" numa coluna de número muito estreita: os números que não cabem aparecem como 1.2M, nunca com "…".
- [ ] "Coluna X · Se não couber" = Quebrar linha: todas as linhas ficam mais altas (× "Linhas máx. ao quebrar") e o texto passa a ter até N linhas; role a tabela inteira e confira que nada se sobrepõe. Teste também "Só o início do texto".
- [ ] "Layout" = Super compacto com 3, 8 e 20 colunas: tudo cabe sem rolagem horizontal. Redimensione o tile (modo de edição) e confira que as colunas se refazem. Com "Altura da linha" ≠ 0, vale a sua altura.
- [ ] Ligue "Modo debug" e procure `[tabela_completa] debug — larguras` no console (F12): uma linha por coluna com a largura configurada, a efetiva e a origem. Se algo não bater no Looker real, mande essa saída.

## v3.9 (Fase 1) — bar_race: acumulado, bandeiras e tooltip

Troque só o Main do `bar_race` pela URL da tag da Fase 1 (ver
`dist/URLS.md`). Use a medida MENSAL (não o `running_total`).

- [ ] Sem mexer em nada: a corrida de um dashboard existente está igual à de antes (sem tooltip, sem imagem).
- [ ] Ligue "Acumular ao longo do tempo" (Dados), com pivô por série e também sem pivô (mês + série como dimensões): no último período as séries NÃO ficam empatadas; a nota diz "valores acumulados ao longo do tempo, por série".
- [ ] Ordene a consulta por outra coluna (ou inverta a ordem do mês): o resultado não muda.
- [ ] "Reiniciar o acumulado" = A cada ano: em janeiro as barras recomeçam; a nota diz "(reinicia a cada ano)".
- [ ] No mês corrente, o rótulo do período termina com "(parcial)" (só no último). Desligue "Marcar período em curso": some.
- [ ] Mande de propósito uma medida já acumulada: a nota sugere "os valores já parecem acumulados: desligue esta opção".
- [ ] Ligue "Tooltip · Mostrar tooltip" (Mais): ao passar o mouse aparecem série, período, "Acumulado" e "No período"; ao trocar de período (play ou arrastando) o tooltip some.
- [ ] Bandeiras: "Imagem ao lado do nome" = URL por modelo, "Modelo da URL" com `{iso}` de um serviço de bandeiras liberado pelo administrador, e "Imagens externas" (Mais) ligada. As bandeiras aparecem antes do nome, acompanham a barra e não piscam na animação. Teste "Na ponta da barra" e "Dentro da barra".
- [ ] A política de segurança (CSP) do Looker precisa permitir o domínio das imagens; se não aparecer nada, abra o console (F12) e procure bloqueio de `img-src`.
- [ ] Ligue "Modo debug" e copie a saída `[bar_race] estrutura do pivô e da série`: ela mostra se o pivô traz `metadata.<campo>.html` (necessário para o modo "HTML do campo da série" com pivô).

## v3.9 (Fase 2) — imagens e tooltip rico

Guia: `docs/GUIA_HTML_E_IMAGENS.md`. Troque o Main de `bar_race`,
`barras_ranking_denso`, `kpi_vivo` e `cartao_multivalor` pela URL da tag
da Fase 2 (ver `dist/URLS.md`). Os outros 19 não mudaram.

- [ ] Sem mexer em nada: os quatro gráficos de um dashboard existente estão iguais aos de antes.
- [ ] barras_ranking_denso com muitas linhas: "Imagem ao lado do nome" = Campo com URL (ou URL por modelo) e "Imagens externas" ligada. As imagens aparecem antes do nome; role a lista: só as linhas visíveis carregam (aba Rede do F12). Teste "Dentro da barra" e "Na ponta".
- [ ] Ranking e bar_race: "Imagem ao lado do nome" = HTML do LookML num campo com `html: <img src="…">`. Se nada aparecer com pivô, use "Campo" ou "Modelo" (o Looker nem sempre manda o `html` do pivô).
- [ ] Tooltip rico: "Tooltip · Mostrar tooltip" ligado, "Tooltip com HTML completo" ligado e "Tooltip · Modelo" = `<div style="font-weight:600">{{ view.campo }}</div><small>{{ view.medida._rendered_value }}</small>` (troque pelos seus campos). Passe o mouse no bar_race, no ranking e no cartão.
- [ ] "Tooltip · Campo do tooltip (HTML)" = um campo com `html:`: o tooltip mostra esse HTML (com cores e negrito).
- [ ] Ponha num dado `<b>teste</b>`: no tooltip rico ele aparece como TEXTO (com os sinais < >), nunca em negrito.
- [ ] kpi_vivo: "HTML do LookML (KPI)" ligado com uma medida que tenha `html:` e UMA linha no período atual: o número vira o HTML. Variação e sparkline continuam. Imagem antes do título: "Imagem ao lado do nome" = Campo (1ª linha) ou Modelo (`{valor}` = título).
- [ ] cartao_multivalor: "Campo X · Imagem ao lado do valor" = URL do próprio valor num campo que traz a URL: a imagem fica no lugar do texto. URL por modelo: a imagem fica ao lado do valor. "Tooltip com HTML" (v3.6) continua igual com o tooltip rico desligado.
- [ ] Imagem que não aparece: confira "Imagens externas" e se o administrador liberou o domínio na política de conteúdo do Looker (console F12: bloqueio de `img-src`).

## v3.9 (Fase 3) — estilos do Diagrama de Venn

Guia: `docs/GUIA_VENN_ESTILOS.md`. Troque só o Main do `diagrama_venn`
pela URL da tag da Fase 3 (ver `dist/URLS.md`). Antes, se quiser, abra
`test/venn_visual.html` no navegador para ver os 7 estilos lado a lado.

- [ ] Sem mexer em nada: o Venn de um dashboard existente está igual ao de antes (Moderno e Clássico).
- [ ] "Estilo visual do Venn" (Estilo): passe por Suave, Vívido, Contorno, Vidro, Escuro e Editorial. Em cada um, nenhum número ou nome fica sobre outro, e todos são fáceis de ler.
- [ ] Com o tema do dashboard escuro, repita Suave e Editorial: os textos continuam legíveis.
- [ ] Passe o mouse e clique numa região em cada estilo: a região se destaca, o clique fixa, Esc solta.
- [ ] Mude "Cor · Opacidade do preenchimento" para 0,7 e escolha Suave: vale o 0,7 (o estilo não passa por cima do que você mudou). Escolha uma cor própria para um conjunto: ela continua.
- [ ] "Sombra do Venn" = Nenhuma com o estilo Suave: some só a sombra.
- [ ] Recarregue o dashboard: as formas crescem/surgem uma vez. Com "Animação · Ativar animações" desligado, ou com "reduzir movimento" no sistema, não há efeito.
- [ ] "Áreas pelo total (aprox.)": o conjunto com o maior total fica maior.
- [ ] Baixe o dashboard em PDF: o Venn aparece (com ou sem a sombra, conforme o exportador).

## v3.12 — bar_race: valor e bandeira "na ponta" dentro do tile

Troque só o Main do `bar_race` pela URL da v3.12 (ver `dist/URLS.md`).

- [ ] O mapa em que o valor (ex.: "R$ 76,645,…") e a bandeira "na ponta" passavam da margem direita: na barra líder, o valor inteiro e a bandeira ficam dentro do tile, no play, parado e arrastando a barra de tempo.
- [ ] Um mapa com valores curtos (até uns 8 caracteres): visualmente igual ao de antes.
- [ ] "Escala fixa" ligada e desligada; "Posição do rótulo" fora, dentro e centro; "O que mostrar" com percentual: nada passa da margem; com a escala livre, as barras não tremem durante a corrida.
- [ ] Estreite o tile (uns 280 px): o valor ganha reticências em vez de sair do tile; com "Modo debug", o console mostra `[bar_race] valor cortado com reticências` e `[bar_race] reserva do valor`.
- [ ] "Reserva p/ valor (px, 0 = auto)" (Estilo) em 150: o espaço à direita da barra fica fixo em 150 px; volte para 0.
