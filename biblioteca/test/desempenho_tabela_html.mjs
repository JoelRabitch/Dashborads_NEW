/**
 * desempenho_tabela_html.mjs — medição MANUAL (fora do `npm test`) do
 * custo do HTML do LookML na tabela_completa (v3.6, item B5), num
 * navegador de verdade (Chrome/Edge headless). O jsdom não serve para isso:
 * ele interpreta cada `style` com uma biblioteca de CSS em JS e fica dezenas
 * de vezes mais lento que um navegador.
 *
 * Uso: `npm run build` e depois `node test/desempenho_tabela_html.mjs`
 * (BL_NAVEGADOR=<caminho do chrome/msedge> se não achar sozinho).
 *
 * Mede, com 5.000 linhas × 8 colunas HTML (fixture genérica de cards):
 * mediana de 31 `updateAsync` (só o JS, sem o layout do navegador depois),
 * desligado × ligado (altura automática) × ligado (altura fixa), alternados;
 * e o JS de cada evento de rolagem em saltos de 7.000 px.
 */

import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { consultaDeCards } from './fixtures/cards_html.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CANDIDATOS = [
  process.env.BL_NAVEGADOR,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const navegador = CANDIDATOS.find((c) => existsSync(c));
if (!navegador) {
  console.log('Nenhum Chrome/Edge encontrado (defina BL_NAVEGADOR).');
  process.exit(0);
}

const pasta = mkdtempSync(join(tmpdir(), 'bl-desempenho-'));
writeFileSync(join(pasta, 'dados.js'), `window.F=${JSON.stringify(consultaDeCards({ linhas: 5000, cards: 8 }))};`);
writeFileSync(join(pasta, 'tabela.js'), readFileSync(join(RAIZ, 'dist', 'tabela_completa.js')));
writeFileSync(
  join(pasta, 'index.html'),
  `<!doctype html><html><body><pre id="saida"></pre>
<script>
var registro={};window.looker={plugins:{visualizations:{add:function(d){registro[d.id]=d;}}}};
window.LookerCharts={Utils:{textForCell:function(c){return !c?'':(c.value==null?'∅':(c.rendered!=null?String(c.rendered):String(c.value)));},htmlForCell:function(c){return c&&c.value!=null?String(c.value):'';},openDrillMenu:function(){}}};
</script><script src="dados.js"></script><script src="tabela.js"></script>
<script>
function preparar(extra,id){var def=registro.tabela_completa;var inst=Object.create(def);inst.addError=function(){};inst.clearErrors=function(){};inst.trigger=function(e,a){if(e==='registerOptions')def.options=a;};
var palco=document.createElement('div');palco.style.cssText='width:900px;height:560px;position:absolute;top:0;left:'+(id*920)+'px';document.body.appendChild(palco);
var cfg={};for(var k in def.options){if(def.options[k]&&def.options[k].default!==undefined)cfg[k]=def.options[k].default;}cfg.animacaoAtiva=false;for(var e in extra)cfg[e]=extra[e];
inst.create(palco,cfg);inst.updateAsync(F.data,palco,cfg,F.queryResponse,{},function(){});
return {palco:palco,um:function(){document.body.offsetHeight;var t0=performance.now();inst.updateAsync(F.data,palco,cfg,F.queryResponse,{},function(){});var t=performance.now()-t0;document.body.offsetHeight;return t;}};}
function med(t){var s=t.slice().sort(function(a,b){return a-b;});return s[Math.floor(s.length/2)];}
var A=preparar({},0),B=preparar({usarHtmlDoLookerTab:true},1),C=preparar({usarHtmlDoLookerTab:true,alturaDaLinhaComHtml:110},2);
var ta=[],tb=[],tc=[];for(var i=0;i<31;i++){var o=[[A,ta],[B,tb],[C,tc]];if(i%2)o.reverse();for(var j=0;j<3;j++)o[j][1].push(o[j][0].um());}
var rol=B.palco.querySelector('.tc-rolagem');var js=[];for(var y=0;y<500000;y+=7000){var t1=performance.now();rol.scrollTop=y;rol.dispatchEvent(new Event('scroll'));js.push(performance.now()-t1);document.body.offsetHeight;}
var r={desligadoMs:med(ta),ligadoAutoMs:med(tb),ligadoFixaMs:med(tc),razaoAuto:med(tb)/med(ta),razaoFixa:med(tc)/med(ta),rolagemJsMedianaMs:med(js),rolagemJsPiorMs:Math.max.apply(null,js),alturaDaLinha:(B.palco.querySelector('.tc-tabela tbody tr:not(.tc-espacador)')||{style:{}}).style.height};
document.getElementById('saida').textContent='RESULTADO'+JSON.stringify(r)+'FIM';
</script></body></html>`
);
const saida = execFileSync(
  navegador,
  ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--dump-dom', pathToFileURL(join(pasta, 'index.html')).href],
  { encoding: 'utf8', maxBuffer: 1e9, timeout: 240000, stdio: ['ignore', 'pipe', 'ignore'] }
);
const m = saida.match(/RESULTADO(.*?)FIM/s);
const r = m ? JSON.parse(m[1]) : null;
if (!r) {
  console.log('Sem resultado do navegador.');
  process.exit(1);
}
for (const [k, v] of Object.entries(r)) console.log(`${k.padEnd(22)} ${typeof v === 'number' ? v.toFixed(2) : v}`);
