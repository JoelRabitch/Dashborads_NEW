/**
 * html.js — HTML do LookML (parâmetro `html:`) nas células da Tabela
 * Completa (v3.6).
 *
 * Liga por coluna (`col_<id>_usarHtml`) ou para todas
 * (`usarHtmlDoLookerTab`). Com a opção ligada e `celula.html` presente, a
 * célula mostra o HTML reconstruído por `inserirHtmlSeguro` (o mesmo
 * sanitizador do cartao_multivalor; nunca innerHTML). Se não sobrar nada
 * visível, ou se algo falhar, a célula volta ao texto de sempre.
 *
 * Busca, ordenação, seleção, cópia e CSV continuam no TEXTO PURO
 * (`value`/`rendered`): este módulo só troca o que aparece na célula.
 *
 * Usa SEMPRE `celula.html` (o `html:` já renderizado pelo Looker). Nunca
 * troca o HTML por texto vindo de `htmlForCell` (ver a correção da v3.5).
 */

import { inserirHtmlSeguro } from '../../core/html-seguro.js';
import { montarPainelDeDiagnostico } from '../../core/diagnostico-html.js';
import { LAYOUTS_DE_TABELA } from './layouts.js';

/** Colunas listadas no diagnóstico (as mesmas que ganham opções próprias). */
const COLUNAS_NO_DIAGNOSTICO = 20;

const ALINHAMENTO = { esquerda: 'left', centro: 'center', direita: 'right' };


/** Teto da altura AUTOMÁTICA da linha com HTML (px). */
export const TETO_DA_ALTURA = 240;
/** Altura quando não dá para medir (tile oculto, sem layout): px. */
export const ALTURA_SEM_MEDIDA = 110;
/** Quantas linhas de dados (do topo) entram na medição. */
const LINHAS_MEDIDAS = 4;
/** Padding vertical do conteúdo HTML na célula (px, cada lado). */
const RESPIRO = 3;
/** Máximo de células sanitizadas guardadas no cache (as mais antigas saem). */
export const LIMITE_DO_CACHE = 1500;

/** Resumo (hash djb2 + tamanho) do HTML, para a chave do cache. */
function resumoDoHtml(html) {
  let h = 5381;
  for (let i = 0; i < html.length; i++) h = ((h << 5) + h + html.charCodeAt(i)) | 0;
  return `${(h >>> 0).toString(36)}.${html.length}`;
}

/** `celula.html` não vazio, ou ''. */
export function htmlDaCelula(celula) {
  return celula && typeof celula.html === 'string' && celula.html.trim() ? celula.html : '';
}

/** Texto (sem tags) do HTML já sanitizado, para o `title` da célula. */
function textoDe(el) {
  return String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 300);
}

/**
 * Prepara o HTML da tabela para UMA atualização (`updateAsync`).
 *
 * @returns {{ativo:boolean, colunas:Set<string>, pintar:Function, ajustarVisual:Function}}
 *   `pintar({td, coluna, linha, indiceDaLinha})` devolve o texto equivalente
 *   (para o `title`) se desenhou o HTML, ou `false` (a célula segue o
 *   caminho normal). Nunca lança.
 */
export function prepararHtmlDaTabela({ ctx, config, modelo, colunasVisiveis, layout = 'tabela' }) {
  const inativo = { ativo: false, colunas: new Set(), pintar: () => false, ajustarVisual: () => {} };
  try {
    const candidatas = (colunasVisiveis || []).filter((c) => c && c.usarHtml === true && typeof c.celula === 'function');
    if (!candidatas.length) return inativo;

    // Só liga de verdade a coluna em que alguma célula trouxe `html`.
    const colunas = new Set();
    for (const coluna of candidatas) {
      for (const linha of modelo.linhas) {
        if (htmlDaCelula(coluna.celula(linha))) {
          colunas.add(coluna.id);
          break;
        }
      }
    }
    if (!colunas.size) return inativo;

    const opcoesDoHtml = {
      imagensExternas: false,
      // Links relativos do Looker (`/dashboards/12`) só se o menu de drill
      // existir: abrem por ele, como num tile nativo.
      linkRelativo: !!(ctx.recursosDoLooker && ctx.recursosDoLooker.openDrillMenu),
    };
    const alinhamento = ALINHAMENTO[config.alinhamentoDoHtmlTab] || 'left';
    // v3.7: nos layouts de item (cartões, lista, mestre, seções) o HTML ocupa
    // o espaço do item, sem max-height; o item cresce (layouts.js). Na
    // transposta (grade de altura fixa), vale a altura fixa da v3.6.
    const deTabela = LAYOUTS_DE_TABELA.has(layout);
    const livre = !deTabela && layout !== 'transposta';
    const rolar = config.corteDoHtml === 'rolar';
    // Altura do conteúdo (definida em ajustarVisual; null = sem limite).
    let alturaDoConteudo = null;

    /** Estilo do conteúdo HTML: nada de nowrap, line-height ou tabular-nums herdados. */
    function estilizar(div, limite) {
      const st = div.style;
      st.boxSizing = 'border-box';
      st.whiteSpace = 'normal';
      st.lineHeight = 'normal';
      st.fontVariantNumeric = 'normal';
      st.textOverflow = 'clip';
      st.padding = `${RESPIRO}px 0`;
      if (limite) {
        st.maxHeight = `${limite}px`;
        st.overflow = rolar ? 'auto' : 'hidden';
      }
    }

    // Cache desta atualização: (coluna, linha, hash do html) → nós já
    // sanitizados. Só células desenhadas (janela visível + margem) ou
    // medidas entram; ao mudar os dados, o render cria outro e este some.
    const cache = new Map();

    /**
     * Põe em `div` o HTML sanitizado da célula; false se não sobrou nada.
     * Do cache, só clona (sem sanitizar de novo).
     */
    function colar(div, coluna, indiceDaLinha, html) {
      const chave = `${coluna.id}|${indiceDaLinha}|${resumoDoHtml(html)}`;
      let entrada = cache.get(chave);
      if (!entrada) {
        const molde = div.ownerDocument.createElement('div');
        entrada = inserirHtmlSeguro(molde, html, opcoesDoHtml) ? molde : null;
        if (cache.size >= LIMITE_DO_CACHE) cache.delete(cache.keys().next().value);
        cache.set(chave, entrada);
      }
      if (!entrada) return false;
      for (const no of Array.from(entrada.childNodes)) div.appendChild(no.cloneNode(true));
      return true;
    }

    /**
     * Mede, fora da tela, o HTML das primeiras linhas e devolve UMA altura
     * para todas as linhas (com teto). Sem layout para medir: 110 px.
     */
    function medir(visual, itens, larguras) {
      const doc = ctx.raiz.ownerDocument;
      const caixa = doc.createElement('div');
      caixa.className = 'tc-html-medida';
      caixa.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none;';
      caixa.style.fontSize = `${visual.tamanhoFonte}px`;
      ctx.raiz.appendChild(caixa);
      let maior = 0;
      try {
        let vistas = 0;
        for (const item of itens) {
          if (vistas >= LINHAS_MEDIDAS) break;
          if (!item || item.tipo === 'grupo') continue;
          vistas += 1;
          const linha = modelo.linhas[item.indice];
          for (const coluna of candidatas) {
            if (!colunas.has(coluna.id)) continue;
            const html = htmlDaCelula(coluna.celula(linha));
            if (!html) continue;
            const div = doc.createElement('div');
            div.className = 'tc-html';
            estilizar(div, null);
            const largura = (larguras && larguras[coluna.id]) || coluna.largura || 130;
            div.style.width = `${Math.max(20, largura - 16)}px`;
            if (!colar(div, coluna, item.indice, html)) continue;
            caixa.appendChild(div);
          }
        }
        // Lê depois de inserir tudo: UM layout, não um por célula.
        for (const div of Array.from(caixa.children)) {
          const h = Number(div.scrollHeight) || 0;
          if (h > maior) maior = h;
        }
      } finally {
        if (caixa.parentNode) caixa.parentNode.removeChild(caixa);
      }
      const medida = maior > 0 ? Math.ceil(maior) + 2 : ALTURA_SEM_MEDIDA;
      return Math.min(TETO_DA_ALTURA, Math.max(visual.alturaLinha, medida));
    }

    /**
     * Altura FIXA da linha com HTML (a virtualização depende disso): a da
     * opção, ou medida uma vez nesta atualização. Muda `visual` (linhas e
     * grupos); rodapé e cabeçalho ficam como estavam. Nunca lança.
     */
    function ajustarVisual(visual, itens, larguras) {
      try {
        const fixa = Number(config.alturaDaLinhaComHtml);
        const altura =
          Number.isFinite(fixa) && fixa > 0 ? Math.round(Math.min(2000, Math.max(16, fixa))) : medir(visual, itens, larguras);
        if (!deTabela) {
          // Layouts alternativos (v3.7): a linha da tabela não muda; o
          // layout usa `alturaDoHtml` para o espaço do campo com HTML.
          visual.alturaDoHtml = altura;
          if (!livre) alturaDoConteudo = altura;
          return;
        }
        // O rodapé fica com a altura de sempre (já guardada se uma coluna quebra linha, v3.8).
        visual.alturaDoRodape = visual.alturaDoRodape || visual.alturaLinha;
        visual.alturaLinha = altura;
        // Margem da janela da virtualização em px (~120), não em linhas: com
        // linhas altas, 10 de margem seriam 10 cards a mais sanitizados.
        visual.margemDeLinhas = Math.max(1, Math.ceil(120 / altura));
        alturaDoConteudo = Math.max(8, altura - (visual.bordasHorizontais ? 1 : 0));
      } catch (_) {
        /* fica a altura de sempre */
      }
    }

    function pintar({ td, coluna, linha, indiceDaLinha }) {
      try {
        if (!colunas.has(coluna.id)) return false;
        const html = htmlDaCelula(coluna.celula(linha));
        if (!html) return false;
        const div = td.ownerDocument.createElement('div');
        div.className = `tc-html${rolar ? ' tc-html-rolar' : ''}`;
        estilizar(div, alturaDoConteudo);
        if (!colar(div, coluna, indiceDaLinha, html)) return false;
        while (td.firstChild) td.removeChild(td.firstChild);
        td.appendChild(div);
        td.classList.add('tc-com-html');
        td.classList.remove('tc-num');
        td.style.textAlign = alinhamento;
        td.style.verticalAlign = 'top';
        ligarLinks(ctx, div);
        return textoDe(div);
      } catch (_) {
        return false;
      }
    }

    return { ativo: true, colunas, pintar, ajustarVisual };
  } catch (_) {
    return inativo;
  }
}

/**
 * `<a>` dentro da célula: o clique não seleciona a linha nem abre o drill
 * da célula. Link relativo do Looker (`data-mv-looker`) abre pelo menu do
 * Looker; `https://` segue o navegador (nova aba).
 */
function ligarLinks(ctx, div) {
  ctx.eventos.on(div, 'click', (ev) => {
    try {
      const alvo = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('a') : null;
      if (!alvo || !div.contains(alvo)) return;
      ev.stopPropagation();
      if (!alvo.hasAttribute('data-mv-looker')) return;
      ev.preventDefault();
      const url = alvo.getAttribute('href');
      const label = String(alvo.textContent || '').trim().slice(0, 80) || url;
      ctx.ponte.abrirDrill({ links: [{ label, url, type: 'url' }] }, ev);
    } catch (_) {
      /* sem drill: o link fica parado */
    }
  });
}

/**
 * "Diagnóstico do HTML" da tabela (v3.6), no mesmo formato do cartão: por
 * coluna visível, na primeira linha, se a célula trouxe `html`, o tamanho,
 * as tags, o que o sanitizador descartou (só NOMES) e o resultado de
 * `inserirHtmlSeguro`. Devolve os dados, ou null (opção desligada / erro).
 */
export function dadosDoDiagnostico({ ctx, config, modelo, colunasVisiveis }) {
  if (config.diagnosticoDoHtmlTab !== true) return null;
  try {
    const doc = ctx.raiz.ownerDocument;
    const linkRelativo = !!(ctx.recursosDoLooker && ctx.recursosDoLooker.openDrillMenu);
    const linha = modelo.linhas[0];
    const campos = [];
    for (const coluna of (colunasVisiveis || []).slice(0, COLUNAS_NO_DIAGNOSTICO)) {
      const celula = linha && typeof coluna.celula === 'function' ? coluna.celula(linha) : undefined;
      const bruto = celula && typeof celula.html === 'string' ? celula.html : '';
      const html = htmlDaCelula(celula);
      const ligado = coluna.usarHtml === true;
      const relatorio = {};
      const inseriu = ligado && html ? inserirHtmlSeguro(doc.createElement('div'), html, { linkRelativo, relatorio }) : false;
      const nome = coluna.campo && coluna.campo.nome ? coluna.campo.nome : coluna.id;
      campos.push({
        campo: coluna.chaveDoPivo ? `${nome} [${coluna.chaveDoPivo}]` : nome,
        rotulo: coluna.rotulo,
        ligado,
        temHtmlNaCelula: bruto.trim() !== '',
        tamanhoDoHtml: bruto.length,
        origem: ligado ? (html ? 'celula.html' : 'nenhuma (sem html na célula)') : 'nenhuma (HTML desligado)',
        html: ligado ? html : '',
        relatorio,
        inseriu,
      });
    }
    return {
      geral: {
        htmlForCell: !!(ctx.recursosDoLooker && ctx.recursosDoLooker.htmlForCell),
        openDrillMenu: linkRelativo,
        htmlTodos: config.usarHtmlDoLookerTab === true,
        rotuloDoTodos: 'HTML do LookML (todas)',
        imagensExternas: false,
      },
      campos,
    };
  } catch (_) {
    return null;
  }
}

/**
 * Põe o painel do diagnóstico no topo da tabela (antes da área de rolagem).
 * Chamado depois de cada desenho, que recria a raiz. Nunca lança.
 */
export function colocarDiagnostico({ ctx, dados, tema, copiar }) {
  if (!dados) return;
  try {
    const raiz = ctx.raiz;
    const container = raiz.querySelector('.tc-raiz') || raiz;
    const antesDe = container.querySelector(':scope > .tc-rolagem') || container.firstChild;
    const texto = montarPainelDeDiagnostico({ container, antesDe, dados, tema, copiar, classe: 'tc-diagnostico' });
    const painel = container.querySelector(':scope > .tc-diagnostico');
    if (painel) {
      painel.style.flex = '0 0 auto';
      painel.style.margin = '4px 6px';
    }
    if (ctx.config && ctx.config.modoDebug === true && texto && typeof console !== 'undefined') {
      console.log('[tabela_completa] diagnóstico do HTML', texto);
    }
  } catch (_) {
    /* diagnóstico é opcional */
  }
}
