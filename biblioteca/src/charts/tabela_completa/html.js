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

const ALINHAMENTO = { esquerda: 'left', centro: 'center', direita: 'right' };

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
 * @returns {{ativo:boolean, colunas:Set<string>, pintar:Function}}
 *   `pintar({td, coluna, linha, indiceDaLinha})` devolve o texto equivalente
 *   (para o `title`) se desenhou o HTML, ou `false` (a célula segue o
 *   caminho normal). Nunca lança.
 */
export function prepararHtmlDaTabela({ ctx, config, modelo, colunasVisiveis }) {
  const inativo = { ativo: false, colunas: new Set(), pintar: () => false };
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
    function pintar({ td, coluna, linha }) {
      try {
        if (!colunas.has(coluna.id)) return false;
        const html = htmlDaCelula(coluna.celula(linha));
        if (!html) return false;
        const div = td.ownerDocument.createElement('div');
        div.className = 'tc-html';
        if (!inserirHtmlSeguro(div, html, opcoesDoHtml)) return false;
        while (td.firstChild) td.removeChild(td.firstChild);
        td.appendChild(div);
        td.classList.add('tc-com-html');
        td.classList.remove('tc-num');
        td.style.textAlign = alinhamento;
        ligarLinks(ctx, div);
        return textoDe(div);
      } catch (_) {
        return false;
      }
    }

    return { ativo: true, colunas, pintar };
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
