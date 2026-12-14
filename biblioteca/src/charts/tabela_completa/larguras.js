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

import { larguraDoTexto } from '../../core/medida-texto.js';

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

/**
 * Limites de largura da coluna (item 3.2), 0 = sem limite:
 *  - máximo: o da coluna; senão, para dimensões e campos de texto, o global
 *    "Largura máx. das colunas de texto";
 *  - mínimo: o da coluna; mínimo maior que o máximo → a coluna fica NO máximo
 *    (`conflito`, registrado no debug).
 */
export function limitesDaColuna(coluna, config = {}) {
  const maxDaColuna = positivo(coluna && coluna.larguraMaximaDaOpcao);
  const maxGlobal = coluna && !coluna.ehMedida ? positivo(config.larguraMaximaDasColunasDeTexto) : 0;
  const max = maxDaColuna || maxGlobal;
  const minPedido = positivo(coluna && coluna.larguraMinimaDaOpcao);
  const conflito = !!(minPedido && max && minPedido > max);
  return { min: conflito ? max : minPedido, max, conflito, minPedido };
}

/** Faixa de um arraste: mínimo da coluna (ou 50) até o máximo (ou sem teto). */
export function faixaDoArraste(coluna, config) {
  const { min, max } = limitesDaColuna(coluna, config);
  const baixo = max ? Math.min(min || MINIMO_DO_ARRASTE, max) : min || MINIMO_DO_ARRASTE;
  return { baixo, alto: max || Infinity };
}

/** Folga horizontal da célula (padding 8+8 e borda), px. */
export const FOLGA_DA_CELULA = 18;

/**
 * Largura que o texto mais largo da coluna pede (px, com a folga da
 * célula). Até 5.000 linhas olha todas; acima, uma amostra uniforme.
 */
export function larguraDoConteudo(coluna, { modelo, indices, textoNulo = '', tamanhoFonte = 12, folga = FOLGA_DA_CELULA, limite = 5000 }) {
  let maior = 0;
  const n = indices ? indices.length : 0;
  const passo = Math.max(1, Math.ceil(n / limite));
  for (let i = 0; i < n; i += passo) {
    const linha = modelo.linhas[indices[i]];
    if (!linha) continue;
    const t = coluna.texto(linha, textoNulo);
    const s = t === '' || t === null || t === undefined ? '' : `${coluna.prefixo || ''}${t}${coluna.sufixo || ''}`;
    const w = larguraDoTexto(s, tamanhoFonte);
    if (w > maior) maior = w;
  }
  return Math.ceil(maior + folga);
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
  const { min, max, conflito, minPedido } = limitesDaColuna(coluna, config || {});
  let origem = base;
  if (max && px > max) {
    px = max;
    origem = 'máximo';
  } else if (min && px < min) {
    px = min;
    origem = 'mínimo';
  }
  return { px: Math.round(px), origem, base, configurada, min, max, conflito, minPedido };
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
export function planejarLarguras({
  colunasVisiveis,
  config = {},
  estado = {},
  medirLarguraUtil,
  medirNumero,
  medirPreferida,
  temNumeroDeLinha = false,
  layout = 'tabela',
  tamanhoFonte = 12,
  folga = FOLGA_DA_CELULA,
}) {
  if (layout === 'supercompacto') {
    return planoSuperCompacto({ colunasVisiveis, config, estado, medirLarguraUtil, medirNumero, medirPreferida, temNumeroDeLinha, tamanhoFonte, folga });
  }
  const efetivas = colunasVisiveis.map((c) => larguraEfetiva(c, config, estado));
  let larguras = efetivas.map((e) => e.px);
  const extra = temNumeroDeLinha ? LARGURA_DO_NUMERO_DA_LINHA : 0;
  const exata = config.larguraExataDasColunas === true;
  const definida = exata || efetivas.some((e) => e.origem !== 'padrão' || e.min || e.max || e.conflito);
  let modo = 'auto';
  const observacoes = efetivas.map((e) =>
    e.conflito ? `mínimo ${e.minPedido} maior que o máximo ${e.max}: vale o máximo` : ''
  );
  // Números nunca truncados (3.2): com limite na coluna, a largura do número
  // inteiro vale mais que a configurada (até o máximo); se nem no máximo
  // couber, as células que não cabem usam K/M/B (`limitesDoNumero`).
  const limitesDoNumero = efetivas.map(() => 0);
  if (typeof medirNumero === 'function') {
    colunasVisiveis.forEach((coluna, i) => {
      const e = efetivas[i];
      if (!coluna.ehMedida || !(e.min || e.max)) return;
      const preciso = Number(medirNumero(coluna)) || 0;
      if (preciso > larguras[i]) {
        const novo = e.max ? Math.min(preciso, e.max) : preciso;
        if (novo > larguras[i]) {
          larguras[i] = novo;
          observacoes[i] = observacoes[i] || 'alargada para o número inteiro';
        }
      }
      if (preciso > larguras[i]) {
        limitesDoNumero[i] = larguras[i];
        observacoes[i] = observacoes[i] || 'número não cabe no máximo: K/M/B nas células';
      }
    });
  }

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
  return { modo, larguras, larguraDaTabela, linhas, limitesDoNumero };
}

/** Menor largura de coluna no super compacto (opção; padrão 48 px). */
export function larguraMinimaGlobal(config) {
  const n = positivo(config && config.larguraMinimaDaColuna);
  return n ? Math.max(12, Math.min(400, n)) : 48;
}

/**
 * Reduz `excesso` px das colunas `alvos`, proporcional ao que cada uma tem
 * acima do mínimo. Devolve o que não deu para tirar.
 */
function reduzir(larguras, alvos, excesso, minimos) {
  let resta = excesso;
  for (let volta = 0; volta < 20 && resta > 0.5; volta++) {
    const livres = alvos.filter((i) => larguras[i] > minimos[i] + 0.01);
    if (!livres.length) break;
    const folgaTotal = livres.reduce((s, i) => s + (larguras[i] - minimos[i]), 0);
    let tirado = 0;
    for (const i of livres) {
      const parte = Math.min(larguras[i] - minimos[i], (resta * (larguras[i] - minimos[i])) / folgaTotal);
      larguras[i] -= parte;
      tirado += parte;
    }
    resta -= tirado;
  }
  return Math.max(0, resta);
}

/**
 * Layout "Super compacto" (3.5, v3.8): a soma das larguras = largura útil
 * do contêiner (já sem a barra vertical). Ordem:
 *  1. mínimo de cada coluna: o dela, senão "Largura mínima da coluna" (48);
 *     em número, ao menos o formato compacto (K/M/B); nunca acima do máximo;
 *  2. preferida: arraste (fica exato), `col_<id>_largura`, senão o maior
 *     texto entre cabeçalho e amostra das linhas; limitada ao máximo;
 *  3. sobra: repartida proporcionalmente; o que os máximos seguram vai para
 *     as colunas sem máximo; todas com máximo → tabela mais estreita, à
 *     esquerda. Falta: reduz até o mínimo, primeiro o texto, depois números;
 *  4. nem no mínimo cabe: rolagem horizontal (último recurso) e o debug
 *     registra. Nenhuma coluna some em silêncio.
 */
function planoSuperCompacto({ colunasVisiveis, config, estado, medirLarguraUtil, medirNumero, medirPreferida, temNumeroDeLinha, tamanhoFonte, folga }) {
  const efetivas = colunasVisiveis.map((c) => larguraEfetiva(c, config, estado));
  const extra = temNumeroDeLinha ? LARGURA_DO_NUMERO_DA_LINHA : 0;
  const util = Math.max(0, (typeof medirLarguraUtil === 'function' ? Number(medirLarguraUtil()) : 0) || 0) - extra;
  const minimoGlobal = larguraMinimaGlobal(config);
  const larguraCompacta = Math.ceil(larguraDoTexto('-999.9M', tamanhoFonte) + folga);
  const observacoes = efetivas.map((e) => (e.conflito ? `mínimo ${e.minPedido} maior que o máximo ${e.max}: vale o máximo` : ''));
  const maximos = efetivas.map((e) => e.max || 0);
  const inteiros = colunasVisiveis.map((c) => (c.ehMedida && typeof medirNumero === 'function' ? Number(medirNumero(c)) || 0 : 0));
  const minimos = colunasVisiveis.map((c, i) => {
    let m = efetivas[i].min || minimoGlobal;
    if (c.ehMedida) m = Math.max(m, Math.min(larguraCompacta, inteiros[i] || larguraCompacta));
    return maximos[i] ? Math.min(m, maximos[i]) : m;
  });
  const limitar = (v, i) => Math.max(minimos[i], maximos[i] ? Math.min(maximos[i], v) : v);
  const fixas = efetivas.map((e) => e.base === 'arraste');
  const preferidas = colunasVisiveis.map((c, i) => {
    const e = efetivas[i];
    if (e.base === 'arraste' || e.base === 'opção') return limitar(e.px, i);
    const conteudo = typeof medirPreferida === 'function' ? Number(medirPreferida(c)) || 0 : 0;
    return limitar(Math.max(conteudo, c.ehMedida ? inteiros[i] : 0) || e.px, i);
  });
  let larguras = preferidas.slice();
  const livres = colunasVisiveis.map((_, i) => i).filter((i) => !fixas[i]);
  const somaFixas = larguras.reduce((s, v, i) => s + (fixas[i] ? v : 0), 0);
  const somaLivres = larguras.reduce((s, v, i) => s + (fixas[i] ? 0 : v), 0);
  const alvo = util - somaFixas;
  let naoCabe = false;
  if (alvo >= somaLivres) {
    // O que os máximos não deixam distribuir fica de fora (tabela mais estreita).
    repartirFolga(larguras, livres, alvo - somaLivres, maximos);
  } else {
    const texto = livres.filter((i) => !colunasVisiveis[i].ehMedida);
    const numeros = livres.filter((i) => colunasVisiveis[i].ehMedida);
    let falta = reduzir(larguras, texto, somaLivres - alvo, minimos);
    if (falta > 0.5) falta = reduzir(larguras, numeros, falta, minimos);
    if (falta > 0.5) naoCabe = true;
  }
  larguras = arredondar(larguras, livres.length ? livres : colunasVisiveis.map((_, i) => i));
  // Arredondamento não pode passar da largura útil quando cabia.
  let total = larguras.reduce((s, v) => s + v, 0);
  if (!naoCabe && total > util && livres.length) {
    const ultimo = livres[livres.length - 1];
    larguras[ultimo] = Math.max(minimos[ultimo], larguras[ultimo] - (total - util));
    total = larguras.reduce((s, v) => s + v, 0);
  }
  const limitesDoNumero = larguras.map((w, i) => (colunasVisiveis[i].ehMedida && inteiros[i] > w ? w : 0));
  larguras.forEach((w, i) => {
    if (observacoes[i]) return;
    if (w <= minimos[i]) observacoes[i] = 'no mínimo';
    else if (maximos[i] && w >= maximos[i]) observacoes[i] = 'no máximo';
    else if (w < preferidas[i]) observacoes[i] = 'reduzida para caber';
    if (limitesDoNumero[i]) observacoes[i] = `${observacoes[i] ? `${observacoes[i]}; ` : ''}K/M/B nas células que não cabem`;
  });
  const avisos = [];
  if (naoCabe) avisos.push(`não cabe nem no mínimo: ${total} px em ${util} px — rolagem horizontal`);
  else if (total < util - 0.5) avisos.push('todas as colunas no máximo: tabela mais estreita que o gráfico');
  const linhas = colunasVisiveis.map((c, i) => ({
    coluna: c.id,
    rotulo: c.rotulo,
    configurada: efetivas[i].configurada,
    efetiva: larguras[i],
    origem: fixas[i] ? 'arraste' : maximos[i] && larguras[i] >= maximos[i] ? 'máximo' : larguras[i] <= minimos[i] ? 'mínimo' : efetivas[i].base,
    minimo: minimos[i],
    maximo: maximos[i],
    observacao: observacoes[i] || '',
  }));
  return { modo: 'super', larguras, larguraDaTabela: total + extra, linhas, limitesDoNumero, avisos, util };
}

/**
 * "Modo debug": uma linha por coluna (configurada, efetiva, origem) e os
 * avisos (colisão de chaves, colunas sem opção pelo limite). Só escreve
 * quando o conteúdo muda (selecionar uma linha não repete o log).
 */
export function escreverDebugDasLarguras(config, estado, plano, avisos = []) {
  try {
    if (!config || config.modoDebug !== true || typeof console === 'undefined' || !console.log) return;
    const resumo = { modo: plano.modo, larguraDaTabela: plano.larguraDaTabela, avisos: avisos.concat(plano.avisos || []) };
    const assinatura = JSON.stringify([plano.linhas, resumo]);
    if (estado && estado.ultimoDebugDeLarguras === assinatura) return;
    if (estado) estado.ultimoDebugDeLarguras = assinatura;
    console.log('[tabela_completa] debug — larguras', plano.linhas, resumo);
  } catch (_) {
    /* debug é opcional */
  }
}
