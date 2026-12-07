import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSiteSearch } from '../scripts/lib/site-search.mjs';

const page = body => '<!doctype html><html lang="ro"><head><title>Workspace Studio</title></head><body>' + body + '</body></html>';

test('search indexes localized content and publishes correct links from nested pages', () => {
    const article = 'ro/insights/articles/example.html';
    const entries = new Map([
        [article, { text: page('<nav><button class="nav-search-button">Caută</button></nav><main id="articleRoot"></main>').replace('<body>', '<body data-article="example">') }],
        ['ro/insights/article-data.js', { text: 'window.INSIGHTS_ARTICLES = { example: { title: "Distribuția presiunii", intro: "Cum alegi un scaun", sections: [{ blocks: [{ text: "Sprijin lombar" }] }] } };' }],
        ['ro/partners/partners.html', { text: page('<main><h1>Branduri</h1><button data-category="acoustics">Acustică</button><a data-name="Herman Miller" data-categories="furniture">Mobilier ergonomic</a></main>') }],
        ['ro/redirect.html', { text: page('<main><h1>Redirecționare</h1></main>').replace('</head>', '<meta http-equiv="refresh" content="0; url=partners/partners.html"></head>') }],
        ['certifications/Workspace Studio 9001.pdf', { asset: '/cert.pdf' }],
    ]);
    const { records } = JSON.parse(buildSiteSearch(entries).get('ro/search-index.json'));
    const record = records.find(item => item.kind === 'publication');
    assert.equal(record.title, 'Distribuția presiunii');
    assert.equal(record.body, 'Sprijin lombar');
    assert.ok(records.some(item => item.href === 'partners/partners.html?brand=Herman%20Miller#brandGrid'));
    assert.ok(records.some(item => item.href === 'partners/partners.html?category=acoustics#brandGrid' && item.keywords.includes('cabine acustice')));
    assert.ok(records.some(item => item.href === '../certifications/Workspace%20Studio%209001.pdf'));
    assert.ok(!records.some(item => item.href === 'redirect.html'));
    assert.ok(entries.get(article).text.includes('data-index="../../search-index.json?'));
});
