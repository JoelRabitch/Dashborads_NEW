/**
 * cards_html.mjs — fixture GENÉRICA que imita os "cards" HTML do painel Data
 * do Looker (v3.6): título pequeno em caixa alta, "Média: 7.8", contadores
 * coloridos, caixa de aviso com fundo e cantos arredondados, link de drill,
 * ~110 px de altura. Sem dados reais.
 */

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './index.mjs';

/** Texto cru do campo (o que o Looker manda em value/rendered). */
export const TEXTO_CRU = '12|8|7.8|0|2|6|0|60|193|▲ subiu 38 posições|aviso';

/** HTML do card, como o Looker renderiza o `html:` do LookML. */
export function htmlDoCard(i = 1) {
  return (
    '<div style="font-family:sans-serif;height:104px;box-sizing:border-box;padding:4px">' +
    '<div style="font-size:10px;text-transform:uppercase;letter-spacing:.06em;opacity:.7">Indicador geral</div>' +
    `<div style="font-size:16px;font-weight:700">Média: 7.${i % 10}</div>` +
    '<div style="display:flex;gap:6px">' +
    '<span style="background:#e6f4ea;color:#137333;border-radius:8px;padding:1px 6px">12 bons</span>' +
    '<span style="background:#fce8e6;color:#b3261e;border-radius:8px;padding:1px 6px">2 ruins</span>' +
    '</div>' +
    '<div style="background:#fff4e5;border-radius:6px;padding:3px 6px;margin-top:4px">▲ subiu 38 posições</div>' +
    '<a href="/dashboards/12">ver detalhes</a>' +
    '</div>'
  );
}

/** Célula do card (value/rendered crus + html + links de drill). */
export function celulaDoCard(i = 1, { html = true, links = true } = {}) {
  const c = celula(TEXTO_CRU, TEXTO_CRU, links ? [{ label: 'Detalhar', url: '/explore/m/v?f=1', type: 'drill' }] : undefined);
  if (html) c.html = htmlDoCard(i);
  return c;
}

/**
 * Consulta genérica: 1 dimensão (grupo) + N medidas de texto com card HTML.
 * @param {{linhas?:number, cards?:number, html?:boolean, pivo?:boolean}} op
 */
export function consultaDeCards({ linhas = 3, cards = 2, html = true } = {}) {
  const dimensoes = [campoDimensao('grupo', 'Grupo')];
  const medidas = [];
  for (let k = 1; k <= cards; k++) {
    const m = campoMedida(`card${k}`, `Card ${k}`, { tipo: 'string' });
    delete m.is_numeric;
    medidas.push(m);
  }
  medidas.push(campoMedida('total', 'Total'));
  const data = [];
  for (let i = 1; i <= linhas; i++) {
    const l = { grupo: celula(`Grupo ${i}`), total: celula(i * 10) };
    for (let k = 1; k <= cards; k++) l[`card${k}`] = celulaDoCard(i + k, { html });
    data.push(l);
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}
