/**
 * html_nativo_looker.test.mjs — o `html:` do LookML no cartao_multivalor
 * deve sair como nas visualizações nativas do Looker (v3.5).
 *
 * Fixtures GENÉRICAS (sem dados reais). Duas camadas:
 *  - sanitizador (`src/core/html-seguro.js`) num DOM do jsdom: tags e CSS
 *    que o Looker aceita passam; o perigoso some;
 *  - bundle `dist/cartao_multivalor.js` no "Looker de mentira": de onde vem
 *    o HTML (3.2), layout (3.4), diagnóstico na tela (3.1), links relativos.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';
import { inserirHtmlSeguro, estiloSeguro } from '../src/core/html-seguro.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(resolve(__dirname, '..'), 'dist');
const bundle = () => readFileSync(join(DIST, 'cartao_multivalor.js'), 'utf8');

/* ------------------------------ sanitizador ------------------------------ */

function comDom(fn) {
  const dom = new JSDOM('<!doctype html><body></body>');
  const antes = { document: globalThis.document, DOMParser: globalThis.DOMParser };
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  try {
    return fn(dom.window.document);
  } finally {
    for (const [k, v] of Object.entries(antes)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
    dom.window.close();
  }
}

function sanitizar(html, opcoes) {
  return comDom((doc) => {
    const pai = doc.createElement('div');
    const relatorio = {};
    const ok = inserirHtmlSeguro(pai, html, { relatorio, ...(opcoes || {}) });
    return { ok, pai, html: pai.innerHTML, relatorio };
  });
}

const URL_IMG = 'https://exemplo.com/img/a.png';
const DATA_IMG = 'data:image/png;base64,iVBORw0KGgo=';

test('3.3 — <font color size face> mantém a formatação', () => {
  const r = sanitizar('<font color="#c00" size="4" face="Arial, sans-serif">Vermelho</font>');
  assert.equal(r.ok, true);
  const f = r.pai.querySelector('font');
  assert.ok(f, r.html);
  assert.equal(f.getAttribute('color'), '#c00');
  assert.equal(f.getAttribute('size'), '4');
  assert.equal(f.getAttribute('face'), 'Arial, sans-serif');
});

test('3.3 — <font> com atributo perigoso perde só o atributo', () => {
  const r = sanitizar('<font color="expression(alert(1))" face="x:y(1)" size="99">t</font>');
  const f = r.pai.querySelector('font');
  assert.ok(f);
  assert.equal(f.getAttribute('color'), null);
  assert.equal(f.getAttribute('face'), null);
  assert.equal(f.getAttribute('size'), null);
});

test('3.3 — <table> com colspan, align, width numérico/%', () => {
  const r = sanitizar(
    '<table width="100%"><caption>Resumo</caption><thead><tr><th colspan="2" align="center">Cab</th></tr></thead>' +
      '<tbody><tr><td valign="top" width="50%">A</td><td height="20" rowspan="1">B</td></tr></tbody>' +
      '<tfoot><tr><td width="calc(1px)">C</td><td>D</td></tr></tfoot></table>'
  );
  assert.equal(r.ok, true);
  for (const t of ['table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th']) assert.ok(r.pai.querySelector(t), `${t}: ${r.html}`);
  assert.equal(r.pai.querySelector('table').getAttribute('width'), '100%');
  assert.equal(r.pai.querySelector('th').getAttribute('colspan'), '2');
  assert.equal(r.pai.querySelector('th').getAttribute('align'), 'center');
  assert.equal(r.pai.querySelector('td').getAttribute('valign'), 'top');
  assert.equal(r.pai.querySelector('td[height]').getAttribute('height'), '20');
  assert.equal(r.pai.querySelector('tfoot td').getAttribute('width'), null, 'width não numérico cai');
});

test('3.3 — <center>, <ul><li>, <ol>, <h3>, <hr> e tags de texto', () => {
  const r = sanitizar(
    '<center>meio</center><ul><li>um</li><li>dois</li></ul><ol><li>x</li></ol><h3>Título</h3><hr>' +
      '<s>a</s><strike>b</strike><del>c</del><ins>d</ins><mark>e</mark><code>f</code><pre>g</pre>' +
      '<blockquote>h</blockquote><abbr title="Exemplo">ex</abbr>pa<wbr>lavra<h1>1</h1><h6>6</h6>'
  );
  for (const t of ['center', 'ul', 'li', 'ol', 'h3', 'hr', 's', 'strike', 'del', 'ins', 'mark', 'code', 'pre', 'blockquote', 'abbr', 'wbr', 'h1', 'h6']) {
    assert.ok(r.pai.querySelector(t), `${t}: ${r.html}`);
  }
  assert.equal(r.pai.querySelector('abbr').getAttribute('title'), 'Exemplo');
  assert.equal(r.pai.querySelectorAll('li').length, 3);
});

test('3.3 — span com background, border-radius e padding (selo)', () => {
  const r = sanitizar('<span style="background:#eee;border-radius:8px;padding:2px 6px">Selo</span>');
  const s = r.pai.querySelector('span').getAttribute('style');
  assert.match(s, /background:\s*#eee/);
  assert.match(s, /border-radius:\s*8px/);
  assert.match(s, /padding:\s*2px 6px/);
});

test('3.3 — <a href=https><img src=https></a>', () => {
  const r = sanitizar(`<a href="https://exemplo.com/p"><img src="${URL_IMG}" alt="Logo" width="24" height="24"></a>`);
  const a = r.pai.querySelector('a');
  const img = r.pai.querySelector('a > img');
  assert.equal(a.getAttribute('href'), 'https://exemplo.com/p');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(img.getAttribute('src'), URL_IMG);
  assert.equal(img.getAttribute('width'), '24');
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(img.getAttribute('loading'), 'lazy');
});

test('3.3 — div com display:flex e gap', () => {
  const r = sanitizar('<div style="display:flex;gap:8px"><span>a</span><span>b</span></div>');
  const s = r.pai.querySelector('div').getAttribute('style');
  assert.match(s, /display:\s*flex/);
  assert.match(s, /gap:\s*8px/);
});

test('3.3 — <style> com classe e tag vira estilo inline; <style> não fica', () => {
  const r = sanitizar(
    '<style>/* c */ .destaque { color: #c00; font-weight: 700; z-index: 9 } b{color:blue} @media (max-width:1px){ .destaque{color:green} } div > span{color:pink}</style>' +
      '<span class="destaque">Alerta</span> <b>x</b> <div><span>filho</span></div>'
  );
  assert.equal(r.pai.querySelector('style'), null);
  const s = r.pai.querySelector('span.destaque').getAttribute('style') || '';
  assert.match(s, /color:\s*#c00/);
  assert.match(s, /font-weight:\s*700/);
  assert.doesNotMatch(s, /z-index|green/);
  assert.match(r.pai.querySelector('b').getAttribute('style') || '', /color:\s*blue/);
  assert.doesNotMatch(r.pai.querySelector('div > span').getAttribute('style') || '', /pink/);
  assert.ok(r.relatorio.seletoresIgnorados.some((x) => /div > span/.test(x)), JSON.stringify(r.relatorio.seletoresIgnorados));
  assert.ok(r.relatorio.seletoresIgnorados.some((x) => /@media/.test(x)));
  assert.ok(r.relatorio.cssDescartado.includes('z-index'));
});

test('3.3 — estilo inline vence o do <style>', () => {
  const r = sanitizar('<style>.a{color:red}</style><span class="a" style="color: blue">t</span>');
  const s = r.pai.querySelector('span').getAttribute('style');
  assert.ok(s.lastIndexOf('blue') > s.lastIndexOf('red'), s);
});

test('3.3 — background-image:url(https) e data:image só com imagensExternas', () => {
  const html = `<div style="background-image:url('${URL_IMG}');color:red">a</div><div style="background:url(${DATA_IMG}) no-repeat">b</div><img src="${DATA_IMG}">`;
  const sem = sanitizar(html);
  assert.doesNotMatch(sem.html, /url\(/);
  assert.equal(sem.pai.querySelector('img').getAttribute('src'), null);
  assert.match(sem.pai.querySelector('div').getAttribute('style'), /color:\s*red/);
  const com = sanitizar(html, { imagensExternas: true });
  const divs = com.pai.querySelectorAll('div');
  assert.match(divs[0].getAttribute('style'), /background-image:\s*url\('https:\/\/exemplo\.com\/img\/a\.png'\)/);
  assert.match(divs[1].getAttribute('style'), /background:\s*url\(data:image\/png;base64,iVBORw0KGgo=\) no-repeat/);
  assert.equal(com.pai.querySelector('img').getAttribute('src'), DATA_IMG);
});

test('3.3 — mesmo com imagensExternas: url em outras propriedades, http, svg e javascript caem', () => {
  for (const decl of [
    `color: url(${URL_IMG})`,
    'background: url(http://exemplo.com/a.png)',
    'background: url(data:image/svg+xml;base64,PHN2Zz4=)',
    'background: url(javascript:alert(1))',
    'background-image: url(/relativo.png)',
    `list-style: url(${URL_IMG})`,
  ]) {
    assert.equal(estiloSeguro(`color: blue; ${decl}`, { imagensExternas: true }), 'color: blue', decl);
  }
});

test('3.3 — href relativo do Looker: com drill vira link do Looker; sem drill, só texto', () => {
  const html = '<a href="/dashboards/12?filtro=a">Painel</a>';
  const sem = sanitizar(html);
  assert.equal(sem.pai.querySelector('a').getAttribute('href'), null);
  assert.equal(sem.pai.textContent, 'Painel');
  const com = sanitizar(html, { linkRelativo: true });
  const a = com.pai.querySelector('a');
  assert.equal(a.getAttribute('href'), '/dashboards/12?filtro=a');
  assert.equal(a.getAttribute('data-mv-looker'), '1');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  // Nunca: protocolo relativo, barra invertida, javascript:, data:.
  for (const href of ['//exemplo.com/x', '/\\exemplo.com', 'javascript:alert(1)', 'data:text/html,<b>x</b>', ' javascript:x', 'JaVaScRiPt:x']) {
    const r = sanitizar(`<a href="${href}">t</a>`, { linkRelativo: true });
    assert.equal(r.pai.querySelector('a').getAttribute('href'), null, href);
  }
});

test('3.3 — {{ linked_value }} renderizado pelo Looker', () => {
  // Forma que o Looker produz para `{{ linked_value }}` (link de drill relativo).
  const html = '<a href="/explore/modelo/vista?fields=vista.campo&amp;f[vista.id]=1" target="_self">Valor A</a>';
  const r = sanitizar(html, { linkRelativo: true });
  const a = r.pai.querySelector('a');
  assert.equal(a.textContent, 'Valor A');
  assert.equal(a.getAttribute('href'), '/explore/modelo/vista?fields=vista.campo&f[vista.id]=1');
  assert.equal(a.getAttribute('target'), '_blank');
});

test('3.3 — o perigoso some: script, iframe, on*, javascript:, position:fixed, z-index', () => {
  const r = sanitizar(
    '<div onclick="alert(1)" style="position:fixed;top:0;z-index:99;color:red">a</div><script>alert(1)</script>' +
      '<iframe src="https://exemplo.com"></iframe><img src=x onerror=alert(1)><a href="javascript:alert(1)">b</a>' +
      '<object data="x"></object><embed src="x"><form>f</form><input value="1"><link rel="stylesheet" href="https://exemplo.com/a.css">'
  );
  assert.equal(r.ok, true);
  assert.doesNotMatch(r.html, /script|iframe|onclick|onerror|javascript|position|z-index|object|embed|form|input|link/i);
  assert.match(r.pai.querySelector('div').getAttribute('style'), /color:\s*red/);
  for (const t of ['script', 'iframe', 'object', 'embed', 'form', 'input', 'link']) assert.ok(r.relatorio.tagsDescartadas.includes(t), t);
  assert.ok(r.relatorio.atributosDescartados.includes('div[onclick]'));
  assert.ok(r.relatorio.atributosDescartados.includes('img[onerror]'));
  assert.ok(r.relatorio.cssDescartado.includes('position'));
  assert.ok(r.relatorio.cssDescartado.includes('z-index'));
});

test('3.3 — relatório: tags encontradas, motivo e nunca lança', () => {
  const r = sanitizar('<b>a</b><i>b</i>');
  assert.deepEqual(r.relatorio.tags.slice().sort(), ['b', 'i']);
  assert.equal(r.relatorio.motivo, 'inseriu');
  const vazio = sanitizar('<script>x</script>');
  assert.equal(vazio.ok, false);
  assert.match(vazio.relatorio.motivo, /sem conteúdo visível/);
  assert.equal(sanitizar('<b>x</b>', { relatorio: null }).ok, true, 'relatório opcional');
  assert.equal(sanitizar('<b>x</b>', { relatorio: 5 }).ok, true, 'relatório inválido não quebra');
});

test('3.3 — chamada antiga (2 argumentos) continua igual', () => {
  const r = comDom((doc) => {
    const pai = doc.createElement('div');
    return { ok: inserirHtmlSeguro(pai, '<span style="color: red">x</span>'), html: pai.innerHTML };
  });
  assert.equal(r.ok, true);
  assert.equal(r.html, '<span style="color: red">x</span>');
});

/* -------------------------- bundle no Looker de mentira -------------------------- */

const HTML_SELO = '<span style="background:#eee;border-radius:8px;padding:2px 6px"><font color="#0a0">Ativo</font></span>';

function fixture({ html = HTML_SELO, links = null, rendered = null } = {}) {
  const dimensoes = [campoDimensao('cliente', 'Cliente')];
  const st = campoMedida('status', 'Status', { tipo: 'string' });
  delete st.is_numeric;
  const medidas = [campoMedida('visitas', 'Visitas'), st];
  const data = [1, 2].map((i) => {
    const s = celula('Ativo', rendered === null ? 'Ativo' : rendered, links || undefined);
    if (html !== null) s.html = html;
    const v = celula(6 * i);
    if (html !== null) v.html = `<b style="color:#c00">${6 * i}</b>`;
    return { cliente: celula(`Cliente ${i}`), visitas: v, status: s };
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

/**
 * Roda o bundle SEM trocar o `htmlForCell` do ambiente (o padrão devolve o
 * VALOR, sem HTML — como um Looker cujo htmlForCell não traz o `html:`).
 */
async function rodar({ data, queryResponse }, ajustar = (c) => c, { utils, agir } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    amb.window.eval(bundle());
    if (utils) utils(amb.window.LookerCharts.Utils, amb.window);
    const definicao = amb.registro.cartao_multivalor;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    inst.updateAsync(data, palco, configPadrao(definicao), queryResponse, {}, () => dones++);
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb) : null;
    return { dones, erros, palco, definicao, amb, extra, drills: amb.chamadasDeApi.drills };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

const LIGAR = (c) => Object.assign(c, { usarHtmlDoLookerMV: true });
const valorDe = (palco, campo) => palco.querySelector(`.mv-item[data-campo="${campo}"] .mv-valor`);

test('3.2 — celula.html é usado mesmo quando htmlForCell devolve só texto', async () => {
  const r = await rodar(fixture(), LIGAR);
  assert.equal(r.erros.length, 0);
  assert.equal(r.dones, 2);
  const v = valorDe(r.palco, 'status');
  assert.ok(v.classList.contains('mv-com-html'), v.outerHTML);
  assert.ok(v.querySelector('font[color="#0a0"]'), v.innerHTML);
  assert.match(v.querySelector('span').getAttribute('style'), /border-radius:\s*8px/);
  assert.ok(valorDe(r.palco, 'visitas').querySelector('b[style]'));
});

test('3.2 — sem celula.html e htmlForCell só com texto: segue o texto normal', async () => {
  const r = await rodar(fixture({ html: null }), LIGAR);
  const v = valorDe(r.palco, 'status');
  assert.equal(v.classList.contains('mv-com-html'), false);
  assert.equal(v.textContent, 'Ativo');
});

test('3.2 — HTML só no rendered: usa htmlForCell (se devolver HTML)', async () => {
  const r = await rodar(fixture({ html: null, rendered: '<i>Ativo</i>' }), LIGAR, {
    utils: (u) => { u.htmlForCell = (c) => (c && c.rendered) || ''; },
  });
  const v = valorDe(r.palco, 'status');
  assert.ok(v.querySelector('i'), v.innerHTML);
});

test('3.2 — htmlForCell com HTML diferente NÃO substitui celula.html', async () => {
  const r = await rodar(fixture(), LIGAR, { utils: (u) => { u.htmlForCell = () => '<u>outro</u>'; } });
  const v = valorDe(r.palco, 'status');
  assert.ok(v.querySelector('font'), v.innerHTML);
  assert.equal(v.querySelector('u'), null);
});

for (const [nome, ajustar] of [
  ['destaque', (c) => Object.assign(LIGAR(c), { layoutDosItens: 'destaque' })],
  ['um cartão por linha', (c) => Object.assign(LIGAR(c), { modoDoCartao: 'grade' })],
  ['rótulo à esquerda', (c) => Object.assign(LIGAR(c), { layoutDosItens: 'rotuloValor' })],
  ['só o campo ligado', (c) => Object.assign(c, { mv_status_usarHtml: true })],
]) {
  test(`3.4 — ramo de HTML no layout/modo "${nome}" (inclui medida de texto)`, async () => {
    const r = await rodar(fixture(), ajustar);
    const todos = r.palco.querySelectorAll('.mv-item[data-campo="status"] .mv-valor');
    assert.ok(todos.length >= 1);
    for (const v of todos) assert.ok(v.classList.contains('mv-com-html') && v.querySelector('font'), v.outerHTML);
    if (nome === 'um cartão por linha') assert.equal(todos.length, 2);
  });
}

test('3.4 — CSS de mv-com-html não corta nem força o HTML', async () => {
  const r = await rodar(fixture(), LIGAR);
  const css = Array.from(r.palco.querySelectorAll('style')).map((s) => s.textContent).join('\n');
  const regra = (css.match(/\.mv-valor\.mv-com-html\{[^}]*\}/) || [''])[0];
  for (const d of ['white-space:normal', 'overflow:visible', 'max-width:100%', 'line-height:normal', 'font-variant-numeric:normal']) {
    assert.ok(regra.includes(d), `${d} em ${regra}`);
  }
  assert.match(css, /\.mv-com-html img\{[^}]*max-width:100%/);
  assert.match(css, /\.mv-com-html table\{[^}]*width:100%/);
  // O tamanho do valor continua como base (o HTML pode sobrescrever).
  assert.match(valorDe(r.palco, 'status').style.fontSize, /px$/);
});

test('3.4 — HTML com links do Looker não ganha o sublinhado do cartão', async () => {
  const r = await rodar(fixture({ links: [{ label: 'Ver', url: '/explore/x', type: 'drill' }] }), LIGAR);
  assert.equal(valorDe(r.palco, 'status').classList.contains('mv-link'), false);
});

test('3.4 — HTML que fica vazio cai no texto normal', async () => {
  const r = await rodar(fixture({ html: '<script>x</script>' }), LIGAR);
  const v = valorDe(r.palco, 'status');
  assert.equal(v.textContent, 'Ativo');
  assert.equal(v.classList.contains('mv-com-html'), false);
});

test('3.3 — link relativo no cartão abre pelo menu do Looker', async () => {
  const html = '<a href="/dashboards/12">Painel</a>';
  const r = await rodar(fixture({ html }), LIGAR, {
    agir: (palco, amb) => {
      const a = valorDe(palco, 'status').querySelector('a');
      const ev = new amb.window.MouseEvent('click', { bubbles: true, cancelable: true });
      a.dispatchEvent(ev);
      return { href: a.getAttribute('href'), cancelado: ev.defaultPrevented };
    },
  });
  assert.equal(r.extra.href, '/dashboards/12');
  assert.equal(r.extra.cancelado, true);
  assert.equal(r.drills, 1);
});

test('3.3 — link relativo sem openDrillMenu: só o texto', async () => {
  const r = await rodar(fixture({ html: '<a href="/dashboards/12">Painel</a>' }), LIGAR, {
    utils: (u) => { delete u.openDrillMenu; },
  });
  const a = valorDe(r.palco, 'status').querySelector('a');
  assert.equal(a.getAttribute('href'), null);
  assert.equal(a.textContent, 'Painel');
});

test('3.3 — imagensExternas: opção do painel, desligada por padrão', async () => {
  const html = `<div style="background-image:url(${URL_IMG})">bg</div>`;
  const desl = await rodar(fixture({ html }), LIGAR);
  const op = desl.definicao.options.imagensExternas;
  assert.ok(op, 'opção imagensExternas existe');
  assert.equal(op.default, false);
  assert.equal(op.type, 'boolean');
  assert.ok(op.label.length <= 30, op.label);
  assert.doesNotMatch(valorDe(desl.palco, 'status').innerHTML, /url\(/);
  const lig = await rodar(fixture({ html }), (c) => Object.assign(LIGAR(c), { imagensExternas: true }));
  assert.match(valorDe(lig.palco, 'status').innerHTML, /url\(/);
});

/* ---------------------------- 3.1 diagnóstico ---------------------------- */

test('3.1 — opção "Diagnóstico do HTML": liga/desliga, desligada, aba Mais', async () => {
  const r = await rodar(fixture(), (c) => c);
  const op = r.definicao.options.diagnosticoDoHtmlMV;
  assert.ok(op);
  assert.equal(op.type, 'boolean');
  assert.equal(op.default, false);
  assert.equal(op.section, 'Mais');
  assert.match(op.label, /Diagnóstico do HTML/);
  assert.ok(op.label.length <= 30);
  assert.equal(r.palco.querySelector('.mv-diagnostico'), null, 'desligada: sem painel');
});

test('3.1 — ligada: painel por campo, com origem, tags, descartes e resultado', async () => {
  const html = '<span class="x" onclick="a()" style="z-index:3;color:red">Cliente 12345 a.b@exemplo.com</span><script>x</script><style>p > b{color:red}</style>';
  const r = await rodar(fixture({ html }), (c) => Object.assign(LIGAR(c), { diagnosticoDoHtmlMV: true }));
  assert.equal(r.erros.length, 0);
  const p = r.palco.querySelector('.mv-diagnostico');
  assert.ok(p, 'painel presente');
  const t = p.textContent;
  for (const s of ['status', 'visitas', 'cliente', 'celula.html', 'span', 'script', 'span[onclick]', 'z-index', 'p > b', 'inseriu']) {
    assert.ok(t.includes(s), `${s} no diagnóstico:\n${t}`);
  }
  assert.doesNotMatch(t, /12345|a\.b@exemplo\.com/, 'dígitos e e-mails mascarados');
  const botao = p.querySelector('button');
  assert.ok(botao && /copiar/i.test(botao.textContent));
  assert.equal(p.querySelector('script, style, [onclick]'), null);
});

test('3.1 — ligada com HTML desligado: diz que está desligado (sem quebrar)', async () => {
  const r = await rodar(fixture(), (c) => Object.assign(c, { diagnosticoDoHtmlMV: true }));
  const t = r.palco.querySelector('.mv-diagnostico').textContent;
  assert.match(t, /desligado/i);
  assert.equal(valorDe(r.palco, 'status').textContent, 'Ativo');
});

/* ------------------------------ regra de ouro ------------------------------ */

test('regra de ouro — valor de dado com HTML perigoso aparece como TEXTO', async () => {
  for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
    const f = fixture({ html: null });
    for (const l of f.data) l.status = celula(ruim);
    for (const ajustar of [(c) => c, (c) => Object.assign(LIGAR(c), { diagnosticoDoHtmlMV: true, imagensExternas: true })]) {
      const r = await rodar(f, ajustar);
      const v = valorDe(r.palco, 'status');
      assert.equal(v.textContent, ruim);
      assert.equal(v.querySelector('img, script, a'), null);
      assert.equal(r.palco.querySelector('[onerror], script'), null);
    }
  }
});
