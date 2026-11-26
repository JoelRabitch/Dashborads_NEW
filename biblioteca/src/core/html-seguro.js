/**
 * html-seguro.js — insere o HTML do LookML (parâmetro `html:`) de forma
 * sanitizada, MANTENDO `style`, `title` e `class`.
 *
 * Diferente de `inserirHtmlFiltrado` (tooltip.js), que descarta todos os
 * atributos. Aqui o HTML é reconstruído nó a nó a partir de um DOMParser
 * (nunca innerHTML no documento real):
 *  - tags permitidas: span, div, b, strong, i, em, u, small, br, p, sup,
 *    sub, img, a;
 *  - tags perigosas (script, iframe, object, embed, style, link, form,
 *    input) somem com todo o conteúdo;
 *  - outras tags somem, mas o texto de dentro fica;
 *  - atributos: style, title, class; em img, src e alt; em a, href;
 *    href/src só http(s) absoluto; links sempre com target="_blank" e
 *    rel="noopener noreferrer"; imagens com referrerpolicy="no-referrer";
 *  - on*, `javascript:` e declarações CSS perigosas nunca passam.
 *
 * `inserirHtmlSeguro` NUNCA lança: devolve false (sem tocar em `pai`) se
 * não houver DOMParser, se algo falhar ou se o resultado ficar vazio. Quem
 * chama usa o texto puro nesse caso.
 */

const TAGS_PERMITIDAS = new Set(['span', 'div', 'b', 'strong', 'i', 'em', 'u', 'small', 'br', 'p', 'sup', 'sub', 'img', 'a']);
const TAGS_PROIBIDAS = new Set(['script', 'iframe', 'object', 'embed', 'style', 'link', 'form', 'input']);
const ATRIBUTOS_GERAIS = new Set(['style', 'title', 'class']);
const ATRIBUTOS_POR_TAG = { img: new Set(['src', 'alt']), a: new Set(['href']) };
const CSS_PERIGOSO =
  /url\s*\(|expression\s*\(|javascript\s*:|\\|behavior\s*:|-moz-binding|image-set\s*\(|-webkit-image-set\s*\(|\bsrc\s*\(|position\s*:\s*(fixed|absolute)|z-index/i;

/** Só http(s) absoluto; qualquer outro esquema (javascript:, data:…) cai. */
function urlSegura(valor) {
  const v = String(valor || '').trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : null;
}

/** Remove declarações perigosas de um `style`. */
export function estiloSeguro(estilo) {
  return String(estilo || '')
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d && !CSS_PERIGOSO.test(d))
    .join('; ');
}

/**
 * Insere `html` sanitizado em `pai`. Devolve true se inseriu algo visível;
 * false (sem alterar `pai`) caso contrário. Nunca lança.
 */
export function inserirHtmlSeguro(pai, html) {
  try {
    if (!pai || typeof html !== 'string' || !html.trim()) return false;
    if (typeof DOMParser === 'undefined') return false;
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    if (!doc || !doc.body) return false;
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
        if (TAGS_PROIBIDAS.has(nome)) continue;
        if (!TAGS_PERMITIDAS.has(nome)) {
          copiar(no, destino); // tag não permitida: fica só o conteúdo
          continue;
        }
        const novo = destinoDoc.createElement(nome);
        const extras = ATRIBUTOS_POR_TAG[nome];
        for (const attr of Array.from(no.attributes)) {
          const a = attr.name.toLowerCase();
          if (a.startsWith('on')) continue;
          if (!ATRIBUTOS_GERAIS.has(a) && !(extras && extras.has(a))) continue;
          let valor = attr.value;
          if (a === 'style') {
            valor = estiloSeguro(valor);
            if (!valor) continue;
          } else if (a === 'href' || a === 'src') {
            valor = urlSegura(valor);
            if (!valor) continue;
          } else if (/javascript\s*:/i.test(valor)) continue;
          novo.setAttribute(a, valor);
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
    if (!temTexto && !temImagem) return false;
    pai.appendChild(frag);
    return true;
  } catch (e) {
    return false;
  }
}
