import path from 'node:path';
import { parse as parseHtml, parseFragment } from 'parse5';
import { parse as parseJs } from '@babel/parser';

const posix = path.posix;
const textAttributes = new Set(['alt', 'title', 'placeholder', 'aria-label', 'aria-description', 'data-title',
  'data-description', 'data-caption', 'data-label', 'data-summary', 'data-subtitle', 'data-kicker']);
const linkAttributes = new Set(['href', 'src', 'poster', 'action', 'data-src', 'data-defer-src',
  'data-image', 'data-project-link', 'data-link', 'data-href', 'data-mobile-src']);
const textProperties = new Set(['label', 'title', 'heading', 'subtitle', 'intro', 'text', 'description', 'desc', 'descHtml', 'lead', 'category',
  'summary', 'copy', 'placeholder', 'caption', 'alt', 'heroAlt', 'readingTime', 'theme', 'kicker',
  'eyebrow', 'quote', 'question', 'answer', 'message', 'tag', 'cat', 'detail', 'role', 'body',
  'keyPoints', 'highlights', 'items', 'paragraphs', 'bullets']);
const codeProperties = new Set(['id', 'slug', 'type', 'key', 'className', 'class', 'name', 'tagName',
  'align', 'src', 'href', 'target', 'property', 'rel', 'loading', 'value', 'selector', 'event']);
const ignoredTags = new Set(['style', 'svg', 'code']);
const routeOverrides = {
  'about/about.html': ['who-we-are/index.html', 'cine-suntem/index.html'],
  'contact/contact.html': ['contact/index.html', 'contact/index.html'],
  'ergonomics-specialists/index.html': ['ergonomics-performance-specialists/index.html', 'specialisti-ergonomie/index.html'],
  'our-services/furniture.html': ['office-furniture-0/index.html', 'mobilier-de-birou-0/index.html'],
  'projects/OMVPetrom/omv-petrom.html': ['projects/omv-petrom/index.html', 'proiecte/omv-petrom/index.html'],
  'projects/OMVPetrom/viva-cafe.html': ['projects/omv-petrom/viva-cafe/index.html', 'proiecte/omv-petrom/viva-cafe/index.html'],
  'projects/OMVPetrom/meeting-rooms.html': ['projects/omv-petrom/meeting-rooms/index.html', 'proiecte/omv-petrom/sali-meeting-tematice/index.html'],
  'projects/OMVPetrom/restaurant.html': ['projects/omv-petrom/restaurant/index.html', 'proiecte/omv-petrom/restaurant/index.html'],
  'projects/OMVPetrom/open-space.html': ['projects/omv-petrom/open-space/index.html', 'proiecte/omv-petrom/open-space/index.html'],
  'projects/OMVPetrom/cinema-library.html': ['projects/omv-petrom/cinema-library/index.html', 'proiecte/omv-petrom/cinema-library/index.html'],
  'projects/OMVPetrom/black-sea.html': ['projects/omv-petrom/black-sea/index.html', 'proiecte/omv-petrom/black-sea/index.html'],
  'projects/TeraPlast/teraplast.html': ['projects/teraplast-romania/index.html', 'proiecte/teraplast-romania/index.html'],
  'projects-scene/proiecte.html': ['projects-gallery/index.html', 'galerie-proiecte/index.html'],
  'sustainability/index.html': ['sustainability/index.html', 'sustenabilitate/index.html'],
};
// Script URLs resolve relative to the document that runs the script.
const scriptDocuments = {
  'about/about.js': 'about/about.html',
  'ergonomics-specialists/ergonomics-specialists.js': 'ergonomics-specialists/index.html',
  'insights/article-data.js': 'insights/articles/generation-by-knoll.html',
  'our-services/furniture.js': 'our-services/furniture.html',
  'projects-scene/ProjectsScene.jsx': 'projects-scene/proiecte.html',
  'projects-scene/projects-fallback.js': 'projects-scene/proiecte.html',
  'sustainability/sustainability.js': 'sustainability/index.html',
};

function route(locale, file) {
  return `${locale}/${routeOverrides[file]?.[locale === 'ro' ? 1 : 0] ?? file}`;
}

function relativeLink(from, to) {
  const clean = to.endsWith('/index.html') ? to.slice(0, -'index.html'.length) : to;
  const relative = posix.relative(posix.dirname(from), clean);
  return clean.endsWith('/') ? (relative ? relative + '/' : './') : relative;
}

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function applyEdits(source, edits) {
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) {
    source = source.slice(0, start) + value + source.slice(end);
  }
  return source;
}

function translate(value, lookup) {
  const key = value.trim().replace(/\s+/gu, ' ');
  if (!/\p{L}/u.test(key)) return value;
  const result = lookup(key);
  return result === undefined ? value : value.replace(/\S[\s\S]*\S|\S/u, () => result);
}

function rewriteUrl(value, source, output, locale, files, localizedFiles) {
  if (!value || /^(?:[\w+.-]+:|\/\/|#|\?|\$|\s)|[<>{}]/u.test(value)) return value;
  const [, url, tail] = value.match(/^([^?#]+)([?#].*)?$/u) ?? [];
  if (!url) return value;
  let decoded;
  try { decoded = url.split('/').map(decodeURIComponent).join('/'); }
  catch { return value; }
  const pathname = decoded.startsWith('/') ? decoded.slice(1) : posix.join(posix.dirname(source), decoded);
  const target = pathname === '.' ? 'index.html' : pathname;
  const file = [target, posix.join(target, 'index.html')].find(candidate => files.has(candidate));
  if (!file) return value;
  const localized = localizedFiles.has(file);
  const destination = localized ? route(locale, file) : file;
  const link = localized ? relativeLink(output, destination) : posix.relative(posix.dirname(output), destination);
  return link.split('/').map(encodeURIComponent).join('/') + (tail ?? '');
}

// Inline HTML and JavaScript are edited in place by source range so script
// order, whitespace-related layout, and JavaScript identifiers stay intact.
function editHtml(source, context, fragment = false) {
  if (source.startsWith('\uFEFF')) return '\uFEFF' + editHtml(source.slice(1), context, fragment);
  const edits = [];
  let bodyOffset;
  let hasSwitcher = false;
  let redirects = false;
  const roots = (fragment ? parseFragment : parseHtml)(source, { sourceCodeLocationInfo: true });
  function visit(node, parent, preserveText = false) {
    const location = node.sourceCodeLocation;
    const classes = node.attrs?.find(attr => attr.name === 'class')?.value.split(/\s+/u) ?? [];
    preserveText ||= context.originalRomanianPress && classes.some(name => ['press-content', 'press-hero-copy'].includes(name));
    if (node.nodeName === '#text' && location) {
      let value = node.value;
      if (parent?.tagName === 'script') {
        if (!parent.attrs.some(attr => attr.name === 'src' || attr.value === 'application/ld+json')) {
          value = editJs(value, context);
          if (value !== node.value) edits.push([location.startOffset, location.endOffset, value]);
        }
      } else if (!preserveText) {
        value = parent?.tagName === 'title' ? value.split(' | ').map(part => translated(part, context)).join(' | ') : translated(value, context);
        if (value !== node.value) edits.push([location.startOffset, location.endOffset, escapeHtml(value)]);
      }
    }
    if (ignoredTags.has(node.tagName)) return;
    if (location?.attrs) {
      for (const attr of node.attrs) {
        const { name, value } = attr;
        const range = location.attrs[name];
        if (!range) continue;
        let replacement = value;
        if (linkAttributes.has(name)) replacement = context.url(value);
        if (name === 'srcset' || name === 'data-srcset') {
          replacement = value.split(',').map(part => part.trim().replace(/^\S+/u, context.url)).join(', ');
        }
        if (name.startsWith('on') && value.includes('location.href')) replacement = editJs(value, context);
        if (node.tagName === 'meta' && name === 'content' && node.attrs.some(attr =>
          attr.name === 'http-equiv' && attr.value.toLowerCase() === 'refresh')) {
          redirects = true;
          replacement = value.replace(/(url=)(.*)$/iu, (_, prefix, link) => prefix + context.url(link));
        }
        if (name === 'lang' && node.tagName === 'html' && context.locale) replacement = context.locale;
        if (textAttributes.has(name) || (name === 'content' && node.attrs.some(meta =>
          ['description', 'og:title', 'og:description', 'twitter:title', 'twitter:description'].includes(meta.value)))) {
          replacement = translated(value, context);
        }
        if (replacement !== value) {
          edits.push([range.startOffset, range.endOffset, `${name}="${escapeHtml(replacement)}"`]);
        }
      }
    }
    if (!fragment && location) {
      if (node.tagName === 'html' && context.locale && !node.attrs.some(attr => attr.name === 'lang')) {
        const insert = location.startTag.endOffset - 1;
        edits.push([insert, insert, ` lang="${context.locale}"`]);
      }
      if (node.tagName === 'head' && location.endTag) {
        const canonical = node.childNodes.some(child =>
          (child.tagName === 'link' && child.attrs.some(attr => attr.name === 'rel' && attr.value === 'canonical')) ||
          (child.tagName === 'meta' && child.attrs.some(attr => attr.name === 'http-equiv' && attr.value.toLowerCase() === 'refresh')));
        const insert = location.endTag.startOffset;
        edits.push([insert, insert, context.head(canonical)]);
      }
      if (node.tagName === 'body') bodyOffset = location.startTag?.endOffset;
      if (classes.includes('menu-footer') && location.endTag) {
        const insert = location.endTag.startOffset;
        edits.push([insert, insert, context.switcher]);
      }
      if (classes.includes('menu-right-content') && location.endTag &&
          !node.childNodes.some(child => child.attrs?.some(attr =>
            attr.name === 'class' && attr.value.split(/\s+/u).includes('menu-footer')))) {
        const insert = location.endTag.startOffset;
        edits.push([insert, insert, `<div class="menu-footer">${context.switcher}</div>`]);
      }
      if (classes.some(value => ['nav-right', 'hero-nav-actions'].includes(value))) {
        const menu = node.childNodes.find(child => child.attrs?.some(attr =>
          attr.name === 'class' && attr.value.split(/\s+/u).some(value =>
            ['menu-toggle', 'hero-menu-button', 'press-section-label'].includes(value))));
        const insert = menu?.sourceCodeLocation?.startOffset ?? location.endTag?.startOffset;
        if (insert !== undefined) {
          edits.push([insert, insert, context.switcher]);
          hasSwitcher = true;
        }
      }
    }
    for (const child of node.childNodes ?? []) visit(child, node, preserveText);
    if (node.content) visit(node.content, node, preserveText);
  }
  visit(roots);
  if (!fragment && !redirects && !hasSwitcher && bodyOffset !== undefined) {
    edits.push([bodyOffset, bodyOffset, `<div class="standalone-language">${context.switcher}</div>`]);
  }
  return applyEdits(source, edits);
}

function translated(value, context) {
  return translate(value, context.lookup);
}

function editJs(source, context) {
  let ast;
  try {
    ast = parseJs(source, { sourceType: 'unambiguous', plugins: ['jsx'], allowReturnOutsideFunction: true });
  } catch {
    return source;
  }
  const edits = [];
  function replace(node, value, replacement, encode = JSON.stringify) {
    if (value !== replacement) edits.push([node.start, node.end, encode(replacement)]);
  }
  function visit(node, parent, field, prose = false) {
    if (!node?.type) return;
    const key = parent?.type === 'ObjectProperty' ? (parent.key.name ?? parent.key.value) : undefined;
    if (key && textProperties.has(key) && field === 'value') prose = true;
    if (key && codeProperties.has(key)) prose = false;
    if (parent?.type === 'AssignmentExpression' && field === 'right' &&
      (['textContent', 'innerText', 'placeholder', 'title'].includes(parent.left.property?.name) ||
        /Message$/u.test(parent.left.name ?? ''))) prose = true;
    if (parent?.type === 'VariableDeclarator' && field === 'init' &&
      /(?:Message|Heading|Description|Label)$/u.test(parent.id.name ?? '')) prose = true;
    if (node.type === 'JSXText') {
      replace(node, node.value, translated(node.value, context), escapeHtml);
      return;
    }
    if (node.type === 'StringLiteral') {
      if (field === 'key' || parent?.type === 'ImportDeclaration') return;
      const attr = parent?.type === 'JSXAttribute' ? parent.name.name : undefined;
      const value = node.value;
      let replacement = context.url(value);
      const marked = node.leadingComments?.some(comment => comment.value.trim() === 'i18n');
      if (replacement === value && (prose || marked || textAttributes.has(attr))) {
        replacement = /<\/?[a-z][\w-]*[\s>]/iu.test(value) ? editHtml(value, context, true) : translated(value, context);
      }
      replace(node, value, replacement);
      return;
    }
    if (node.type === 'TemplateLiteral') {
      if (node.quasis.some(part => /<\/?[a-z][\w-]*[\s>]/iu.test(part.value.raw))) {
        const separator = index => `\uE000${index}\uE001`;
        const fragment = node.quasis.map((part, index) => part.value.raw + (index < node.expressions.length ? separator(index) : '')).join('');
        const replacement = editHtml(fragment, { ...context, lookup: key => key.includes('\uE000') ? undefined : context.lookup(key) }, true);
        const pieces = replacement.split(/\uE000\d+\uE001/u);
        if (pieces.length === node.quasis.length) node.quasis.forEach((part, index) => {
          replace(part, part.value.raw, pieces[index], value => value.replace(/(?<!\\)`/gu, '\\`').replace(/(?<!\\)\$\{/gu, '\\${'));
        });
      } else if (node.quasis.length === 1 || /[?#]/u.test(node.quasis[0].value.raw)) {
        const part = node.quasis[0];
        const value = part.value.raw;
        const replacement = context.url(value);
        replace(part, value, replacement !== value ? replacement : prose && node.quasis.length === 1 ? translated(value, context) : value,
          text => text.replace(/(?<!\\)`/gu, '\\`'));
      }
      for (const expression of node.expressions) visit(expression, node, 'expression', prose);
      return;
    }
    for (const [name, value] of Object.entries(node)) {
      if (name === 'loc' || name === 'extra') continue;
      if (Array.isArray(value)) value.forEach(child => visit(child, node, name, prose));
      else visit(value, node, name, prose);
    }
  }
  visit(ast);
  return applyEdits(source, edits);
}

const switcherCss = `<style>
.site-language { display: inline-flex; align-items: center; flex: none; gap: 4px; margin-inline: 8px; white-space: nowrap; color: #fff; font: 600 12px/1.2 Manrope, Arial, sans-serif; letter-spacing: .04em; }
.contact-nav-theme .site-language, .home-main-nav .site-language { color: #1f1a17; }
.menu-footer .site-language { margin-inline: auto 0; color: #1f1a17; }
.site-language a { color: inherit; text-decoration: none; padding-block: 10px; }
.site-language a[aria-current] { font-weight: 800; text-decoration: underline; text-underline-offset: 3px; }
.site-language a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.standalone-language { position: absolute; inset: 12px 12px auto auto; z-index: 1; }
html:lang(ro) { --project-problem-label: "PROBLEMA"; --project-solution-label: "SOLUȚIA"; }
@media (max-width: 480px) { .site-language { margin-inline: 0; gap: 3px; } .nav-right:has(.site-language) { gap: 7px !important; } }
</style>`;

export function localizeEntries(entries, { origin, translations = {}, defaultLocale, collect } = {}) {
  const files = new Set(entries.keys());
  const localizedFiles = new Set([...entries].filter(([file, entry]) =>
    entry.source && /\.(?:html|jsx?)$/u.test(file)).map(([file]) => file));
  const result = new Map();
  const sitemap = [];
  for (const [file, entry] of entries) {
    if (!localizedFiles.has(file)) continue;
    const html = file.endsWith('.html');
    const destinations = collect ? [['ro', route('ro', file)]] : [['en', route('en', file)], ['ro', route('ro', file)]];
    if (html && !collect) destinations.push(['en', file]);
    for (const [locale, output] of destinations) {
      const legacy = output === file;
      const lookup = locale === 'ro' ? key => collect ? (collect.add(key), undefined) :
        Object.hasOwn(translations, key) ? translations[key] : undefined : () => undefined;
      const document = scriptDocuments[file];
      const url = legacy ? value => value : value =>
        rewriteUrl(value, document ?? file, document ? route(locale, document) : output, locale, files, localizedFiles);
      const publicUrl = lang => escapeHtml(origin.replace(/\/$/u, '') + '/' + route(lang, file).replace(/\/index\.html$/u, '/'));
      function head(canonical) {
        if (canonical || !origin) return switcherCss;
        if (!legacy && !/^(?:admin|cms)\//u.test(file)) sitemap.push(`  <url><loc>${publicUrl(locale)}</loc></url>`);
        return `<link rel="canonical" href="${publicUrl(locale)}">\n${['ro', 'en'].map(lang =>
          `<link rel="alternate" hreflang="${lang}" href="${publicUrl(lang)}">`).join('\n')}\n${switcherCss}`;
      }
      const switcher = `<span class="site-language" role="group" aria-label="${locale === 'ro' ? 'Limba site-ului' : 'Site language'}">${['en', 'ro'].map(lang =>
        `<a href="${relativeLink(output, route(lang, file))}" hreflang="${lang}" lang="${lang}" aria-label="${lang === 'ro' ? 'Română' : 'English'}"${lang === locale ? ' aria-current="page"' : ''}>${lang.toUpperCase()}</a>`).join('<span aria-hidden="true">/</span>')}</span>`;
      const originalRomanianPress = locale === 'ro' && file.startsWith('insights/press/') &&
        /<html\s+lang=["']ro["']/iu.test(entry.text);
      const context = { locale, lookup, url, head, switcher, originalRomanianPress };
      const text = html ? editHtml(entry.text, context) : editJs(entry.text, context);
      if (!collect) result.set(output, text);
    }
  }
  if (!collect && origin) result.set('sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.join('\n')}\n</urlset>\n`);
  if (!collect && defaultLocale && files.has('index.html')) {
    if (!['ro', 'en'].includes(defaultLocale)) throw new Error(`Unsupported default locale: ${defaultLocale}`);
    const url = defaultLocale + '/';
    const title = defaultLocale === 'ro' ? 'Continuă către Workspace Studio' : 'Continue to Workspace Studio';
    result.set('index.html', `<!doctype html>
<html lang="${defaultLocale}"><head><meta charset="utf-8"><title>Workspace Studio</title>
<meta http-equiv="refresh" content="0; url=${url}">
<script>location.replace(${JSON.stringify(url)} + location.search + location.hash);</script>
</head><body><a href="${url}">${title}</a></body></html>\n`);
  }
  return result;
}
