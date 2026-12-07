/**
 * render.js — desenho da Tabela Completa.
 *
 * Decisões de implementação:
 *  - **Virtualização por janela**: só as linhas visíveis viram DOM, com duas
 *    linhas "espaçadoras" segurando a altura total. É o que permite 20.000+
 *    linhas com rolagem suave, mantendo uma `<table>` de verdade (bom para
 *    acessibilidade e para alinhar cabeçalho/rodapé automaticamente).
 *  - **Estado preservado** entre atualizações (`ctx.estado`): rolagem,
 *    ordenação, busca, seleção, larguras e página.
 *  - Texto SEMPRE por `textContent` (nunca `innerHTML`).
 */

import { criarEl, limpar, definirTexto, injetarEstilo, preferindoMenosMovimento } from '../../core/dom.js';
import { criarBusca, realcarTrechos, colunasDaBusca } from './busca.js';
import { layoutEscolhido, letraDaColuna } from './layouts.js';
import { comOpacidade } from '../../core/theme.js';
import { criarFormatadorNumerico } from '../../core/format.js';
import { larguraDoTexto } from '../../core/medida-texto.js';
import { cssDasCelulas } from './celulas.js';
import {
  planejarLarguras,
  escreverDebugDasLarguras,
  larguraDoConteudo,
  faixaDoArraste,
  LARGURA_DO_NUMERO_DA_LINHA,
} from './larguras.js';

const CSS = `
.tc-raiz{display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden;}
.tc-barra{display:flex;gap:8px;align-items:center;padding:4px 6px;flex:0 0 auto;flex-wrap:wrap;}
.tc-barra input[type=search]{flex:1 1 140px;min-width:100px;padding:3px 7px;border-radius:4px;border:1px solid;font:inherit;}
.tc-barra button{padding:3px 8px;border-radius:4px;border:1px solid;background:transparent;cursor:pointer;font:inherit;font-size:11px;}
.tc-barra .tc-resumo{font-size:11px;opacity:.75;margin-left:auto;}
.tc-rolagem{flex:1 1 auto;overflow:auto;position:relative;min-height:0;min-width:0;}
.tc-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}
.tc-csv{position:fixed;z-index:60;left:8px;right:8px;top:8px;bottom:8px;display:flex;flex-direction:column;gap:6px;
  padding:10px;border-radius:6px;border:1px solid;font-size:12px;box-shadow:0 8px 24px rgba(15,23,42,.3);}
.tc-csv textarea{flex:1 1 auto;min-height:60px;width:100%;font-family:monospace;font-size:11px;resize:none;}
.tc-csv-botoes{display:flex;gap:8px;align-items:center;}
.tc-csv-botoes button{padding:3px 10px;border-radius:4px;border:1px solid;background:transparent;cursor:pointer;font:inherit;}
.tc-tabela{border-collapse:separate;border-spacing:0;table-layout:fixed;width:max-content;min-width:100%;}
.tc-tabela.tc-exata{min-width:0;}
.tc-denso .tc-tabela th,.tc-denso .tc-tabela td{padding:0 4px;}
.tc-tabela th,.tc-tabela td{padding:0 8px;overflow:hidden;text-align:left;vertical-align:middle;
  white-space:nowrap;text-overflow:ellipsis;}
.tc-quebrar th,.tc-quebrar td{white-space:normal;word-break:break-word;}
.tc-tabela td.tc-ex-truncar{white-space:nowrap;text-overflow:ellipsis;}
.tc-tabela td.tc-ex-inicio{white-space:nowrap;text-overflow:clip;}
.tc-tabela td.tc-ex-quebrar{white-space:normal;}
.tc-clamp{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;word-break:break-word;}
.tc-tabela thead th{position:sticky;z-index:3;font-weight:600;user-select:none;}
.tc-tabela thead th.tc-fixa{z-index:5;}
.tc-tabela td.tc-fixa{position:sticky;z-index:2;}
.tc-tabela tfoot td{position:sticky;bottom:0;z-index:3;font-weight:700;}
.tc-tabela tfoot td.tc-fixa{z-index:4;}
.tc-ordenavel{cursor:pointer;}
.tc-seta{font-size:9px;opacity:.85;margin-left:3px;}
.tc-espacador td{padding:0;border:none;}
.tc-num{text-align:right;font-variant-numeric:tabular-nums;}
.tc-centro{text-align:center;}
.tc-selecionavel{cursor:pointer;}
.tc-vazio{padding:20px;text-align:center;opacity:.7;}
.tc-alca{position:absolute;top:0;right:0;width:12px;height:100%;cursor:col-resize;user-select:none;touch-action:none;z-index:2;}
.tc-alca::after{content:'';position:absolute;top:15%;bottom:15%;right:1px;width:10px;border-radius:3px;}
.tc-alca:hover::after{background:rgba(66,118,190,.28);}
.tc-alca.tc-alca-ativa::after{background:rgba(66,118,190,.5);}
.tc-th-conteudo{position:relative;display:block;overflow:hidden;text-overflow:ellipsis;}
.tc-vertical .tc-th-conteudo{writing-mode:vertical-rl;transform:rotate(180deg);text-align:left;}
.tc-numero-linha{opacity:.5;font-variant-numeric:tabular-nums;}
.tc-filtro{width:100%;box-sizing:border-box;padding:2px 5px;border-radius:3px;border:1px solid;
  font:inherit;font-size:11px;font-weight:400;}
.tc-grupo td{font-weight:600;}
.tc-seta-grupo{display:inline-block;width:10px;}
@keyframes tc-entrada{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.tc-entrando{animation:tc-entrada .22s ease-out both;}
.tc-realce{background:rgba(250,204,21,.45);color:inherit;padding:0;border-radius:2px;}
.tc-layout-planilha .tc-tabela td,.tc-layout-planilha .tc-tabela th{border:1px solid rgba(127,127,127,.35);}
.tc-layout-financeiro .tc-tabela td.tc-num{font-variant-numeric:tabular-nums;}
.tc-layout-financeiro .tc-grupo td{font-weight:700;border-top:1px solid rgba(127,127,127,.45);}
.tc-layout-financeiro .tc-grupo{background:rgba(66,118,190,.12)!important;}
.tc-layout-financeiro tfoot td{border-top:3px double currentColor!important;font-weight:700;}
.tc-flash{transition:background-color .7s ease-out;}
.tc-menu{position:fixed;z-index:50;min-width:170px;padding:4px 0;border-radius:6px;border:1px solid;
  font-size:12px;}
.tc-menu button{display:block;width:100%;text-align:left;padding:5px 12px;border:none;background:none;
  cursor:pointer;font:inherit;color:inherit;}
.tc-menu button:hover{filter:brightness(.94);}
@media (prefers-reduced-motion: reduce){
  .tc-entrando{animation:none;}
  .tc-flash{transition:none;}
}
`;

/** Contador de instâncias: prefixo dos ids dos campos de formulário. */
let contadorDeInstancias = 0;

/**
 * Id único (prefixo da viz + contador da instância + nome) para campos de
 * formulário. Estável entre redesenhos da mesma instância, único entre duas
 * tabelas na mesma página.
 */
export function idDoCampo(estado, nome) {
  if (!estado.prefixoDeId) {
    contadorDeInstancias += 1;
    estado.prefixoDeId = `tabela_completa-${contadorDeInstancias}`;
  }
  return `${estado.prefixoDeId}-${nome}`;
}

/** Cria o campo com id, name e um <label for> acessível (visualmente oculto). */
export function prepararCampo(campo, estado, nome, rotulo) {
  campo.id = idDoCampo(estado, nome);
  campo.name = nome;
  campo.setAttribute('aria-label', rotulo);
  const label = document.createElement('label');
  label.className = 'tc-oculto';
  label.htmlFor = campo.id;
  label.textContent = rotulo;
  campo.parentNode.insertBefore(label, campo);
  return campo;
}

/** Alturas por densidade (linha, cabeçalho). */
const DENSIDADES = {
  compacta: { linha: 24, cabecalho: 28, fonte: 11 },
  normal: { linha: 32, cabecalho: 36, fonte: 12 },
  confortavel: { linha: 42, cabecalho: 46, fonte: 13 },
};

/** Paletas dos estilos de tabela (sobrepõem o tema quando escolhidos). */
const ESTILOS = {
  claro: {},
  escuro: { forcarTema: 'escuro' },
  cinza: { cabecalho: '#E2E8F0', zebra: '#F8FAFC' },
  minimal: { semBordas: true, cabecalho: 'transparent' },
  cartao: { cartao: true },
  zebra: { zebraSempre: true },
  compacto: { densidade: 'compacta' },
  planilha: { grade: true, cabecalho: '#F1F5F9' },
};

export function cssDaTabela() {
  return CSS;
}

/** Resolve cores/medidas finais juntando tema + estilo + opções. */
export function resolverVisual(config, tema) {
  const estilo = ESTILOS[config.estiloDaTabela] || {};
  const densidadeNome = estilo.densidade || config.densidade || 'normal';
  const d = DENSIDADES[densidadeNome] || DENSIDADES.normal;

  const alturaLinha = Number(config.alturaDaLinha) > 0 ? Number(config.alturaDaLinha) : d.linha;
  const alturaCabecalho = Number(config.alturaDoCabecalho) > 0 ? Number(config.alturaDoCabecalho) : d.cabecalho;

  const escuro = estilo.forcarTema === 'escuro' || tema.nome === 'escuro';

  // "Super compacto" (v3.8): visual denso SÓ com altura da linha, do
  // cabeçalho, densidade e fonte no padrão (se o usuário mudou, vale o dele).
  const denso =
    layoutEscolhido(config) === 'supercompacto' &&
    !(Number(config.alturaDaLinha) > 0) &&
    !(Number(config.alturaDoCabecalho) > 0) &&
    !estilo.densidade &&
    (!config.densidade || config.densidade === 'normal') &&
    (config.tamanhoDaFonte === undefined || config.tamanhoDaFonte === null || config.tamanhoDaFonte === '' || Number(config.tamanhoDaFonte) === 12);
  if (denso) {
    return Object.assign(resolverVisual(Object.assign({}, config, { layoutDaTabela: 'tabela' }), tema), {
      alturaLinha: 20,
      alturaCabecalho: 24,
      tamanhoFonte: d.fonte - 1,
      bordasVerticais: false,
      denso: true,
      folgaDaCelula: 9,
    });
  }

  return {
    alturaLinha,
    alturaCabecalho,
    tamanhoFonte: d.fonte,
    fundo: tema.fundo,
    texto: tema.texto,
    borda: estilo.semBordas ? 'transparent' : tema.borda,
    cabecalhoFundo: config.corDoCabecalho || estilo.cabecalho || (escuro ? '#1E293B' : '#F3F4F6'),
    cabecalhoTexto: config.corDoTextoDoCabecalho || tema.texto,
    zebra: config.corDaZebra || estilo.zebra || (escuro ? '#152133' : '#FAFAFA'),
    usarZebra: !!(estilo.zebraSempre || estilo.zebra || config.corDaZebra),
    hover: config.corDoHover || (escuro ? '#243245' : '#EFF6FF'),
    selecao: config.corDaSelecao || (escuro ? '#1E3A5F' : '#DBEAFE'),
    bordasVerticais: config.mostrarBordasVerticais !== false && !estilo.semBordas,
    bordasHorizontais: config.mostrarBordasHorizontais !== false && !estilo.semBordas,
    raio: Number(config.raioDaBorda) || 0,
    grade: !!estilo.grade,
    cartao: !!estilo.cartao,
    escuro,
    // Padding horizontal (8+8) + borda, para medir texto (v3.8).
    folgaDaCelula: 18,
  };
}

/**
 * Ordena os índices das linhas conforme o estado de ordenação.
 * Suporta várias colunas (shift+clique).
 */
export function ordenarIndices(indices, colunas, ordenacao, modelo) {
  if (!ordenacao || !ordenacao.length) return indices;
  const porId = new Map(colunas.map((c) => [c.id, c]));
  const criterios = ordenacao.map((o) => ({ coluna: porId.get(o.colunaId), direcao: o.direcao })).filter((c) => c.coluna);
  if (!criterios.length) return indices;

  const copia = indices.slice();
  copia.sort((ia, ib) => {
    for (const { coluna, direcao } of criterios) {
      const linhaA = modelo.linhas[ia];
      const linhaB = modelo.linhas[ib];
      let r;
      if (coluna.ehMedida) {
        const a = coluna.valorNumerico(linhaA);
        const b = coluna.valorNumerico(linhaB);
        r = compararNumeros(a, b);
      } else {
        const a = coluna.texto(linhaA, '');
        const b = coluna.texto(linhaB, '');
        r = compararTextos(a, b);
      }
      if (r !== 0) return direcao === 'desc' ? -r : r;
    }
    return 0;
  });
  return copia;
}

function compararNumeros(a, b) {
  const aNulo = a === null || a === undefined || Number.isNaN(a);
  const bNulo = b === null || b === undefined || Number.isNaN(b);
  if (aNulo && bNulo) return 0;
  if (aNulo) return 1; // nulos sempre por último
  if (bNulo) return -1;
  return a - b;
}

function compararTextos(a, b) {
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

/** Aplica a busca global, devolvendo os índices que casam. */
/**
 * Busca geral (5.3, v3): "contém" em qualquer posição, várias palavras,
 * "frase exata", -exclusão (ver busca.js). `config` traz as opções da
 * busca: modo (todas/qualquer), colunas e texto formatado × valor bruto.
 */
export function filtrarIndices(indices, colunas, termo, modelo, config = {}) {
  const busca = criarBusca(termo, { modo: config.modoDaBusca === 'qualquer' ? 'qualquer' : 'todas' });
  if (busca.vazia) return indices;
  const alvo = colunasDaBusca(colunas, config.colunasDaBusca);
  const bruto = config.buscarEm === 'bruto';
  const textoDe = (coluna, linha) => {
    if (!bruto) return coluna.texto(linha, '');
    const celula = coluna.celula(linha);
    const v = celula ? celula.value : coluna.ehMedida ? coluna.valorNumerico(linha) : null;
    return v === null || v === undefined ? '' : String(v);
  };
  return indices.filter((i) => {
    const linha = modelo.linhas[i];
    return busca.casa(alvo.map((coluna) => textoDe(coluna, linha)));
  });
}

/** Agregações usadas na linha de totais. */
export function agregar(valores, tipo) {
  const limpos = valores.filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  if (!limpos.length) return null;
  switch (tipo) {
    case 'media':
      return limpos.reduce((a, b) => a + b, 0) / limpos.length;
    case 'minimo':
      return Math.min(...limpos);
    case 'maximo':
      return Math.max(...limpos);
    case 'contagem':
      return limpos.length;
    case 'contagemDistinta':
      return new Set(limpos).size;
    case 'mediana': {
      const ord = limpos.slice().sort((a, b) => a - b);
      const meio = Math.floor(ord.length / 2);
      return ord.length % 2 ? ord[meio] : (ord[meio - 1] + ord[meio]) / 2;
    }
    case 'soma':
    default:
      return limpos.reduce((a, b) => a + b, 0);
  }
}

/**
 * Desenha a tabela inteira.
 *
 * @param {object} params
 */
export function desenharTabela(params) {
  const {
    ctx,
    colunas,
    gruposDePivo,
    temPivo,
    visual,
    estado,
    aoOrdenar,
    aoBuscar,
    aoSelecionarLinha,
    aoRedimensionar,
    aoRedefinirLargura,
    aoExportar,
    aoAlternarGrupo,
    aoFiltrarColuna,
    aoMenuDeContexto,
  } = params;
  // 5.2 (v3): a entrada animada das linhas só vale para o PRIMEIRO desenho
  // da janela depois de carregar, ordenar, filtrar ou buscar. Selecionar,
  // redimensionar e — principalmente — ROLAR não animam.
  let animarProximaJanela = params.animarEntrada !== false;
  // Mutáveis: busca e filtros trocam linhas, totais e pintor SEM refazer o
  // cabeçalho e a barra (ver `atualizarDados` no fim) — é o que mantém o
  // foco e o cursor no campo enquanto o usuário digita.
  let { itens, indicesDeDados, pintarCelula } = params;
  const { modelo, config, tema, raiz } = ctx;

  // Limpa ANTES de injetar o CSS. (A ordem era a inversa: o limpar apagava
  // o <style> recém-injetado e a tabela ficava sem CSS no Looker — sem
  // overflow:auto não havia rolagem, sem @keyframes não havia animação.)
  limpar(raiz);
  injetarEstilo(raiz, CSS + cssDasCelulas(), 'tc');

  const layout = layoutEscolhido(config);
  const container = criarEl('div', { classe: `tc-raiz tc-layout-${layout}${visual.denso ? ' tc-denso' : ''}`, pai: raiz });
  container.style.background = visual.fundo;
  container.style.color = visual.texto;
  container.style.fontSize = `${visual.tamanhoFonte}px`;
  if (visual.cartao) {
    container.style.boxShadow = tema.sombra;
    container.style.borderRadius = `${Math.max(4, visual.raio)}px`;
  }

  // ---------------- Barra superior ----------------
  // "Mostrar contagem de linhas" (v3.7) desligada: sem o resumo; se a barra
  // ficaria vazia, ela nem é criada (a área da tabela cresce).
  const mostrarResumo = config.mostrarResumoDeLinhas !== false;
  const mostrarBarra =
    config.mostrarBusca !== false ||
    config.permitirExportarCsv !== false ||
    (config.permitirSelecionarLinhas !== false && mostrarResumo);
  let resumoEl = null;
  if (mostrarBarra) {
    const barra = criarEl('div', { classe: 'tc-barra', pai: container });

    if (config.mostrarBusca !== false) {
      const busca = criarEl('input', { pai: barra });
      prepararCampo(busca, estado, 'busca', 'Buscar em todas as colunas');
      busca.type = 'search';
      busca.placeholder = 'Buscar em todas as colunas…';
      busca.value = estado.busca || '';
      busca.style.borderColor = visual.borda;
      busca.style.background = visual.fundo;
      busca.style.color = visual.texto;
      ctx.eventos.on(busca, 'input', (ev) => aoBuscar(ev.target.value));
    }

    if (config.permitirExportarCsv !== false) {
      const botao = criarEl('button', { pai: barra, texto: 'Exportar CSV' });
      botao.style.borderColor = visual.borda;
      botao.style.color = visual.texto;
      ctx.eventos.on(botao, 'click', () => aoExportar());
    }

    if (mostrarResumo) resumoEl = criarEl('div', { classe: 'tc-resumo', pai: barra });
  }

  // ---------------- Área de rolagem + tabela ----------------
  const rolagem = criarEl('div', { classe: 'tc-rolagem', pai: container });
  const tabela = criarEl('table', {
    classe: `tc-tabela${config.quebrarTexto === 'quebrar' ? ' tc-quebrar' : ''}${config.cabecalhoVertical ? ' tc-vertical' : ''}`,
    pai: rolagem,
  });

  const colunasVisiveis = colunas.filter((c) => c.visivel);
  const fixas = Math.max(0, Math.min(Number(config.colunasFixasAEsquerda) || 0, colunasVisiveis.length));

  // "Super compacto sem cabeçalho" (v3.8).
  const semCabecalho = layout === 'supercompacto' && config.ocultarCabecalhoNoSuperCompacto === true;
  // Altura total do cabeçalho (para a conta da virtualização).
  const linhasDeCabecalho = semCabecalho
    ? 0
    : (temPivo ? 2 : 1) + (config.mostrarFiltrosPorColuna ? 1 : 0) + (layout === 'planilha' ? 1 : 0);
  const alturaCabecalhoTotal = linhasDeCabecalho * visual.alturaCabecalho;

  // Larguras (v3.8): UM plano por desenho (larguras.js) — <col>, largura da
  // tabela e deslocamentos das congeladas saem dele. Sem nada configurado,
  // é o da v3.7. Se algo falhar, as larguras de sempre.
  const plano = planoDeLarguras({
    colunasVisiveis, config, estado, ctx, rolagem, itens, visual, alturaCabecalhoTotal,
    layout,
    medirNumero: (coluna) =>
      larguraDoConteudo(coluna, {
        modelo, indices: indicesDeDados, textoNulo: params.textoNulo, tamanhoFonte: visual.tamanhoFonte, folga: visual.folgaDaCelula,
      }),
    // Super compacto: maior texto entre cabeçalho (negrito) e amostra das linhas.
    medirPreferida: (coluna) =>
      Math.max(
        semCabecalho ? 0 : Math.ceil(larguraDoTexto(coluna.rotulo, visual.tamanhoFonte, { negrito: true }) + visual.folgaDaCelula),
        larguraDoConteudo(coluna, {
          modelo, indices: indicesDeDados, textoNulo: params.textoNulo, tamanhoFonte: visual.tamanhoFonte, folga: visual.folgaDaCelula, limite: 300,
        })
      ),
  });
  const larguras = plano.larguras;
  if (plano.larguraDaTabela !== null) tabela.style.width = `${plano.larguraDaTabela}px`;
  // Exata e super compacto: sem o min-width:100% (não estica; à esquerda).
  if (plano.modo === 'exato' || plano.modo === 'super') tabela.classList.add('tc-exata');
  escreverDebugDasLarguras(config, estado, plano, params.avisosDeLargura || []);
  const deslocamentos = calcularDeslocamentos(colunasVisiveis, fixas, !!config.mostrarNumeroDaLinha, larguras);

  // <colgroup> garante largura estável mesmo com virtualização.
  const colgroup = criarEl('colgroup', { pai: tabela });
  if (config.mostrarNumeroDaLinha) {
    const col = criarEl('col', { pai: colgroup });
    col.style.width = `${LARGURA_DO_NUMERO_DA_LINHA}px`;
  }
  const colPorId = new Map();
  colunasVisiveis.forEach((coluna, i) => {
    const col = criarEl('col', { pai: colgroup });
    col.style.width = `${larguras[i]}px`;
    colPorId.set(coluna.id, col);
  });

  // Arraste da alça (3.3, v3.8): mexe só no <col> durante o movimento.
  const arraste = criarControleDoArraste({ tabela, colunasVisiveis, larguras, colPorId, deslocamentos, fixas, config });

  // ---------------- Cabeçalho ----------------
  const thead = semCabecalho ? null : criarEl('thead', { pai: tabela });
  if (thead) construirCabecalho({
    thead,
    colunasVisiveis,
    gruposDePivo,
    temPivo,
    visual,
    config,
    estado,
    deslocamentos,
    fixas,
    ctx,
    aoOrdenar,
    aoRedimensionar,
    aoRedefinirLargura,
    aoFiltrarColuna,
    arraste,
  });

  // ---------------- Corpo (virtualizado) ----------------
  const tbody = criarEl('tbody', { pai: tabela });

  // ---------------- Rodapé (totais) ----------------
  const tfoot = config.mostrarTotais !== false ? criarEl('tfoot', { pai: tabela }) : null;
  function desenharRodape() {
    if (!tfoot) return;
    limpar(tfoot);
    construirRodape({
      tfoot, colunasVisiveis, indicesVisiveis: indicesDeDados, visual, config, deslocamentos, fixas, modelo,
    });
  }
  desenharRodape();

  const estadoDeDesenho = {
    rolagem,
    tbody,
    colunasVisiveis,
    deslocamentos,
    fixas,
    alturaCabecalhoTotal,
    // Posição desejada no primeiro desenho (restaurada de uma atualização
    // anterior): o corpo ainda está vazio, então o navegador cortaria o
    // scrollTop se ele fosse aplicado antes de existir conteúdo.
    topoDesejado: estado.rolagemTopo || 0,
    janelaAtual: null,
    // "Se não couber" por coluna (3.4): modo por id (só os não herdados).
    excesso: modosDeExcesso(colunasVisiveis),
    // Números que não cabem no máximo (3.2): largura da coluna, por id.
    limitesDoNumero: new Map(colunasVisiveis.map((c, i) => [c.id, (plano.limitesDoNumero && plano.limitesDoNumero[i]) || 0])),
    // Layout "Ranking" (5.5, v3): maior |valor| por coluna, para as barras.
    barras: layout === 'ranking' ? new Map() : null,
    itensDasBarras: null,
  };

  function desenharJanela({ forcar = true } = {}) {
    // Realce do trecho buscado (5.3, v3), só nas colunas que a busca olha.
    const busca = criarBusca(estado.busca, { modo: config.modoDaBusca === 'qualquer' ? 'qualquer' : 'todas' });
    estadoDeDesenho.realce =
      config.realcarBusca !== false && busca.trechos.length && config.buscarEm !== 'bruto'
        ? { trechos: busca.trechos, colunas: new Set(colunasDaBusca(colunasVisiveis, config.colunasDaBusca).map((c) => c.id)) }
        : null;
    const animar = animarProximaJanela;
    animarProximaJanela = false;
    const desenhou = desenharLinhasVisiveis({
      forcar,
      animar,
      ctx,
      estadoDeDesenho,
      itens,
      visual,
      config,
      estado,
      modelo,
      aoSelecionarLinha,
      aoAlternarGrupo,
      aoMenuDeContexto,
      pintarCelula,
    });
    if (desenhou && resumoEl) atualizarResumo(resumoEl, indicesDeDados, estado, colunasVisiveis, modelo);
  }

  // Rolagem: guarda a posição e redesenha SÓ se a janela de linhas mudou
  // (rolagem horizontal ou dentro da margem não recria nada), sem animação
  // e sem destaque de valor.
  ctx.eventos.on(rolagem, 'scroll', () => {
    estado.rolagemTopo = rolagem.scrollTop;
    estado.rolagemEsquerda = rolagem.scrollLeft;
    desenharJanela({ forcar: false });
  });

  desenharJanela();
  estadoDeDesenho.topoDesejado = 0;

  if (estado.rolagemTopo) rolagem.scrollTop = estado.rolagemTopo;
  if (estado.rolagemEsquerda) rolagem.scrollLeft = estado.rolagemEsquerda;

  /**
   * Troca as linhas (busca/filtro) sem recriar cabeçalho, barra e campos.
   */
  function atualizarDados(novosItens, novosIndices, novoPintor) {
    itens = novosItens;
    indicesDeDados = novosIndices;
    if (novoPintor) pintarCelula = novoPintor;
    desenharRodape();
    rolagem.scrollTop = 0;
    estado.rolagemTopo = 0;
    animarProximaJanela = true; // busca/filtro: as linhas novas entram animadas
    desenharJanela();
  }

  return { rolagem, tabela, tbody, redesenharJanela: desenharJanela, atualizarDados };
}

/**
 * Plano de larguras do desenho (larguras.js), medindo o contêiner só se o
 * plano precisar. Nunca lança: se falhar, as larguras de sempre (v3.7).
 */
function planoDeLarguras({ colunasVisiveis, config, estado, ctx, rolagem, itens, visual, alturaCabecalhoTotal, medirNumero, medirPreferida, layout }) {
  try {
    return planejarLarguras({
      colunasVisiveis,
      config,
      estado,
      medirNumero,
      medirPreferida,
      layout,
      tamanhoFonte: visual.tamanhoFonte,
      folga: visual.folgaDaCelula,
      temNumeroDeLinha: !!config.mostrarNumeroDaLinha,
      medirLarguraUtil: () =>
        larguraUtil(rolagem, ctx, alturaCabecalhoTotal + (itens ? itens.length : 0) * visual.alturaLinha + visual.alturaLinha),
    });
  } catch (_) {
    return { modo: 'auto', larguras: colunasVisiveis.map((c) => c.largura), larguraDaTabela: null, linhas: [], limitesDoNumero: [] };
  }
}

/**
 * Largura útil da área de rolagem: a do contêiner, menos a barra vertical
 * quando o conteúdo vai passar da altura visível. Sem medida (tile oculto),
 * a largura do tile; sem nada, 0.
 */
export function larguraUtil(rolagem, ctx, alturaDoConteudo) {
  let largura = Number(rolagem && rolagem.clientWidth) || 0;
  if (!largura) largura = Number(ctx && ctx.largura) || 0;
  const alturaVisivel = Number(rolagem && rolagem.clientHeight) || 0;
  if (alturaVisivel && alturaDoConteudo > alturaVisivel) largura -= larguraDaBarra(rolagem);
  return Math.max(0, largura);
}

/** Largura da barra de rolagem vertical do navegador (px; 0 sem layout). */
function larguraDaBarra(rolagem) {
  try {
    const prova = rolagem.ownerDocument.createElement('div');
    prova.style.cssText = 'position:absolute;top:0;left:0;width:100px;height:40px;overflow:scroll;visibility:hidden;';
    rolagem.appendChild(prova);
    const barra = (Number(prova.offsetWidth) || 0) - (Number(prova.clientWidth) || 0);
    rolagem.removeChild(prova);
    return barra > 0 && barra < 40 ? barra : 0;
  } catch (_) {
    return 0;
  }
}

/** Deslocamento horizontal acumulado das colunas fixas (larguras do plano). */
function calcularDeslocamentos(colunasVisiveis, fixas, temNumeroDeLinha, larguras = null) {
  const saida = new Map();
  let acumulado = temNumeroDeLinha ? LARGURA_DO_NUMERO_DA_LINHA : 0;
  for (let i = 0; i < colunasVisiveis.length; i++) {
    if (i < fixas) {
      saida.set(colunasVisiveis[i].id, acumulado);
      acumulado += larguras ? larguras[i] : colunasVisiveis[i].largura;
    }
  }
  saida.set('__numeroDeLinha__', 0);
  return saida;
}

function aplicarEstiloDeCabecalho(th, visual, config, topo) {
  th.style.background = visual.cabecalhoFundo;
  th.style.color = visual.cabecalhoTexto;
  th.style.height = `${visual.alturaCabecalho}px`;
  th.style.borderBottom = `2px solid ${visual.borda}`;
  if (visual.bordasVerticais) th.style.borderRight = `1px solid ${visual.borda}`;
  th.style.top = config.cabecalhoFixo === false ? '' : `${topo}px`;
  if (config.cabecalhoFixo === false) th.style.position = 'static';
}

function construirCabecalho({
  thead,
  colunasVisiveis,
  gruposDePivo,
  temPivo,
  visual,
  config,
  estado,
  deslocamentos,
  fixas,
  ctx,
  aoOrdenar,
  aoRedimensionar,
  aoRedefinirLargura,
  aoFiltrarColuna,
  arraste,
}) {
  // --- Layout "Planilha" (5.5, v3): linha de letras de coluna no topo ---
  const planilha = layoutEscolhido(config) === 'planilha';
  const dt = planilha ? visual.alturaCabecalho : 0;
  if (planilha) {
    const trLetras = criarEl('tr', { pai: thead, classe: 'tc-letras' });
    if (config.mostrarNumeroDaLinha) {
      const th = criarEl('th', { pai: trLetras });
      aplicarEstiloDeCabecalho(th, visual, config, 0);
    }
    colunasVisiveis.forEach((coluna, i) => {
      const th = criarEl('th', { pai: trLetras, classe: 'tc-centro', texto: letraDaColuna(i) });
      aplicarEstiloDeCabecalho(th, visual, config, 0);
      th.style.fontWeight = '400';
      th.style.opacity = '.75';
      if (i < fixas) {
        th.classList.add('tc-fixa');
        th.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
      }
    });
  }

  // --- Linha 1: grupos do pivô (só quando há pivô) ---
  if (temPivo) {
    const trGrupo = criarEl('tr', { pai: thead });

    if (config.mostrarNumeroDaLinha) {
      const th = criarEl('th', { pai: trGrupo });
      th.rowSpan = 2;
      aplicarEstiloDeCabecalho(th, visual, config, dt);
    }

    // Cada dimensão ganha seu próprio cabeçalho atravessando os dois níveis,
    // senão o nome da coluna sumiria quando há pivô.
    colunasVisiveis.forEach((coluna, i) => {
      if (coluna.tipo !== 'dimensao' && !coluna.soltaNoCabecalho) return;
      const th = criarThDeColuna({ coluna, indice: i, topo: dt, visual, config, estado, deslocamentos, fixas, ctx, aoOrdenar, aoRedimensionar, aoRedefinirLargura, arraste });
      th.rowSpan = 2;
      trGrupo.appendChild(th);
    });

    for (const grupo of gruposDePivo) {
      const visiveisDoGrupo = grupo.colunas.filter((c) => c.visivel);
      if (!visiveisDoGrupo.length) continue;
      const th = criarEl('th', { pai: trGrupo, classe: 'tc-centro' });
      th.colSpan = visiveisDoGrupo.length;
      aplicarEstiloDeCabecalho(th, visual, config, dt);
      criarEl('span', { classe: 'tc-th-conteudo', texto: grupo.rotulo, pai: th });
      th.title = grupo.rotulo;
    }
  }

  // --- Linha 2 (ou única): colunas ---
  const tr = criarEl('tr', { pai: thead });
  const topo = (temPivo ? visual.alturaCabecalho : 0) + dt;

  if (config.mostrarNumeroDaLinha && !temPivo) {
    const th = criarEl('th', { pai: tr, texto: '#' });
    aplicarEstiloDeCabecalho(th, visual, config, topo);
  }

  for (let i = 0; i < colunasVisiveis.length; i++) {
    const coluna = colunasVisiveis[i];
    // Com pivô, as dimensões já saíram no nível de cima com rowSpan=2.
    if (temPivo && (coluna.tipo === 'dimensao' || coluna.soltaNoCabecalho)) continue;
    tr.appendChild(
      criarThDeColuna({ coluna, indice: i, topo, visual, config, estado, deslocamentos, fixas, ctx, aoOrdenar, aoRedimensionar, aoRedefinirLargura, arraste })
    );
  }

  // --- Linha de filtros por coluna (opcional) ---
  if (!config.mostrarFiltrosPorColuna) return;

  const trFiltros = criarEl('tr', { pai: thead });
  const topoDosFiltros = topo + visual.alturaCabecalho;

  if (config.mostrarNumeroDaLinha) {
    const th = criarEl('th', { pai: trFiltros });
    aplicarEstiloDeCabecalho(th, visual, config, topoDosFiltros);
  }

  colunasVisiveis.forEach((coluna, i) => {
    const th = criarEl('th', { pai: trFiltros });
    aplicarEstiloDeCabecalho(th, visual, config, topoDosFiltros);
    if (i < fixas) {
      th.classList.add('tc-fixa');
      th.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
      th.style.position = 'sticky';
    }

    const campo = criarEl('input', { classe: 'tc-filtro', pai: th });
    prepararCampo(campo, estado, `filtro-${i}`, `Filtrar a coluna ${coluna.rotulo || coluna.id}`);
    campo.type = 'text';
    // Em coluna de medida dá para escrever ">100", "<=5" ou "=3".
    campo.placeholder = coluna.ehMedida ? 'ex.: >100' : 'filtrar…';
    campo.value = estado.filtros[coluna.id] || '';
    campo.style.borderColor = visual.borda;
    campo.style.background = visual.fundo;
    campo.style.color = visual.texto;
    ctx.eventos.on(campo, 'input', (ev) => aoFiltrarColuna(coluna.id, ev.target.value));
    ctx.eventos.on(campo, 'click', (ev) => ev.stopPropagation());
  });
}

/** Monta o `<th>` de uma coluna (rótulo, seta de ordenação e alça de largura). */
function criarThDeColuna({ coluna, indice, topo, visual, config, estado, deslocamentos, fixas, ctx, aoOrdenar, aoRedimensionar, aoRedefinirLargura, arraste }) {
  const th = criarEl('th');
  aplicarEstiloDeCabecalho(th, visual, config, topo);
  th.style.textAlign = coluna.alinhamento;

  if (indice < fixas) {
    th.classList.add('tc-fixa');
    th.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
    th.style.position = 'sticky';
  }

  const conteudo = criarEl('span', { classe: 'tc-th-conteudo', pai: th });
  definirTexto(conteudo, coluna.rotulo);
  th.title = coluna.rotuloOriginal;

  const posicao = (estado.ordenacao || []).findIndex((o) => o.colunaId === coluna.id);
  if (posicao >= 0) {
    const o = estado.ordenacao[posicao];
    const seta = criarEl('span', { classe: 'tc-seta', pai: conteudo });
    definirTexto(seta, `${o.direcao === 'desc' ? '▼' : '▲'}${estado.ordenacao.length > 1 ? ` ${posicao + 1}` : ''}`);
  }

  if (config.permitirOrdenar !== false) {
    th.classList.add('tc-ordenavel');
    ctx.eventos.on(th, 'click', (ev) => {
      // O clique que encerra um arraste da alça não ordena (3.3, v3.8).
      if (estado.fimDoArraste && Date.now() - estado.fimDoArraste < 400) return;
      aoOrdenar(coluna.id, ev.shiftKey);
    });
  }
  if (arraste) arraste.registrarTh(coluna.id, th);

  if (config.permitirRedimensionarColunas !== false) {
    const alca = criarEl('div', { classe: 'tc-alca', pai: th });
    ligarAlca({ alca, coluna, ctx, estado, arraste, aoRedimensionar, aoRedefinirLargura });
  }

  return th;
}

/**
 * Alça de largura (3.3, v3.8). Até a v3.7 cada `pointermove` chamava
 * `aoRedimensionar` → `desenhar()`, que recriava a tabela e destruía a alça
 * no 1º movimento (a captura do ponteiro se perdia). Agora: durante o
 * arraste só o <col> (e a largura da tabela) mudam; ao soltar, o arraste é
 * guardado e há UM redesenho. Duplo clique: volta à opção ou ao padrão.
 */
function ligarAlca({ alca, coluna, ctx, estado, arraste, aoRedimensionar, aoRedefinirLargura }) {
  let sessao = null;
  const parar = (ev) => {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  };
  const terminar = (ev, gravar) => {
    if (!sessao) return;
    const atual = sessao;
    sessao = null;
    alca.classList.remove('tc-alca-ativa');
    estado.fimDoArraste = Date.now();
    try {
      if (ev && ev.pointerId !== undefined) alca.releasePointerCapture(ev.pointerId);
    } catch (_) {
      /* ignora */
    }
    if (gravar && atual.mudou()) aoRedimensionar(coluna.id, atual.largura());
    else atual.desfazer();
  };
  ctx.eventos.on(alca, 'pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    parar(ev);
    ev.preventDefault();
    try {
      sessao = arraste ? arraste.iniciar(coluna, Number(ev.clientX) || 0) : null;
    } catch (_) {
      sessao = null;
    }
    if (!sessao) return;
    alca.classList.add('tc-alca-ativa');
    try {
      if (ev.pointerId !== undefined) alca.setPointerCapture(ev.pointerId);
    } catch (_) {
      /* sem captura: os eventos seguem na alça enquanto o ponteiro estiver nela */
    }
  });
  ctx.eventos.on(alca, 'pointermove', (ev) => {
    if (!sessao) return;
    parar(ev);
    try {
      sessao.mover(Number(ev.clientX) || 0);
    } catch (_) {
      /* ignora */
    }
  });
  ctx.eventos.on(alca, 'pointerup', (ev) => {
    parar(ev);
    terminar(ev, true);
  });
  ctx.eventos.on(alca, 'lostpointercapture', (ev) => terminar(ev, true));
  ctx.eventos.on(alca, 'pointercancel', (ev) => terminar(ev, false));
  ctx.eventos.on(alca, 'click', parar);
  ctx.eventos.on(alca, 'dblclick', (ev) => {
    parar(ev);
    ev.preventDefault();
    estado.fimDoArraste = Date.now();
    if (typeof aoRedefinirLargura === 'function') aoRedefinirLargura(coluna.id);
  });
}

const pxDe = (v) => Number(String(v || '').replace('px', '')) || 0;

/**
 * Controle do arraste de UM desenho: conhece os <col>, a tabela, os <th>
 * e as células congeladas. `iniciar` devolve a sessão do arraste.
 */
function criarControleDoArraste({ tabela, colunasVisiveis, larguras, colPorId, deslocamentos, fixas, config }) {
  const thPorId = new Map();
  return {
    registrarTh(id, th) {
      thPorId.set(id, th);
    },
    iniciar(coluna, x0) {
      const col = colPorId.get(coluna.id);
      if (!col) return null;
      // Tabela ainda em layout automático (nada configurado): congela a
      // geometria atual em larguras fixas, senão a mudança não apareceria.
      if (!tabela.style.width) {
        // Mede TUDO antes de escrever: cada escrita refaz o layout.
        const medidas = colunasVisiveis.map((c, i) => {
          const th = thPorId.get(c.id);
          const medida = th && typeof th.getBoundingClientRect === 'function' ? th.getBoundingClientRect().width : 0;
          return Math.round(medida > 0 ? medida : larguras[i]);
        });
        let soma = config.mostrarNumeroDaLinha ? LARGURA_DO_NUMERO_DA_LINHA : 0;
        colunasVisiveis.forEach((c, i) => {
          const alvo = colPorId.get(c.id);
          if (alvo) alvo.style.width = `${medidas[i]}px`;
          soma += medidas[i];
        });
        tabela.style.width = `${soma}px`;
      }
      // Sem o min-width:100% durante o arraste: a coluna encolhe de verdade
      // (a folga volta a ser repartida no redesenho ao soltar).
      const minimoAntes = tabela.style.minWidth;
      tabela.style.minWidth = '0px';
      const indice = colunasVisiveis.indexOf(coluna);
      const inicio = pxDe(col.style.width) || larguras[indice] || coluna.largura;
      const tabelaInicio = pxDe(tabela.style.width);
      const { baixo, alto } = faixaDoArraste(coluna, config);
      // Congeladas à direita da coluna arrastada acompanham.
      const fixasDepois = [];
      if (indice >= 0 && indice < fixas) {
        const meu = deslocamentos.get(coluna.id) || 0;
        for (const el of Array.from(tabela.querySelectorAll('.tc-fixa'))) {
          const left = pxDe(el.style.left);
          if (left > meu) fixasDepois.push([el, left]);
        }
      }
      let atual = inicio;
      const aplicar = (largura) => {
        atual = Math.round(largura);
        const delta = atual - inicio;
        col.style.width = `${atual}px`;
        if (tabelaInicio) tabela.style.width = `${tabelaInicio + delta}px`;
        for (const [el, left] of fixasDepois) el.style.left = `${left + delta}px`;
      };
      return {
        mover(x) {
          aplicar(Math.min(alto, Math.max(baixo, inicio + (x - x0))));
        },
        largura: () => atual,
        mudou: () => atual !== inicio,
        desfazer() {
          aplicar(inicio);
          tabela.style.minWidth = minimoAntes;
        },
      };
    },
  };
}

function construirRodape({ tfoot, colunasVisiveis, indicesVisiveis, visual, config, estado, deslocamentos, fixas, modelo }) {
  const tr = criarEl('tr', { pai: tfoot });
  const formatadorSimples = criarFormatadorNumerico({ estilo: 'auto', casas: 2 });

  if (config.mostrarNumeroDaLinha) {
    const td = criarEl('td', { pai: tr });
    estiloDeRodape(td, visual, config);
  }

  let primeiraDimensao = true;
  for (let i = 0; i < colunasVisiveis.length; i++) {
    const coluna = colunasVisiveis[i];
    const td = criarEl('td', { pai: tr });
    estiloDeRodape(td, visual, config);
    td.style.textAlign = coluna.alinhamento;

    if (i < fixas) {
      td.classList.add('tc-fixa');
      td.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
      td.style.position = config.rodapeFixo === false ? 'sticky' : 'sticky';
    }

    if (typeof coluna.totalCalculado === 'function') {
      // Coluna calculada (5.4, v3): fórmula sobre os totais, ou vazio.
      definirTexto(td, coluna.totalCalculado(indicesVisiveis, agregar, config.agregacaoDoTotal || 'soma'));
    } else if (coluna.ehMedida) {
      // Preferimos o total que o próprio Looker mandou; se não houver,
      // calculamos (e o `index.js` avisa que o cálculo é nosso).
      const doLooker = modelo.totais.encontrados ? modelo.totais.porCampo[coluna.campo.nome] : null;
      let valor = null;
      if (doLooker && !coluna.chaveDoPivo) {
        valor = doLooker.value !== undefined ? Number(doLooker.value) : null;
      }
      if (valor === null || !Number.isFinite(valor)) {
        const valores = indicesVisiveis.map((idx) => coluna.valorNumerico(modelo.linhas[idx]));
        valor = agregar(valores, config.agregacaoDoTotal || 'soma');
      }
      definirTexto(td, valor === null ? '' : coluna.formatar ? coluna.formatar(valor) : formatadorSimples(valor));
    } else if (primeiraDimensao) {
      definirTexto(td, config.rotuloDoTotal || 'Total');
      primeiraDimensao = false;
    }
  }
}

function estiloDeRodape(td, visual, config) {
  td.style.background = visual.cabecalhoFundo;
  td.style.color = visual.cabecalhoTexto;
  // Com HTML do LookML (v3.6) as linhas crescem; o rodapé fica como era.
  td.style.height = `${visual.alturaDoRodape || visual.alturaLinha}px`;
  td.style.borderTop = `2px solid ${visual.borda}`;
  if (visual.bordasVerticais) td.style.borderRight = `1px solid ${visual.borda}`;
  if (config.rodapeFixo === false) td.style.position = 'static';
}

/**
 * Desenha só a janela de linhas visível (virtualização).
 *
 * 5.2 (v3): mede a posição ANTES de mexer no corpo e troca as linhas de uma
 * vez (fragmento + replaceChildren). Antes o corpo era esvaziado primeiro;
 * a leitura de `scrollTop`/`clientHeight` com o corpo vazio forçava um
 * layout em que o conteúdo não tinha altura, o navegador cortava o
 * scrollTop e a tabela "piscava em branco e voltava ao início".
 *
 * @returns {boolean} se redesenhou
 */
function desenharLinhasVisiveis({
  forcar = true,
  animar: animarEstaJanela = false,
  ctx,
  estadoDeDesenho,
  itens,
  visual,
  config,
  estado,
  modelo,
  aoSelecionarLinha,
  aoAlternarGrupo,
  aoMenuDeContexto,
  pintarCelula,
}) {
  const { rolagem, tbody: tbodyReal, colunasVisiveis, deslocamentos, fixas, alturaCabecalhoTotal } = estadoDeDesenho;
  const alturaLinha = visual.alturaLinha;
  const total = itens.length;

  // Medidas primeiro (corpo ainda intacto).
  const alturaUtil = rolagem.clientHeight || 400;
  const topoAtual = Math.max(rolagem.scrollTop || 0, estadoDeDesenho.topoDesejado || 0);

  // Margem da janela: 10 linhas, ou o equivalente em px com HTML (v3.6).
  const margem = visual.margemDeLinhas || 10;
  const deslocamento = Math.max(0, topoAtual - alturaCabecalhoTotal);
  let inicio = Math.max(0, Math.floor(deslocamento / alturaLinha) - margem);
  let fim = Math.min(total, inicio + Math.ceil(alturaUtil / alturaLinha) + margem * 2);

  // Paginação (se ligada) substitui a janela por um intervalo fixo.
  const porPagina = Number(config.linhasPorPagina) || 0;
  if (porPagina > 0) {
    const pagina = estado.pagina || 0;
    inicio = pagina * porPagina;
    fim = Math.min(total, inicio + porPagina);
  }

  // Rolagem que não muda a janela (horizontal, ou dentro da margem): nada a fazer.
  const chave = `${inicio}|${fim}|${total}`;
  if (!forcar && estadoDeDesenho.janelaAtual === chave) return false;
  estadoDeDesenho.janelaAtual = chave;

  // As linhas são montadas fora do documento e entram de uma vez.
  const tbody = document.createDocumentFragment();
  const trocar = () => {
    if (typeof tbodyReal.replaceChildren === 'function') tbodyReal.replaceChildren(tbody);
    else {
      limpar(tbodyReal);
      tbodyReal.appendChild(tbody);
    }
  };

  if (!total) {
    const tr = criarEl('tr', { pai: tbody });
    const td = criarEl('td', { pai: tr, classe: 'tc-vazio' });
    td.colSpan = colunasVisiveis.length + (config.mostrarNumeroDaLinha ? 1 : 0);
    const temFiltro = estado.busca || Object.values(estado.filtros).some((v) => v && v.trim());
    definirTexto(
      td,
      temFiltro ? 'Nenhuma linha encontrada para a busca.' : config.textoSemDados || 'Sem dados para exibir'
    );
    trocar();
    return true;
  }

  if (inicio > 0) tbody.appendChild(linhaEspacadora(inicio * alturaLinha, colunasVisiveis.length + 1));

  // "Ativar animações" (interruptor de todo gráfico, 2.7) também desliga a
  // entrada das linhas da tabela, que anima por conta própria.
  const animar =
    animarEstaJanela &&
    config.animacaoAtiva !== false &&
    config.animarEntradaDasLinhas !== false &&
    !preferindoMenosMovimento();

  for (let i = inicio; i < fim; i++) {
    const item = itens[i];

    if (item.tipo === 'grupo') {
      tbody.appendChild(
        linhaDeGrupo({ item, ctx, colunasVisiveis, visual, config, modelo, fixas, deslocamentos, aoAlternarGrupo })
      );
      continue;
    }

    const indiceDaLinha = item.indice;
    const linha = modelo.linhas[indiceDaLinha];
    const tr = criarEl('tr', { pai: tbody });
    tr.style.height = `${alturaLinha}px`;
    if (animar) {
      tr.classList.add('tc-entrando');
      tr.style.animationDelay = `${Math.min(140, (i - inicio) * 7)}ms`;
    }

    const selecionada = estado.selecionadas.has(indiceDaLinha);
    const zebrada = visual.usarZebra && i % 2 === 1;
    const fundoBase = selecionada ? visual.selecao : zebrada ? visual.zebra : 'transparent';
    if (fundoBase !== 'transparent') tr.style.background = fundoBase;

    if (config.permitirSelecionarLinhas !== false) {
      tr.classList.add('tc-selecionavel');
      ctx.eventos.on(tr, 'click', (ev) => {
        // Clique numa célula com drill tem prioridade; o handler da célula
        // chama stopPropagation.
        aoSelecionarLinha(indiceDaLinha, ev.ctrlKey || ev.metaKey || ev.shiftKey);
      });
    }

    if (config.destacarLinhaEColuna !== false) {
      ctx.eventos.on(tr, 'pointerenter', () => {
        tr.style.background = visual.hover;
      });
      ctx.eventos.on(tr, 'pointerleave', () => {
        tr.style.background = fundoBase === 'transparent' ? '' : fundoBase;
      });
    }

    if (config.mostrarNumeroDaLinha) {
      const td = criarEl('td', { pai: tr, classe: 'tc-numero-linha' });
      estiloDeCelula(td, visual, config);
      definirTexto(td, String(i + 1));
    }

    for (let c = 0; c < colunasVisiveis.length; c++) {
      const coluna = colunasVisiveis[c];
      const td = criarEl('td', { pai: tr });
      estiloDeCelula(td, visual, config);
      td.style.textAlign = coluna.alinhamento;
      if (coluna.ehMedida) td.classList.add('tc-num');

      if (c < fixas) {
        td.classList.add('tc-fixa');
        td.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
        td.style.background = fundoBase === 'transparent' ? visual.fundo : fundoBase;
      }

      // O conteúdo em si é desenhado por quem chamou (tipos de célula ricos
      // e regras de formatação condicional vivem no index.js).
      pintarCelula({
        td, coluna, linha, indiceDaLinha, visual, posicaoNaJanela: i,
        larguraDoNumero: estadoDeDesenho.limitesDoNumero.get(coluna.id) || 0,
      });
      // Célula com HTML do LookML (v3.6) não ganha realce: a busca olha o texto puro.
      if (estadoDeDesenho.realce && estadoDeDesenho.realce.colunas.has(coluna.id) && !td.classList.contains('tc-com-html')) {
        realcarTrechos(td, estadoDeDesenho.realce.trechos);
      }
      if (estadoDeDesenho.barras && coluna.ehMedida) barraNoFundo(td, coluna, linha, itens, modelo, estadoDeDesenho);
      const modoDeExcesso = estadoDeDesenho.excesso.get(coluna.id);
      if (modoDeExcesso) aplicarExcesso(td, modoDeExcesso, visual);

      if (aoMenuDeContexto) {
        ctx.eventos.on(td, 'contextmenu', (ev) => aoMenuDeContexto(ev, { coluna, linha, indiceDaLinha, td }));
      }
    }
  }

  if (fim < total && porPagina <= 0) {
    tbody.appendChild(linhaEspacadora((total - fim) * alturaLinha, colunasVisiveis.length + 1));
  }
  trocar();
  return true;
}

/**
 * Layout "Ranking" (5.5, v3): barra ao fundo da célula numérica, do
 * tamanho do |valor| em relação ao maior |valor| da coluna (linhas atuais).
 */
function barraNoFundo(td, coluna, linha, itens, modelo, estadoDeDesenho) {
  if (estadoDeDesenho.itensDasBarras !== itens) {
    estadoDeDesenho.barras.clear();
    estadoDeDesenho.itensDasBarras = itens;
  }
  if (!estadoDeDesenho.barras.has(coluna.id)) {
    let maior = 0;
    for (const it of itens) {
      if (it.tipo === 'grupo') continue;
      const v = coluna.valorNumerico(modelo.linhas[it.indice]);
      if (v !== null && Math.abs(v) > maior) maior = Math.abs(v);
    }
    estadoDeDesenho.barras.set(coluna.id, maior);
  }
  const maior = estadoDeDesenho.barras.get(coluna.id);
  const v = coluna.valorNumerico(linha);
  if (!maior || v === null) return;
  const pct = Math.max(0, Math.min(100, (Math.abs(v) / maior) * 100)).toFixed(1);
  const cor = comOpacidade(coluna.corDaBarra || '#4276BE', 0.22);
  td.classList.add('tc-com-barra');
  td.style.backgroundImage = `linear-gradient(90deg, ${cor} ${pct}%, transparent ${pct}%)`;
}

const MODOS_DE_EXCESSO = new Set(['truncar', 'quebrar', 'inicio']);

/** Modo "Se não couber" de cada coluna que não herda da tabela (3.4, v3.8). */
function modosDeExcesso(colunasVisiveis) {
  const saida = new Map();
  for (const c of colunasVisiveis) if (MODOS_DE_EXCESSO.has(c.aoExceder)) saida.set(c.id, c.aoExceder);
  return saida;
}

/** Linhas máximas ao quebrar (1 a 6; padrão 2). */
export function linhasAoQuebrar(config) {
  const n = Math.round(Number(config && config.linhasMaximasAoQuebrar));
  return Number.isFinite(n) && n >= 1 ? Math.min(6, n) : 2;
}

/**
 * Coluna com "Se não couber" = Quebrar linha (3.4, v3.8): a linha vira
 * `alturaDaLinha × N`, FIXA e igual para todas (a virtualização depende
 * disso). O rodapé fica com a altura de sempre. Sem nenhuma coluna
 * quebrando, nada muda. Nunca lança.
 */
export function aplicarQuebraNaAltura(visual, colunasVisiveis, config) {
  try {
    if (!(colunasVisiveis || []).some((c) => c.aoExceder === 'quebrar')) return;
    const n = linhasAoQuebrar(config);
    visual.linhasAoQuebrar = n;
    visual.alturaDoRodape = visual.alturaLinha;
    visual.alturaLinha = visual.alturaLinha * n;
  } catch (_) {
    /* fica a altura de sempre */
  }
}

/**
 * Aplica o "Se não couber" na célula. Quebrar: o conteúdo vai para um
 * `.tc-clamp` com `-webkit-line-clamp` (texto além de N linhas termina em
 * reticências; o texto inteiro já está no `title`). Célula com HTML ou com
 * desenho rico (barra, imagem, gráfico) só ganha a classe.
 */
function aplicarExcesso(td, modo, visual) {
  try {
    td.classList.add(`tc-ex-${modo}`);
    if (modo !== 'quebrar' || td.classList.contains('tc-com-html')) return;
    if (td.querySelector('div, img, svg, canvas, table')) return;
    const n = visual.linhasAoQuebrar || 2;
    const clamp = td.ownerDocument.createElement('div');
    clamp.className = 'tc-clamp';
    clamp.style.setProperty('-webkit-line-clamp', String(n));
    const alturaDaLinha = Math.floor((visual.alturaLinha - 2) / n);
    clamp.style.lineHeight = `${Math.max(10, Math.min(Math.round((visual.tamanhoFonte || 12) * 1.4), alturaDaLinha))}px`;
    while (td.firstChild) clamp.appendChild(td.firstChild);
    td.appendChild(clamp);
  } catch (_) {
    /* fica a célula como estava */
  }
}

/** Linha de cabeçalho de grupo, com o subtotal já embutido. */
function linhaDeGrupo({ item, ctx, colunasVisiveis, visual, config, modelo, fixas, deslocamentos, aoAlternarGrupo }) {
  const tr = criarEl('tr', { classe: 'tc-grupo' });
  tr.style.height = `${visual.alturaLinha}px`;
  tr.style.background = visual.escuro ? '#1B2738' : '#EEF2F7';
  tr.style.fontWeight = '600';

  if (config.mostrarNumeroDaLinha) {
    const td = criarEl('td', { pai: tr });
    estiloDeCelula(td, visual, config);
  }

  const mostrarSubtotais = config.mostrarSubtotais !== false;
  let primeira = true;

  colunasVisiveis.forEach((coluna, c) => {
    const td = criarEl('td', { pai: tr });
    estiloDeCelula(td, visual, config);
    td.style.textAlign = coluna.alinhamento;
    if (c < fixas) {
      td.classList.add('tc-fixa');
      td.style.left = `${deslocamentos.get(coluna.id) || 0}px`;
      td.style.background = tr.style.background;
    }

    if (primeira && !coluna.ehMedida) {
      primeira = false;
      td.style.paddingLeft = `${8 + item.nivel * 14}px`;
      const seta = criarEl('span', { classe: 'tc-seta-grupo', pai: td, texto: item.aberto ? '▾' : '▸' });
      seta.style.marginRight = '5px';
      const rotulo = criarEl('span', { pai: td, texto: `${item.rotulo} (${item.quantidade})` });
      rotulo.title = item.rotulo;
      td.classList.add('tc-selecionavel');
      ctx.eventos.on(td, 'click', (ev) => {
        ev.stopPropagation();
        aoAlternarGrupo(item.chave);
      });
      return;
    }

    if (coluna.ehMedida && mostrarSubtotais) {
      const valores = item.indices.map((i) => coluna.valorNumerico(modelo.linhas[i]));
      const valor = agregar(valores, config.agregacaoDoTotal || 'soma');
      definirTexto(td, valor === null ? '' : coluna.formatar ? coluna.formatar(valor) : String(valor));
    }
  });

  return tr;
}

function linhaEspacadora(altura, colSpan) {
  const tr = document.createElement('tr');
  tr.className = 'tc-espacador';
  tr.style.height = `${altura}px`;
  const td = document.createElement('td');
  td.colSpan = colSpan;
  tr.appendChild(td);
  return tr;
}

function estiloDeCelula(td, visual, config) {
  td.style.height = `${visual.alturaLinha}px`;
  if (visual.bordasHorizontais) td.style.borderBottom = `1px solid ${visual.borda}`;
  if (visual.bordasVerticais) td.style.borderRight = `1px solid ${visual.borda}`;
}

function atualizarResumo(resumoEl, indicesVisiveis, estado, colunasVisiveis, modelo) {
  const busca = String(estado.busca || '').trim();
  const partes = [
    busca
      ? `${indicesVisiveis.length.toLocaleString('pt-BR')} resultado(s) para "${busca}"`
      : `${indicesVisiveis.length.toLocaleString('pt-BR')} linha(s)`,
  ];
  if (estado.selecionadas.size) {
    partes.push(`${estado.selecionadas.size} selecionada(s)`);
    const primeiraMedida = colunasVisiveis.find((c) => c.ehMedida);
    if (primeiraMedida) {
      const valores = Array.from(estado.selecionadas).map((i) => primeiraMedida.valorNumerico(modelo.linhas[i]));
      const soma = agregar(valores, 'soma');
      if (soma !== null) {
        partes.push(`soma de ${primeiraMedida.rotulo}: ${primeiraMedida.formatar ? primeiraMedida.formatar(soma) : soma}`);
      }
    }
  }
  definirTexto(resumoEl, partes.join(' · '));
}

/** Monta o CSV a partir das linhas visíveis (sem rede: Blob + URL local). */
export function montarCsv(colunasVisiveis, indicesVisiveis, modelo, textoNulo) {
  const escapar = (v) => {
    const t = v === null || v === undefined ? '' : String(v);
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const linhas = [colunasVisiveis.map((c) => escapar(c.rotulo)).join(';')];
  for (const indice of indicesVisiveis) {
    const linha = modelo.linhas[indice];
    linhas.push(colunasVisiveis.map((c) => escapar(c.texto(linha, textoNulo))).join(';'));
  }
  return linhas.join('\n');
}
