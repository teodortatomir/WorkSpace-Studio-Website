import path from 'node:path';
import { createHash } from 'node:crypto';
import { parse as parseHtml } from 'parse5';
import { parse as parseJs } from '@babel/parser';

const posix = path.posix;
const omittedTags = new Set(['nav', 'footer', 'script', 'style', 'svg', 'noscript', 'dialog']);
const publicHref = file => file.replace(/(^|\/)index\.html$/u, '$1');
const clean = value => value.replace(/\s+/gu, ' ').trim();

function attribute(node, name) {
  return node?.attrs?.find(attr => attr.name === name)?.value;
}

function readText(node) {
  if (node.nodeName === '#text') return node.value;
  if (omittedTags.has(node.tagName) || attribute(node, 'aria-hidden') === 'true' ||
      /\b(?:menu-overlay|article-progress|ergo-lightbox)\b/u.test(attribute(node, 'class') ?? '')) return '';
  return (node.childNodes ?? []).map(readText).join(' ');
}

function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* walk(child);
}

const categories = {
  en: { all: 'All', project: 'Projects', service: 'Services', publication: 'Publications', brand: 'Brands', page: 'Pages', document: 'Documents' },
  ro: { all: 'Toate', project: 'Proiecte', service: 'Servicii', publication: 'Publicații', brand: 'Branduri', page: 'Pagini', document: 'Documente' },
};
const panelCopy = {
  en: { label: 'Search', placeholder: 'What are you looking for?', close: 'Close search', showMore: 'Show more results', popular: 'Explore by topic' },
  ro: { label: 'Căutare', placeholder: 'Ce cauți?', close: 'Închide căutarea', showMore: 'Afișează mai multe rezultate', popular: 'Explorează pe subiecte' },
};

function categoryFor(file) {
  if (/^(?:projects|proiecte)\//u.test(file)) return 'project';
  if (/^insights\/(?:articles|press)\//u.test(file)) return 'publication';
  if (/^(?:services\/|our-services\/|office-furniture-0\/|mobilier-de-birou-0\/)/u.test(file)) return 'service';
  return 'page';
}

const shortcuts = [
  { path: /^(?:projects-gallery|galerie-proiecte)\//u, en: 'Projects', ro: 'Proiecte', featured: true, terms: 'portfolio portofoliu projects proiecte galerie' },
  { path: /^services\//u, en: 'What we do', ro: 'Ce facem', featured: true, terms: 'services servicii amenajări birouri proiectare consultanță' },
  { path: /^(?:who-we-are|cine-suntem)\//u, en: 'Who we are', ro: 'Cine suntem', featured: true, terms: 'about studio team echipă companie' },
  { path: /^insights\/newsroom\.html$/u, en: 'News & Insights', ro: 'Știri și articole', featured: true, terms: 'news press știri articole publicații media insights' },
  { path: /^contact\//u, en: 'Contact', ro: 'Contact', featured: true, terms: 'contact email phone address showroom program telefon adresa consultant oferta quote' },
  { path: /^our-services\/design-services\.html$/u, en: 'Design services', ro: 'Servicii de proiectare', terms: 'design build architecture proiectare arhitectură amenajări interioare spațiu birou concept cost buget' },
  { path: /^our-services\/turn-key\.html$/u, en: 'Turn Key', ro: 'Amenajări la cheie', terms: 'turn key turnkey fitout integrated delivery amenajări la cheie execuție coordonare construcție' },
  { path: /^(?:office-furniture-0|mobilier-de-birou-0)\//u, en: 'Office furniture', ro: 'Mobilier de birou', terms: 'office furniture chairs desks seating workstation mobilier scaune mese birouri' },
  { path: /^(?:ergonomics-performance-specialists|specialisti-ergonomie)\//u, en: 'Ergonomics', ro: 'Ergonomie', terms: 'ergonomics ergonomic ergonomie scaun chair postura posture' },
  { path: /^our-services\/general-contracting\.html$/u, en: 'General contracting', ro: 'Antrepriză generală', terms: 'contractor construction șantier instalații construcții management execuție' },
  { path: /^our-services\/architectural-solutions\.html$/u, en: 'Architectural solutions', ro: 'Soluții arhitecturale', terms: 'partitions ceilings flooring acustică pereți vitrați partiții mochetă pardoseli finisaje' },
  { path: /^our-services\/workplace-strategy\.html$/u, en: 'Workplace strategy', ro: 'Strategie de birou', terms: 'workplace consultancy space planning consultanță planificare utilizare spațiu hibrid' },
  { path: /^partners\/partners\.html$/u, en: 'Brands & partners', ro: 'Branduri și parteneri', terms: 'vendors suppliers brands branduri mărci furnizori producători' },
  { path: /^(?:sustainability|sustenabilitate)\//u, en: 'Sustainability', ro: 'Sustenabilitate', terms: 'sustainable sustainability sustenabilitate reciclare materiale durabile amprentă carbon circularitate' },
  { path: /^insights\/insights\.html$/u, en: 'Publications', ro: 'Publicații', terms: 'publicații articole articles publications insights blog' },
  { path: /^certifications\//u, en: 'Certifications', ro: 'Certificări', terms: 'ISO EcoVadis certificare audit mediu sănătate calitate securitate quality certification' },
];

const partnerTopics = {
  furniture: 'chairs seating desks workstations tables scaune birouri reglabile mese mobilier posturi lucru',
  acoustics: 'phone booths meeting pods soundproofing acoustic panels cabine acustice panouri fonoabsorbante izolare fonică',
  'architectural-products': 'walls partitions glass dividers doors ceilings pereți partiții vitrate uși tavane plafoane',
  'flooring-surfaces': 'carpet rugs vinyl flooring finishes mochetă covoare pardoseli suprafețe finisaje',
  lighting: 'office lights lamps desk lighting iluminat corpuri iluminat lămpi birou',
  'accessories-technology': 'monitor arms charging cable management brațe monitor încărcare cabluri accesorii semnalistică',
  outdoor: 'outdoor furniture terrace garden seating terasă grădină mobilier exterior',
};

const sectionTopics = {
  'budget-centricity': { en: 'Budget planning', ro: 'Planificarea bugetului', kind: 'service', terms: 'budget cost estimate deviz ofertă estimare costuri control buget amenajare' },
  'contact-form-title': { en: 'Request a consultation', ro: 'Cere o consultanță', kind: 'page', terms: 'request consultation contact form quote cere consultanță formular contact ofertă programare întâlnire' },
};

function readArticleData(entries, locale) {
  const result = new Map();
  function collectSections(node) {
    if (node?.type === 'ArrayExpression') return node.elements.flatMap(collectSections);
    if (node?.type !== 'ObjectExpression') return [];
    return node.properties.flatMap(field => {
      if (field.type !== 'ObjectProperty') return [];
      const key = field.key.name ?? field.key.value;
      if (field.value.type === 'StringLiteral' && ['heading', 'text', 'caption', 'label'].includes(key)) {
        return [field.value.value];
      }
      return collectSections(field.value);
    });
  }

  function visit(node) {
    if (node?.type === 'ObjectProperty' && node.value.type === 'ObjectExpression') {
      const fields = new Map(node.value.properties
        .filter(field => field.type === 'ObjectProperty' && field.value.type === 'StringLiteral')
        .map(field => [field.key.name ?? field.key.value, field.value.value]));
      if (fields.has('title') && (fields.has('intro') || fields.has('meta'))) {
        const body = node.value.properties.find(field => field.key?.name === 'body')?.value;
        const bodyHtml = body?.type === 'TemplateLiteral' && !body.expressions.length ? body.quasis[0].value.cooked : '';
        result.set(node.key.name ?? node.key.value, {
          title: fields.get('title'),
          description: fields.get('intro') ?? fields.get('lead'),
          keywords: [fields.get('theme'), fields.get('category'), fields.get('heroAlt'), fields.get('meta')].filter(Boolean).join(' '),
          body: bodyHtml ? readText(parseHtml(bodyHtml)) : collectSections(node.value).join(' '),
        });
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (key === 'loc' || key === 'extra') continue;
      if (Array.isArray(child)) child.filter(item => item?.type).forEach(visit);
      else if (child?.type) visit(child);
    }
  }
  for (const [file, entry] of entries) {
    if (file === locale + '/insights/article-data.js' ||
        (locale === 'en' && file === 'en/insights/insights.js')) {
      visit(parseJs(entry.text));
    }
  }
  return result;
}

function summarize(value, limit = 235) {
  if (value.length <= limit) return value;
  return value.slice(0, limit).replace(/\s+\S*$/u, '') + '…';
}

function indexPages(entries, documents, locale) {
  const records = [];
  const suggestions = new Map();
  const articles = readArticleData(entries, locale);
  const cards = new Map();
  const publicationsFile = locale + '/insights/insights.html';
  for (const card of documents.get(publicationsFile)?.nodes ?? []) {
    if (card.tagName !== 'a' || !(attribute(card, 'class') ?? '').split(/\s+/u).includes('publication-card')) continue;
    const href = attribute(card, 'href');
    if (!href) continue;
    const target = new URL(href, `https://workspace.invalid/${publicationsFile}`);
    if (target.hostname !== 'workspace.invalid') continue;
    const children = [...walk(card)];
    cards.set(target.pathname.slice(1), {
      title: children.find(node => node.tagName === 'h3'),
      description: children.find(node => node.tagName === 'p'),
      keywords: attribute(card, 'data-search'),
    });
  }
  for (const [file, document] of documents) {
    if (!file.startsWith(locale + '/') || document.redirects) continue;
    const relative = file.slice(locale.length + 1);
    const href = publicHref(relative) || './';
    const main = document.nodes.find(node => node.tagName === 'main') ?? document.body;
    const content = [...walk(main)].filter(node => node.tagName === 'h1' || node.tagName === 'h2' || node.tagName === 'h3');
    const article = articles.get(attribute(document.body, 'data-article') ?? (relative.startsWith('insights/press/') ? posix.basename(relative) : undefined));
    const card = cards.get(file);
    const title = article?.title || clean(readText(card?.title ?? content.find(node => node.tagName === 'h1') ?? { nodeName: '' })) ||
      document.title.replace(/\s*\|\s*Workspace Studio$/iu, '');
    if (!title) continue;
    const description = article?.description || (card?.description && clean(readText(card.description))) || document.description ||
      clean(readText([...walk(main)].find(node => node.tagName === 'p' && clean(readText(node)).length >= 35) ?? { nodeName: '' }));
    const shortcut = shortcuts.find(item => item.path.test(relative));
    if (shortcut?.featured) suggestions.set(shortcut, { title: shortcut[locale], href });
    records.push({
      href,
      kind: categoryFor(relative),
      title,
      description: summarize(description),
      keywords: clean([relative.replace(/[\/_-]/gu, ' '), shortcut?.terms, article?.keywords, card?.keywords, ...content.map(readText)].filter(Boolean).join(' ')).slice(0, 1700),
      body: clean(article?.body || readText(main)).slice(0, 9000),
    });
    for (const [id, topic] of Object.entries(sectionTopics)) {
      if (!document.nodes.some(node => attribute(node, 'id') === id)) continue;
      records.push({ href: href + '#' + id, kind: topic.kind, title: topic[locale], keywords: topic.terms });
    }
    if (relative === 'partners/partners.html') {
      for (const node of document.nodes) {
        const category = attribute(node, 'data-category');
        if (node.tagName === 'button' && category && Object.hasOwn(partnerTopics, category)) {
          records.push({
            href: href + '?category=' + category + '#brandGrid',
            kind: 'brand', title: clean(readText(node)), keywords: partnerTopics[category],
            description: locale === 'ro' ? 'Vezi brandurile din această categorie.' : 'Explore brands in this category.',
          });
        }
        const name = attribute(node, 'data-name');
        if (!name || !attribute(node, 'data-categories')) continue;
        records.push({
          href: href + '?brand=' + encodeURIComponent(name) + '#brandGrid',
          kind: 'brand', title: name, description: summarize(clean(readText(node))),
          keywords: attribute(node, 'data-categories').replaceAll('-', ' '),
        });
      }
    }
  }
  for (const [file, entry] of entries) {
    if (!entry.asset || !/^certifications\/.+\.pdf$/iu.test(file)) continue;
    const title = posix.basename(file, '.pdf');
    records.push({
      href: '../' + file.split('/').map(encodeURIComponent).join('/'), kind: 'document', title,
      description: locale === 'ro' ? 'Certificat Workspace Studio · PDF' : 'Workspace Studio certificate · PDF',
      keywords: 'ISO certifications certificari certificate certificat PDF',
    });
  }
  return { records, suggestions: shortcuts.filter(item => suggestions.has(item)).map(item => suggestions.get(item)) };
}

function addPanel(source, document, file, locale, revision) {
  const directory = posix.dirname(file);
  const css = posix.relative(directory, 'site-search.css');
  const js = posix.relative(directory, 'site-search.js');
  const index = posix.relative(directory, locale + '/search-index.json') + '?v=' + revision;
  const copy = panelCopy[locale];
  const options = Object.entries(categories[locale]).map(([value, name]) =>
    `<button type="button" class="site-search-kind" data-kind="${value}" aria-pressed="${value === 'all'}">${name}</button>`).join('');
  const panel = `
<dialog class="site-search-panel" id="siteSearchPanel" aria-label="${copy.label}" data-index="${index}" data-lang="${locale}">
  <button class="site-search-close" type="button" aria-label="${copy.close}"><span aria-hidden="true">×</span></button>
  <div class="site-search-shell">
    <div class="site-search-field">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4" stroke-linecap="round"/></svg>
      <input id="siteSearchQuery" type="search" aria-label="${copy.label}" placeholder="${copy.placeholder}" autocomplete="off">
    </div>
    <div class="site-search-kinds" role="group" aria-label="${locale === 'ro' ? 'Tip de rezultat' : 'Result type'}" hidden>${options}</div>
    <p class="site-search-status" role="status" aria-atomic="true"></p>
    <nav class="site-search-suggestions" aria-label="${copy.popular}" hidden>
      <h2>${copy.popular}</h2><ul></ul>
    </nav>
    <ol class="site-search-results"></ol>
    <button class="site-search-more" type="button" hidden>${copy.showMore}</button>
  </div>
</dialog>`;
  const headEnd = document.head.sourceCodeLocation.endTag.startOffset;
  const bodyEnd = document.body.sourceCodeLocation.endTag.startOffset;
  return source.slice(0, headEnd) + `<link rel="stylesheet" href="${css}?v=20261207-search-prefix">\n<script src="${js}?v=20261207-search-index-refresh" defer></script>\n`
    + source.slice(headEnd, bodyEnd) + panel + source.slice(bodyEnd);
}

export function buildSiteSearch(entries) {
  const documents = new Map();
  for (const [file, entry] of entries) {
    if (!file.endsWith('.html') || !entry.text) continue;
    // Keep parse5 offsets aligned with the original file, including its BOM.
    const tree = parseHtml(entry.text.replace(/^\uFEFF/u, ' '), { sourceCodeLocationInfo: true });
    const nodes = [...walk(tree)];
    const head = nodes.find(node => node.tagName === 'head');
    const body = nodes.find(node => node.tagName === 'body');
    if (!head?.sourceCodeLocation?.endTag || !body?.sourceCodeLocation?.endTag) continue;
    documents.set(file, {
      nodes, head, body,
      title: clean(readText(nodes.find(node => node.tagName === 'title') ?? { nodeName: '' })),
      description: attribute(nodes.find(node => attribute(node, 'name') === 'description'), 'content'),
      redirects: nodes.some(node => attribute(node, 'http-equiv')?.toLowerCase() === 'refresh'),
    });
  }

  const indexes = new Map(['en', 'ro'].map(locale => [locale + '/search-index.json', JSON.stringify(indexPages(entries, documents, locale))]));
  const revisions = new Map([...indexes].map(([file, text]) =>
    [file, createHash('sha256').update(text).digest('hex').slice(0, 12)]));
  for (const [file, document] of documents) {
    if (document.redirects || !document.nodes.some(node =>
      attribute(node, 'id') === 'heroSearchToggle' ||
      (attribute(node, 'class') ?? '').split(/\s+/u).includes('nav-search-button'))) continue;
    const locale = file.startsWith('ro/') ? 'ro' : 'en';
    const entry = entries.get(file);
    entry.text = addPanel(entry.text, document, file, locale, revisions.get(locale + '/search-index.json'));
  }
  return indexes;
}
