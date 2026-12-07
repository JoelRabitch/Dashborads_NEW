/**
 * larguras.js — largura das colunas da Tabela Completa (v3.8).
 *
 * Por que existe: até a v3.7 a largura de uma coluna era decidida em vários
 * lugares (`estado.larguras[id] || coluna.largura` no <col>, `coluna.largura`
 * nos deslocamentos das congeladas, `larguras[id]` no HTML) e a tabela usava
 * `width:max-content`, que faz o navegador IGNORAR o `table-layout:fixed`:
 * a opção "Largura" quase não fazia nada (ver LOG, v3.8).
 *
 * Aqui fica:
 *  - `larguraEfetiva`: a função ÚNICA de largura de uma coluna (arraste,
 *    opção ou padrão), usada por todos os pontos de cálculo;
 *  - `prepararArrastes`: os arrastes guardam a opção vigente e caem quando a
 *    opção da coluna muda (ou com "Limpar larguras arrastadas");
 *  - `planejarLarguras`: as larguras finais de um desenho e a largura da
 *    tabela.
 *
 * Sem nenhuma largura configurada nem arrastada, o plano é o da v3.7
 * (`modo: 'auto'`): mesmos <col>, tabela sem largura própria.
 */

/** Largura da coluna "#" (número da linha), px. */
export const LARGURA_DO_NUMERO_DA_LINHA = 46;
/** Menor largura de um arraste quando a coluna não tem mínimo próprio, px. */
export const MINIMO_DO_ARRASTE = 50;

/** Número > 0, ou 0. */
export function positivo(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Valor da opção `col_<id>_largura` da coluna (0 = sem opção). */
export function opcaoDeLargura(coluna) {
  return positivo(coluna && coluna.larguraDaOpcao);
}

/** Largura padrão da coluna (sem opção nem arraste). */
function larguraPadraoDe(coluna) {
  return positivo(coluna.larguraPadrao) || positivo(coluna.largura) || 130;
}

/** px do arraste guardado (formato novo `{px, opcao}` ou antigo: número). */
function pxDoArraste(valor) {
  if (typeof valor === 'number') return positivo(valor);
  return valor && typeof valor === 'object' ? positivo(valor.px) : 0;
}

/**
 * Arrastes guardados em `estado.larguras` (hipótese a): cada um guarda a
 * opção vigente quando foi feito. Se a opção da coluna mudou depois, o
 * arraste dessa coluna cai e a opção nova vale. Número puro (formato da
 * v3.7, em memória) é aceito e adotado com a opção atual. "Limpar larguras
 * arrastadas" ligada descarta todos. Nunca lança.
 */
export function prepararArrastes(estado, colunas, config) {
  try {
    if (!estado.larguras || typeof estado.larguras !== 'object' || (config && config.redefinirLarguras === true)) {
      estado.larguras = {};
      return;
    }
    const porId = new Map((colunas || []).map((c) => [c.id, c]));
    for (const id of Object.keys(estado.larguras)) {
      const coluna = porId.get(id);
      if (!coluna) continue; // a coluna pode voltar numa próxima consulta
      const valor = estado.larguras[id];
      const px = pxDoArraste(valor);
      const opcao = opcaoDeLargura(coluna);
      if (!px) delete estado.larguras[id];
      else if (typeof valor === 'number') estado.larguras[id] = { px, opcao };
      else if (valor.opcao !== opcao) delete estado.larguras[id];
    }
  } catch (_) {
    estado.larguras = {};
  }
}

/** Guarda um arraste (px final), com a opção vigente da coluna. */
export function guardarArraste(estado, coluna, px) {
  if (!estado.larguras || typeof estado.larguras !== 'object') estado.larguras = {};
  estado.larguras[coluna.id] = { px: Math.round(px), opcao: opcaoDeLargura(coluna) };
}

/** Limites de largura da coluna (v3.8, item 3.2): 0 = sem limite. */
export function limitesDaColuna(coluna, config) { // eslint-disable-line no-unused-vars
  return { min: 0, max: 0, conflito: false };
}

/**
 * A largura efetiva de UMA coluna: arraste (se ainda vale), senão a opção,
 * senão o padrão; depois os limites (mínimo e máximo).
 *
 * @returns {{px:number, origem:string, base:string, configurada:number, min:number, max:number, conflito:boolean}}
 */
export function larguraEfetiva(coluna, config, estado) {
  const configurada = opcaoDeLargura(coluna);
  const arraste = pxDoArraste(estado && estado.larguras ? estado.larguras[coluna.id] : null);
  let px;
  let base;
  if (arraste) {
    px = arraste;
    base = 'arraste';
  } else if (configurada) {
    px = configurada;
    base = 'opção';
  } else {
    px = larguraPadraoDe(coluna);
    base = 'padrão';
  }
  const { min, max, conflito } = limitesDaColuna(coluna, config || {});
  let origem = base;
  if (max && px > max) {
    px = max;
    origem = 'máximo';
  } else if (min && px < min) {
    px = min;
    origem = 'mínimo';
  }
  return { px: Math.round(px), origem, base, configurada, min, max, conflito };
}

/**
 * Reparte `folga` px entre as colunas `alvos` (índices), proporcional à
 * largura atual, sem passar do máximo de cada uma; o que sobra por causa
 * dos máximos vai para as demais. Devolve o que não coube em ninguém.
 */
export function repartirFolga(larguras, alvos, folga, maximos = []) {
  let resta = folga;
  let livres = alvos.filter((i) => !maximos[i] || larguras[i] < maximos[i]);
  for (let volta = 0; volta < 20 && resta > 0.5 && livres.length; volta++) {
    const soma = livres.reduce((s, i) => s + Math.max(1, larguras[i]), 0);
    let distribuido = 0;
    for (const i of livres) {
      let parte = (resta * Math.max(1, larguras[i])) / soma;
      if (maximos[i]) parte = Math.min(parte, maximos[i] - larguras[i]);
      larguras[i] += parte;
      distribuido += parte;
    }
    resta -= distribuido;
    livres = livres.filter((i) => !maximos[i] || larguras[i] < maximos[i] - 0.01);
  }
  return Math.max(0, resta);
}

/** Arredonda para px inteiros mantendo a soma (sobra para a última de `alvos`). */
function arredondar(larguras, alvos) {
  const soma = larguras.reduce((s, v) => s + v, 0);
  const inteiras = larguras.map((v) => Math.floor(v));
  const sobra = Math.round(soma) - inteiras.reduce((s, v) => s + v, 0);
  const ultimo = alvos.length ? alvos[alvos.length - 1] : inteiras.length - 1;
  if (ultimo >= 0 && sobra > 0) inteiras[ultimo] += sobra;
  return inteiras;
}

/**
 * Larguras de UM desenho.
 *
 * Modos:
 *  - `auto`  (nada configurado): igual à v3.7 — <col> com a largura padrão e
 *            tabela sem largura própria;
 *  - `fixo`  (alguma coluna com largura própria, arraste ou limite): a tabela
 *            tem `width` = soma das larguras, então o `table-layout:fixed`
 *            vale de verdade; se a soma for menor que o contêiner, a folga vai
 *            para as colunas SEM largura própria (as configuradas ficam exatas);
 *            sem nenhuma dessas, o `min-width:100%` estica como antes;
 *  - `exato` ("Usar largura exata das colunas"): tabela = soma, sem esticar,
 *            alinhada à esquerda (rola na horizontal se for maior).
 *
 * @param {object} p
 * @param {Array} p.colunasVisiveis
 * @param {object} p.config
 * @param {object} p.estado
 * @param {() => number} p.medirLarguraUtil largura útil do contêiner (px; só chamada se precisar)
 * @param {boolean} p.temNumeroDeLinha
 * @returns {{modo:string, larguras:number[], larguraDaTabela:number|null, linhas:Array}}
 */
export function planejarLarguras({ colunasVisiveis, config = {}, estado = {}, medirLarguraUtil, temNumeroDeLinha = false }) {
  const efetivas = colunasVisiveis.map((c) => larguraEfetiva(c, config, estado));
  let larguras = efetivas.map((e) => e.px);
  const extra = temNumeroDeLinha ? LARGURA_DO_NUMERO_DA_LINHA : 0;
  const exata = config.larguraExataDasColunas === true;
  const definida = exata || efetivas.some((e) => e.origem !== 'padrão' || e.min || e.max);
  let modo = 'auto';
  const observacoes = efetivas.map(() => '');

  if (definida) {
    modo = exata ? 'exato' : 'fixo';
    if (!exata) {
      const util = Math.max(0, (typeof medirLarguraUtil === 'function' ? Number(medirLarguraUtil()) : 0) || 0) - extra;
      const soma = larguras.reduce((s, v) => s + v, 0);
      // Folga só para as colunas sem largura própria (nem arraste, nem opção).
      const flexiveis = efetivas.map((e, i) => (e.base === 'padrão' && e.origem === 'padrão' ? i : -1)).filter((i) => i >= 0);
      if (util > soma && flexiveis.length) {
        const antes = larguras.slice();
        repartirFolga(larguras, flexiveis, util - soma, efetivas.map((e) => e.max));
        larguras = arredondar(larguras, flexiveis);
        larguras.forEach((v, i) => {
          if (v !== antes[i]) observacoes[i] = 'recebeu folga do contêiner';
        });
      }
    }
  }

  const larguraDaTabela = modo === 'auto' ? null : larguras.reduce((s, v) => s + v, 0) + extra;
  const linhas = colunasVisiveis.map((c, i) => ({
    coluna: c.id,
    rotulo: c.rotulo,
    configurada: efetivas[i].configurada,
    efetiva: larguras[i],
    origem: efetivas[i].origem,
    minimo: efetivas[i].min,
    maximo: efetivas[i].max,
    observacao: observacoes[i],
  }));
  return { modo, larguras, larguraDaTabela, linhas };
}

/**
 * "Modo debug": uma linha por coluna (configurada, efetiva, origem) e os
 * avisos (colisão de chaves, colunas sem opção pelo limite). Só escreve
 * quando o conteúdo muda (selecionar uma linha não repete o log).
 */
export function escreverDebugDasLarguras(config, estado, plano, avisos = []) {
  try {
    if (!config || config.modoDebug !== true || typeof console === 'undefined' || !console.log) return;
    const resumo = { modo: plano.modo, larguraDaTabela: plano.larguraDaTabela, avisos };
    const assinatura = JSON.stringify([plano.linhas, resumo]);
    if (estado && estado.ultimoDebugDeLarguras === assinatura) return;
    if (estado) estado.ultimoDebugDeLarguras = assinatura;
    console.log('[tabela_completa] debug — larguras', plano.linhas, resumo);
  } catch (_) {
    /* debug é opcional */
  }
}
