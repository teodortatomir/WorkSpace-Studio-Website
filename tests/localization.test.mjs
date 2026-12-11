import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeEntries } from '../scripts/lib/localization.mjs';

test('locale pages preserve counterpart links, shared assets and JavaScript identifiers', () => {
  const entries = new Map([
    ['index.html', { source: 'pages/index.html', text: '\uFEFF<!doctype html><html lang="en"><head><title>Home</title></head><body><div class="hero-nav-actions"><button>Search</button><button class="hero-menu-button">Menu</button></div><a href="contact/contact.html">Contact</a></body></html>' }],
    ['contact/contact.html', { source: 'pages/contact/contact.html', text: '<!doctype html><html lang="en"><head><title>Contact</title></head><body><p>Write to us</p><a href="../documents/Signed%20copy.pdf">Certificate</a><script src="form.js"></script></body></html>' }],
    ['contact/form.js', { source: 'scripts/contact/form.js', text: 'const data = { type: "Write to us", heading: "Write to us" };' }],
    ['documents/Signed copy.pdf', { asset: 'file.pdf' }],
    ['insights/article-data.js', { source: 'content/entries/insights/article-data.js', text: 'const data = { heroImage: "../../publications/chair.jpg" };' }],
    ['publications/chair.jpg', { asset: 'chair.jpg' }],
  ]);
  const output = localizeEntries(entries, {
    origin: 'https://www.workspaces.ro',
    defaultLocale: 'ro',
    translations: { Home: 'Acasă', 'Write to us': 'Scrie-ne', Menu: 'Meniu' },
  });
  assert.match(output.get('ro/index.html'), /<html lang="ro">.*<title>Acasă<\/title>/s);
  assert.ok(output.get('index.html').includes('url=ro/'));
  assert.match(output.get('ro/index.html'), /Search<\/button><span class="site-language".*hero-menu-button">Meniu/s);
  assert.ok(output.get('ro/index.html').includes('href="contact/"'));
  assert.match(output.get('ro/contact/index.html'), /href="\.\.\/\.\.\/documents\/Signed%20copy\.pdf"/);
  assert.ok(output.get('ro/contact/index.html').includes('hreflang="en" href="https://www.workspaces.ro/en/contact/"'));
  assert.match(output.get('ro/contact/form.js'), /type: "Write to us", heading: "Scrie-ne"/);
  assert.match(output.get('en/contact/index.html'), /<p>Write to us<\/p>/);
  assert.ok(output.get('en/insights/article-data.js').includes('"../../../publications/chair.jpg"'));
  assert.match(output.get('sitemap.xml'), /https:\/\/www\.workspaces\.ro\/ro\/contact\//);
});

test('overlay menus link to the same page in both languages', () => {
  for (const footer of ['', '<div class="menu-footer"><div class="menu-socials"></div></div>']) {
    const entries = new Map([
      ['contact/contact.html', {
        source: 'pages/contact/contact.html',
        text: `<!doctype html><html lang="en"><head><title>Contact</title></head><body>
          <div class="menu-right-content">${footer}</div></body></html>`,
      }],
    ]);
    const output = localizeEntries(entries, { origin: 'https://www.workspaces.ro' });
    for (const [locale, other] of [['ro', 'en'], ['en', 'ro']]) {
      const page = output.get(`${locale}/contact/index.html`);
      const menu = page.match(/<div class="menu-footer">.*?<\/span><\/div>/s)?.[0];
      assert.ok(menu?.includes(`href="../../${other}/contact/" hreflang="${other}"`));
      assert.match(menu, new RegExp(`hreflang="${locale}"[^>]+aria-current="page"`));
      assert.equal(page.match(/class="menu-footer"/g).length, 1);
    }
  }
});
