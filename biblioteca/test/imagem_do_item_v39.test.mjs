/**
 * imagem_do_item_v39.test.mjs — módulo `src/core/imagem-do-item.js` (v3.9):
 * imagem (bandeira) ao lado do nome, compartilhado por bar_race,
 * barras_ranking_denso, kpi_vivo e cartao_multivalor.
 *
 * URLs de exemplo usam domínios reservados para documentação
 * (`img.example.com`), nunca serviços reais.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import {
  normalizarNome,
  codigoDoPais,
  lerMapaDeCodigos,
  urlDoModelo,
  validarUrlDeImagem,
  lerOpcoesDeImagem,
  resolverImagem,
  criarCacheDeImagens,
  opcoesDeImagem,
  dimensoesDaImagem,
  TABELA_DE_PAISES,
} from '../src/core/imagem-do-item.js';
import { limiteDoRotulo } from '../src/core/rotulos-do-painel.js';

const EX = 'https://img.example.com';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function comDom(fn) {
  const dom = new JSDOM('<!doctype html><body></body>');
  const antes = { window: globalThis.window, document: globalThis.document, DOMParser: globalThis.DOMParser };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  try {
    return fn(dom.window);
  } finally {
    for (const [k, v] of Object.entries(antes)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
}

test('nome → ISO: acentos, maiúsculas, espaço no fim e no meio; desconhecido = null', () => {
  assert.equal(normalizarNome('  El   Salvador '), 'el salvador');
  assert.equal(normalizarNome('Réunion Island'), 'reunion island');
  assert.equal(codigoDoPais('El Salvador '), 'sv');
  assert.equal(codigoDoPais('BRASIL'), 'br');
  assert.equal(codigoDoPais('Brazil'), 'br');
  assert.equal(codigoDoPais('México'), 'mx');
  assert.equal(codigoDoPais('United  Kingdom'), 'gb');
  assert.equal(codigoDoPais('Réunion Island'), 're');
  assert.equal(codigoDoPais('Atlântida'), null);
  assert.equal(codigoDoPais(''), null);
  assert.equal(codigoDoPais(null), null);
  // Sem a tabela: só o mapa.
  assert.equal(codigoDoPais('Brasil', { usarTabela: false }), null);
  assert.equal(Object.keys(TABELA_DE_PAISES).length >= 41, true);
});

test('mapa de códigos tem prioridade sobre a tabela', () => {
  const mapa = lerMapaDeCodigos('Brasil=xx; Série A = ab ;lixo; =zz; Série B=');
  assert.equal(mapa.get('brasil'), 'xx');
  assert.equal(mapa.get('serie a'), 'ab');
  assert.equal(mapa.size, 2);
  assert.equal(codigoDoPais('Brasil', { mapa }), 'xx');
  assert.equal(codigoDoPais('Série A', { mapa, usarTabela: false }), 'ab');
  assert.equal(lerMapaDeCodigos(null).size, 0);
});

test('modelo → URL: {iso} e {valor} (com encode), só https, sem espaço', () => {
  assert.equal(urlDoModelo(`${EX}/24x18/{iso}.png`, { iso: 'br', valor: 'Brasil' }), `${EX}/24x18/br.png`);
  assert.equal(urlDoModelo(`${EX}/n/{valor}.png`, { valor: 'Série A/B' }), `${EX}/n/S%C3%A9rie%20A%2FB.png`);
  assert.equal(urlDoModelo(`${EX}/{iso}.png`, { iso: null, valor: 'X' }), null, '{iso} sem código: sem imagem');
  assert.equal(urlDoModelo('http://img.example.com/{iso}.png', { iso: 'br' }), null, 'http não');
  assert.equal(urlDoModelo('javascript:alert(1)//{iso}', { iso: 'br' }), null);
  assert.equal(urlDoModelo(`${EX}/a b/{iso}.png`, { iso: 'br' }), null, 'espaço não');
  assert.equal(urlDoModelo('', { iso: 'br' }), null);
});

test('validação: sem "Imagens externas" só data:image; javascript: nunca', () => {
  assert.equal(validarUrlDeImagem(`${EX}/a.png`, { imagensExternas: false }), null);
  assert.equal(validarUrlDeImagem(`${EX}/a.png`, { imagensExternas: true }), `${EX}/a.png`);
  assert.equal(validarUrlDeImagem(PNG, { imagensExternas: false }), PNG);
  assert.equal(validarUrlDeImagem('javascript:alert(1)', { imagensExternas: true }), null);
  assert.equal(validarUrlDeImagem(' JaVaScRiPt:alert(1)', { imagensExternas: true }), null);
  assert.equal(validarUrlDeImagem('data:text/html;base64,PHNjcmlwdD4=', { imagensExternas: true }), null);
  assert.equal(validarUrlDeImagem('data:image/svg+xml;base64,PHN2Zz4=', { imagensExternas: true }), null, 'svg não');
  assert.equal(validarUrlDeImagem('//img.example.com/a.png', { imagensExternas: true }), null);
  assert.equal(validarUrlDeImagem(`${EX}/a.png" onerror="x`, { imagensExternas: true }), null);
  assert.equal(validarUrlDeImagem(`${EX}/a.png`, { imagensExternas: true, somenteHttps: true }), `${EX}/a.png`);
  assert.equal(validarUrlDeImagem('http://img.example.com/a.png', { imagensExternas: true, somenteHttps: true }), null);
});

test('resolverImagem: os quatro modos', () => {
  const base = lerOpcoesDeImagem({});
  assert.equal(base.modo, 'nenhuma');
  assert.equal(resolverImagem({ nome: 'Brasil' }, base), null);

  const modelo = lerOpcoesDeImagem({ imagemDaSerie: 'modelo', modeloDaImagem: `${EX}/{iso}.png`, imagensExternas: true });
  assert.equal(modelo.usarTabela, true, 'tabela ligada por padrão');
  assert.deepEqual(resolverImagem({ nome: 'Brasil' }, modelo), { tipo: 'url', url: `${EX}/br.png` });
  assert.equal(resolverImagem({ nome: 'Atlântida' }, modelo), null);
  const semExternas = lerOpcoesDeImagem({ imagemDaSerie: 'modelo', modeloDaImagem: `${EX}/{iso}.png` });
  assert.equal(resolverImagem({ nome: 'Brasil' }, semExternas), null, 'sem "Imagens externas" a https não carrega');

  const campo = lerOpcoesDeImagem({ imagemDaSerie: 'campo', campoDaImagem: 'paises.url', imagensExternas: true });
  assert.deepEqual(resolverImagem({ nome: 'X', valorDoCampo: `${EX}/x.png` }, campo), { tipo: 'url', url: `${EX}/x.png` });
  assert.equal(resolverImagem({ nome: 'X', valorDoCampo: 'javascript:alert(1)' }, campo), null);
  assert.deepEqual(resolverImagem({ nome: 'X', valorDoCampo: PNG }, lerOpcoesDeImagem({ imagemDaSerie: 'campo' })), { tipo: 'url', url: PNG });

  const html = lerOpcoesDeImagem({ imagemDaSerie: 'html' });
  assert.deepEqual(resolverImagem({ nome: 'X', html: '<b>x</b>' }, html), { tipo: 'html', html: '<b>x</b>' });
  assert.equal(resolverImagem({ nome: 'X' }, html), null);
  assert.equal(resolverImagem({ nome: 'X', html: '   ' }, html), null);
});

test('dimensões: 0 = ajusta à linha; retângulo 4:3; círculo quadrado', () => {
  assert.deepEqual(dimensoesDaImagem({ altura: 0, forma: 'retangulo' }, 24), { largura: 27, altura: 20 });
  assert.deepEqual(dimensoesDaImagem({ altura: 12, forma: 'retangulo' }, 24), { largura: 16, altura: 12 });
  assert.deepEqual(dimensoesDaImagem({ altura: 50, forma: 'circulo' }, 24), { largura: 24, altura: 24 }, 'nunca maior que a linha');
  assert.deepEqual(dimensoesDaImagem({ altura: 0, forma: 'circulo' }, 6), { largura: 8, altura: 8 });
});

test('elemento: img com referrerpolicy, loading lazy, alt; erro remove e não tenta de novo; cache por chave', () => {
  comDom((window) => {
    const cache = criarCacheDeImagens();
    const pai = window.document.createElement('div');
    const a = cache.elemento('Série A', { tipo: 'url', url: `${EX}/a.png` }, { alt: 'Série A', largura: 20, altura: 15, forma: 'circulo' });
    pai.appendChild(a);
    const img = a.querySelector('img');
    assert.ok(img);
    assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.equal(img.getAttribute('alt'), 'Série A');
    assert.equal(img.getAttribute('src'), `${EX}/a.png`);
    assert.equal(img.getAttributeNames().filter((n) => /^on/i.test(n)).length, 0, 'nenhum on*');
    // Cache: a mesma chave e URL devolve o MESMO elemento (sem piscar).
    assert.equal(cache.elemento('Série A', { tipo: 'url', url: `${EX}/a.png` }, { alt: 'Série A', largura: 20, altura: 15, forma: 'circulo' }), a);
    // Erro de carregamento: a imagem some; o nome (fora daqui) continua.
    img.dispatchEvent(new window.Event('error'));
    assert.equal(a.querySelector('img'), null);
    assert.equal(cache.falhou(`${EX}/a.png`), true);
    // Depois do erro, a mesma URL não é tentada de novo.
    assert.equal(cache.elemento('Série B', { tipo: 'url', url: `${EX}/a.png` }, { alt: 'Série B', largura: 20, altura: 15 }), null);
  });
});

test('HTML da série: sanitizado (img perigosa vira nada; script some); sobra vazia = sem imagem', () => {
  comDom((window) => {
    const cache = criarCacheDeImagens();
    const ok = cache.elemento('A', { tipo: 'html', html: `<img src="${PNG}" onerror="alert(1)"> Série A` }, { alt: 'A', largura: 20, altura: 15, imagensExternas: true });
    assert.ok(ok);
    const img = ok.querySelector('img');
    assert.ok(img, 'a imagem do HTML fica');
    assert.equal(img.getAttribute('onerror'), null);
    assert.equal(ok.textContent.trim(), '', 'só a imagem entra no espaço (o nome já é escrito ao lado)');
    assert.equal(cache.elemento('B', { tipo: 'html', html: '<script>alert(1)</script>' }, { alt: 'B', largura: 20, altura: 15 }), null);
    assert.equal(cache.elemento('C', { tipo: 'html', html: '<img src="javascript:alert(1)">' }, { alt: 'C', largura: 20, altura: 15 }), null);
    const texto = cache.elemento('D', { tipo: 'html', html: '<b>só texto</b>' }, { alt: 'D', largura: 20, altura: 15 });
    assert.ok(texto && /só texto/.test(texto.textContent), 'sem imagem: o HTML sanitizado inteiro');
  });
});

test('sem DOMParser ou com o sanitizador falhando: sem imagem, sem exceção', () => {
  comDom(() => {
    const salvo = globalThis.DOMParser;
    globalThis.DOMParser = undefined;
    try {
      const cache = criarCacheDeImagens();
      assert.equal(cache.elemento('A', { tipo: 'html', html: '<b>x</b>' }, { alt: 'A', largura: 20, altura: 15 }), null);
    } finally {
      globalThis.DOMParser = salvo;
    }
  });
});

test('opções: ids, defaults desligados e rótulos curtos', () => {
  const o = opcoesDeImagem();
  assert.deepEqual(Object.keys(o).sort(), [
    'alturaDaImagem', 'campoDaImagem', 'folgaDaImagem', 'formaDaImagem', 'imagemDaSerie', 'imagensExternas',
    'mapaDeCodigos', 'modeloDaImagem', 'posicaoDaImagem', 'usarTabelaDePaises',
  ]);
  assert.equal(o.imagemDaSerie.default, 'nenhuma');
  assert.equal(o.imagensExternas.default, false);
  assert.equal(o.imagensExternas.label, 'Imagens externas');
  for (const [id, op] of Object.entries(o)) assert.ok(op.label.length <= limiteDoRotulo(op), `${id}: ${op.label}`);
  // Variante sem HTML e sem posição (kpi_vivo).
  const k = opcoesDeImagem({ modos: ['nenhuma', 'campo', 'modelo'], comPosicao: false });
  assert.equal(k.posicaoDaImagem, undefined);
  assert.equal(k.imagemDaSerie.values.length, 3);
});
