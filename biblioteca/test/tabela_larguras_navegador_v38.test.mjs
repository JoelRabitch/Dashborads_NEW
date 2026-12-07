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

import { semPivo, comPivo } from './fixtures/index.mjs';
import { navegadorDisponivel, rodarNoNavegador } from './navegador.mjs';

const pular = navegadorDisponivel ? false : 'sem Chrome/Edge (defina BL_NAVEGADOR)';
const DADOS = { SEM: semPivo({ linhas: 30, comNulos: false }), COM: comPivo({ linhas: 20 }) };
const perto = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;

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
