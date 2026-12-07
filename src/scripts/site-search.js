(() => {
    const panel = document.getElementById('siteSearchPanel');
    if (!panel) return;

    const triggers = document.querySelectorAll('#heroSearchToggle, .nav-search-button');
    const query = panel.querySelector('#siteSearchQuery');
    const filterGroup = panel.querySelector('.site-search-kinds');
    const filters = [...filterGroup.querySelectorAll('button')];
    const labels = new Map(filters.map(button => [button.dataset.kind, button.textContent]));
    const suggestions = panel.querySelector('.site-search-suggestions');
    const suggestionsList = suggestions.querySelector('ul');
    const status = panel.querySelector('.site-search-status');
    const results = panel.querySelector('.site-search-results');
    const more = panel.querySelector('.site-search-more');
    const indexUrl = new URL(panel.dataset.index, document.baseURI);
    const copy = panel.dataset.lang === 'ro' ? {
        loading: 'Se încarcă indexul de căutare…',
        error: 'Căutarea nu s-a putut încărca. Închide și redeschide panoul pentru a încerca din nou.',
        noResults: 'Nu am găsit rezultate. Încearcă un termen mai general sau altă categorie.',
        count: count => count === 1 ? '1 rezultat' : `${count}${count % 100 >= 20 || count % 100 === 0 ? ' de' : ''} rezultate`,
    } : {
        loading: 'Loading the search index…',
        error: 'Search could not load. Close and reopen the panel to try again.',
        noResults: 'No results found. Try a broader term or a different category.',
        count: count => `${count} ${count === 1 ? 'result' : 'results'}`,
    };

    const pageSize = 12;
    const stopWords = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'the', 'to', 'cu', 'de', 'din', 'la', 'o', 'pe', 'pentru', 'si', 'un']);
    const normalize = value => value.toLocaleLowerCase().normalize('NFD')
        .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

    let index;
    let loading;
    let failed = false;
    let trigger;
    let activeKind = 'all';
    let limit = pageSize;

    function linkTo(href, title) {
        const link = document.createElement('a');
        link.href = new URL(href, indexUrl).href;
        link.textContent = title;
        return link;
    }

    function loadIndex() {
        if (loading) return;
        index = undefined;
        failed = false;
        loading = fetch(indexUrl, { cache: 'no-store' })
            .then(response => {
                if (!response.ok) throw new Error('Search index unavailable');
                return response.json();
            })
            .then(({ records, suggestions: entries }) => {
                // Older preview tabs or cached index responses can still contain these retired pages.
                index = records.filter(record =>
                    !new URL(record.href, indexUrl).pathname.includes('/ergonomics-specialists/articles/')
                ).map(record => ({
                    ...record,
                    sortTitle: normalize(record.title),
                    titleWords: normalize(record.title).split(' '),
                    keywordWords: normalize(record.keywords ?? '').split(' '),
                    bodyWords: [...new Set(normalize(`${record.description ?? ''} ${record.body ?? ''}`).split(' '))],
                }));
                suggestionsList.replaceChildren(...entries.map(entry => {
                    const item = document.createElement('li');
                    item.append(linkTo(entry.href, entry.title));
                    return item;
                }));
            })
            .catch(() => { failed = true; })
            .finally(() => {
                loading = undefined;
                if (panel.open) render();
            });
    }

    function score(record, phrase, words) {
        let rank = 0;
        for (const word of words) {
            const matches = term => term.startsWith(word);
            if (record.titleWords.includes(word)) rank += 18;
            else if (record.titleWords.some(matches)) rank += 11;
            else if (record.keywordWords.some(matches)) rank += 6;
            else if (record.bodyWords.some(matches)) rank += 2;
            else return 0;
        }
        if (record.sortTitle === phrase) rank += 100;
        else if (record.sortTitle.startsWith(phrase)) rank += 45;
        else if (record.sortTitle.includes(phrase)) rank += 22;
        return rank;
    }

    function resultItem(record) {
        const item = document.createElement('li');
        const link = linkTo(record.href, '');
        const kind = document.createElement('span');
        kind.className = 'site-search-result-kind';
        kind.textContent = labels.get(record.kind);
        const title = document.createElement('strong');
        title.textContent = record.title;
        link.append(kind, title);
        if (record.description) {
            const description = document.createElement('span');
            description.className = 'site-search-result-description';
            description.textContent = record.description;
            link.append(description);
        }
        item.append(link);
        return item;
    }

    function render() {
        const phrase = normalize(query.value);
        const rawWords = phrase ? [...new Set(phrase.split(' '))] : [];
        const meaningfulWords = rawWords.filter(word => !stopWords.has(word));
        const words = meaningfulWords.length ? meaningfulWords : rawWords;
        filterGroup.hidden = !index || !words.length;
        suggestions.hidden = !index || Boolean(words.length);
        more.hidden = true;

        if (!index || !words.length) {
            results.replaceChildren();
            status.textContent = failed ? copy.error : loading ? copy.loading : '';
            return;
        }

        const matches = index
            .filter(record => activeKind === 'all' || record.kind === activeKind)
            .map(record => ({ record, rank: score(record, phrase, words) }))
            .filter(match => match.rank > 0)
            .sort((a, b) => b.rank - a.rank || a.record.title.localeCompare(b.record.title, panel.dataset.lang));
        results.replaceChildren(...matches.slice(0, limit).map(match => resultItem(match.record)));
        status.textContent = matches.length ? copy.count(matches.length) : copy.noResults;
        more.hidden = matches.length <= limit;
    }

    triggers.forEach(button => {
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', panel.id);
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', () => {
            if (panel.open) return;
            trigger = button;
            panel.showModal();
            document.body.classList.add('site-search-open');
            triggers.forEach(item => item.setAttribute('aria-expanded', 'true'));
            loadIndex();
            render();
        });
    });

    window.addEventListener('pageshow', event => {
        if (!event.persisted || !panel.open) return;
        loadIndex();
        render();
    });

    function closeSearch() {
        if (!panel.open || panel.classList.contains('is-closing')) return;
        panel.style.setProperty('--site-search-exit-from', getComputedStyle(panel).transform);
        panel.classList.add('is-closing');
        const exit = panel.getAnimations?.().find(animation => animation.animationName === 'site-search-exit');
        if (exit) exit.finished.then(() => panel.close(), () => panel.close());
        else panel.close();
    }

    panel.querySelector('.site-search-close').addEventListener('click', closeSearch);
    panel.addEventListener('cancel', event => {
        event.preventDefault();
        closeSearch();
    });
    panel.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        // Search inputs otherwise consume Escape to clear their value in some browsers.
        event.preventDefault();
        closeSearch();
    });
    panel.addEventListener('close', () => {
        panel.classList.remove('is-closing');
        panel.style.removeProperty('--site-search-exit-from');
        document.body.classList.remove('site-search-open');
        triggers.forEach(item => item.setAttribute('aria-expanded', 'false'));
        trigger?.focus({ preventScroll: true });
    });
    query.addEventListener('input', () => {
        limit = pageSize;
        if (!query.value.trim()) filters[0].click();
        else render();
    });
    filterGroup.addEventListener('click', event => {
        const button = event.target.closest('button[data-kind]');
        if (!button) return;
        activeKind = button.dataset.kind;
        filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
        limit = pageSize;
        render();
    });
    more.addEventListener('click', () => {
        const firstNew = limit;
        limit += pageSize;
        render();
        results.children[firstNew]?.querySelector('a').focus();
    });
})();
