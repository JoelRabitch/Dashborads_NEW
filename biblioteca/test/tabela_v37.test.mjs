/**
 * tabela_v37.test.mjs — v3.7 da tabela_completa, sempre no BUNDLE de dist/:
 *
 *  3.1 campos ocultos pelo Looker (com e sem pivô) e `respeitarOcultosDoLooker`;
 *  3.2 HTML do LookML em TODOS os layouts;
 *  3.3 `mostrarResumoDeLinhas` e `mostrarAvisoDeTotais`.
 *
 * Fixtures genéricas (sem dados reais).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { semPivo, comPivo, duasDimensoes } from './fixtures/index.mjs';
import { TEXTO_CRU, consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLE = process.env.BL_DIST
  ? join(process.env.BL_DIST, 'tabela_completa.js')
  : join(resolve(__dirname, '..'), 'dist', 'tabela_completa.js');
const codigo = readFileSync(BUNDLE, 'utf8');

export const LAYOUTS = ['tabela', 'planilha', 'financeiro', 'ranking', 'cartoes', 'lista', 'transposta', 'mestre', 'secoes'];

async function rodar(f, ajustes = {}, { agir, antes } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const logs = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  const logOriginal = amb.window.console.log;
  const avisoOriginal = amb.window.console.warn;
  amb.window.console.log = (...a) => logs.push(a);
  amb.window.console.warn = (...a) => logs.push(a);
  try {
    if (antes) antes(amb.window);
    amb.window.eval(codigo);
    const definicao = amb.registro.tabela_completa;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = Object.assign(configPadrao(definicao), { animacaoAtiva: false }, ajustes);
    inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb, { inst, config, f }) : null;
    return { dones, erros, palco, definicao, amb, extra, inst, logs };
  } finally {
    amb.window.console.log = logOriginal;
    amb.window.console.warn = avisoOriginal;
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

/** Rótulos da última linha do cabeçalho (a das medidas, com pivô). */
const rotulos = (palco) => {
  const trs = palco.querySelectorAll('.tc-tabela thead tr');
  const ultima = trs[trs.length - 1];
  return Array.from(ultima ? ultima.querySelectorAll('th') : []).map((th) => th.textContent.replace(/[▲▼↑↓⇅]/g, '').trim());
};
/** Rótulos do primeiro nível do cabeçalho com pivô. */
const rotulosDoPivo = (palco) =>
  Array.from(palco.querySelectorAll('.tc-tabela thead tr:first-child th')).map((th) => th.textContent.trim());
const linhasDeDados = (palco) =>
  Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador):not(.tc-grupo)')).filter((tr) => !tr.querySelector('.tc-vazio'));

/* ---------------------------------- 3.1 ---------------------------------- */

test('3.1 — opção respeitarOcultosDoLooker: ligada por padrão, aba Dados, rótulo curto', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  const op = r.definicao.options.respeitarOcultosDoLooker;
  assert.ok(op, 'existe');
  assert.equal(op.type, 'boolean');
  assert.equal(op.default, true);
  assert.equal(op.section, 'Dados');
  assert.ok(op.label.length <= 30, op.label);
  assert.match(op.label, /ocultos/i);
});

test('3.1 — sem pivô: hidden_fields tira a coluna, a busca e o rodapé', async () => {
  const f = semPivo({ linhas: 6, comNulos: false });
  const valorDeVendas = f.data[0].vendas.rendered;
  const r = await rodar(f, { hidden_fields: ['vendas'] });
  assert.equal(r.dones, 1);
  assert.deepEqual(rotulos(r.palco), ['Loja', 'Pedidos']);
  assert.ok(!r.palco.querySelector('.tc-tabela tbody').textContent.includes(valorDeVendas));
  // Rodapé e colgroup com o mesmo número de colunas do cabeçalho.
  assert.equal(r.palco.querySelectorAll('.tc-tabela tfoot td').length, 2);
  assert.equal(r.palco.querySelectorAll('.tc-tabela colgroup col').length, 2);
  // Buscar pelo valor da coluna oculta não acha nada.
  const b = await rodar(f, { hidden_fields: ['vendas'] }, {
    agir: async (palco, amb) => {
      const input = palco.querySelector('.tc-barra input[type=search]');
      input.value = valorDeVendas;
      input.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
      await new Promise((ok) => setTimeout(ok, 400));
      return linhasDeDados(palco).length;
    },
  });
  assert.equal(b.extra, 0, 'busca não olha a coluna oculta');
});

test('3.1 — com pivô: medida oculta some em TODAS as chaves do pivô (e no total de linha)', async () => {
  const r = await rodar(comPivo({ linhas: 4 }), { hidden_fields: ['receita'] });
  const rs = rotulos(r.palco);
  assert.ok(!rs.includes('Receita'), rs.join('|'));
  assert.ok(rs.filter((x) => x === 'Itens').length >= 5, rs.join('|'));
});

test('3.1 — pivô oculto (hidden_pivots): some só aquela coluna pivotada', async () => {
  const f = () => comPivo({ linhas: 4 });
  const base = await rodar(f());
  const nBase = rotulos(base.palco).length;
  // Só a Receita do pivô "Sul".
  const so = await rodar(f(), { hidden_pivots: { Sul: { measure_names: ['receita'] } } });
  assert.equal(rotulos(so.palco).length, nBase - 1, rotulos(so.palco).join('|'));
  assert.ok(rotulosDoPivo(so.palco).some((t) => t.includes('Sul')), 'o grupo Sul continua (com Itens)');
  // O pivô "Sul" inteiro.
  const todo = await rodar(f(), { hidden_pivots: { Sul: true } });
  assert.equal(rotulos(todo.palco).length, nBase - 2);
  assert.ok(!rotulosDoPivo(todo.palco).some((t) => t === 'Sul'), rotulosDoPivo(todo.palco).join('|'));
  // Lista de chaves e texto JSON também valem.
  const lista = await rodar(f(), { hidden_pivots: ['Sul'] });
  assert.equal(rotulos(lista.palco).length, nBase - 2);
  const json = await rodar(f(), { hidden_pivots: '{"Sul":true}' });
  assert.equal(rotulos(json.palco).length, nBase - 2);
  // Valor falso não esconde nada.
  const falso = await rodar(f(), { hidden_pivots: { Sul: false } });
  assert.equal(rotulos(falso.palco).length, nBase);
});

test('3.1 — lista vazia, ausente, nula, texto ou nome inexistente: nada quebra', async () => {
  const f = () => semPivo({ linhas: 3 });
  for (const valor of [[], undefined, null, ['nao_existe'], 'nao_existe', 42, {}]) {
    const r = await rodar(f(), { hidden_fields: valor, hidden_pivots: valor });
    assert.equal(r.erros.length, 0, String(valor));
    assert.equal(r.dones, 1);
    assert.deepEqual(rotulos(r.palco), ['Loja', 'Vendas', 'Pedidos'], JSON.stringify(valor));
  }
  const json = await rodar(f(), { hidden_fields: '["vendas"]' });
  assert.deepEqual(rotulos(json.palco), ['Loja', 'Pedidos'], 'texto JSON com a lista');
});

test('3.1 — opção desligada: o oculto do Looker é ignorado (coluna aparece)', async () => {
  const r = await rodar(semPivo({ linhas: 3 }), { hidden_fields: ['vendas'], respeitarOcultosDoLooker: false });
  assert.deepEqual(rotulos(r.palco), ['Loja', 'Vendas', 'Pedidos']);
  const p = await rodar(comPivo({ linhas: 3 }), { hidden_pivots: { Sul: true }, respeitarOcultosDoLooker: false });
  const base = await rodar(comPivo({ linhas: 3 }));
  assert.equal(rotulos(p.palco).length, rotulos(base.palco).length);
});

test('3.1 — col_<id>_visivel desligada continua escondendo; o oculto nunca reexibe', async () => {
  const r = await rodar(semPivo({ linhas: 3 }), { hidden_fields: ['vendas'], col_med_pedidos_visivel: false });
  assert.deepEqual(rotulos(r.palco), ['Loja']);
  const d = await rodar(semPivo({ linhas: 3 }), {
    hidden_fields: ['vendas'],
    respeitarOcultosDoLooker: false,
    col_med_vendas_visivel: false,
  });
  assert.deepEqual(rotulos(d.palco), ['Loja', 'Pedidos']);
});

test('3.1 — fórmula que cita um campo oculto continua LENDO o valor; calculada não some', async () => {
  const f = semPivo({ linhas: 4, comNulos: false });
  const r = await rodar(f, { hidden_fields: ['vendas'], calc1Nome: 'Dobro', calc1Formula: '${vendas} * 2', calc1Casas: 0 });
  assert.deepEqual(rotulos(r.palco), ['Loja', 'Pedidos', 'Dobro']);
  const td = linhasDeDados(r.palco)[0].querySelectorAll('td')[2];
  assert.ok(!/ERRO/.test(td.textContent), td.textContent);
  const esperado = Math.round(f.data[0].vendas.value * 2);
  assert.equal(Number(td.textContent.replace(/\D/g, '')), esperado, td.textContent);
});

test('3.1 — grupos e totais coerentes depois de tirar a coluna', async () => {
  const f = duasDimensoes({ linhas: 12 });
  const r = await rodar(f, { hidden_fields: ['margem'], agruparPor: '1' });
  assert.equal(r.erros.length, 0);
  const n = rotulos(r.palco).length;
  assert.deepEqual(rotulos(r.palco), ['Região', 'Categoria', 'Receita']);
  for (const tr of r.palco.querySelectorAll('.tc-tabela tbody tr.tc-grupo')) {
    const span = Array.from(tr.querySelectorAll('td')).reduce((s, td) => s + (Number(td.colSpan) || 1), 0);
    assert.equal(span, n, 'linha de grupo com o mesmo número de colunas');
  }
  assert.equal(r.palco.querySelectorAll('.tc-tabela tfoot td').length, n);
});

test('3.1 — Modo debug: lista as chaves com "hidden" (só nomes) e as usadas', async () => {
  const r = await rodar(semPivo({ linhas: 3 }), {
    modoDebug: true,
    hidden_fields: ['vendas'],
    hidden_pivots: { Sul: { measure_names: ['receita'] } },
  });
  const linha = r.logs.find((a) => typeof a[0] === 'string' && /ocultos do Looker/.test(a[0]));
  assert.ok(linha, `log de ocultos: ${r.logs.map((a) => a[0]).join(' / ')}`);
  const dados = JSON.parse(JSON.stringify(linha[1]));
  assert.deepEqual(dados.config.hidden_fields, ['vendas']);
  assert.deepEqual(dados.config.hidden_pivots, { Sul: ['receita'] });
  assert.ok(Array.isArray(dados.camposOcultos) && dados.camposOcultos.includes('vendas'));
  assert.equal(dados.respeitar, true);
});

/* ---------------------------------- 3.2 ---------------------------------- */

/** scrollHeight falso para a medição do HTML fora da tela (ver tabela_html_v36). */
function simularMedida(window, altura) {
  Object.defineProperty(window.HTMLElement.prototype, 'scrollHeight', {
    get() {
      return this.classList && this.classList.contains('tc-html') ? altura : 0;
    },
    configurable: true,
  });
}

const LIGAR_HTML = { usarHtmlDoLookerTab: true };

for (const layout of LAYOUTS) {
  test(`3.2 — layout "${layout}": HTML ligado mostra o card; desligado, texto cru`, async () => {
    const r = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: layout }, LIGAR_HTML));
    assert.equal(r.erros.length, 0);
    assert.equal(r.dones, 1);
    const html = r.palco.querySelector('.tc-html');
    assert.ok(html, `${layout}: tem .tc-html`);
    assert.ok(html.querySelector('span[style]'), `${layout}: contadores coloridos`);
    assert.match(html.textContent, /Média: 7\./);
    assert.ok(!r.palco.textContent.includes('12|8|7.8'), `${layout}: sem texto cru`);
    // Desligado: nenhuma célula HTML, texto cru como na v3.6.
    const d = await rodar(consultaDeCards(), { layoutDaTabela: layout });
    assert.equal(d.palco.querySelector('.tc-html, .tc-com-html'), null);
    assert.ok(d.palco.textContent.includes(TEXTO_CRU), `${layout}: texto cru`);
  });
}

test('3.2 — cartões e lista: HTML sem max-height e o item cresce para caber', async () => {
  for (const layout of ['cartoes', 'lista', 'secoes', 'mestre']) {
    const r = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: layout }, LIGAR_HTML), {
      antes: (w) => simularMedida(w, 104),
    });
    const div = r.palco.querySelector('.tl-item .tc-html');
    assert.ok(div, layout);
    assert.equal(div.style.maxHeight, '', `${layout}: sem max-height`);
    const item = div.closest('.tl-item');
    assert.ok(parseFloat(item.style.height) >= 104, `${layout}: item ${item.style.height}`);
    const semHtml = await rodar(consultaDeCards(), { layoutDaTabela: layout });
    const itemSem = semHtml.palco.querySelector('.tl-item');
    assert.ok(parseFloat(item.style.height) > parseFloat(itemSem.style.height), `${layout}: cresceu`);
  }
});

test('3.2 — alinhamento do HTML respeitado nos layouts alternativos', async () => {
  const r = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: 'cartoes', alinhamentoDoHtmlTab: 'centro' }, LIGAR_HTML));
  const el = r.palco.querySelector('.tc-com-html');
  assert.ok(el);
  assert.equal(el.style.textAlign, 'center');
});

test('3.2 — transposta: linha de altura fixa (alturaDaLinhaComHtml) e corte da v3.6', async () => {
  const r = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: 'transposta', alturaDaLinhaComHtml: 120, corteDoHtml: 'rolar' }, LIGAR_HTML));
  const div = r.palco.querySelector('.tc-html');
  assert.ok(div);
  const cel = div.closest('.tl-celula-transp');
  assert.equal(cel.style.height, '120px');
  assert.equal(div.style.overflow, 'auto');
  assert.ok(parseFloat(div.style.maxHeight) <= 120);
  // Todas as células da grade com a mesma altura (virtualização horizontal intacta).
  const alturas = new Set(Array.from(r.palco.querySelectorAll('.tl-celula-transp')).map((e) => e.style.height));
  assert.deepEqual(Array.from(alturas), ['120px']);
});

test('3.2 — busca, ordenação e seleção no texto puro nos layouts alternativos', async () => {
  for (const layout of ['cartoes', 'lista']) {
    const buscar = (termo) =>
      rodar(consultaDeCards({ linhas: 5 }), Object.assign({ layoutDaTabela: layout }, LIGAR_HTML), {
        agir: async (palco, amb) => {
          const input = palco.querySelector('.tc-barra input[type=search]');
          input.value = termo;
          input.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
          await new Promise((ok) => setTimeout(ok, 300));
          return palco.querySelectorAll('.tl-item').length;
        },
      });
    assert.equal((await buscar('"Grupo 3"')).extra, 1, `${layout}: acha pelo texto`);
    assert.equal((await buscar('Média')).extra, 0, `${layout}: não acha pelo que só existe no HTML`);
    // Clique num <a> do HTML não seleciona o item.
    const s = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: layout }, LIGAR_HTML), {
      agir: async (palco, amb) => {
        const a = palco.querySelector('.tc-html a');
        a.dispatchEvent(new amb.window.MouseEvent('click', { bubbles: true, cancelable: true }));
        await new Promise((ok) => setTimeout(ok, 20));
        return palco.querySelectorAll('.tl-selecionado').length;
      },
    });
    assert.equal(s.extra, 0, `${layout}: <a> não seleciona`);
  }
});

test('3.2 — regra de ouro em todos os layouts (texto e html maliciosos)', async () => {
  for (const layout of LAYOUTS) {
    const f = consultaDeCards({ linhas: 2 });
    const mau = '<img src=x onerror=alert(1)><script>alert(2)</script><a href="javascript:alert(3)">x</a>';
    for (const l of f.data) {
      l.grupo.value = mau;
      l.grupo.rendered = mau;
      l.card1.html = mau + '<b>ok</b>';
    }
    for (const ajustes of [{}, LIGAR_HTML]) {
      const r = await rodar(f, Object.assign({ layoutDaTabela: layout }, ajustes));
      assert.equal(r.erros.length, 0, layout);
      assert.equal(r.palco.querySelector('script, [onerror], a[href^="javascript"]'), null, `${layout}: nada executável`);
      assert.ok(r.palco.textContent.includes('<img src=x onerror=alert(1)>'), `${layout}: o dado aparece como TEXTO`);
    }
  }
});

test('3.2 — diagnóstico do HTML aparece em todos os layouts', async () => {
  for (const layout of LAYOUTS) {
    const r = await rodar(consultaDeCards(), Object.assign({ layoutDaTabela: layout, diagnosticoDoHtmlTab: true }, LIGAR_HTML));
    assert.ok(r.palco.querySelector('.tc-diagnostico'), layout);
  }
});

/* ---------------------------------- 3.3 ---------------------------------- */

const resumoDe = (palco) => palco.querySelector('.tc-resumo');
const avisoVisivel = (palco) => {
  const el = palco.querySelector('.bl-aviso');
  return !!(el && el.style.display !== 'none' && /totais/.test(el.textContent));
};
// Nos layouts alternativos o "Ordenar por" também fica na barra.
const SEM_BARRA = { mostrarBusca: false, permitirExportarCsv: false, permitirOrdenar: false };

test('3.3 — opções mostrarResumoDeLinhas e mostrarAvisoDeTotais: ligadas, rótulo curto, abas existentes', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  for (const id of ['mostrarResumoDeLinhas', 'mostrarAvisoDeTotais']) {
    const op = r.definicao.options[id];
    assert.ok(op, id);
    assert.equal(op.type, 'boolean');
    assert.equal(op.default, true);
    assert.ok(op.label.length <= 30, op.label);
    assert.ok(['Dados', 'Estilo', 'Texto', 'Mais'].includes(op.section), op.section);
  }
  assert.match(r.definicao.options.mostrarResumoDeLinhas.label, /contagem de linhas/i);
  assert.match(r.definicao.options.mostrarAvisoDeTotais.label, /aviso de totais/i);
});

for (const layout of LAYOUTS) {
  test(`3.3 — layout "${layout}": contagem ligada como hoje; desligada some e libera a faixa`, async () => {
    const f = () => semPivo({ linhas: 5 });
    const ligado = await rodar(f(), { layoutDaTabela: layout });
    assert.match(resumoDe(ligado.palco).textContent, /5 linha\(s\)/);
    const desligado = await rodar(f(), { layoutDaTabela: layout, mostrarResumoDeLinhas: false });
    assert.equal(desligado.erros.length, 0);
    assert.equal(desligado.dones, 1);
    assert.equal(resumoDe(desligado.palco), null, 'sem o elemento do resumo');
    assert.ok(!/linha\(s\)|resultado\(s\)|selecionada/.test(desligado.palco.textContent));
    // Sem busca e sem exportar, a barra inteira some (nenhuma faixa vazia).
    const vazio = await rodar(f(), Object.assign({ layoutDaTabela: layout, mostrarResumoDeLinhas: false }, SEM_BARRA));
    assert.equal(vazio.palco.querySelector('.tc-barra'), null, 'sem faixa vazia');
    // Ligado e sem busca/exportar: a barra continua (com o resumo), como hoje.
    const so = await rodar(f(), Object.assign({ layoutDaTabela: layout }, SEM_BARRA));
    assert.ok(so.palco.querySelector('.tc-barra .tc-resumo'));
  });
}

test('3.3 — sem o resumo, busca e seleção continuam funcionando', async () => {
  const f = semPivo({ linhas: 6, comNulos: false });
  const alvo = f.data[2].loja.rendered;
  const r = await rodar(f, { mostrarResumoDeLinhas: false }, {
    agir: async (palco, amb) => {
      const input = palco.querySelector('.tc-barra input[type=search]');
      input.value = `"${alvo}"`;
      input.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
      await new Promise((ok) => setTimeout(ok, 300));
      const n = linhasDeDados(palco).length;
      linhasDeDados(palco)[0].dispatchEvent(new amb.window.MouseEvent('click', { bubbles: true }));
      await new Promise((ok) => setTimeout(ok, 20));
      return { n, selecionadas: palco.querySelectorAll('.tc-selecionada, tr[aria-selected="true"]').length };
    },
  });
  assert.equal(r.erros.length, 0);
  assert.equal(r.extra.n, 1);
  assert.equal(resumoDe(r.palco), null);
});

test('3.3 — zero linhas depois da busca, com e sem resumo', async () => {
  for (const mostrar of [true, false]) {
    const r = await rodar(semPivo({ linhas: 4 }), { mostrarResumoDeLinhas: mostrar }, {
      agir: async (palco, amb) => {
        const input = palco.querySelector('.tc-barra input[type=search]');
        input.value = 'zzz-nada';
        input.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
        await new Promise((ok) => setTimeout(ok, 300));
        return resumoDe(palco) ? resumoDe(palco).textContent : null;
      },
    });
    assert.equal(r.erros.length, 0);
    if (mostrar) assert.match(r.extra, /0 resultado\(s\)/);
    else assert.equal(r.extra, null);
  }
});

test('3.3 — aviso de totais: ligado como hoje; desligado some (e não ocupa espaço)', async () => {
  const ligado = await rodar(semPivo({ linhas: 3 }));
  assert.ok(avisoVisivel(ligado.palco), 'aviso aparece como hoje');
  const desligado = await rodar(semPivo({ linhas: 3 }), { mostrarAvisoDeTotais: false });
  assert.equal(avisoVisivel(desligado.palco), false);
  const el = desligado.palco.querySelector('.bl-aviso');
  assert.ok(!el || el.style.display === 'none', 'o aviso não ocupa espaço');
  // A linha de totais continua (só o aviso some).
  assert.ok(desligado.palco.querySelector('.tc-tabela tfoot td'));
});
