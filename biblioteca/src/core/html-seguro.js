/**
 * html-seguro.js — insere o HTML do LookML (parâmetro `html:`) de forma
 * sanitizada, o mais perto possível do que as visualizações nativas do
 * Looker mostram (v3.5), sem abrir brechas.
 *
 * O HTML é reconstruído nó a nó a partir de um DOMParser (nunca innerHTML
 * no documento real):
 *  - tags permitidas: as de texto e layout comuns no `html:` do LookML
 *    (span, div, p, b, font, center, table…, ul/ol/li, h1–h6, hr, img, a…);
 *  - tags perigosas (script, iframe, object, embed, style, link, form,
 *    input, …) somem com todo o conteúdo;
 *  - outras tags somem, mas o texto de dentro fica;
 *  - atributos: style, title, class, align, valign, width/height (só número
 *    ou %), colspan/rowspan (td/th), alt; font: color, size, face; img: src;
 *    a: href. `on*` e `javascript:` nunca passam;
 *  - CSS: bloqueia expression(), javascript:, behavior, -moz-binding,
 *    position fixed/absolute, z-index e `\`. `url(...)` só em background e
 *    background-image, só https ou data:image (png, jpeg, gif, webp), e só
 *    com a opção `imagensExternas`;
 *  - `<style>`: nunca é inserido. Regras com seletores simples (tag,
 *    .classe, tag.classe) viram estilo inline (com o mesmo filtro de CSS);
 *    seletores complexos e @-regras são ignorados e anotados no relatório;
 *  - links: http(s) absoluto sempre com target=_blank e
 *    rel="noopener noreferrer"; `href` relativo do Looker ("/dashboards/1")
 *    só com `linkRelativo` (quem chama abre pelo menu do Looker; o <a> leva
 *    `data-mv-looker="1"`); sem ele, o <a> fica sem href (só o texto);
 *  - img com referrerpolicy=no-referrer e loading=lazy.
 *
 * `inserirHtmlSeguro(pai, html, opcoes?)` NUNCA lança: devolve false (sem
 * tocar em `pai`) se não houver DOMParser, se algo falhar ou se não sobrar
 * nada visível (texto ou imagem). Quem chama usa o texto puro nesse caso.
 * `opcoes.relatorio` (objeto) recebe o diagnóstico: tags encontradas e
 * descartadas, atributos e propriedades CSS descartados (só NOMES),
 * seletores ignorados e o motivo do resultado.
 */

const TAGS_PERMITIDAS = new Set([
  // v3.4
  'span', 'div', 'b', 'strong', 'i', 'em', 'u', 'small', 'br', 'p', 'sup', 'sub', 'img', 'a',
  // v3.5 (o que o Looker nativo aceita no `html:`)
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'center', 'font',
  's', 'strike', 'del', 'ins', 'mark', 'code', 'pre', 'blockquote', 'abbr', 'wbr',
]);
const TAGS_PROIBIDAS = new Set([
  'script', 'iframe', 'object', 'embed', 'style', 'link', 'form', 'input',
  'frame', 'frameset', 'applet', 'base', 'meta', 'textarea', 'select', 'button', 'svg', 'math', 'template', 'noscript',
]);
const ATRIBUTOS_GERAIS = new Set(['style', 'title', 'class', 'align', 'valign', 'width', 'height']);
const ATRIBUTOS_POR_TAG = {
  img: new Set(['src', 'alt']),
  a: new Set(['href']),
  font: new Set(['color', 'size', 'face']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan']),
  abbr: new Set(['title']),
};
/** Declarações CSS sempre bloqueadas (url é tratado à parte). */
const CSS_PERIGOSO =
  /expression\s*\(|javascript\s*:|vbscript\s*:|\\|behavior\s*:|-moz-binding|image-set\s*\(|\bsrc\s*\(|position\s*:\s*(fixed|absolute)|z-index|@\s*import/i;
const CSS_URL = /url\s*\(/i;
const PROPRIEDADES_COM_IMAGEM = new Set(['background', 'background-image']);
const DATA_IMAGEM = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;

/** Só http(s) absoluto; qualquer outro esquema (javascript:, data:…) cai. */
function urlSegura(valor) {
  const v = String(valor || '').trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : null;
}

/** Link relativo do Looker: "/caminho", nunca "//host" nem barra invertida. */
function hrefRelativo(valor) {
  const v = String(valor || '').trim();
  return /^\/(?![/\\])[^\s\\]*$/.test(v) ? v : null;
}

/** Imagem: https/http absoluto (como na v3.4); data:image só com a opção. */
function srcDeImagem(valor, imagensExternas) {
  const absoluta = urlSegura(valor);
  if (absoluta) return absoluta;
  const v = String(valor || '').trim();
  return imagensExternas && DATA_IMAGEM.test(v) ? v : null;
}

/** Divide declarações por `;` fora de parênteses e aspas (data: tem `;`). */
function dividirDeclaracoes(estilo) {
  const saida = [];
  let atual = '';
  let parenteses = 0;
  let aspas = '';
  for (const ch of String(estilo || '')) {
    if (aspas) {
      if (ch === aspas) aspas = '';
    } else if (ch === '"' || ch === "'") aspas = ch;
    else if (ch === '(') parenteses += 1;
    else if (ch === ')') parenteses = Math.max(0, parenteses - 1);
    else if (ch === ';' && parenteses === 0) {
      saida.push(atual);
      atual = '';
      continue;
    }
    atual += ch;
  }
  saida.push(atual);
  return saida;
}

/** `url(...)` aceito? Só em background(-image), https ou data:image. */
function urlsAceitas(propriedade, declaracao, imagensExternas) {
  if (!imagensExternas || !PROPRIEDADES_COM_IMAGEM.has(propriedade)) return false;
  const urls = declaracao.match(/url\s*\(([^)]*)\)/gi) || [];
  if (!urls.length) return false;
  // Nada de url( sem fechar ou dentro de outra função.
  if ((declaracao.match(/url\s*\(/gi) || []).length !== urls.length) return false;
  return urls.every((u) => {
    const dentro = u.replace(/^url\s*\(/i, '').replace(/\)$/, '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
    return /^https:\/\/[^\s'"()]+$/i.test(dentro) || DATA_IMAGEM.test(dentro);
  });
}

function anotar(relatorio, chave, valor) {
  if (!relatorio || !Array.isArray(relatorio[chave])) return;
  if (!relatorio[chave].includes(valor)) relatorio[chave].push(valor);
}

/**
 * Remove declarações perigosas de um `style`. `opcoes.imagensExternas`
 * libera url(https) e data:image em background(-image);
 * `opcoes.relatorio` recebe os nomes das propriedades removidas.
 */
export function estiloSeguro(estilo, opcoes) {
  const imagensExternas = !!(opcoes && opcoes.imagensExternas === true);
  const relatorio = opcoes && opcoes.relatorio;
  return dividirDeclaracoes(estilo)
    .map((d) => d.trim())
    .filter((d) => {
      if (!d) return false;
      const propriedade = d.split(':')[0].trim().toLowerCase();
      let ok = !CSS_PERIGOSO.test(d);
      if (ok && CSS_URL.test(d)) ok = urlsAceitas(propriedade, d, imagensExternas);
      if (!ok) anotar(relatorio, 'cssDescartado', propriedade.slice(0, 40));
      return ok;
    })
    .join('; ');
}

/** Valida um atributo; devolve o valor final ou null (descartado). */
function valorDoAtributo(tag, nome, valor, opcoes) {
  const v = String(valor == null ? '' : valor);
  if (/javascript\s*:|vbscript\s*:/i.test(v)) return null;
  switch (nome) {
    case 'style':
      return estiloSeguro(v, opcoes) || null;
    case 'href':
      return urlSegura(v) || (opcoes.linkRelativo ? hrefRelativo(v) : null);
    case 'src':
      return srcDeImagem(v, opcoes.imagensExternas);
    case 'class':
      return /^[\w\s-]*$/.test(v) && v.trim() ? v.trim() : null;
    case 'align':
      return /^(left|right|center|justify)$/i.test(v.trim()) ? v.trim() : null;
    case 'valign':
      return /^(top|middle|bottom|baseline)$/i.test(v.trim()) ? v.trim() : null;
    case 'width':
    case 'height':
      return /^\d{1,5}(\.\d+)?%?$/.test(v.trim()) ? v.trim() : null;
    case 'colspan':
    case 'rowspan':
      return /^\d{1,3}$/.test(v.trim()) ? v.trim() : null;
    case 'color':
      return /^(#[0-9a-f]{3,8}|[a-z]{3,30}|rgba?\(\s*[\d.,%\s]+\))$/i.test(v.trim()) ? v.trim() : null;
    case 'size':
      return /^[+-]?[1-7]$/.test(v.trim()) ? v.trim() : null;
    case 'face':
      return /^[\w\s,'"-]{1,120}$/.test(v) ? v : null;
    default:
      return v; // title, alt
  }
}

/** Seletor simples: tag, .classe, tag.classe (ou lista deles). */
const SELETOR_SIMPLES = /^(?:[a-z][a-z0-9]*)?(?:\.[a-z_-][\w-]*)*$/i;

/**
 * Lê os blocos <style> do documento de origem e devolve
 * `[[elemento, 'decl; decl'], ...]` na ordem das regras. @-regras e
 * seletores complexos vão para o relatório e são ignorados.
 */
function regrasDosEstilos(doc, relatorio) {
  const saida = [];
  // getElementsByTagName (e não querySelectorAll): sem <style>, nenhum motor
  // de seletores é criado para o documento do DOMParser (v3.6, desempenho
  // da tabela com muitas células em HTML).
  const blocos = typeof doc.getElementsByTagName === 'function' ? doc.getElementsByTagName('style') : doc.querySelectorAll('style');
  if (!blocos.length) return saida;
  for (const bloco of Array.from(blocos)) {
    const css = String(bloco.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '');
    let i = 0;
    while (i < css.length) {
      const abre = css.indexOf('{', i);
      if (abre < 0) break;
      const seletor = css.slice(i, abre).trim();
      // Acha o fechamento correspondente (blocos aninhados de @media).
      let nivel = 1;
      let j = abre + 1;
      while (j < css.length && nivel > 0) {
        if (css[j] === '{') nivel += 1;
        else if (css[j] === '}') nivel -= 1;
        j += 1;
      }
      const corpo = css.slice(abre + 1, j - 1);
      i = j;
      const semAt = seletor.replace(/^(\s*@[^;{]*;)+/, '').trim(); // "@charset x;" antes
      if (!semAt) continue;
      if (semAt.startsWith('@') || corpo.includes('{')) {
        anotar(relatorio, 'seletoresIgnorados', semAt.slice(0, 60));
        continue;
      }
      for (const s of semAt.split(',').map((x) => x.trim()).filter(Boolean)) {
        if (!SELETOR_SIMPLES.test(s)) {
          anotar(relatorio, 'seletoresIgnorados', s.slice(0, 60));
          continue;
        }
        let alvos = [];
        try {
          alvos = Array.from(doc.body.querySelectorAll(s));
        } catch (_) {
          anotar(relatorio, 'seletoresIgnorados', s.slice(0, 60));
          continue;
        }
        for (const el of alvos) saida.push([el, corpo]);
      }
    }
  }
  return saida;
}

/** Relatório vazio (o diagnóstico do cartão preenche um por campo). */
export function novoRelatorio() {
  return { tags: [], tagsDescartadas: [], atributosDescartados: [], cssDescartado: [], seletoresIgnorados: [], motivo: '' };
}

/**
 * Insere `html` sanitizado em `pai`. Devolve true se inseriu algo visível;
 * false (sem alterar `pai`) caso contrário. Nunca lança.
 * @param {{imagensExternas?:boolean, linkRelativo?:boolean, relatorio?:object}} [opcoesCruas]
 */
export function inserirHtmlSeguro(pai, html, opcoesCruas) {
  let relatorio = null;
  try {
    const bruto = opcoesCruas && typeof opcoesCruas === 'object' ? opcoesCruas : {};
    if (bruto.relatorio && typeof bruto.relatorio === 'object') {
      relatorio = Object.assign(bruto.relatorio, novoRelatorio(), { motivo: '' });
    }
    const opcoes = { imagensExternas: bruto.imagensExternas === true, linkRelativo: bruto.linkRelativo === true, relatorio };
    const sair = (motivo) => {
      if (relatorio) relatorio.motivo = motivo;
      return false;
    };
    if (!pai) return sair('false: sem elemento de destino');
    if (typeof html !== 'string' || !html.trim()) return sair('false: HTML vazio');
    if (typeof DOMParser === 'undefined') return sair('false: sem DOMParser');
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    if (!doc || !doc.body) return sair('false: HTML não pôde ser lido');

    // <style>: regras simples viram estilo inline (o inline original vence).
    const doStyle = new Map();
    for (const [el, corpo] of regrasDosEstilos(doc, relatorio)) {
      doStyle.set(el, (doStyle.has(el) ? `${doStyle.get(el)}; ` : '') + corpo);
    }

    const destinoDoc = pai.ownerDocument || document;
    const frag = destinoDoc.createDocumentFragment();
    const copiar = (origem, destino) => {
      for (const no of Array.from(origem.childNodes)) {
        if (no.nodeType === 3) {
          destino.appendChild(destinoDoc.createTextNode(no.nodeValue));
          continue;
        }
        if (no.nodeType !== 1) continue; // comentários etc.
        const nome = String(no.tagName || '').toLowerCase();
        anotar(relatorio, 'tags', nome);
        if (TAGS_PROIBIDAS.has(nome)) {
          anotar(relatorio, 'tagsDescartadas', nome);
          continue;
        }
        if (!TAGS_PERMITIDAS.has(nome)) {
          anotar(relatorio, 'tagsDescartadas', nome);
          copiar(no, destino); // tag não permitida: fica só o conteúdo
          continue;
        }
        const novo = destinoDoc.createElement(nome);
        const extras = ATRIBUTOS_POR_TAG[nome];
        const atributos = Array.from(no.attributes).map((a) => [a.name.toLowerCase(), a.value]);
        if (doStyle.has(no)) {
          const inline = atributos.find(([a]) => a === 'style');
          const junto = doStyle.get(no) + (inline ? `; ${inline[1]}` : '');
          if (inline) inline[1] = junto;
          else atributos.push(['style', junto]);
        }
        for (const [a, valorCru] of atributos) {
          if (a === 'target' || a === 'rel') continue; // sempre definidos abaixo
          const permitido = !a.startsWith('on') && (ATRIBUTOS_GERAIS.has(a) || (extras && extras.has(a)));
          const valor = permitido ? valorDoAtributo(nome, a, valorCru, opcoes) : null;
          if (valor === null) {
            // style que só tinha CSS perigoso já foi anotado por propriedade.
            if (a !== 'style') anotar(relatorio, 'atributosDescartados', `${nome}[${a.slice(0, 30)}]`);
            continue;
          }
          novo.setAttribute(a, valor);
          if (a === 'href' && !urlSegura(valor)) novo.setAttribute('data-mv-looker', '1');
        }
        if (nome === 'a') {
          novo.setAttribute('target', '_blank');
          novo.setAttribute('rel', 'noopener noreferrer');
        }
        if (nome === 'img') {
          novo.setAttribute('referrerpolicy', 'no-referrer');
          novo.setAttribute('loading', 'lazy');
        }
        destino.appendChild(novo);
        copiar(no, novo);
      }
    };
    copiar(doc.body, frag);
    const temTexto = String(frag.textContent || '').trim() !== '';
    const temImagem = Array.from(frag.querySelectorAll('img')).some((img) => img.hasAttribute('src'));
    if (!temTexto && !temImagem) return sair('false: sem conteúdo visível depois da limpeza');
    pai.appendChild(frag);
    if (relatorio) relatorio.motivo = 'inseriu';
    return true;
  } catch (e) {
    if (relatorio) relatorio.motivo = `false: erro (${String((e && e.message) || e).slice(0, 80)})`;
    return false;
  }
}
