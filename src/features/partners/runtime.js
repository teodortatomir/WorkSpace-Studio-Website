
<!--@include {"file":"shared/scripts/navigation/eager-overlay.js","values":{"indent":"        "}} -->        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.1 });

        document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

        const brandSearch = document.getElementById('brandSearch');
        const brandItems = Array.from(document.querySelectorAll('.brand-chip'));
        const brandsEmpty = document.getElementById('brandsEmpty');
        const brandFilters = Array.from(document.querySelectorAll('.brand-filter'));
        const brandsCount = document.getElementById('brandsCount');
        const brandCategoryDescription = document.getElementById('brandCategoryDescription');
        const categoryDescriptions = {
            furniture: /* i18n */ 'Chairs, tables, desks, sofas and storage.',
            acoustics: /* i18n */ 'Acoustic panels, booths, dividers and other products specifically designed for acoustics.',
            'architectural-products': /* i18n */ 'Walls, doors, ceilings and architectural systems.',
            'flooring-surfaces': /* i18n */ 'Carpeting, rugs, flooring, wallpaper and surface finishes.',
            lighting: /* i18n */ 'Own-brand lighting collections.',
            'accessories-technology': /* i18n */ 'Accessories, monitor arms, power supply, cable management, signage and recycling solutions.',
            outdoor: /* i18n */ 'Dedicated outdoor collections.'
        };
        let activeCategory = 'all';

        function filterBrands() {
            const query = brandSearch.value.trim().toLowerCase();
            let visibleCount = 0;

            brandItems.forEach(item => {
                const name = (item.dataset.name || item.textContent || '').toLowerCase();
                const categories = item.dataset.categories.split(' ');
                const matches = name.includes(query) &&
                    (activeCategory === 'all' || categories.includes(activeCategory));
                item.hidden = !matches;
                if (matches) visibleCount += 1;
            });

            brandsEmpty.hidden = visibleCount !== 0;
            brandCategoryDescription.textContent = categoryDescriptions[activeCategory] || '';
            brandCategoryDescription.hidden = activeCategory === 'all';
            brandsCount.textContent = `${visibleCount} ${visibleCount === 1 ? /* i18n */ 'brand' : /* i18n */ 'brands'}`;
        }

        brandFilters.forEach(button => {
            button.addEventListener('click', () => {
                activeCategory = button.dataset.category;
                brandFilters.forEach(filter => {
                    filter.setAttribute('aria-pressed', String(filter === button));
                });
                filterBrands();
            });
        });

        brandSearch.addEventListener('input', filterBrands);
        brandSearch.addEventListener('search', filterBrands);
        const searchParams = new URLSearchParams(location.search);
        brandSearch.value = searchParams.get('brand') ?? brandSearch.value;
        const initialFilter = brandFilters.find(button => button.dataset.category === searchParams.get('category'));
        if (initialFilter) initialFilter.click();
        else filterBrands();
