/**
 * bar_race_reserva_v312.test.mjs — reserva do rótulo do valor pela largura
 * real (tarefa avulsa depois da v3.11).
 *
 * Defeito: a largura útil da barra reservava 64 px FIXOS para o valor; um
 * valor formatado mais largo (ex.: "R$ 76,645,123,456.78") mais a bandeira
 * "na ponta" passava da margem direita do tile na barra líder.
 *
 * Dados sintéticos ("Série A" … "Série F"); URLs em `img.example.com`.
 * A geometria usa a mesma estimativa de texto do medidor nos testes
 * (`core/medida-texto.js`): no jsdom não há `canvas.measureText`.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { rodar, bundleNovo, bundleDaTag, RAIZ } from './ajudantes_v39.mjs';
import { larguraDoTexto, criarMedidor } from '../src/core/medida-texto.js';
import {
  reservaAlvo,
  suavizarReserva,
  prepararReservaDoValor,
  quadroDoPeriodo,
} from '../src/charts/bar_race/index.js';

const ID = 'bar_race';
const BASE = 'v3.11';
const EX = 'https://img.example.com';
const NOMES = ['Série A', 'Série B', 'Série C', 'Série D', 'Série E', 'Série F'];
const MESES = ['2026-01', '2026-02', '2026-03', '2026-04'];
const MAPA = 'Série A=aa; Série B=bb; Série C=cc; Série D=dd; Série E=ee; Série F=ff';

/** Valores e formatos que dão rótulos de 6, 12 e 20 caracteres no líder. */
const TAMANHOS = {
  6: { base: 90000, formato: '#,##0' }, // "96,228"
  12: { base: 70000000, formato: '#,##0.0' }, // "74,844,000.5"
  20: { base: 70000000000, formato: '"R$ "#,##0.00' }, // "R$ 74,844,000,000.45"
};

/** O líder (Série F no último mês) fica com `base × 1,0692` (+ 0,45). */
function fixture({ base = 100, formato = null, valor = null } = {}) {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série')];
  const med = [campoMedida('t.valor', 'Valor', formato ? { valueFormat: formato } : {})];
  const data = [];
  MESES.forEach((mes, k) => {
    NOMES.forEach((nome, i) => {
      const v = valor ? valor(i, k) : base * (1 + i * 0.01 + k * 0.0064) + (i === 5 && k === 3 ? 0.45 : 0);
      data.push({ 't.mes': celula(mes, mes), 't.serie': celula(nome, nome), 't.valor': celula(v) });
    });
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: med }) };
}

const comBandeira = (posicao) => (c) => Object.assign(c, {
  imagemDaSerie: 'modelo',
  modeloDaImagem: `${EX}/{iso}.png`,
  mapaDeCodigos: MAPA,
  imagensExternas: true,
  alturaDaImagem: 15,
  folgaDaImagem: 4,
  posicaoDaImagem: posicao,
});
// 15 px de altura, retângulo 4:3 → 20 px; + folga 4 + gap 6 = 30.
const ESPACO_DA_BANDEIRA = 30;

const larguraDoTile = (largura) => (janela, fase) => {
  if (fase !== 'antes') return;
  Object.defineProperty(janela.Element.prototype, 'clientWidth', { get: () => largura, configurable: true });
};

function guias(palco) {
  const g = Array.from(palco.querySelectorAll('.bc-grade')).map((x) => parseFloat(x.style.left));
  const util = (g[3] - g[0]) / 0.75;
  return { inicio: g[3] - util, util, fim: g[3] };
}

function barras(palco) {
  return Array.from(palco.querySelectorAll('.bc-barra')).map((b) => {
    const valor = b.querySelector('.bc-valor');
    return {
      nome: b.querySelector('.bc-nome').title,
      largura: parseFloat(b.querySelector('.bc-retangulo').style.width),
      texto: valor.textContent,
      maxWidth: valor.style.maxWidth ? parseFloat(valor.style.maxWidth) : Infinity,
      elipse: valor.style.textOverflow === 'ellipsis' && valor.style.overflow === 'hidden',
      posicao: valor.dataset.posicao,
      bandeiraNaPonta: !!b.querySelector('.bc-retangulo + .bl-imagem-item'),
      bandeiraVisivel: (b.querySelector('.bc-retangulo + .bl-imagem-item') || { style: {} }).style.visibility !== 'hidden',
    };
  });
}

const reservaEsperada = (textos, tamanho = 11, negrito = false) =>
  Math.max(64, Math.ceil((Math.max(...textos.map((t) => larguraDoTexto(t, tamanho, { negrito }))) + 8) / 8) * 8);

/* ------------------------------------------------------------------ */
/* Funções puras                                                         */
/* ------------------------------------------------------------------ */

test('reservaAlvo: largura + 8 de folga, múltiplo de 8, nunca menor que 64', () => {
  assert.equal(reservaAlvo(0), 64);
  assert.equal(reservaAlvo(20), 64);
  assert.equal(reservaAlvo(56), 64);
  assert.equal(reservaAlvo(56.1), 72);
  assert.equal(reservaAlvo(100), 112);
  assert.equal(reservaAlvo(NaN), 64);
  for (let w = 0; w < 400; w += 3.7) {
    const r = reservaAlvo(w);
    assert.equal(r % 8, 0);
    assert.ok(r >= 64 && r >= w + 8);
  }
});

test('suavizarReserva: cresce na hora; só reduz se a diferença passar de 16 px', () => {
  assert.equal(suavizarReserva(null, 80), 80);
  assert.equal(suavizarReserva(80, 96), 96, 'crescer: imediato (senão o valor estoura)');
  assert.equal(suavizarReserva(96, 88), 96, '8 a menos: fica');
  assert.equal(suavizarReserva(96, 80), 96, '16 a menos: fica');
  assert.equal(suavizarReserva(96, 72), 72, '24 a menos: reduz');
  // Uma sequência que oscila não faz a barra tremer.
  let r = null;
  const vistos = [];
  for (const alvo of [96, 88, 96, 80, 96, 88, 80]) {
    r = suavizarReserva(r, alvo);
    vistos.push(r);
  }
  assert.deepEqual(vistos, [96, 96, 96, 96, 96, 96, 96]);
});

function seriesSinteticas(valores) {
  return valores.map((vs, i) => ({ chave: `s${i}`, rotulo: `Série ${i}`, valores: vs }));
}

test('prepararReservaDoValor: maior string do quadro (escala livre) ou de todos (escala fixa); nada é medido por quadro', () => {
  const series = seriesSinteticas([[1, 1000000], [2, 3], [3, 4]]);
  const quadros = [0, 1].map((periodo) => quadroDoPeriodo({ series, periodo }));
  const medir = criarMedidor();
  let chamadas = 0;
  const contar = (t, tam, o) => { chamadas += 1; return medir(t, tam, o); };
  const texto = (item) => String(item.valor);
  const livre = prepararReservaDoValor({ quadros, escalaFixa: false, medir: contar, texto, tamanho: 11 });
  const fixa = prepararReservaDoValor({ quadros, escalaFixa: true, medir: contar, texto, tamanho: 11 });
  const depoisDePreparar = chamadas;
  assert.ok(depoisDePreparar > 0);
  assert.equal(livre.modo, 'auto');
  // Período 0: a maior string é "3" → 64; período 1: "1000000".
  assert.equal(livre.alvo(0), 64);
  const grande = reservaAlvo(larguraDoTexto('1000000', 11));
  assert.equal(livre.alvo(1), grande);
  assert.equal(livre.alvo(0.5), grande, 'entre dois períodos vale o maior dos dois');
  assert.equal(fixa.alvo(0), grande, 'escala fixa: o maior de todos, em todo quadro');
  assert.equal(fixa.alvo(1), grande);
  for (let t = 0; t <= 1; t += 0.001) livre.proxima(t);
  assert.equal(chamadas, depoisDePreparar, 'nenhuma medição por quadro de animação');
  // Cache do medidor: preparar de novo os mesmos textos não mede nada novo.
  const medicoes = medir.estatisticas.medicoes;
  prepararReservaDoValor({ quadros, escalaFixa: false, medir, texto, tamanho: 11 });
  assert.equal(medir.estatisticas.medicoes, medicoes);
  assert.ok(medir.estatisticas.consultas > medicoes);
});

test('prepararReservaDoValor: suavização ao voltar a um período curto; fixa e posições dentro/centro', () => {
  const series = seriesSinteticas([[1, 123456789012345, 1], [2, 3, 2]]);
  const quadros = [0, 1, 2].map((periodo) => quadroDoPeriodo({ series, periodo }));
  const r = prepararReservaDoValor({ quadros, escalaFixa: false, medir: criarMedidor(), texto: (i) => String(i.valor), tamanho: 11 });
  const grande = r.proxima(1);
  assert.ok(grande > 64 + 16);
  assert.equal(r.proxima(1.6), grande);
  assert.equal(r.proxima(2), 64, 'diferença > 16: reduz');
  const pequena = prepararReservaDoValor({ quadros, escalaFixa: false, medir: criarMedidor(), texto: () => 'x'.repeat(10), tamanho: 11 });
  assert.equal(pequena.proxima(0), reservaAlvo(larguraDoTexto('x'.repeat(10), 11)));

  const fixa = prepararReservaDoValor({ quadros, fixa: 120, medir: criarMedidor(), texto: (i) => String(i.valor) });
  assert.equal(fixa.modo, 'fixa');
  assert.equal(fixa.proxima(1), 120);
  assert.equal(prepararReservaDoValor({ quadros, fixa: 999, medir: criarMedidor(), texto: String }).proxima(0), 400);
  for (const posicao of ['dentro', 'centro', null]) {
    const p = prepararReservaDoValor({ quadros, posicao, medir: criarMedidor(), texto: (i) => String(i.valor) });
    assert.equal(p.proxima(1), 64, `${posicao}: a reserva de antes`);
  }
  // Zero itens: o padrão.
  assert.equal(prepararReservaDoValor({ quadros: [[], []], medir: criarMedidor(), texto: String }).proxima(0), 64);
});

/* ------------------------------------------------------------------ */
/* Bundle                                                                */
/* ------------------------------------------------------------------ */

test('reserva automática pela maior string visível (sem bandeira): a última guia fica em tile − reserva', () => {
  for (const n of [6, 12, 20]) {
    const r = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[n]), (c) => c);
    assert.equal(r.erros.length, 0);
    const bs = barras(r.palco);
    const lider = bs.reduce((a, b) => (b.largura > a.largura ? b : a));
    assert.equal(lider.texto.length, n, `${n}: "${lider.texto}"`);
    const { fim } = guias(r.palco);
    assert.equal(900 - fim, reservaEsperada(bs.map((b) => b.texto)), `${n} caracteres`);
  }
});

test('garantia de layout: valor e bandeira "na ponta" nunca passam do tile (6/12/20 caracteres × bandeira × posição × escala × 900/280 px)', () => {
  const bandeiras = { nenhuma: (c) => c, antes: comBandeira('antes'), dentro: comBandeira('dentro'), ponta: comBandeira('ponta') };
  let cortes = 0;
  for (const tile of [900, 280]) {
    for (const n of [6, 12, 20]) {
      for (const [nomeDaBandeira, bandeira] of Object.entries(bandeiras)) {
        for (const posicao of ['fora', 'dentro', 'centro']) {
          for (const escalaFixa of [false, true]) {
            const caso = `${tile}px ${n}car bandeira=${nomeDaBandeira} valor=${posicao} fixa=${escalaFixa}`;
            const r = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[n]), (c) => {
              bandeira(c);
              return Object.assign(c, { posicaoDoRotulo: posicao, escalaFixa });
            }, { preparar: larguraDoTile(tile) });
            assert.equal(r.erros.length, 0, caso);
            assert.equal(r.dones, 1, caso);
            const { inicio } = guias(r.palco);
            const ponta = nomeDaBandeira === 'ponta' ? ESPACO_DA_BANDEIRA : 0;
            for (const b of barras(r.palco)) {
              assert.ok(b.largura >= 1, caso);
              const fimDaBarra = inicio + b.largura;
              if (b.bandeiraNaPonta && b.bandeiraVisivel) {
                assert.ok(fimDaBarra + ponta <= tile + 1e-6, `${caso}: bandeira de ${b.nome} passa do tile`);
              }
              if (posicao === 'fora') {
                const texto = Math.min(larguraDoTexto(b.texto, 11), b.maxWidth);
                const direita = fimDaBarra + 6 + ponta + texto;
                assert.ok(direita <= tile + 1e-6, `${caso}: valor de ${b.nome} termina em ${direita}`);
                if (b.maxWidth !== Infinity) {
                  assert.ok(b.elipse, `${caso}: corte com reticências`);
                  cortes += 1;
                }
              }
            }
            // A barra mínima continua 20 px: a útil nunca encolhe abaixo disso.
            assert.ok(guias(r.palco).util >= 20 - 1e-6, caso);
          }
        }
      }
    }
  }
  assert.ok(cortes > 0, 'o tile de 280 px com 20 caracteres exercita o corte');
});

test('tile estreito: o corte com reticências aparece no debug (uma vez por desenho)', () => {
  const logs = [];
  const r = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[20]), (c) => Object.assign(comBandeira('ponta')(c), { modoDebug: true }), {
    preparar: larguraDoTile(280), logs,
  });
  assert.equal(r.erros.length, 0);
  const cortes = logs.filter((a) => a[0] === '[bar_race] valor cortado com reticências');
  assert.equal(cortes.length, 1);
  assert.ok(cortes[0][1].disponivel >= 0);
  const reserva = logs.find((a) => a[0] === '[bar_race] reserva do valor');
  assert.ok(reserva, 'debug da reserva');
  assert.equal(reserva[1].modo, 'auto');
  // Tile largo: nenhum corte.
  const largos = [];
  rodar(ID, bundleNovo(ID), fixture(TAMANHOS[20]), (c) => Object.assign(comBandeira('ponta')(c), { modoDebug: true }), { logs: largos });
  assert.equal(largos.filter((a) => a[0] === '[bar_race] valor cortado com reticências').length, 0);
});

test('cache do medidor: um segundo desenho com os mesmos dados não mede nada novo', () => {
  const logs = [];
  const fx = fixture(TAMANHOS[12]);
  rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(c, { modoDebug: true }), {
    logs,
    depois: ({ inst, palco, config }) => {
      inst.updateAsync(fx.data, palco, config, fx.queryResponse, {}, () => {});
    },
  });
  const rs = logs.filter((a) => a[0] === '[bar_race] reserva do valor').map((a) => a[1]);
  assert.equal(rs.length, 2);
  assert.ok(rs[0].medicoes > 0);
  assert.equal(rs[1].medicoes, rs[0].medicoes, 'mesmos textos: tudo do cache');
});

test('opção reservaParaOValor: no painel (number, 0 a 400, padrão 0); diferente de 0 usa o valor fixo', () => {
  const r0 = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[12]), (c) => c);
  const op = r0.definicao.options.reservaParaOValor;
  assert.ok(op, 'opção registrada');
  assert.equal(op.type, 'number');
  assert.equal(op.default, 0);
  assert.equal(op.min, 0);
  assert.equal(op.max, 400);
  assert.equal(op.label, 'Reserva p/ valor (px, 0 = auto)');
  for (const fixa of [40, 150, 400]) {
    const r = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[12]), (c) => Object.assign(c, { reservaParaOValor: fixa }));
    assert.equal(900 - guias(r.palco).fim, fixa);
  }
});

test('config antiga (sem a opção nova): reserva automática; valores curtos ficam idênticos à BASE', () => {
  const semOpcao = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[20]), (c) => { delete c.reservaParaOValor; return c; });
  const comZero = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[20]), (c) => Object.assign(c, { reservaParaOValor: 0 }));
  assert.equal(semOpcao.dom, comZero.dom);
  assert.ok(900 - guias(semOpcao.palco).fim > 64, 'valor longo: mais que os 64 de antes');

  const base = bundleDaTag(ID, BASE);
  if (!base) return;
  for (const [rotulo, fx, ajuste] of [
    ['curto', fixture(), (c) => c],
    ['curto com bandeira na ponta', fixture(), comBandeira('ponta')],
    ['6 caracteres', fixture(TAMANHOS[6]), (c) => c],
    ['valor dentro', fixture(TAMANHOS[20]), (c) => Object.assign(c, { posicaoDoRotulo: 'dentro' })],
    ['sem rótulos', fixture(TAMANHOS[20]), (c) => Object.assign(c, { mostrarRotulos: false })],
  ]) {
    const novo = rodar(ID, bundleNovo(ID), fx, (c) => { delete c.reservaParaOValor; return ajuste(c); });
    const velho = rodar(ID, base, fx, ajuste);
    assert.equal(novo.dom, velho.dom, rotulo);
  }
  // Valor longo: na BASE a barra líder + valor passava do tile; agora não.
  const longo = (b) => rodar(ID, b, fixture(TAMANHOS[20]), comBandeira('ponta'));
  const fimDoValor = (r) => {
    const { inicio } = guias(r.palco);
    return Math.max(...barras(r.palco).map((b) => inicio + b.largura + 6 + ESPACO_DA_BANDEIRA + larguraDoTexto(b.texto, 11)));
  };
  assert.ok(fimDoValor(longo(base)) > 900, 'o defeito existia na BASE');
  assert.ok(fimDoValor(longo(bundleNovo(ID))) <= 900);
});

test('casos-limite: zero linhas; negativos, nulos e enormes (1e21) sem erro e dentro do tile', () => {
  const vazio = rodar(ID, bundleNovo(ID), { data: [], queryResponse: fixture().queryResponse }, (c) => c);
  assert.equal(vazio.erros.length, 0);
  assert.equal(vazio.dones, 1);

  const fx = fixture({
    valor: (i, k) => {
      if (i === 0 && k % 2 === 0) return null;
      if (i === 1) return -5000 * (k + 1);
      if (i === 5 && k === 3) return 1e21;
      return 1000 + i * 10 + k;
    },
  });
  for (const tile of [900, 280]) {
    for (const escalaFixa of [false, true]) {
      const r = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(comBandeira('ponta')(c), { escalaFixa }), { preparar: larguraDoTile(tile) });
      assert.equal(r.erros.length, 0);
      assert.equal(r.dones, 1);
      const { inicio } = guias(r.palco);
      for (const b of barras(r.palco)) {
        const texto = Math.min(larguraDoTexto(b.texto, 11), b.maxWidth);
        assert.ok(inicio + b.largura + 6 + ESPACO_DA_BANDEIRA + texto <= tile + 1e-6, `${tile} ${escalaFixa} ${b.nome}`);
      }
    }
  }
});

test('fumaça do bundle: posições × escala × reserva × acúmulo, sem erro e sempre com done()', () => {
  for (const posicaoDoRotulo of ['auto', 'fora', 'dentro', 'centro']) {
    for (const escalaFixa of [false, true]) {
      for (const reservaParaOValor of [0, 64, 400, -5, 'x', null]) {
        for (const acumularAoLongoDoTempo of [false, true]) {
          const r = rodar(ID, bundleNovo(ID), fixture(TAMANHOS[12]), (c) =>
            Object.assign(c, { posicaoDoRotulo, escalaFixa, reservaParaOValor, acumularAoLongoDoTempo, conteudoDoRotulo: 'valorPercentual' }));
          assert.equal(r.erros.length, 0);
          assert.equal(r.dones, 1);
          assert.ok(r.palco.querySelectorAll('.bc-barra').length > 0);
        }
      }
    }
  }
});

test('os outros 22 bundles ficam byte a byte iguais aos da BASE', () => {
  const ids = readdirSync(join(RAIZ, 'dist')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
  const outros = ids.filter((id) => id !== ID);
  assert.equal(outros.length, 22);
  if (!bundleDaTag(ID, BASE)) return;
  // O checkout no Windows pode trazer CRLF; o Git guarda LF.
  const lf = (t) => t.replace(/\r\n/g, '\n');
  for (const id of outros) assert.ok(lf(bundleNovo(id)) === lf(bundleDaTag(id, BASE)), id);
});
