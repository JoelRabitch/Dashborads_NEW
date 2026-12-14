/**
 * tooltip-rico.js — tooltip rico (v3.9, 2.3), por cima do tooltip único
 * de `core/tooltip.js`.
 *
 * Por que um módulo à parte (e não dentro de tooltip.js): o tooltip.js
 * entra em quase todos os bundles; qualquer linha nova nele mudaria os
 * bytes de gráficos fora do escopo. Aqui, só bar_race,
 * barras_ranking_denso e cartao_multivalor importam e registram as
 * opções — a "flag" é o próprio import. Os outros não mudam.
 *
 * Como funciona: o gráfico chama `mostrarTooltipRico(tooltip, conteudo,
 * config, x, y)` no lugar de `tooltip.mostrar(...)`. O conteúdo padrão é
 * montado como sempre; se o modo rico se aplicar e der certo, o conteúdo
 * do tooltip é TROCADO pelo rico (o botão "×" do tooltip fixo fica).
 * `conteudo.dados = {modelo, linha, chaveDoPivo}` = a linha de dados do
 * item sob o mouse (sem ela, não há modo rico).
 *
 *  - "Campo do tooltip (HTML)" (`campoDoTooltipHtml`): o `celula.html`
 *    desse campo na linha, sanitizado por `inserirHtmlSeguro`; vazio ou
 *    sanitizado para nada → padrão;
 *  - "Tooltip com HTML completo" (`tooltipHtmlRico`): o "Modelo do
 *    tooltip" é HTML do AUTOR, sanitizado (style, class, title, div, span,
 *    strong, small e o resto que o html-seguro aceita). REGRA DE OURO:
 *    sanitiza PRIMEIRO; DEPOIS troca as variáveis só nos nós de texto e no
 *    `title`, como texto puro. Variáveis: as do tooltip ({{categoria}},
 *    {{valor}}, {{serie}}, {{percentual}}, rótulos das linhas) e os campos
 *    da linha: {{ view.campo }}, {{ view.campo._value }},
 *    {{ view.campo._rendered_value }}, {{ campo }} (nome, nome sem view,
 *    rótulo curto ou rótulo; sem diferenciar maiúsculas). Liquid não.
 */

import { inserirHtmlSeguro } from './html-seguro.js';
import { variaveisDoConteudo } from './tooltip.js';

/** Opções (aba Mais, prefixo "Tooltip"), desligadas. */
export function opcoesDoTooltipRico(secao = 'Interação') {
  return {
    tooltipHtmlRico: {
      type: 'boolean',
      label: 'Tooltip com HTML completo',
      section: secao,
      default: false,
    },
    campoDoTooltipHtml: {
      type: 'string',
      label: 'Campo do tooltip (HTML)',
      section: secao,
      default: '',
      placeholder: 'view.campo',
    },
  };
}

function textoDoCampoHtml(c) {
  return c && typeof c.campoDoTooltipHtml === 'string' ? c.campoDoTooltipHtml.trim() : '';
}

/** O modo rico vale para este config e conteúdo? */
export function tooltipRicoLigado(config, conteudo) {
  return !!(conteudo && conteudo.dados && config && (config.tooltipHtmlRico === true || textoDoCampoHtml(config)));
}

function normalizarNome(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Campo pelo nome completo, sem a view, rótulo curto ou rótulo. */
function acharCampoDoModelo(modelo, nome) {
  const alvo = String(nome || '').trim().toLowerCase();
  if (!alvo || !modelo) return null;
  const campos = (modelo.dimensoes || []).concat(modelo.medidas || []);
  const testes = [
    (c) => c.nome.toLowerCase() === alvo,
    (c) => c.nome.toLowerCase().split('.').pop() === alvo,
    (c) => String(c.rotuloCurto || '').toLowerCase() === alvo,
    (c) => String(c.rotulo || '').toLowerCase() === alvo,
  ];
  for (const t of testes) {
    const achado = campos.find(t);
    if (achado) return achado;
  }
  return null;
}

/** Valor de `{{ x }}`: variáveis do tooltip primeiro, depois os campos. */
function valorDaVariavel(chave, variaveis, dados) {
  const k = chave.trim();
  const atual = variaveis[k] ?? variaveis[k.toLowerCase()] ?? variaveis[normalizarNome(k)];
  if (atual !== undefined && atual !== null && typeof atual !== 'object') return String(atual);
  const m = /^(.*?)\._(value|rendered_value)$/i.exec(k);
  const campo = acharCampoDoModelo(dados.modelo, m ? m[1] : k);
  if (!campo || !dados.linha) return '';
  if (m && m[2].toLowerCase() === 'value') {
    const bruto = dados.modelo.valorBruto(dados.linha, campo.nome, dados.chaveDoPivo);
    return bruto === null || bruto === undefined ? '' : String(bruto);
  }
  return dados.modelo.texto(dados.linha, campo.nome, dados.chaveDoPivo, '');
}

function trocarVariaveis(texto, variaveis, dados) {
  return String(texto).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, chave) => valorDaVariavel(chave, variaveis, dados));
}

/**
 * Monta o conteúdo rico num contêiner novo. Devolve o contêiner ou null
 * (nada a mostrar, falha): quem chama mantém o padrão. Nunca lança.
 */
export function montarConteudoRico(conteudo, config) {
  try {
    if (!tooltipRicoLigado(config, conteudo) || typeof document === 'undefined') return null;
    const dados = conteudo.dados;
    const opcoes = { imagensExternas: config.imagensExternas === true, linkRelativo: false };
    const nomeDoCampo = textoDoCampoHtml(config);
    if (nomeDoCampo && dados.modelo && dados.linha) {
      const campo = acharCampoDoModelo(dados.modelo, nomeDoCampo);
      const celula = campo ? dados.modelo.celula(dados.linha, campo.nome, dados.chaveDoPivo) : null;
      const html = celula && typeof celula.html === 'string' ? celula.html : '';
      const caixa = document.createElement('div');
      caixa.className = 'bl-tooltip-rico';
      if (html.trim() && inserirHtmlSeguro(caixa, html, opcoes)) return caixa;
    }
    const modelo = typeof config.modeloDeTooltip === 'string' ? config.modeloDeTooltip.trim() : '';
    if (config.tooltipHtmlRico === true && modelo) {
      const caixa = document.createElement('div');
      caixa.className = 'bl-tooltip-rico';
      if (!inserirHtmlSeguro(caixa, modelo, opcoes)) return null;
      // Imagem sem src (o sanitizador tirou a URL proibida) não fica.
      for (const i of Array.from(caixa.querySelectorAll('img'))) {
        if (!i.getAttribute('src') && i.parentNode) i.parentNode.removeChild(i);
      }
      const variaveis = variaveisDoConteudo(conteudo);
      const textos = [];
      const andar = (no) => {
        for (const filho of Array.from(no.childNodes)) {
          if (filho.nodeType === 3) textos.push(filho);
          else if (filho.nodeType === 1) {
            if (filho.hasAttribute('title')) filho.setAttribute('title', trocarVariaveis(filho.getAttribute('title'), variaveis, dados));
            andar(filho);
          }
        }
      };
      andar(caixa);
      for (const t of textos) t.nodeValue = trocarVariaveis(t.nodeValue, variaveis, dados);
      if (!caixa.textContent.trim() && !caixa.querySelector('img')) return null;
      return caixa;
    }
    return null;
  } catch (_) {
    return null;
  }
}

/**
 * Mostra o tooltip (padrão) e, se couber, troca pelo rico.
 * @returns {boolean} true se ficou o rico
 */
export function mostrarTooltipRico(tooltip, conteudo, config, x, y) {
  if (!tooltip) return false;
  tooltip.mostrar(conteudo, x, y);
  try {
    if (!tooltip.visivel || tooltip.fixo || !tooltipRicoLigado(config, conteudo)) return false;
    const rico = montarConteudoRico(conteudo, config);
    if (!rico) return false;
    const el = tooltip.elemento;
    const fechar = el.querySelector('.bl-tooltip-fechar');
    for (const filho of Array.from(el.childNodes)) if (filho !== fechar) el.removeChild(filho);
    if (fechar) el.insertBefore(rico, fechar);
    else el.appendChild(rico);
    tooltip.mover(x, y);
    return true;
  } catch (_) {
    return false;
  }
}
