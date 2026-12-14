/**
 * bar_race — "Bar Chart Race".
 *
 * Barras ordenadas que se reordenam ao longo do tempo.
 *
 * **Uma ressalva sobre o próprio gráfico, antes do código.** O bar race é
 * um gráfico de entretenimento que as pessoas usam para analisar. A
 * animação prende a atenção e esconde um fato simples: só o quadro PARADO
 * tem informação comparável; o caminho até ele passa rápido demais para
 * ser retido, e ninguém consegue dizer depois o que aconteceu no meio.
 *
 * Isso não é motivo para não construí-lo — é motivo para construí-lo de um
 * jeito que permita analisar: a barra de tempo é tão proeminente quanto o
 * play, dá para arrastar para qualquer período, e a nota diz que a
 * comparação só vale com o gráfico parado.
 *
 * E a animação respeita `prefers-reduced-motion`: quem pediu menos
 * movimento recebe o gráfico PARADO no último período, com o controle
 * manual funcionando. Acessibilidade aqui não é um extra — animação
 * involuntária é um gatilho real para parte dos usuários.
 *
 * Correções v2 (módulos 6.1, 6.2 e seção 7):
 *   - o valor ao lado da barra é um RÓTULO de dado e passa pela função
 *     única de rótulos (`core/rotulos.js`): "Mostrar rótulos", tamanho,
 *     cor, negrito, rotação, posição (fora/dentro/centro), conteúdo,
 *     formato, casas e truncar têm efeito. Antes era escrito sempre, com
 *     estilo fixo;
 *   - aba Cores: paleta via `corDoItem` ("Inverter ordem das cores"; a
 *     cor própria `cor_<série>` continua valendo), opacidade e contorno;
 *   - linhas de grade verticais (opção nova `mostrarGrade`) na "Cor das
 *     linhas de grade" do tema — antes não havia grade, então a opção não
 *     tinha onde aparecer;
 *   - número do rank (1, 2, 3…) à esquerda de cada barra, pela ordem do
 *     quadro corrente (opções novas `mostrarRank` e `tamanhoDoRank`).
 *
 * Campos: 1 dimensão de tempo (o eixo) + séries de um pivô, de uma
 * segunda dimensão ou de várias medidas.
 *
 * v3.9 — "Acumular ao longo do tempo" (aba Dados, desligado por padrão):
 * use a medida MENSAL (ou do período). O gráfico acumula POR SÉRIE, em
 * ordem cronológica, sem depender da ordem das linhas nem do pivô
 * (`core/acumular-series.js`). NÃO use o `running_total` do Looker aqui:
 * sem pivô ele soma atravessando as séries e, com pivô, entre as colunas
 * do pivô (ver docs/COMPAT.md). Opções: reiniciar a cada ano/trimestre,
 * marcar o período em curso ("(parcial)") e o valor do período no tooltip.
 * Com o acúmulo, o limite de séries e o "Outros" valem sobre os
 * acumulados; escala fixa, percentuais, posições e rank também.
 *
 * v3.9 — tooltip padrão (módulo compartilhado `core/tooltip.js`): série,
 * período e valor (com o acúmulo: "Acumulado" e "No período"). "Mostrar
 * tooltip" vem DESLIGADO neste gráfico (opção nova). Some a cada troca de
 * período e a cada atualização.
 *
 * Depois da v3.11 — reserva do valor pela largura real (correção): antes a
 * largura útil da barra reservava 64 px FIXOS para o rótulo do valor, e um
 * valor mais largo (ex.: "R$ 76,645,123,456.78") mais a bandeira "na ponta"
 * passava da margem direita do tile. Agora, com o valor "fora", a reserva é
 * a largura do maior rótulo (medida com cache, uma vez por desenho) + 8 px,
 * em múltiplos de 8 e nunca menor que os 64 de antes; com a escala fixa, o
 * maior de todos os períodos; sem ela, o do quadro, suavizado. "Reserva p/
 * valor" (0 = automático) fixa o valor. Tile estreito demais: o rótulo é
 * cortado com reticências (e o corte vai para o modo debug).
 */

import { defineViz } from '../../core/define-viz.js';
import { criarEl, definirTexto, injetarEstilo } from '../../core/dom.js';
import { textoLegivelSobre } from '../../core/theme.js';
import { truncar } from '../../core/format.js';
import { corDoItem, lerContorno, aplicarContorno, aplicarPreenchimento } from '../../core/cores.js';
import { lerRotulos, textoDoRotulo, estilizarRotulo, lerNumero } from '../../core/rotulos.js';
import { extrairMatriz, tratarNulos, opcaoDeOrigemDasSeries } from '../../core/series.js';
import { formatarData, formatadorDeValueFormat } from '../../core/format.js';
import { prepararAcumulado } from '../../core/acumular-series.js';
import { criarMedidor, medicaoDoNavegador } from '../../core/medida-texto.js';
import {
  opcoesDeImagem,
  lerOpcoesDeImagem,
  resolverImagem,
  criarCacheDeImagens,
  dimensoesDaImagem,
  acharCelula,
  descreverEstrutura,
} from '../../core/imagem-do-item.js';
import { opcoesDoTooltipRico, mostrarTooltipRico } from '../../core/tooltip-rico.js';
import {
  CSS_ANIMACAO,
  opcoesDeAnimacao,
  criarControleDeTempo,
  pararAnimacao,
  notaDeMenosMovimento,
} from '../_animacao/index.js';
import {
  montarOpcoes,
  comDefaults,
  blocoDeCores,
  blocoDeRotulos,
  blocoDeTema,
  blocoAvancado,
  blocoDeTooltip,
  listaDeValores,
} from '../../core/options-kit.js';

const CSS = `
.bc-raiz{position:relative;width:100%;height:100%;display:flex;flex-direction:column;}
.bc-pista{flex:1 1 auto;position:relative;overflow:hidden;}
.bc-barra{position:absolute;left:0;display:flex;align-items:center;gap:6px;}
.bc-nome{flex:0 0 auto;text-align:right;overflow:hidden;white-space:nowrap;}
.bc-retangulo{flex:0 0 auto;border-radius:2px;height:100%;}
.bc-valor{flex:0 0 auto;white-space:nowrap;font-variant-numeric:tabular-nums;}
.bc-rank{flex:0 0 auto;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;}
.bc-grade{position:absolute;top:0;bottom:0;width:1px;pointer-events:none;}
.bc-nota{flex:0 0 auto;padding:2px 8px 4px;font-size:10px;opacity:.75;}
`;

/** Acima disso as barras ficam com menos de 10 px e nada é seguível. */
const MAXIMO_DE_BARRAS = 25;

/** v3.9 (1A): acúmulo por série. Tudo desligado = igual à v3.8. */
const OPCOES_DO_ACUMULO = {
  acumularAoLongoDoTempo: {
    type: 'boolean',
    label: 'Acumular ao longo do tempo',
    section: 'Dados',
    default: false,
  },
  reiniciarAcumulado: {
    type: 'string',
    label: 'Reiniciar o acumulado',
    section: 'Dados',
    display: 'select',
    default: 'nunca',
    values: listaDeValores([
      { rotulo: 'Nunca (padrão)', valor: 'nunca' },
      { rotulo: 'A cada ano', valor: 'ano' },
      { rotulo: 'A cada trimestre', valor: 'trimestre' },
    ]),
  },
  marcarPeriodoEmCurso: {
    type: 'boolean',
    label: 'Marcar período em curso',
    section: 'Dados',
    default: true,
  },
  valorDoPeriodoNoTooltip: {
    type: 'boolean',
    label: 'Valor do período no tooltip',
    section: 'Dados',
    default: true,
  },
};

/**
 * v3.9 (1C): o bloco de tooltip do kit, sem o que não tem efeito aqui (a
 * corrida não tem drill nem células do Looker no tooltip).
 */
function opcoesDoTooltip() {
  const bloco = blocoDeTooltip();
  delete bloco.acaoDoClique;
  delete bloco.permitirHtmlDoLooker;
  return bloco;
}

export default defineViz({
  id: 'bar_race',
  label: 'Bar Chart Race',
  opcoes: comDefaults(
    montarOpcoes(
      blocoDeCores({ comEscalaPorValor: false }),
      blocoDeRotulos(),
      blocoDeTema(),
      blocoAvancado(),
      opcaoDeOrigemDasSeries(),
      opcoesDeAnimacao({ secao: 'Corrida' }),
      {
        barrasVisiveis: {
          type: 'number',
          label: 'Quantas barras mostrar',
          section: 'Corrida',
          display: 'range',
          min: 3,
          max: MAXIMO_DE_BARRAS,
          step: 1,
          default: 10,
        },
        escalaFixa: {
          type: 'boolean',
          label: 'Escala fixa (o maior valor de TODOS os períodos)',
          section: 'Corrida',
          default: false,
        },
        alturaDaBarra: {
          type: 'number',
          label: 'Altura de cada barra (px, 0 = divide o espaço)',
          section: 'Formato',
          display: 'number',
          default: 0,
        },
        larguraDoNome: {
          type: 'number',
          label: 'Largura da coluna de nomes (px)',
          section: 'Formato',
          display: 'range',
          min: 60,
          max: 320,
          step: 10,
          default: 140,
        },
        // Novos (correções v2, seção 7): o número do rank em cada barra.
        mostrarRank: {
          type: 'boolean',
          label: 'Mostrar o número do rank (1, 2, 3…)',
          section: 'Corrida',
          default: true,
        },
        tamanhoDoRank: {
          type: 'number',
          label: 'Tamanho do número do rank (px, 0 = acompanha a barra)',
          section: 'Corrida',
          display: 'range',
          min: 0,
          max: 40,
          step: 1,
          default: 0,
        },
        // Novo (correções v2): guias verticais na cor da grade do tema.
        mostrarGrade: {
          type: 'boolean',
          label: 'Linhas de grade verticais',
          section: 'Formato',
          default: true,
        },
        // Depois da v3.11: espaço à direita da barra para o valor. 0 =
        // automático (a largura do maior rótulo); mapas antigos não têm a
        // opção e ficam no automático (a reserva fixa de 64 era o defeito).
        reservaParaOValor: {
          type: 'number',
          label: 'Reserva p/ valor (px, 0 = auto)',
          section: 'Formato',
          display: 'number',
          min: 0,
          max: 400,
          default: 0,
        },
      },
      OPCOES_DO_ACUMULO,
      opcoesDoTooltip(),
      opcoesDeImagem(),
      opcoesDoTooltipRico()
    ),
    // v3.9: tooltip novo neste gráfico, desligado (config antiga = igual).
    { limiteDeSeries: 60, mostrarTooltip: false }
  ),
  exigencia: { dimensoesMin: 1, medidasMin: 1, aceitaPivo: true, exigeLinhas: true },
  // O bar_race anima os quadros sozinho: a animação genérica (2.7) não entra.
  animacaoPropria: true,

  render(ctx) {
    const { modelo, config, tema, raiz } = ctx;

    // v3.9 (1A): com o acúmulo, o limite de séries vem DEPOIS (sobre os
    // acumulados); por isso a matriz sai sem limite e o módulo aplica.
    const acumular = config.acumularAoLongoDoTempo === true;
    let matriz = extrairMatriz(modelo, acumular ? Object.assign({}, config, { limiteDeSeries: 0 }) : config);
    let acumulado = null;
    if (acumular) {
      try {
        acumulado = prepararAcumulado(matriz, config, { hoje: new Date() });
        matriz = Object.assign({}, matriz, {
          categorias: acumulado.categorias,
          series: acumulado.series,
          avisos: matriz.avisos.concat(acumulado.avisos),
        });
        if (config.modoDebug === true && typeof console !== 'undefined' && console.log) {
          console.log('[bar_race] acumulado', {
            ordenavel: acumulado.ordenavel,
            reiniciar: acumulado.reiniciar,
            jaAcumulados: acumulado.jaAcumulados,
            parcial: acumulado.parcial,
            notas: acumulado.notas,
          });
        }
      } catch (_) {
        // Falhou: comportamento anterior (sem acúmulo).
        acumulado = null;
        matriz = extrairMatriz(modelo, config);
      }
    }
    for (const aviso of matriz.avisos) ctx.avisar(aviso);

    if (matriz.categorias.length < 2 || matriz.series.length < 2) {
      ctx.mostrarVazio(
        'Uma corrida de barras precisa de vários períodos no eixo e de várias séries ' +
          '(de um pivô, de uma segunda dimensão ou de várias medidas).'
      );
      return;
    }

    const series = tratarNulos(matriz.series, 'manter');
    const periodos = matriz.categorias;
    const visiveis = Math.max(3, Math.min(MAXIMO_DE_BARRAS, Number(config.barrasVisiveis) || 10));

    if (series.length > visiveis) {
      ctx.avisar(
        `A consulta tem ${series.length} séries e a corrida mostra ${visiveis} por vez: ` +
          'as demais entram e saem conforme sobem no ranking.'
      );
    }

    const quadros = periodos.map((_, i) => quadroDoPeriodo({ series, periodo: i }));
    const maiorDeTodos = Math.max(
      ...quadros.flatMap((q) => q.map((item) => item.valor)),
      0
    );

    // ---------- Cena ----------
    ctx.limparRaiz();
    injetarEstilo(raiz, CSS_ANIMACAO + CSS, 'bc');
    const caixa = criarEl('div', { classe: 'bc-raiz', pai: raiz });

    // Rótulos: lidos a cada desenho (o config chega normalizado).
    const rot = lerRotulos(config, tema);
    const valueFormat = matriz.medida && matriz.medida.valueFormat;
    const ehData = !!(matriz.campoDaCategoria && matriz.campoDaCategoria.ehData);
    const rotuloDoPeriodo = (categoria) =>
      ehData ? formatarData(categoria.valorBruto, config.formatoDeData || 'auto') : categoria.rotulo;
    // v3.9: "(parcial)" só no último período, só se ele for o corrente.
    const rotuloDoTempo = (i) =>
      rotuloDoPeriodo(periodos[i]) + (acumulado && acumulado.parcial && i === periodos.length - 1 ? ' (parcial)' : '');

    const pista = criarEl('div', { classe: 'bc-pista', pai: caixa });
    const nota = ctx.nota; // 5.1c: texto automático da nota
    nota.style.color = tema.textoSuave;

    // Aba Cores: a cor própria da série (chave antiga, sem sanitizar, e a
    // do corDoItem) ou a paleta na ordem escolhida ("Inverter").
    const cores = new Map();
    series.forEach((s, i) => {
      cores.set(s.chave, config[`cor_${s.chave}`] || corDoItem(config, i, s.chave));
    });
    const contorno = lerContorno(config, tema, { corPadrao: tema.fundo });

    const larguraDoNome = Math.max(40, Number(config.larguraDoNome) || 140);
    const mostrarRank = config.mostrarRank !== false;
    const tamanhoDoRank = Math.max(0, lerNumero(config.tamanhoDoRank, 0));
    // A coluna do rank cabe "25" no tamanho escolhido (ou no da barra).
    const larguraDoRank = mostrarRank ? Math.max(18, Math.ceil((tamanhoDoRank || tema.tamanhoBase) * 1.4)) : 0;
    // Onde a barra começa: rank + espaço + nome + espaço (o gap do flex é 6).
    const inicioDaBarra = (mostrarRank ? larguraDoRank + 6 : 0) + larguraDoNome + 6;
    const barras = new Map();

    // v3.9 (1B): imagem ao lado do nome. Desligada: nada muda no layout.
    const imagem = prepararImagens({ ctx, modelo, matriz, config });
    if (config.modoDebug === true) escreverEstruturaNoDebug(modelo, matriz);

    // Reserva à direita da barra para o valor: medida aqui, uma vez por
    // desenho (ver o topo do arquivo); cada quadro só consulta.
    const posicaoDoValor = rot.mostrar ? (rot.posicao === 'dentro' || rot.posicao === 'centro' ? rot.posicao : 'fora') : null;
    const medirValor = posicaoDoValor === 'fora' ? medidorDoValor(ctx, tema) : null;
    const reservaDoValor = prepararReservaDoValor({
      quadros,
      escalaFixa: config.escalaFixa === true,
      posicao: posicaoDoValor,
      fixa: config.reservaParaOValor,
      medir: medirValor,
      tamanho: rot.tamanho,
      negrito: rot.negrito,
      texto: (item, total) => textoDoRotulo(rot, { valor: item.valor, nome: item.rotulo, total, valueFormat }),
    });
    const debug = config.modoDebug === true && typeof console !== 'undefined' && !!console.log;
    if (debug) {
      console.log('[bar_race] reserva do valor', {
        modo: reservaDoValor.modo,
        posicao: posicaoDoValor,
        escalaFixa: config.escalaFixa === true,
        maiorRotulo: Math.round(reservaDoValor.maiorLargura),
        reserva: reservaDoValor.alvo(periodos.length - 1),
        medicoes: medirValor ? medirValor.estatisticas.medicoes : 0,
      });
    }
    let avisouCorte = false;

    // Linhas de grade: criadas uma vez por desenho completo; cada quadro só
    // as reposiciona (a largura útil pode mudar com a pista).
    const fracoesDaGrade = [0.25, 0.5, 0.75, 1];
    const guias =
      config.mostrarGrade === false
        ? []
        : fracoesDaGrade.map(() => {
            const g = criarEl('div', { classe: 'bc-grade', pai: pista });
            g.setAttribute('data-grade', '1');
            g.style.background = tema.grade;
            return g;
          });

    // v3.9 (1C): tooltip padrão; solto a cada troca de período.
    const tooltip = config.mostrarTooltip === true ? ctx.tooltip() : null;
    let periodoAtual = -1;

    const desenhar = (instante) => {
      const indiceDoPeriodo = Math.max(0, Math.min(periodos.length - 1, Math.round(instante)));
      if (indiceDoPeriodo !== periodoAtual) {
        if (tooltip && periodoAtual !== -1) tooltip.soltarEEsconder();
        periodoAtual = indiceDoPeriodo;
      }
      const alturaDisponivel = Math.max(20, pista.clientHeight || ctx.altura - 60);
      const alturaPedida = Number(config.alturaDaBarra) || 0;
      const alturaDaBarra =
        alturaPedida > 0 ? alturaPedida : Math.max(8, alturaDisponivel / visiveis - 4);
      const passo = alturaDisponivel / visiveis;

      const quadro = interpolarQuadro({ quadros, tempo: instante });
      const maior = config.escalaFixa === true
        ? maiorDeTodos
        : Math.max(...quadro.map((item) => item.valor), 0) || 1;

      const larguraDaPista = Math.max(60, pista.clientWidth || ctx.largura);
      // v3.9 (1B): espaço da imagem SÓ com ela ligada (antes do nome: a
      // barra começa depois; na ponta: a barra encolhe para caber).
      const medidaDaImagem = imagem ? dimensoesDaImagem(imagem.opcoes, alturaDaBarra) : null;
      const espacoDaImagem = medidaDaImagem ? medidaDaImagem.largura + imagem.opcoes.folga + 6 : 0;
      const inicio = imagem && imagem.opcoes.posicao === 'antes' ? inicioDaBarra + espacoDaImagem : inicioDaBarra;
      const ponta = imagem && imagem.opcoes.posicao === 'ponta' ? espacoDaImagem : 0;
      // A reserva do valor (antes: 64 px fixos — o defeito). A barra mínima
      // continua 20 px.
      const larguraUtil = Math.max(20, larguraDaPista - inicio - reservaDoValor.proxima(instante) - ponta);
      // Sobra para o valor "fora" com a barra no máximo. Menos que o maior
      // rótulo (tile estreito ou reserva fixa curta): cada valor ganha um
      // limite de largura com reticências.
      const sobra = larguraDaPista - inicio - larguraUtil - ponta - 6;
      const apertado = posicaoDoValor === 'fora' && sobra < reservaDoValor.larguraNoInstante(instante);
      if (apertado && debug && !avisouCorte) {
        avisouCorte = true;
        console.log('[bar_race] valor cortado com reticências', {
          disponivel: Math.max(0, Math.floor(sobra)),
          maiorRotulo: Math.round(reservaDoValor.larguraNoInstante(instante)),
          larguraDoTile: larguraDaPista,
        });
      }
      guias.forEach((g, k) => {
        g.style.left = `${inicio + fracoesDaGrade[k] * larguraUtil}px`;
      });
      // Total do quadro: base do "percentual" no conteúdo do rótulo.
      const totalDoQuadro = quadro.reduce((a, item) => a + item.valor, 0);

      const vistos = new Set();
      let rank = 0;
      for (const item of quadro) {
        if (item.posicao > visiveis - 0.5) continue;
        vistos.add(item.chave);
        // O quadro vem ordenado pela posição interpolada: o rank é a ordem
        // em que as barras aparecem agora, de cima para baixo.
        rank += 1;

        let barra = barras.get(item.chave);
        if (!barra) {
          barra = montarBarra({
            tema, config, rot, contorno, larguraDoNome, larguraDoRank, mostrarRank, tamanhoDoRank,
            cor: cores.get(item.chave),
          });
          pista.appendChild(barra.raiz);
          barras.set(item.chave, barra);
          if (imagem) colocarImagem(barra, imagem, item, medidaDaImagem);
        }

        barra.raiz.style.top = `${item.posicao * passo}px`;
        barra.raiz.style.height = `${alturaDaBarra}px`;
        barra.raiz.style.fontSize = `${Math.max(9, Math.min(tema.tamanhoBase, alturaDaBarra - 6))}px`;
        barra.raiz.style.width = `${larguraDaPista}px`;
        const larguraDaBarra = Math.max(1, (item.valor / maior) * larguraUtil);
        barra.retangulo.style.width = `${larguraDaBarra}px`;
        if (barra.imagem && imagem.opcoes.posicao === 'dentro') {
          // Dentro da barra: só aparece se couber inteira.
          const cabe = larguraDaBarra >= medidaDaImagem.largura + 2 * imagem.opcoes.folga;
          barra.imagem.style.visibility = cabe ? '' : 'hidden';
        }
        definirTexto(barra.nome, truncar(item.rotulo, Math.max(5, Math.floor(larguraDoNome / 7))));
        barra.nome.title = item.rotulo;
        if (barra.rank) definirTexto(barra.rank, String(rank));
        if (rot.mostrar) {
          definirTexto(
            barra.valor,
            textoDoRotulo(rot, { valor: item.valor, nome: item.rotulo, total: totalDoQuadro, valueFormat })
          );
          posicionarValor(barra, rot, larguraDaBarra, barra.imagem && imagem.opcoes.posicao === 'ponta' ? espacoDaImagem : 0);
          if (apertado || barra.cortado) {
            limitarValor(barra, apertado ? larguraDaPista - inicio - larguraDaBarra - 6 - ponta : null);
          }
        }
        if (ponta && barra.imagem) {
          // Bandeira na ponta: some se nem ela couber (tile estreitíssimo).
          const oculta = inicio + larguraDaBarra + ponta > larguraDaPista;
          if (oculta !== !!barra.bandeiraOculta) {
            barra.bandeiraOculta = oculta;
            barra.imagem.style.visibility = oculta ? 'hidden' : '';
          }
        }
      }

      // Quem saiu do top N sai do DOM: manter barras invisíveis acumularia
      // elementos a cada quadro.
      for (const [chave, barra] of barras) {
        if (vistos.has(chave)) continue;
        if (barra.raiz.parentNode) barra.raiz.parentNode.removeChild(barra.raiz);
        barras.delete(chave);
      }

    };

    // ---------- Relógio ----------
    const tempo = criarControleDeTempo({
      ctx,
      hospedeiro: caixa,
      quantidade: periodos.length,
      config,
      rotuloDoPeriodo: (i) => rotuloDoTempo(i),
      aoQuadro: (t) => desenhar(t),
      chaveDoEstado: 'corrida',
    });
    // Os controles nascem no fim da caixa; aqui eles vão para o topo, que
    // é onde o usuário procura o play.
    caixa.insertBefore(tempo.controles, pista);

    tempo.controles.classList.add('bc-controles');
    tempo.botao.classList.add('bc-botao');
    tempo.barraDeTempo.classList.add('bc-tempo');
    tempo.rotulo.classList.add('bc-periodo');

    if (tooltip) {
      const seriePorChave = new Map(series.map((s) => [s.chave, s]));
      const formatar = formatadorDeValueFormat(valueFormat, {});
      const nomeDoPeriodo = (matriz.campoDaCategoria && matriz.campoDaCategoria.rotuloCurto) || 'Período';
      const nomeDaMedida = (matriz.medida && matriz.medida.rotuloCurto) || 'Valor';
      const texto = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '∅' : formatar(v));
      const conteudoDe = (alvo) => {
        const el = alvo && alvo.closest ? alvo.closest('.bc-barra') : null;
        if (!el) return null;
        let chave = null;
        for (const [k, b] of barras) if (b.raiz === el) chave = k;
        const s = chave === null ? null : seriePorChave.get(chave);
        if (!s) return null;
        const k = periodoAtual < 0 ? 0 : periodoAtual;
        const linhas = [{ rotulo: nomeDoPeriodo, valor: rotuloDoTempo(k) }];
        const variaveis = { serie: s.rotulo, periodo: rotuloDoTempo(k) };
        if (acumulado) {
          linhas.push({ rotulo: 'Acumulado', valor: texto(s.valores[k]), cor: cores.get(s.chave) });
          variaveis.valor = texto(s.valores[k]);
          variaveis.acumulado = variaveis.valor;
          variaveis.no_periodo = texto(s.valoresDoPeriodo ? s.valoresDoPeriodo[k] : null);
          if (config.valorDoPeriodoNoTooltip !== false) linhas.push({ rotulo: 'No período', valor: variaveis.no_periodo });
        } else {
          linhas.push({ rotulo: nomeDaMedida, valor: texto(s.valores[k]), cor: cores.get(s.chave) });
          variaveis.valor = texto(s.valores[k]);
        }
        // v3.9 (2.3): a linha de dados do item (período × série) para o
        // tooltip rico; "Outros" é agregado e fica no padrão.
        const dados = s.ehOutros ? null : linhaDoItem(modelo, matriz, periodos[k], s);
        return { titulo: s.rotulo, linhas, variaveis, dados };
      };
      ctx.eventos.on(pista, 'pointermove', (ev) => {
        const conteudo = conteudoDe(ev.target);
        if (conteudo) mostrarTooltipRico(tooltip, conteudo, config, ev.clientX, ev.clientY);
        else tooltip.esconder();
      });
      ctx.eventos.on(pista, 'pointerleave', () => tooltip.esconder());
    }

    // ---------- Nota ----------
    definirTexto(
      nota,
      [
        `${series.length} séries · ${periodos.length} períodos · ${visiveis} barras por vez`,
        ...(acumulado ? acumulado.notas : []),
        'a comparação só vale com o gráfico PARADO: o caminho entre dois períodos passa rápido demais para ser retido',
        config.escalaFixa === true
          ? 'escala fixa: as larguras são comparáveis entre períodos'
          : 'ATENÇÃO: a escala acompanha o maior do período — as larguras NÃO são comparáveis entre períodos',
        notaDeMenosMovimento(tempo.menosMovimento),
      ]
        .filter(Boolean)
        .join(' · ')
    );

    tempo.iniciar();
  },

  aoDestruir({ estado }) {
    pararAnimacao(estado, 'corrida');
  },
});

/* ------------------------------------------------------------------ */

function montarBarra({
  tema, config, rot, contorno, larguraDoNome, larguraDoRank, mostrarRank, tamanhoDoRank, cor,
}) {
  const raiz = document.createElement('div');
  raiz.className = 'bc-barra';

  // Número do rank (texto atualizado a cada quadro).
  let rank = null;
  if (mostrarRank) {
    rank = document.createElement('div');
    rank.className = 'bc-rank';
    rank.style.width = `${larguraDoRank}px`;
    rank.style.color = tema.textoSuave;
    if (tamanhoDoRank > 0) rank.style.fontSize = `${tamanhoDoRank}px`;
    raiz.appendChild(rank);
  }

  const nome = document.createElement('div');
  nome.className = 'bc-nome';
  nome.style.width = `${larguraDoNome}px`;
  nome.style.color = tema.texto;
  raiz.appendChild(nome);

  const retangulo = document.createElement('div');
  retangulo.className = 'bc-retangulo';
  aplicarPreenchimento(retangulo, cor, config);
  aplicarContorno(retangulo, contorno);
  raiz.appendChild(retangulo);

  // Rótulo do valor: estilo aplicado UMA vez (a função única acrescenta a
  // rotação ao transform; cada quadro só troca o texto e o deslocamento).
  const valor = document.createElement('div');
  valor.className = 'bc-valor';
  if (rot.mostrar) {
    const posicao = rot.posicao === 'dentro' || rot.posicao === 'centro' ? rot.posicao : 'fora';
    valor.dataset.posicao = posicao;
    estilizarRotulo(valor, rot, {
      corAutomatica: posicao === 'fora' ? tema.textoSuave : textoLegivelSobre(cor, tema),
    });
    valor.style.transform = '';
  } else {
    valor.style.display = 'none';
  }
  raiz.appendChild(valor);

  return { raiz, rank, nome, retangulo, valor, cor };
}

/**
 * Desloca o rótulo do valor conforme a posição: "fora" fica depois da
 * barra (o fluxo normal do flex); "dentro" volta para dentro da ponta;
 * "centro" vai para o meio da barra. A rotação do painel vem por último.
 */
function posicionarValor(barra, rot, larguraDaBarra, extra = 0) {
  const posicao = barra.valor.dataset.posicao;
  let base = '';
  // `extra` (v3.9): a imagem "na ponta" fica entre a barra e o valor.
  if (posicao === 'dentro') base = extra > 0 ? `translateX(calc(-100% - ${10 + extra}px))` : 'translateX(calc(-100% - 10px))';
  else if (posicao === 'centro') base = `translateX(calc(-50% - ${larguraDaBarra / 2 + 6 + extra}px))`;
  const giro = rot.rotacao ? `rotate(${rot.rotacao}deg)` : '';
  barra.valor.style.transform = `${base} ${giro}`.trim();
}

/**
 * Limita a largura do valor "fora" com reticências (`limite` em px), ou
 * desfaz o limite (`null`) quando volta a caber. Só toca no estilo quando
 * precisa: sem aperto, o DOM fica como antes.
 */
function limitarValor(barra, limite) {
  const s = barra.valor.style;
  if (limite === null) {
    barra.cortado = false;
    s.maxWidth = '';
    s.overflow = '';
    s.textOverflow = '';
    return;
  }
  barra.cortado = true;
  s.maxWidth = `${Math.max(0, Math.floor(limite))}px`;
  s.overflow = 'hidden';
  s.textOverflow = 'ellipsis';
}

/* ------------------------------------------------------------------ */
/* Reserva à direita da barra para o rótulo do valor (depois da v3.11)  */
/* ------------------------------------------------------------------ */

/** A reserva de antes: piso da automática e valor das posições dentro/centro. */
const RESERVA_PADRAO = 64;
const RESERVA_MAXIMA = 400;

/**
 * Reserva para um rótulo de `largura` px: + 8 de folga (cobre o gap de 6
 * do flex), arredondada para cima em múltiplos de 8, nunca menor que 64.
 */
export function reservaAlvo(largura) {
  const w = Number.isFinite(largura) && largura > 0 ? largura : 0;
  return Math.max(RESERVA_PADRAO, Math.ceil((w + 8) / 8) * 8);
}

/**
 * Suaviza a reserva entre quadros para a barra não tremer: crescer é
 * imediato (senão o valor estoura a margem); diminuir, só quando a
 * diferença passa de 16 px.
 */
export function suavizarReserva(anterior, alvo) {
  if (!Number.isFinite(anterior)) return alvo;
  if (alvo >= anterior) return alvo;
  return anterior - alvo > 16 ? alvo : anterior;
}

/**
 * Prepara a reserva do valor UMA vez por desenho: mede (com o medidor em
 * cache) o rótulo de cada item de cada período e guarda só a maior largura
 * por período. Cada quadro de animação só consulta esse vetor.
 *
 * @param {{quadros:Array, escalaFixa?:boolean, posicao?:string|null, fixa?:*,
 *          medir:Function, texto:(item:object, total:number)=>string,
 *          tamanho?:number, negrito?:boolean}} p
 *   `posicao`: "fora" (padrão) mede; "dentro", "centro" ou null (sem
 *   rótulos) ficam na reserva de antes, sem medir. `fixa` > 0: a "Reserva
 *   p/ valor" do usuário (até 400).
 * @returns {{modo:'auto'|'fixa'|'padrao', maiorLargura:number,
 *            larguraNoInstante:(t:number)=>number, alvo:(t:number)=>number,
 *            proxima:(t:number)=>number}}
 */
export function prepararReservaDoValor({
  quadros = [], escalaFixa = false, posicao = 'fora', fixa = 0, medir, texto, tamanho = 11, negrito = false,
}) {
  const pedida = Number(fixa);
  const reservaFixa = Number.isFinite(pedida) && pedida > 0 ? Math.min(RESERVA_MAXIMA, Math.round(pedida)) : 0;
  const constante = (modo, valor) => ({
    modo, maiorLargura: 0, larguraNoInstante: () => 0, alvo: () => valor, proxima: () => valor,
  });
  if (posicao !== 'fora') return constante('padrao', reservaFixa || RESERVA_PADRAO);

  const larguras = quadros.map((quadro) => {
    const total = quadro.reduce((a, item) => a + item.valor, 0);
    let maior = 0;
    for (const item of quadro) {
      let w = 0;
      try {
        w = medir(texto(item, total), tamanho, { negrito });
      } catch (_) {
        w = 0;
      }
      if (Number.isFinite(w) && w > maior) maior = w;
    }
    return maior;
  });
  const maiorLargura = larguras.length ? Math.max(...larguras) : 0;
  const ultimo = larguras.length - 1;
  const larguraNoInstante = (t) => {
    if (ultimo < 0) return 0;
    if (escalaFixa) return maiorLargura;
    const x = Math.max(0, Math.min(ultimo, Number(t) || 0));
    return Math.max(larguras[Math.floor(x)], larguras[Math.ceil(x)]);
  };
  if (reservaFixa) {
    const c = constante('fixa', reservaFixa);
    return Object.assign(c, { maiorLargura, larguraNoInstante });
  }
  const alvo = (t) => reservaAlvo(larguraNoInstante(t));
  let atual = null;
  return {
    modo: 'auto',
    maiorLargura,
    larguraNoInstante,
    alvo,
    proxima(t) {
      atual = suavizarReserva(atual, alvo(t));
      return atual;
    },
  };
}

/**
 * Medidor do rótulo do valor: `canvas.measureText` no navegador (a
 * estimativa nos testes), com cache por texto, tamanho e negrito. Vive no
 * estado da instância: um redesenho com os mesmos textos não mede de novo.
 */
function medidorDoValor(ctx, tema) {
  const familia = (tema && tema.fonte) || '';
  let m = ctx.estado.medidorDoValor;
  if (!m || m.familia !== familia) {
    m = { familia, medir: criarMedidor({ real: medicaoDoNavegador(familia || undefined) }) };
    ctx.estado.medidorDoValor = m;
  }
  return m.medir;
}

/**
 * Valores e posições de um período, já ordenados.
 *
 * Séries sem valor no período ficam de fora — e, por não terem posição,
 * simplesmente não aparecem naquele quadro. Tratá-las como zero as
 * colocaria no fim do ranking, afirmando que o valor é zero quando o que
 * se sabe é que não se sabe.
 *
 * @returns {Array<{chave, rotulo, valor, posicao}>}
 */
export function quadroDoPeriodo({ series, periodo }) {
  const itens = [];
  for (const s of series) {
    const valor = s.valores[periodo];
    if (valor === null || !Number.isFinite(valor)) continue;
    itens.push({ chave: s.chave, rotulo: s.rotulo, valor });
  }
  itens.sort((a, b) => (b.valor - a.valor) || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  itens.forEach((item, i) => {
    item.posicao = i;
  });
  return itens;
}

/**
 * Quadro intermediário entre dois períodos.
 *
 * Interpola **valor e posição** — e é a posição que importa: interpolar só
 * o valor e reordenar a cada quadro faria as barras TELETRANSPORTAREM
 * quando duas se cruzassem, que é exatamente o movimento que o gráfico
 * existe para mostrar.
 *
 * Uma série que existe só num dos dois períodos entra/sai pela borda: a
 * posição ausente vira "logo abaixo da última", para a barra deslizar para
 * dentro em vez de aparecer do nada no meio da pista.
 *
 * @param {{quadros: Array, tempo: number}} params `tempo` é fracionário
 * @returns {Array<{chave, rotulo, valor, posicao}>}
 */
export function interpolarQuadro({ quadros, tempo }) {
  const ultimo = quadros.length - 1;
  const t = Math.max(0, Math.min(ultimo, tempo));
  const de = Math.floor(t);
  const ate = Math.min(ultimo, de + 1);
  const fracao = t - de;

  const anterior = new Map(quadros[de].map((item) => [item.chave, item]));
  const proximo = new Map(quadros[ate].map((item) => [item.chave, item]));

  const foraDoAnterior = quadros[de].length;
  const foraDoProximo = quadros[ate].length;

  const chaves = new Set([...anterior.keys(), ...proximo.keys()]);
  const saida = [];

  for (const chave of chaves) {
    const a = anterior.get(chave);
    const b = proximo.get(chave);
    const referencia = a || b;

    const valorA = a ? a.valor : 0;
    const valorB = b ? b.valor : 0;
    const posicaoA = a ? a.posicao : foraDoAnterior;
    const posicaoB = b ? b.posicao : foraDoProximo;

    saida.push({
      chave,
      rotulo: referencia.rotulo,
      valor: valorA + (valorB - valorA) * fracao,
      posicao: posicaoA + (posicaoB - posicaoA) * fracao,
    });
  }

  saida.sort((x, y) => x.posicao - y.posicao);
  return saida;
}

/* ------------------------------------------------------------------ */
/* v3.9 (1B): imagem (bandeira) ao lado do nome da série               */
/* ------------------------------------------------------------------ */

/** Valor de uma célula do Looker ou de um valor cru de `pivots[].data`. */
function valorDe(x) {
  if (x && typeof x === 'object' && !Array.isArray(x)) return x.value;
  return x;
}

/**
 * O que cada série traz para a imagem: o valor bruto (para `{valor}` e a
 * tabela de países), o `html` do LookML e o valor do "Campo com a URL".
 *  - pivô: `pivots[].data[campo]` e `pivots[].metadata[campo]` (o `html`,
 *    se o Looker mandar ali; ver o modo debug);
 *  - 2ª dimensão: a célula da série na 1ª linha em que ela aparece (e o
 *    campo da URL nessa mesma linha);
 *  - uma série por medida: só o nome.
 */
export function dadosDasSeries(modelo, matriz, campoDaImagem = '') {
  const mapa = new Map();
  if (!modelo || !matriz) return mapa;
  if (matriz.origem === 'pivo') {
    const campoDoPivo = modelo.camposDePivo && modelo.camposDePivo[0];
    const nome = campoDoPivo && campoDoPivo.nome;
    for (const p of modelo.pivotsDeDados || []) {
      const bruto = p.bruto || {};
      const meta = nome && bruto.metadata ? bruto.metadata[nome] : undefined;
      const doCampo = campoDaImagem
        ? (acharCelula(bruto.data, campoDaImagem) ?? acharCelula(bruto.metadata, campoDaImagem))
        : undefined;
      mapa.set(p.chave, {
        valor: nome && bruto.data ? bruto.data[nome] : undefined,
        html: meta && typeof meta.html === 'string' ? meta.html : '',
        valorDoCampo: valorDe(doCampo),
      });
    }
  } else if (matriz.origem === 'dimensao' && matriz.campoDaCategoria) {
    const campoDaSerie = modelo.dimensoes.find((d) => d.nome !== matriz.campoDaCategoria.nome);
    if (!campoDaSerie) return mapa;
    for (const linha of modelo.linhas) {
      const c = linha && linha[campoDaSerie.nome];
      const bruto = c ? c.value : null;
      const chave = bruto === null || bruto === undefined ? '∅' : String(bruto);
      if (mapa.has(chave)) continue;
      mapa.set(chave, {
        valor: bruto,
        html: c && typeof c.html === 'string' ? c.html : '',
        valorDoCampo: campoDaImagem ? valorDe(acharCelula(linha, campoDaImagem)) : undefined,
      });
    }
  }
  return mapa;
}

/** Modo debug: estrutura do 1º pivô e da 1ª célula da série (chaves e tipos). */
function escreverEstruturaNoDebug(modelo, matriz) {
  try {
    if (typeof console === 'undefined' || !console.log) return;
    const primeiroPivo = (modelo.pivotsDeDados || [])[0];
    let celulaDaSerie = null;
    if (matriz.origem === 'dimensao' && matriz.campoDaCategoria) {
      const campo = modelo.dimensoes.find((d) => d.nome !== matriz.campoDaCategoria.nome);
      const linha = modelo.linhas[0];
      celulaDaSerie = campo && linha ? linha[campo.nome] : null;
    } else if (matriz.origem === 'pivo' && primeiroPivo && modelo.camposDePivo[0]) {
      const meta = primeiroPivo.bruto && primeiroPivo.bruto.metadata;
      celulaDaSerie = meta ? meta[modelo.camposDePivo[0].nome] : null;
    }
    const primeira = matriz.series[0];
    console.log('[bar_race] estrutura do pivô e da série', {
      origem: matriz.origem,
      pivo: primeiroPivo ? descreverEstrutura(primeiroPivo.bruto) : null,
      celulaDaSerie: celulaDaSerie ? descreverEstrutura(celulaDaSerie) : null,
      primeiraSerie: primeira ? { chave: primeira.chave, rotulo: primeira.rotulo } : null,
    });
  } catch (_) {
    /* o debug nunca derruba o gráfico */
  }
}

/**
 * Resolve a imagem de cada série uma vez por desenho. null = sem imagem
 * (opção desligada, nenhuma série com imagem ou falha): layout de antes.
 */
function prepararImagens({ ctx, modelo, matriz, config }) {
  try {
    const opcoes = lerOpcoesDeImagem(config);
    if (opcoes.modo === 'nenhuma') return null;
    const dados = dadosDasSeries(modelo, matriz, opcoes.campo);
    const porChave = new Map();
    const semImagem = [];
    for (const s of matriz.series) {
      if (s.ehOutros) continue;
      const d = dados.get(s.chave) || {};
      const img = resolverImagem({ nome: s.rotulo, valor: d.valor, html: d.html, valorDoCampo: d.valorDoCampo }, opcoes);
      if (img) porChave.set(s.chave, img);
      else semImagem.push(s.rotulo);
    }
    if (config.modoDebug === true && typeof console !== 'undefined' && console.log) {
      console.log('[bar_race] imagens', {
        modo: opcoes.modo,
        comImagem: porChave.size,
        semImagem: semImagem.slice(0, 20),
        motivo: opcoes.modo === 'html' && semImagem.length ? 'sem celula.html ou o sanitizador não deixou imagem/texto' : undefined,
      });
    }
    if (!porChave.size) return null;
    // Cache por série que sobrevive aos redesenhos: a barra que sai e
    // volta ao top N (ou um redimensionamento) não recarrega a imagem.
    if (!ctx.estado.cacheDeImagens) ctx.estado.cacheDeImagens = criarCacheDeImagens();
    return { opcoes, porChave, cache: ctx.estado.cacheDeImagens };
  } catch (_) {
    return null;
  }
}

/** Espaço vazio do mesmo tamanho (série sem imagem): os nomes alinham. */
function espacador(medida) {
  const el = document.createElement('span');
  el.className = 'bl-imagem-item';
  el.style.display = 'inline-block';
  el.style.flex = '0 0 auto';
  el.style.width = `${medida.largura}px`;
  el.style.height = `${medida.altura}px`;
  return el;
}

/** Põe a imagem na barra, na posição escolhida. Falhou: a barra fica como está. */
function colocarImagem(barra, imagem, item, medida) {
  try {
    const { opcoes } = imagem;
    const dados = imagem.porChave.get(item.chave);
    const el = dados
      ? imagem.cache.elemento(item.chave, dados, {
        alt: item.rotulo,
        largura: medida.largura,
        altura: medida.altura,
        forma: opcoes.forma,
        imagensExternas: opcoes.imagensExternas,
      })
      : null;
    if (opcoes.posicao === 'dentro') {
      if (!el) return;
      barra.retangulo.style.position = 'relative';
      el.style.position = 'absolute';
      el.style.left = `${opcoes.folga}px`;
      el.style.top = '50%';
      el.style.transform = 'translateY(-50%)';
      el.style.margin = '';
      barra.retangulo.appendChild(el);
      barra.imagem = el;
      return;
    }
    const caixa = el || espacador(medida);
    caixa.style.position = '';
    caixa.style.transform = '';
    if (opcoes.posicao === 'ponta') {
      caixa.style.marginLeft = `${opcoes.folga}px`;
      barra.raiz.insertBefore(caixa, barra.valor);
    } else {
      caixa.style.marginRight = `${opcoes.folga}px`;
      barra.raiz.insertBefore(caixa, barra.nome);
    }
    barra.imagem = caixa;
  } catch (_) {
    /* sem imagem: o nome e a barra continuam */
  }
}

/**
 * v3.9 (2.3): a linha de dados de (período, série), para o tooltip rico.
 * Pivô: a linha do período e a chave do pivô; 2ª dimensão: a 1ª linha com
 * esse período e essa série; uma série por medida: a linha do período.
 * Várias linhas para o mesmo par (somadas na matriz): vale a primeira.
 */
const indicesDeLinhas = new WeakMap();
export function linhaDoItem(modelo, matriz, periodo, serie) {
  try {
    if (!modelo || !matriz || !periodo || !serie || !matriz.campoDaCategoria) return null;
    let indice = indicesDeLinhas.get(matriz);
    if (!indice) {
      indice = new Map();
      const cat = matriz.campoDaCategoria.nome;
      const campoDaSerie = matriz.origem === 'dimensao' ? modelo.dimensoes.find((d) => d.nome !== cat) : null;
      const chave = (v) => (v === null || v === undefined ? '∅' : String(v));
      for (const linha of modelo.linhas) {
        const k = chave(modelo.valorBruto(linha, cat)) + (campoDaSerie ? `|${chave(modelo.valorBruto(linha, campoDaSerie.nome))}` : '');
        if (!indice.has(k)) indice.set(k, linha);
      }
      indicesDeLinhas.set(matriz, indice);
    }
    const k = matriz.origem === 'dimensao' ? `${periodo.chave}|${serie.chave}` : periodo.chave;
    const linha = indice.get(k);
    if (!linha) return null;
    return { modelo, linha, chaveDoPivo: matriz.origem === 'pivo' ? serie.chave : undefined };
  } catch (_) {
    return null;
  }
}
