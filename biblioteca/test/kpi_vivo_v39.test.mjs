/**
 * kpi_vivo_v39.test.mjs — kpi_vivo na v3.9 (2.4), no BUNDLE: HTML do LookML
 * no valor (estático), imagem ao lado do título, config antiga igual à base.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { configPadrao } from './ambiente.mjs';
import { rodar, bundleNovo, bundleDaTag, MALICIOSOS } from './ajudantes_v39.mjs';

const ID = 'kpi_vivo';
const EX = 'https://img.example.com';
const NOVAS = ['usarHtmlDoLookerKpi', 'imagemDaSerie', 'campoDaImagem', 'modeloDaImagem', 'usarTabelaDePaises', 'mapaDeCodigos', 'alturaDaImagem', 'formaDaImagem', 'folgaDaImagem', 'imagensExternas'];

function kpi({ html = '<span style="color:green">R$ 1,2 mi</span>', linhasNoUltimo = 1 } = {}) {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.logo', 'Logo')];
  const data = [];
  ['2026-01', '2026-02', '2026-03'].forEach((mes, k) => {
    const n = k === 2 ? linhasNoUltimo : 1;
    for (let i = 0; i < n; i++) {
      const v = celula(100 + k * 10 + i);
      if (html !== null) v.html = html;
      data.push({ 't.mes': celula(mes, mes), 't.logo': celula(`${EX}/logo.png`), 't.valor': v });
    }
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Receita')] }) };
}

const somenteBase = (def) => (c) => {
  const s = {};
  for (const k of Object.keys(configPadrao(def))) s[k] = c[k];
  return s;
};

test('config antiga: texto e DOM idênticos à base', { skip: bundleDaTag(ID) === null && 'sem base' }, () => {
  for (const fx of [() => kpi(), () => FIXTURES.temporal(), () => FIXTURES.semPivo(), () => FIXTURES.cartaoUnico()]) {
    const base = rodar(ID, bundleDaTag(ID), fx(), (c) => Object.assign(c, { animacaoAtiva: false }));
    for (const aj of [
      somenteBase(base.definicao),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(NOVAS.map((k) => [k, undefined]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(NOVAS.map((k) => [k, null]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), { usarHtmlDoLookerKpi: false }),
      (c) => c,
    ]) {
      const r = rodar(ID, bundleNovo(ID), fx(), (c) => Object.assign(aj(c), { animacaoAtiva: false }));
      assert.equal(r.erros.length, 0);
      assert.equal(r.texto, base.texto);
      assert.equal(r.dom, base.dom);
    }
  }
});

test('HTML do LookML no valor: sanitizado e estático; variação continua dos números', () => {
  const r = rodar(ID, bundleNovo(ID), kpi(), (c) => Object.assign(c, { usarHtmlDoLookerKpi: true }));
  const numero = r.palco.querySelector('.kv-numero');
  assert.equal(numero.querySelector('span span').style.color, 'green');
  assert.equal(numero.textContent, 'R$ 1,2 mi');
  assert.ok(r.palco.querySelector('.kv-variacao'), 'variação continua');
  // Várias linhas no período atual: texto normal.
  const varias = rodar(ID, bundleNovo(ID), kpi({ linhasNoUltimo: 3 }), (c) => Object.assign(c, { usarHtmlDoLookerKpi: true }));
  assert.doesNotMatch(varias.palco.querySelector('.kv-numero').textContent, /mi/);
  // Só tags proibidas ou sem html: texto normal.
  for (const html of ['<script>alert(1)</script>', null, '   ']) {
    const x = rodar(ID, bundleNovo(ID), kpi({ html }), (c) => Object.assign(c, { usarHtmlDoLookerKpi: true }));
    assert.ok(x.palco.querySelector('.kv-numero').textContent.trim().length > 0);
    assert.equal(x.palco.querySelectorAll('script').length, 0);
  }
  // Regra de ouro: HTML do DADO só entra pela opção e sanitizado; onerror some.
  const ouro = rodar(ID, bundleNovo(ID), kpi({ html: '<img src=x onerror=alert(1)>ok' }), (c) => Object.assign(c, { usarHtmlDoLookerKpi: true }));
  for (const n of ouro.palco.querySelectorAll('*')) assert.equal(n.getAttributeNames().filter((a) => /^on/i.test(a)).length, 0);
});

test('imagem ao lado do título: campo (1ª linha) e modelo; sem "Imagens externas" não carrega', () => {
  const campo = rodar(ID, bundleNovo(ID), kpi(), (c) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 't.logo', imagensExternas: true }));
  const img = campo.palco.querySelector('.kv-titulo img');
  assert.ok(img);
  assert.equal(img.getAttribute('src'), `${EX}/logo.png`);
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
  assert.match(campo.palco.querySelector('.kv-titulo').textContent, /Receita/);
  const modelo = rodar(ID, bundleNovo(ID), kpi(), (c) => Object.assign(c, { imagemDaSerie: 'modelo', modeloDaImagem: `${EX}/{iso}.png`, mapaDeCodigos: 'Receita=rc', imagensExternas: true }));
  assert.equal(modelo.palco.querySelector('.kv-titulo img').getAttribute('src'), `${EX}/rc.png`);
  const sem = rodar(ID, bundleNovo(ID), kpi(), (c) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 't.logo' }));
  assert.equal(sem.palco.querySelectorAll('img').length, 0);
});

test('fumaça: tudo ligado, grade, zero linhas, nulos, DOMParser indefinido, HTML grande', () => {
  const tudo = (c) => Object.assign(c, { usarHtmlDoLookerKpi: true, imagemDaSerie: 'campo', campoDaImagem: 't.logo', imagensExternas: true, kpisEmGrade: true });
  for (const fx of [kpi(), kpi({ html: `<div>${'<b>x</b>'.repeat(8000)}</div>` }), FIXTURES.vazio(), FIXTURES.somenteNulos(), FIXTURES.semPivo(), kpi({ html: MALICIOSOS[0] })]) {
    for (const preparar of [undefined, (w, f) => { if (f === 'depois') w.DOMParser = undefined; }]) {
      const r = rodar(ID, bundleNovo(ID), fx, tudo, { preparar });
      assert.equal(r.erros.length, 0);
      assert.equal(r.dones, 1);
      assert.ok(r.texto.length > 0);
    }
  }
});
