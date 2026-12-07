/**
 * navegador.mjs — roda o BUNDLE da tabela_completa num Chrome/Edge headless
 * de verdade e devolve medidas (v3.8). O jsdom não faz layout; larguras de
 * coluna, `table-layout` e arraste com o mouse só se conferem num navegador.
 *
 * `rodarNoNavegador(corpo, dados)`: `corpo` é JS executado na página, com
 * `R` (objeto de saída), os dados em `D.<nome>` e `preparar(F, config,
 * largura, altura)` → api { up, ths, tds, tfs, cols, tab, rolagem, arrastar }.
 * Sem navegador instalado, `navegadorDisponivel` é null (o teste pula).
 */

import { readFileSync, writeFileSync, mkdtempSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CANDIDATOS = [
  process.env.BL_NAVEGADOR,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

export const navegadorDisponivel = process.env.BL_SEM_NAVEGADOR ? null : CANDIDATOS.find((c) => existsSync(c)) || null;

const PAGINA = `
var registro={};window.looker={plugins:{visualizations:{add:function(d){registro[d.id]=d;}}}};
window.LookerCharts={Utils:{textForCell:function(c){return !c?'':(c.value==null?'∅':(c.rendered!=null?String(c.rendered):String(c.value)));},htmlForCell:function(c){return c&&c.value!=null?String(c.value):'';},openDrillMenu:function(){}}};
`;

const API = `
var topo=0;
function arred(v){return Math.round(v*10)/10;}
function preparar(F,extra,larg,alt){var def=registro.tabela_completa;var inst=Object.create(def);inst.addError=function(){};inst.clearErrors=function(){};inst.trigger=function(e,a){if(e==='registerOptions')def.options=a;};
var palco=document.createElement('div');palco.style.cssText='width:'+larg+'px;height:'+(alt||400)+'px;position:absolute;left:0;top:'+topo+'px';topo+=(alt||400)+20;document.body.appendChild(palco);
window.scrollTo(0,0);
var cfg={};
inst.create(palco,cfg);
for(var k in def.options){if(def.options[k]&&def.options[k].default!==undefined)cfg[k]=def.options[k].default;}cfg.animacaoAtiva=false;for(var e in extra)cfg[e]=extra[e];
function linha(sel){return Array.prototype.map.call(palco.querySelectorAll(sel),function(t){return arred(t.getBoundingClientRect().width);});}
var api={palco:palco,cfg:cfg,inst:inst,
 up:function(mais){for(var e in (mais||{}))cfg[e]=mais[e];inst.updateAsync(F.data,palco,cfg,F.queryResponse,{},function(){});document.body.offsetHeight;},
 ths:function(){var trs=palco.querySelectorAll('thead tr');return Array.prototype.map.call(trs[trs.length-1].querySelectorAll('th'),function(t){return arred(t.getBoundingClientRect().width);});},
 tds:function(){var tr=palco.querySelector('tbody tr:not(.tc-espacador):not(.tc-grupo)');return Array.prototype.map.call(tr.children,function(t){return arred(t.getBoundingClientRect().width);});},
 tfs:function(){return linha('tfoot td');},
 cols:function(){return Array.prototype.map.call(palco.querySelectorAll('col'),function(c){return c.style.width;});},
 tab:function(){return arred(palco.querySelector('.tc-tabela').getBoundingClientRect().width);},
 rolagem:function(){var r=palco.querySelector('.tc-rolagem');return {clientWidth:r.clientWidth,scrollWidth:r.scrollWidth,offsetWidth:r.offsetWidth};},
 arrastar:function(i,dx,opc){opc=opc||{};window.scrollTo(0,palco.offsetTop);var trs=palco.querySelectorAll('thead tr');var th=opc.th||trs[trs.length-1].querySelectorAll('th')[i];var a=th.querySelector('.tc-alca');var r=a.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2;
   var alvo=document.elementFromPoint(x,y);var log={alvoEhAlca:alvo===a||a.contains(alvo),ordenou:false};
   var ordemAntes=JSON.stringify(inst._bl&&inst._bl.estado&&inst._bl.estado.ordenacao);
   function ev(t,el,cx){el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,clientX:cx,clientY:y,button:0,buttons:t==='pointerup'?0:1,isPrimary:true,pointerType:'mouse'}));}
   ev('pointerdown',alvo||a,x);var passos=opc.passos||6;log.conectada=[];log.durante=[];
   for(var p=1;p<=passos;p++){var cx=x+dx*p/passos;var el=a.isConnected?a:(document.elementFromPoint(cx,y)||document.body);ev('pointermove',el,cx);log.conectada.push(a.isConnected);log.durante.push(api.ths()[i]);}
   var fim=a.isConnected?a:(document.elementFromPoint(x+dx,y)||document.body);ev('pointerup',fim,x+dx);
   fim.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x+dx,clientY:y}));
   log.ordenou=JSON.stringify(inst._bl&&inst._bl.estado&&inst._bl.estado.ordenacao)!==ordemAntes;
   return log;},
 duploClique:function(i){var trs=palco.querySelectorAll('thead tr');var a=trs[trs.length-1].querySelectorAll('th')[i].querySelector('.tc-alca');a.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));}};
api.up({});return api;}
`;

/**
 * @param {string} corpo JS a executar (preenche `R`)
 * @param {Record<string, {data:Array, queryResponse:object}>} dados fixtures
 * @param {{bundle?: string, timeout?: number, estilo?: string}} [opcoes] `estilo`: CSS extra (ex.: barras de rolagem visíveis)
 * @returns {object} R
 */
export function rodarNoNavegador(corpo, dados, { bundle = join(RAIZ, 'dist', 'tabela_completa.js'), timeout = 120000, estilo = '' } = {}) {
  if (!navegadorDisponivel) throw new Error('sem navegador');
  const pasta = mkdtempSync(join(tmpdir(), 'bl-navegador-'));
  try {
    writeFileSync(join(pasta, 'dados.js'), `window.D=${JSON.stringify(dados)};`);
    writeFileSync(join(pasta, 'tabela.js'), readFileSync(bundle));
    writeFileSync(join(pasta, 'cenario.js'), `${API}\nvar R={};try{${corpo}\n}catch(e){R.erro=String(e&&e.stack||e);}\ndocument.getElementById('saida').textContent='RESULTADO'+JSON.stringify(R)+'FIM';`);
    writeFileSync(
      join(pasta, 'index.html'),
      `<!doctype html><html><head><meta charset="utf-8"><style>${estilo}</style></head><body style="margin:0;font-family:Arial,sans-serif"><pre id="saida" style="position:absolute;left:-9999px"></pre><script>${PAGINA}</script><script src="dados.js"></script><script src="tabela.js"></script><script src="cenario.js"></script></body></html>`
    );
    const saida = execFileSync(
      navegadorDisponivel,
      ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--window-size=1600,1200',
        `--user-data-dir=${join(pasta, 'perfil')}`, '--allow-file-access-from-files', '--dump-dom', pathToFileURL(join(pasta, 'index.html')).href],
      { encoding: 'utf8', maxBuffer: 1e9, timeout, stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const m = saida.match(/RESULTADO(.*?)FIM/s);
    if (!m) throw new Error('sem resultado do navegador');
    const json = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    return JSON.parse(json);
  } finally {
    try {
      rmSync(pasta, { recursive: true, force: true });
    } catch (_) {
      /* o Chrome pode segurar o perfil um instante */
    }
  }
}
