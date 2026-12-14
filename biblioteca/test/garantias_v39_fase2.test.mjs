/**
 * garantias_v39_fase2.test.mjs — garantias da Fase 2 da v3.9 (imagens e
 * tooltip rico), no BUNDLE:
 *  1. Só bar_race, barras_ranking_denso, cartao_multivalor e kpi_vivo
 *     mudam em relação à tag da Fase 1 (v3.9); os outros 19, byte a byte
 *     iguais (o bundle PUBLICADO na tag da Fase 2; sem a tag, o de dist/).
 *  2. node --check, /*!, id e label iguais aos da base (v3.8).
 *  3. Fumaça: HTML difícil (malformado, 50 KB, só tags proibidas,
 *     `javascript:`, vazio), DOMParser ausente ou que lança, imagem que
 *     nunca carrega, tooltip rico ligado e mouse em cima. Nada lança,
 *     `done` uma vez, nada de script/javascript: no DOM.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { rodar, bundleNovo, bundleDaTag, passarMouse, RAIZ } from './ajudantes_v39.mjs';

const MUDAM = ['bar_race', 'barras_ranking_denso', 'cartao_multivalor', 'kpi_vivo'];
const TAG_DA_FASE_1 = 'v3.9';
const TAG_DA_FASE = 'v3.10';
const EX = 'https://img.example.com';
const lf = (t) => String(t).replace(/\r\n/g, '\n');

test('Fase 2: só os 4 bundles do escopo mudam; os outros 19 iguais à Fase 1', { skip: bundleDaTag('bar_race', TAG_DA_FASE_1) === null && 'sem a tag da Fase 1' }, () => {
  const ids = readdirSync(join(RAIZ, 'dist')).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(ids.length, 23);
  const mudaram = [];
  for (const id of ids) {
    const publicado = bundleDaTag(id, TAG_DA_FASE) ?? bundleNovo(id);
    if (lf(publicado) !== lf(bundleDaTag(id, TAG_DA_FASE_1))) mudaram.push(id);
  }
  assert.deepEqual(mudaram.sort(), MUDAM);
});

function fx(html) {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série'), campoDimensao('t.url', 'URL')];
  const data = [];
  ['2026-01', '2026-02', '2026-03'].forEach((mes, k) =>
    ['Série A', 'Série B', 'Série C'].forEach((n, i) => {
      const s = celula(n, n);
      s.html = html(n, i);
      const v = celula(10 + i * 4 + k);
      v.html = html(n, i);
      data.push({ 't.mes': celula(mes, mes), 't.serie': s, 't.url': celula(`${EX}/${i}.png`), 't.valor': v });
    })
  );
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Valor')] }) };
}

test('Fase 2: node --check, /*!, id e label iguais aos da base', () => {
  for (const id of MUDAM) {
    execFileSync(process.execPath, ['--check', join(RAIZ, 'dist', `${id}.js`)], { stdio: 'pipe' });
    assert.ok(bundleNovo(id).startsWith('/*!'), id);
    const r = rodar(id, bundleNovo(id), fx(() => 'x'));
    assert.equal(r.definicao.id, id);
    const base = bundleDaTag(id);
    if (base) assert.equal(r.definicao.label, rodar(id, base, fx(() => 'x')).definicao.label, id);
  }
});

const DIFICEIS = {
  malformado: () => '<div><img src="data:image/png;base64,iVBORw0KGgo=" <b>x</div></span>',
  grande: () => `<div>${'<span style="color:red">Série grande </span>'.repeat(1300)}</div>`,
  soProibidas: () => '<script>alert(1)</script><iframe src="x"></iframe><style>*{}</style>',
  javascript: () => '<img src="javascript:alert(1)"><a href="javascript:alert(1)">x</a>',
  ouro: () => '<img src=x onerror=alert(1)>',
  vazio: () => '   ',
};

const LIGAR = {
  bar_race: (c) => Object.assign(c, { imagemDaSerie: 'html', mostrarTooltip: true, tooltipHtmlRico: true, modeloDeTooltip: '<b>{{ t.serie }}</b>' }),
  barras_ranking_denso: (c) => Object.assign(c, { imagemDaSerie: 'html', mostrarTooltip: true, campoDoTooltipHtml: 't.valor' }),
  kpi_vivo: (c) => Object.assign(c, { usarHtmlDoLookerKpi: true, imagemDaSerie: 'campo', campoDaImagem: 't.url' }),
  cartao_multivalor: (c) =>
    Object.assign(c, { mv_t_url_imagemModo: 'valor', mv_t_serie_imagemModo: 'modelo', mv_t_serie_imagemModelo: `${EX}/{valor}.png`, mostrarTooltip: true, tooltipHtmlRico: true, modeloDeTooltip: '<i>{{ t.serie._rendered_value }}</i>' }),
};

test('Fase 2: HTML difícil, sanitizador quebrado e imagem que nunca carrega não derrubam nada', () => {
  for (const id of MUDAM) {
    for (const [nome, html] of Object.entries(DIFICEIS)) {
      assert.ok(nome !== 'grande' || html().length > 50000);
      for (const preparar of [
        undefined,
        (w, fase) => { if (fase === 'depois') w.DOMParser = undefined; },
        (w, fase) => { if (fase === 'depois') w.DOMParser = class { parseFromString() { throw new Error('sanitizador quebrado'); } }; },
      ]) {
        const r = rodar(id, bundleNovo(id), fx(html), (c) => LIGAR[id](Object.assign(c, { imagensExternas: true })), {
          preparar,
          depois: ({ amb, palco }) => {
            // Imagem que nunca carrega: nenhum load/error; o gráfico já terminou.
            for (const alvo of palco.querySelectorAll('.bc-barra, .br-linha .br-barra, [data-campo]')) {
              alvo.dispatchEvent(new amb.window.MouseEvent('pointerenter', { clientX: 5, clientY: 5 }));
              passarMouse(amb, alvo);
            }
            return amb.window.document.querySelectorAll('script, iframe, [src^="javascript"], [href^="javascript"], [onerror]').length;
          },
        });
        assert.equal(r.erros.length, 0, `${id} ${nome}`);
        assert.equal(r.dones, 1, `${id} ${nome}`);
        assert.ok(r.texto.length > 0, `${id} ${nome}`);
        assert.equal(r.extra, 0, `${id} ${nome}: nada perigoso no documento`);
      }
    }
  }
});

test('Fase 2: zero linhas e nulos com tudo ligado', () => {
  for (const id of MUDAM) {
    const vazio = fx(() => '');
    vazio.data = [];
    const nulos = fx(() => null);
    for (const l of nulos.data) for (const k of Object.keys(l)) if (k !== 't.mes') l[k] = celula(null);
    for (const f of [vazio, nulos]) {
      const r = rodar(id, bundleNovo(id), f, (c) => LIGAR[id](Object.assign(c, { imagensExternas: true })));
      assert.equal(r.erros.length, 0, id);
      assert.equal(r.dones, 1, id);
    }
  }
});
