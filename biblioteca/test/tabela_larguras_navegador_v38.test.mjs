/**
 * tabela_larguras_navegador_v38.test.mjs — geometria REAL das larguras da
 * tabela_completa (v3.8) num Chrome/Edge headless: a célula respeita a
 * largura configurada, o arraste com o mouse muda a coluna, super compacto
 * cabe no gráfico. Sem navegador instalado, os testes são pulados (o jsdom
 * não faz layout; ver tabela_larguras_v38.test.mjs para o que dá para
 * conferir sem navegador).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { semPivo, comPivo, celula, campoDimensao, campoMedida, montarQueryResponse, rotulosLongos } from './fixtures/index.mjs';
import { consultaDeCards } from './fixtures/cards_html.mjs';
import { navegadorDisponivel, rodarNoNavegador } from './navegador.mjs';

const pular = navegadorDisponivel ? false : 'sem Chrome/Edge (defina BL_NAVEGADOR)';
/** Medida com valores grandes (texto largo). */
function numerosGrandes() {
  const data = [];
  for (let i = 0; i < 8; i++) {
    const v = 1234567.89 * (i + 1);
    data.push({ loja: celula(`Loja com nome bem comprido ${i}`), receita: celula(v, v.toLocaleString('en-US', { minimumFractionDigits: 2 })) });
  }
  return {
    data,
    queryResponse: montarQueryResponse({
      dimensoes: [campoDimensao('loja', 'Loja')],
      medidas: [campoMedida('receita', 'Receita', { valueFormat: '#,##0.00' })],
    }),
  };
}
const DADOS = {
  SEM: semPivo({ linhas: 30, comNulos: false }),
  COM: comPivo({ linhas: 20 }),
  NUM: numerosGrandes(),
  CARDS: consultaDeCards({ linhas: 4, cards: 2 }),
  LONGOS: rotulosLongos({ linhas: 200 }),
  C3: colunasN(3),
  C8: colunasN(8),
  C20: colunasN(20),
  C3P: colunasN(3, 3),
};
const perto = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
/** Barras de rolagem clássicas de 15 px (o headless usa barras sobrepostas, de largura 0). */
const BARRAS = '::-webkit-scrollbar{width:15px;height:15px;}::-webkit-scrollbar-thumb{background:#999;}';

/** n colunas: 2 dimensões de texto + (n - 2) medidas. */
function colunasN(n, linhas = 30) {
  const dimensoes = [campoDimensao('produto', 'Produto'), campoDimensao('descricao', 'Descrição do produto')];
  const medidas = [];
  for (let k = 1; k <= n - 2; k++) medidas.push(campoMedida(`m${k}`, `Medida ${k}`));
  const data = [];
  for (let i = 0; i < linhas; i++) {
    const l = { produto: celula(`P-${1000 + i}`), descricao: celula(`Descrição sintética do item ${i} com algum texto a mais`) };
    for (let k = 1; k <= n - 2; k++) l[`m${k}`] = celula((i + 1) * k * 1313);
    data.push(l);
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

test('3.1 navegador — a célula respeita col_<id>_largura (soma menor e maior que o contêiner, com pivô)', { skip: pular }, () => {
  const R = rodarNoNavegador(
    `
    var A=preparar(D.SEM,{col_dim_loja_largura:300},900);R.largo={ths:A.ths(),tds:A.tds(),tfs:A.tfs(),tab:A.tab(),rol:A.rolagem()};
    var B=preparar(D.SEM,{col_dim_loja_largura:300},300);R.estreito={ths:B.ths(),tds:B.tds(),tfs:B.tfs(),tab:B.tab(),rol:B.rolagem()};
    var C=preparar(D.SEM,{col_dim_loja_largura:60},300);R.pequena={ths:C.ths(),tds:C.tds()};
    var E=preparar(D.SEM,{col_dim_loja_largura:300,larguraExataDasColunas:true},900);R.exata={ths:E.ths(),tab:E.tab()};
    var P=preparar(D.COM,{col_med_receita_Sul_largura:300},1400);var ks=Object.keys(registro.tabela_completa.options).filter(function(k){return /_largura$/.test(k);});
    R.pivo={ths:P.ths(),tds:P.tds(),indice:ks.indexOf('col_med_receita_Sul_largura')};
    var Pe=preparar(D.COM,{col_med_receita_Sul_largura:300},500);R.pivoEstreito={ths:Pe.ths(),tds:Pe.tds()};
    var F=preparar(D.SEM,{col_dim_loja_largura:300,colunasFixasAEsquerda:2},300);F.palco.querySelector('.tc-rolagem').scrollLeft=200;
    var fixas=F.palco.querySelectorAll('tbody tr:not(.tc-espacador) td.tc-fixa');R.congeladas=[fixas[0].style.left,fixas[1].style.left];
    `,
    DADOS
  );
  assert.equal(R.erro, undefined, R.erro);
  // Tile largo (soma 560 < 900): a Loja tem 300 de verdade; corpo e rodapé alinhados.
  assert.ok(perto(R.largo.ths[0], 300), `cabeçalho: ${R.largo.ths}`);
  assert.ok(perto(R.largo.tds[0], 300), `corpo: ${R.largo.tds}`);
  assert.deepEqual(R.largo.tfs, R.largo.ths, 'rodapé alinhado ao cabeçalho');
  assert.ok(perto(R.largo.tab, R.largo.rol.clientWidth), `tabela ${R.largo.tab} ocupa o contêiner ${R.largo.rol.clientWidth}`);
  // Tile estreito (soma 560 > 300): 300 de verdade e rolagem horizontal.
  assert.ok(perto(R.estreito.ths[0], 300) && perto(R.estreito.tds[0], 300), `${R.estreito.ths} / ${R.estreito.tds}`);
  assert.ok(R.estreito.rol.scrollWidth > R.estreito.rol.clientWidth, 'rola na horizontal');
  assert.deepEqual(R.estreito.tfs, R.estreito.ths);
  // Menor que o texto: antes ficava em ~106 px (layout automático); agora 60.
  assert.ok(perto(R.pequena.ths[0], 60) && perto(R.pequena.tds[0], 60), `${R.pequena.ths}`);
  // Exata: tabela = soma (560), sem esticar.
  assert.ok(perto(R.exata.tab, 560), `exata: ${R.exata.tab}`);
  assert.deepEqual(R.exata.ths.map(Math.round), [300, 130, 130]);
  // Pivô: a coluna pivotada certa tem 300.
  assert.ok(R.pivo.indice > 0);
  assert.ok(perto(R.pivo.ths[R.pivo.indice - 1], 300), `pivô: ${R.pivo.ths}`);
  assert.ok(perto(R.pivo.tds[R.pivo.indice], 300), `pivô (corpo): ${R.pivo.tds}`);
  assert.ok(perto(R.pivoEstreito.tds[R.pivo.indice], 300), `pivô estreito: ${R.pivoEstreito.tds}`);
  // Congeladas: o deslocamento da 2ª é a largura efetiva da 1ª.
  assert.deepEqual(R.congeladas, ['0px', '300px']);
});

test('3.2 navegador — máximo/mínimo reais, número inteiro sem reticências, HTML cortado na largura', { skip: pular }, () => {
  const R = rodarNoNavegador(
    `
    function cabe(td){return td.scrollWidth<=td.clientWidth+1;}
    function tdsDaColuna(api,i){return Array.prototype.map.call(api.palco.querySelectorAll('tbody tr:not(.tc-espacador)'),function(tr){return tr.children[i];}).filter(Boolean);}
    var A=preparar(D.NUM,{larguraMaximaDasColunasDeTexto:120},700);R.global={ths:A.ths(),tds:A.tds()};
    var B=preparar(D.NUM,{col_med_receita_largura:40,col_med_receita_larguraMaxima:300},700);
    R.numero={ths:B.ths(),cabem:tdsDaColuna(B,1).map(cabe),textos:tdsDaColuna(B,1).map(function(t){return t.textContent;})};
    var C=preparar(D.NUM,{col_med_receita_larguraMaxima:50},700);
    R.compacto={ths:C.ths(),cabem:tdsDaColuna(C,1).map(cabe),textos:tdsDaColuna(C,1).map(function(t){return t.textContent;}),titles:tdsDaColuna(C,1).map(function(t){return t.title;})};
    var H=preparar(D.CARDS,{usarHtmlDoLookerTab:true,col_med_card1_larguraMaxima:150},900);
    var hs=tdsDaColuna(H,1);R.html={ths:H.ths(),td:Math.round(hs[0].getBoundingClientRect().width),temHtml:hs[0].classList.contains('tc-com-html')};
    `,
    DADOS
  );
  assert.equal(R.erro, undefined, R.erro);
  assert.ok(perto(R.global.ths[0], 120) && perto(R.global.tds[0], 120), `global de texto: ${R.global.ths}`);
  assert.ok(R.numero.ths[1] > 40 && R.numero.ths[1] <= 300, `número: ${R.numero.ths}`);
  assert.ok(R.numero.cabem.every(Boolean), `número inteiro cabe: ${R.numero.textos}`);
  assert.ok(perto(R.compacto.ths[1], 50), `${R.compacto.ths}`);
  assert.ok(R.compacto.cabem.every(Boolean), `K/M/B cabe: ${R.compacto.textos}`);
  assert.ok(R.compacto.textos.every((t) => /[KMB]$/.test(t)), R.compacto.textos.join(','));
  assert.ok(R.compacto.titles.every((t) => /^[\d,]+\.\d\d$/.test(t)), R.compacto.titles.join(','));
  assert.ok(R.html.temHtml, 'célula com HTML');
  assert.ok(perto(R.html.td, 150), `HTML cortado na largura: ${R.html.td}`);
});

test('3.3 navegador — arrastar a alça com o mouse muda a coluna (sem ordenar), em vários cenários', { skip: pular }, () => {
  const R = rodarNoNavegador(
    `
    function cenario(nome,F,cfg,larg,i,dx){var A=preparar(F,cfg,larg);var antes=A.ths()[i];var log=A.arrastar(i,dx);var depois=A.ths()[i];
      R[nome]={antes:antes,depois:depois,alvoEhAlca:log.alvoEhAlca,conectada:log.conectada,durante:log.durante,ordenou:log.ordenou,seta:!!A.palco.querySelector('.tc-seta')};return A;}
    cenario('largo',D.SEM,{},900,1,60);
    cenario('estreito',D.SEM,{},300,0,60);
    cenario('exata',D.SEM,{larguraExataDasColunas:true},900,1,60);
    cenario('encolher',D.SEM,{col_med_vendas_largura:200},900,1,-60);
    cenario('pivo',D.COM,{},700,1,40);
    var Fz=cenario('congeladas',D.SEM,{colunasFixasAEsquerda:2},300,0,40);
    var td=Fz.palco.querySelector('tbody tr:not(.tc-espacador)').children[1];R.congeladas.left=td.style.left;
    cenario('planilha',D.SEM,{layoutDaTabela:'planilha'},900,2,50);
    var Z=cenario('duplo',D.SEM,{},900,1,60);Z.duploClique(1);R.duplo.depoisDoDuplo=Z.ths()[1];
    `,
    DADOS
  );
  assert.equal(R.erro, undefined, R.erro);
  for (const [nome, dx] of [['largo', 60], ['estreito', 60], ['exata', 60], ['encolher', -60], ['pivo', 40], ['congeladas', 40], ['planilha', 50]]) {
    const c = R[nome];
    assert.ok(c.alvoEhAlca, `${nome}: o ponto da alça é a alça (não está coberta)`);
    assert.ok(c.conectada.every(Boolean), `${nome}: alça viva durante o arraste`);
    assert.ok(perto(c.depois, c.antes + dx, 2), `${nome}: ${c.antes} → ${c.depois} (dx ${dx})`);
    assert.ok(perto(c.durante[c.durante.length - 1], c.antes + dx, 2), `${nome}: muda já durante o arraste: ${c.durante}`);
    assert.equal(c.ordenou, false, `${nome}: soltar não ordena`);
    assert.equal(c.seta, false, `${nome}: sem seta de ordenação`);
  }
  assert.equal(R.congeladas.left, `${180 + 40}px`, 'a congelada da direita acompanha');
  assert.ok(perto(R.duplo.depoisDoDuplo, R.duplo.antes, 2), `duplo clique volta: ${R.duplo.antes} / ${R.duplo.depoisDoDuplo}`);
});

test('3.4 navegador — quebrar linha com altura fixa (line-clamp), rolagem sem sobreposição', { skip: pular }, () => {
  const R = rodarNoNavegador(
    `
    function medir(api){var trs=Array.prototype.slice.call(api.palco.querySelectorAll('tbody tr:not(.tc-espacador)'));
      var rs=trs.map(function(t){return t.getBoundingClientRect();});
      var ok=true;for(var i=1;i<rs.length;i++){if(Math.abs(rs[i].top-rs[i-1].bottom)>0.6)ok=false;}
      var c=trs[0].children[0].querySelector('.tc-clamp');
      return {alturas:rs.map(function(r){return Math.round(r.height);}),encostadas:ok,clampAltura:c?Math.round(c.getBoundingClientRect().height):null,clampCorta:c?c.scrollHeight>c.clientHeight+1:null,linha:c?parseFloat(getComputedStyle(c).lineHeight):null};}
    R.n={};[1,2,3,6].forEach(function(n){var A=preparar(D.LONGOS,{col_dim_descricao_aoExceder:'quebrar',linhasMaximasAoQuebrar:n,col_dim_descricao_larguraMaxima:220},700,500);R.n[n]=medir(A);
      var rol=A.palco.querySelector('.tc-rolagem');rol.scrollTop=32*n*90;rol.dispatchEvent(new Event('scroll'));document.body.offsetHeight;R.n[n].depois=medir(A);});
    var T=preparar(D.LONGOS,{col_dim_descricao_aoExceder:'inicio',col_dim_descricao_larguraMaxima:220},700);var td=T.palco.querySelector('tbody tr:not(.tc-espacador)').children[0];
    R.inicio={overflow:getComputedStyle(td).textOverflow,ws:getComputedStyle(td).whiteSpace};
    `,
    DADOS
  );
  assert.equal(R.erro, undefined, R.erro);
  for (const n of [1, 2, 3, 6]) {
    const m = R.n[n];
    assert.ok(m.alturas.every((h) => h === 32 * n), `N=${n}: ${m.alturas.slice(0, 5)}`);
    assert.ok(m.encostadas, `N=${n}: linhas encostadas, sem sobreposição`);
    assert.ok(m.clampAltura <= m.linha * n + 1, `N=${n}: clamp ${m.clampAltura} ≤ ${n} × ${m.linha}`);
    if (n <= 3) assert.ok(m.clampCorta, `N=${n}: texto longo cortado pelo line-clamp`);
    assert.ok(m.depois.alturas.every((h) => h === 32 * n) && m.depois.encostadas, `N=${n}: depois de rolar`);
  }
  assert.equal(R.inicio.overflow, 'clip');
  assert.equal(R.inicio.ws, 'nowrap');
});

test('3.5 navegador — super compacto cabe no gráfico (3, 8, 20 colunas; com e sem barra; congeladas; pivô; redimensionar)', { skip: pular }, () => {
  const R = rodarNoNavegador(
    `
    function medir(api){var r=api.rolagem();var trs=api.palco.querySelectorAll('tbody tr:not(.tc-espacador)');var tds=Array.prototype.slice.call(trs[0].children);
      var cortados=0;tds.forEach(function(td){if(td.classList.contains('tc-num')&&td.scrollWidth>td.clientWidth+1)cortados++;});
      return {tab:api.tab(),clientWidth:r.clientWidth,offsetWidth:r.offsetWidth,scrollWidth:r.scrollWidth,ths:api.ths(),numerosCortados:cortados,alturaLinha:Math.round(trs[0].getBoundingClientRect().height)};}
    var SC={layoutDaTabela:'supercompacto'};
    R.c3=medir(preparar(D.C3,SC,800));R.c8=medir(preparar(D.C8,SC,800));R.c20=medir(preparar(D.C20,SC,1200));
    R.semBarra=medir(preparar(D.C3P,SC,800,400));
    R.congeladas=medir(preparar(D.C8,{layoutDaTabela:'supercompacto',colunasFixasAEsquerda:2},800));
    R.pivo=medir(preparar(D.COM,SC,900));
    var A=preparar(D.C8,SC,800);R.antes=medir(A);A.palco.style.width='500px';A.inst._bl.ultimoDesenho();document.body.offsetHeight;R.depois=medir(A);
    R.estreito=medir(preparar(D.C20,SC,300));
    `,
    DADOS,
    { estilo: BARRAS }
  );
  assert.equal(R.erro, undefined, R.erro);
  for (const nome of ['c3', 'c8', 'c20', 'semBarra', 'congeladas', 'pivo', 'antes', 'depois']) {
    const m = R[nome];
    assert.ok(perto(m.tab, m.clientWidth, 1), `${nome}: tabela ${m.tab} = largura útil ${m.clientWidth}`);
    assert.ok(m.scrollWidth <= m.clientWidth + 1, `${nome}: sem rolagem horizontal (${m.scrollWidth} > ${m.clientWidth})`);
    assert.equal(m.numerosCortados, 0, `${nome}: número truncado`);
  }
  assert.equal(R.c8.offsetWidth - R.c8.clientWidth, 15, 'com barra vertical de 15 px');
  assert.equal(R.semBarra.offsetWidth - R.semBarra.clientWidth, 0, 'sem barra vertical');
  assert.equal(R.c3.alturaLinha, 20, 'visual denso');
  assert.ok(R.depois.clientWidth < R.antes.clientWidth, 'o tile encolheu');
  // Nem no mínimo cabe: rolagem horizontal, mas os números não são cortados.
  assert.ok(R.estreito.scrollWidth > R.estreito.clientWidth);
  assert.equal(R.estreito.numerosCortados, 0);
});
