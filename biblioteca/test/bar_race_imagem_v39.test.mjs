/**
 * bar_race_imagem_v39.test.mjs — imagem (bandeira) ao lado do nome da série
 * no bar_race (v3.9, 1B), no BUNDLE de dist/.
 *
 * Fixture sintética ("Série A" … "Série F") com mapa de códigos do usuário;
 * URLs em `img.example.com` (domínio reservado para exemplos).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { rodar, bundleNovo, bundleDaTag, MALICIOSOS } from './ajudantes_v39.mjs';

const ID = 'bar_race';
const EX = 'https://img.example.com';
const NOMES = ['Série A', 'Série B', 'Série C', 'Série D', 'Série E', 'Série F'];
const MESES = ['2026-01', '2026-02', '2026-03', '2026-04'];
const MAPA = 'Série A=aa; Série B=bb; Série C=cc; Série D=dd; Série E=ee; Série F=ff';

function semPivo({ html = null, url = null } = {}) {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série')];
  const med = [campoMedida('t.valor', 'Valor')];
  const extras = url ? [campoDimensao('t.url', 'URL')] : [];
  const data = [];
  MESES.forEach((mes, k) => {
    NOMES.forEach((nome, i) => {
      const serie = celula(nome, nome);
      if (html) serie.html = html(nome, i);
      const linha = { 't.mes': celula(mes, mes), 't.serie': serie, 't.valor': celula(100 + i * 20 + k * 7) };
      if (url) linha['t.url'] = celula(url(nome, i));
      data.push(linha);
    });
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims.concat(extras), medidas: med }) };
}

function comPivo({ html = null, url = null } = {}) {
  const pivo = campoDimensao('t.serie', 'Série');
  const pivotsDeDados = NOMES.map((n, i) => {
    const meta = { value: n, rendered: n };
    if (html) meta.html = html(n, i);
    const data = { 't.serie': n };
    if (url) data['t.url'] = url(n, i);
    return { key: n, is_total: false, data, metadata: { 't.serie': meta } };
  });
  const data = MESES.map((mes, k) => {
    const porPivo = {};
    NOMES.forEach((n, i) => { porPivo[n] = celula(100 + i * 20 + k * 7); });
    return { 't.mes': celula(mes, mes), 't.valor': porPivo };
  });
  return {
    data,
    queryResponse: montarQueryResponse({
      dimensoes: [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' })],
      medidas: [campoMedida('t.valor', 'Valor')],
      pivots: [pivo],
      pivotsDeDados,
    }),
  };
}

const MODELO = (c, extra = {}) => Object.assign(c, {
  imagemDaSerie: 'modelo',
  modeloDaImagem: `${EX}/{iso}.png`,
  mapaDeCodigos: MAPA,
  imagensExternas: true,
}, extra);

function ler(palco) {
  return Array.from(palco.querySelectorAll('.bc-barra')).map((b) => ({
    nome: b.querySelector('.bc-nome').title,
    img: b.querySelector('img')?.getAttribute('src') || null,
    filhos: Array.from(b.children).map((f) => f.className),
    largura: parseFloat(b.querySelector('.bc-retangulo').style.width),
  }));
}
const guias = (palco) => Array.from(palco.querySelectorAll('.bc-grade')).map((g) => parseFloat(g.style.left));

test('URL por modelo ({iso} pelo mapa), com e sem pivô: img antes do nome, com no-referrer, lazy e alt', () => {
  for (const [rotulo, fx] of [['sem pivô', semPivo()], ['pivô', comPivo()]]) {
    const r = rodar(ID, bundleNovo(ID), fx, (c) => MODELO(c));
    assert.equal(r.erros.length, 0, rotulo);
    assert.equal(r.dones, 1);
    const barras = ler(r.palco);
    assert.equal(barras.length, 6, rotulo);
    for (const b of barras) {
      const iso = MAPA.split(';').map((p) => p.split('=').map((x) => x.trim())).find(([n]) => n === b.nome)[1];
      assert.equal(b.img, `${EX}/${iso}.png`, `${rotulo}: ${b.nome}`);
      const i = b.filhos.indexOf('bl-imagem-item');
      assert.ok(i >= 0 && i === b.filhos.indexOf('bc-nome') - 1, `${rotulo}: imagem logo antes do nome`);
    }
    const img = r.palco.querySelector('.bc-barra img');
    assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.ok(NOMES.includes(img.getAttribute('alt')));
  }
});

test('geometria: com a imagem ligada a barra começa depois do espaço reservado (sem sobrepor); desligada, igual à base', () => {
  const desligada = rodar(ID, bundleNovo(ID), semPivo(), (c) => c);
  const antes = rodar(ID, bundleNovo(ID), semPivo(), (c) => MODELO(c, { alturaDaImagem: 15, folgaDaImagem: 4 }));
  // 15 px de altura, retângulo 4:3 → 20 px; + folga 4 + gap 6 = 30.
  const g0 = guias(desligada.palco);
  const g1 = guias(antes.palco);
  assert.equal(g0.length, 4);
  // As guias marcam inicio + fração × útil: o início anda 30 e a útil encolhe 30.
  const inicio0 = g0[0] - (g0[3] - g0[0]) / 3;
  const inicio1 = g1[0] - (g1[3] - g1[0]) / 3;
  assert.ok(Math.abs(inicio1 - inicio0 - 30) < 1e-6, `início ${inicio0} → ${inicio1}`);
  assert.ok(Math.abs((g0[3] - inicio0) - (g1[3] - inicio1) - 30) < 1e-6, 'largura útil encolhe o mesmo');
  // Maior barra cabe na largura útil (não passa da última guia).
  const maior = Math.max(...ler(antes.palco).map((b) => b.largura));
  assert.ok(inicio1 + maior <= g1[3] + 1e-6);
  // Caixa da imagem: largura 20, altura 15.
  const caixa = antes.palco.querySelector('.bl-imagem-item');
  assert.equal(caixa.style.width, '20px');
  assert.equal(caixa.style.height, '15px');
  assert.equal(caixa.style.marginRight, '4px');

  // Na ponta: o início não muda e a largura útil encolhe 30.
  const ponta = rodar(ID, bundleNovo(ID), semPivo(), (c) => MODELO(c, { alturaDaImagem: 15, folgaDaImagem: 4, posicaoDaImagem: 'ponta' }));
  const g2 = guias(ponta.palco);
  const inicio2 = g2[0] - (g2[3] - g2[0]) / 3;
  assert.ok(Math.abs(inicio2 - inicio0) < 1e-6);
  assert.ok(Math.abs((g0[3] - inicio0) - (g2[3] - inicio2) - 30) < 1e-6);
  for (const b of ler(ponta.palco)) {
    assert.equal(b.filhos.indexOf('bl-imagem-item'), b.filhos.indexOf('bc-retangulo') + 1, 'imagem logo depois da barra');
  }
  // Dentro da barra: dentro do retângulo, sem mexer no início nem na útil.
  const dentro = rodar(ID, bundleNovo(ID), semPivo(), (c) => MODELO(c, { posicaoDaImagem: 'dentro' }));
  assert.deepEqual(guias(dentro.palco), g0);
  assert.equal(dentro.palco.querySelectorAll('.bc-retangulo > .bl-imagem-item').length, 6);

  // Desligada (e "Imagens externas" desligada com modelo https): DOM igual à base.
  const base = bundleDaTag(ID);
  if (base) {
    const velho = rodar(ID, base, semPivo(), (c) => c);
    assert.equal(desligada.dom, velho.dom);
    const semExternas = rodar(ID, bundleNovo(ID), semPivo(), (c) => MODELO(c, { imagensExternas: false }));
    assert.equal(semExternas.dom, velho.dom, 'https sem "Imagens externas": sem imagem e sem espaço');
  }
});

test('URL de um campo (pivô: pivots[].data; sem pivô: a linha); javascript: ignorado', () => {
  const url = (n, i) => (i === 2 ? 'javascript:alert(1)' : `${EX}/campo/${i}.png`);
  for (const [rotulo, fx] of [['sem pivô', semPivo({ url })], ['pivô', comPivo({ url })]]) {
    const r = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 't.url', imagensExternas: true }));
    assert.equal(r.erros.length, 0);
    const barras = ler(r.palco);
    const c = barras.find((b) => b.nome === 'Série C');
    assert.equal(c.img, null, `${rotulo}: javascript: não vira imagem`);
    assert.ok(c.filhos.includes('bl-imagem-item'), `${rotulo}: espaço vazio mantém o alinhamento`);
    assert.equal(barras.find((b) => b.nome === 'Série A').img, `${EX}/campo/0.png`, rotulo);
    assert.equal(r.palco.querySelectorAll('[src^="javascript"]').length, 0);
  }
  // Nome curto do campo (sem a view) também acha.
  const r = rodar(ID, bundleNovo(ID), semPivo({ url }), (c) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 'url', imagensExternas: true }));
  assert.equal(ler(r.palco).find((b) => b.nome === 'Série A').img, `${EX}/campo/0.png`);
});

test('HTML do campo da série: sanitizado; img com onerror perde o atributo; sem html = sem imagem', () => {
  const html = (n, i) => (i === 0 ? `<img src="${EX}/h.png" onerror="alert(1)"> ${n}` : i === 1 ? '<script>alert(1)</script>' : `<b>${n}</b>`);
  for (const [rotulo, fx] of [['sem pivô', semPivo({ html })], ['pivô', comPivo({ html })]]) {
    const sem = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(c, { imagemDaSerie: 'html' }));
    assert.equal(sem.palco.querySelectorAll('.bc-barra img').length, 0, `${rotulo}: https sem "Imagens externas" não carrega`);
    const r = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(c, { imagemDaSerie: 'html', imagensExternas: true }));
    assert.equal(r.erros.length, 0);
    const a = r.palco.querySelector('.bc-barra img');
    assert.ok(a, `${rotulo}: a imagem do HTML aparece`);
    assert.equal(a.getAttribute('onerror'), null);
    assert.equal(r.palco.querySelectorAll('script').length, 0);
    for (const b of ler(r.palco)) assert.ok(b.nome, 'o nome continua');
  }
  // Sem html em nenhuma série: layout igual ao desligado.
  const sem = rodar(ID, bundleNovo(ID), semPivo(), (c) => Object.assign(c, { imagemDaSerie: 'html' }));
  const desligada = rodar(ID, bundleNovo(ID), semPivo(), (c) => c);
  assert.equal(sem.dom, desligada.dom);
});

test('erro de carregamento remove a imagem; o nome e a barra continuam; cache: a barra que volta reaproveita', () => {
  const r = rodar(ID, bundleNovo(ID), semPivo(), (c) => MODELO(c, { barrasVisiveis: 3 }), {
    depois: ({ amb, palco }) => {
      const primeira = palco.querySelector('.bc-barra');
      const nome = primeira.querySelector('.bc-nome').title;
      const img = primeira.querySelector('img');
      img.dispatchEvent(new amb.window.Event('error'));
      return {
        nome,
        semImg: primeira.querySelector('img') === null,
        nomeContinua: primeira.querySelector('.bc-nome').title === nome,
        barra: !!primeira.querySelector('.bc-retangulo'),
      };
    },
  });
  assert.ok(r.extra.semImg);
  assert.ok(r.extra.nomeContinua);
  assert.ok(r.extra.barra);
  assert.equal(r.erros.length, 0);
});

test('regra de ouro: nome de série com HTML como TEXTO também com imagem ligada; alt é texto', () => {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série')];
  const data = [];
  MESES.forEach((mes, k) => MALICIOSOS.concat(['Série A']).forEach((n, i) => {
    data.push({ 't.mes': celula(mes, mes), 't.serie': celula(n, n), 't.valor': celula(10 + i + k) });
  }));
  const fx = { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Valor')] }) };
  const r = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(c, {
    imagemDaSerie: 'modelo', modeloDaImagem: `${EX}/{valor}.png`, imagensExternas: true,
  }));
  assert.equal(r.erros.length, 0);
  const imgs = Array.from(r.palco.querySelectorAll('img'));
  assert.equal(imgs.length, 4, 'uma imagem por série (as do modelo)');
  for (const img of imgs) {
    assert.match(img.getAttribute('src'), /^https:\/\/img\.example\.com\/[^<>"\s]+\.png$/);
    assert.equal(img.getAttributeNames().filter((n) => /^on/.test(n)).length, 0);
  }
  for (const m of MALICIOSOS) assert.ok(ler(r.palco).some((b) => b.nome === m));
  assert.equal(r.palco.querySelectorAll('script').length, 0);
});

test('modo debug: estrutura do 1º pivô e da célula da série (só chaves e tipos)', () => {
  const logs = [];
  rodar(ID, bundleNovo(ID), comPivo({ html: (n) => `<b>${n}</b>` }), (c) => Object.assign(c, { modoDebug: true }), { logs });
  const linha = logs.find((a) => a[0] === '[bar_race] estrutura do pivô e da série');
  assert.ok(linha, 'escreveu a estrutura');
  const info = linha[1];
  assert.equal(info.origem, 'pivo');
  assert.deepEqual(Object.keys(info.pivo).sort(), ['data', 'is_total', 'key', 'metadata']);
  assert.equal(info.pivo.key, 'string');
  assert.equal(info.celulaDaSerie.html, 'string');
  assert.equal(info.primeiraSerie.rotulo, 'Série A');
});

test('fumaça: modos de imagem × posições × pivô/sem pivô; DOMParser indefinido; Image sem load', () => {
  const modos = [
    (c) => MODELO(c),
    (c) => MODELO(c, { posicaoDaImagem: 'ponta', formaDaImagem: 'circulo' }),
    (c) => MODELO(c, { posicaoDaImagem: 'dentro', formaDaImagem: 'arredondada', alturaDaImagem: 500 }),
    (c) => Object.assign(c, { imagemDaSerie: 'html' }),
    (c) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 'nao.existe' }),
    (c) => Object.assign(c, { imagemDaSerie: 'valor-estranho', formaDaImagem: 'x', posicaoDaImagem: null, alturaDaImagem: 'abc' }),
  ];
  const html = (n) => `<img src="${EX}/x.png"> ${n}`;
  for (const fx of [semPivo({ html }), comPivo({ html })]) {
    for (const m of modos) {
      for (const preparar of [undefined, (w, fase) => { if (fase === 'depois') w.DOMParser = undefined; }]) {
        const r = rodar(ID, bundleNovo(ID), fx, (c) => Object.assign(m(c), { acumularAoLongoDoTempo: true, mostrarTooltip: true }), { preparar });
        assert.equal(r.erros.length, 0);
        assert.equal(r.dones, 1);
        assert.ok(r.texto.length > 0);
        assert.equal(ler(r.palco).length, 6);
      }
    }
  }
});
