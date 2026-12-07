(() => {
    const isMobileImageViewport = () => window.matchMedia("(max-width: 768px)").matches;

    const getResponsiveImageSrc = (img, fallbackSrc) => {
        if (isMobileImageViewport() && img?.dataset.mobileSrc) {
            return img.dataset.mobileSrc;
        }
        return fallbackSrc;
    };

    const loadDeferredImage = (img) => {
        if (!img?.dataset.deferSrc) return;
        img.src = getResponsiveImageSrc(img, img.dataset.deferSrc);
        img.removeAttribute("data-defer-src");
    };

    const observeDeferredImages = (root = document) => {
        const images = Array.from(root.querySelectorAll("img[data-defer-src]"));
        if (!images.length) return;

        const getLoadTarget = (img) => isMobileImageViewport() && img.closest(".project-slider-card")
            ? img.closest(".project-slider-card")
            : img.closest(".projects-slider")
            || img.closest(".home-partners-section")
            || img.closest(".services-gallery-grid")
            || img.closest(".gallery-grid")
            || img.closest(".bento-grid")
            || img.closest(".services-grid")
            || img.closest(".reveal, .reveal-on-scroll, section, article, figure")
            || img;

        const loadImagesNearViewport = () => {
            const threshold = window.innerHeight + 240;
            images.forEach((img) => {
                if (!img.dataset.deferSrc) return;
                const rect = getLoadTarget(img).getBoundingClientRect();
                if (rect.top < threshold && rect.bottom > -240) {
                    loadDeferredImage(img);
                }
            });
        };

        if (!("IntersectionObserver" in window)) {
            images.forEach(loadDeferredImage);
            return;
        }

        const observer = new IntersectionObserver((entries, imageObserver) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const targets = entry.target.matches("img[data-defer-src]")
                    ? [entry.target]
                    : Array.from(entry.target.querySelectorAll("img[data-defer-src]"));
                targets.forEach(loadDeferredImage);
                imageObserver.unobserve(entry.target);
            });
        }, {
            rootMargin: "160px 0px",
            threshold: 0.01
        });

        images.forEach((img) => {
            if (isMobileImageViewport() && img.closest(".project-slider-card, .projects-equal-grid, .split-row")) {
                return;
            }
            observer.observe(getLoadTarget(img));
        });

        let imageViewportFrame = null;
        const scheduleImagesNearViewportCheck = () => {
            if (imageViewportFrame) return;
            imageViewportFrame = window.requestAnimationFrame(() => {
                imageViewportFrame = null;
                loadImagesNearViewport();
            });
        };

        loadImagesNearViewport();
        window.addEventListener("resize", scheduleImagesNearViewportCheck);
        document.querySelectorAll(".snap-container, .gallery-snap-section").forEach((container) => {
            container.addEventListener("scroll", scheduleImagesNearViewportCheck, { passive: true });
        });
    };

    const loadMenuImages = () => {
        document.querySelectorAll(".menu-img-item[data-src]").forEach((img) => {
            if (!img.src) img.src = img.dataset.src;
        });
    };

    document.querySelectorAll("#menuOpen, .menu-toggle, #heroMenuOpen").forEach((button) => {
        button.addEventListener("click", loadMenuImages);
    });

    if (!window.__workspaceDeferredImagesHandled && !document.body.classList.contains("home-page")) {
        observeDeferredImages();
    }

    const menus = document.querySelectorAll(".menu-right-links");

    menus.forEach((menu) => {
        const items = Array.from(menu.querySelectorAll(".menu-nav-item"));
        const submenuItems = items.filter((item) => item.querySelector(".menu-subnav"));
        const panel = document.createElement("div");
        const mobileQuery = window.matchMedia("(max-width: 768px), (hover: none) and (pointer: coarse)");
        const overlay = menu.closest(".menu-overlay");
        const visuals = overlay?.querySelectorAll(".menu-visual-item, .menu-img-item") ?? [];
        let activeItem;

        panel.className = "menu-subnav-panel";
        panel.setAttribute("aria-live", "polite");
        menu.appendChild(panel);
        menu.classList.add("has-state-panel");

        submenuItems.forEach((item) => {
            const submenu = item.querySelector(".menu-subnav");
            const label = item.querySelector(":scope > a")?.textContent?.trim() || "submenu";
            const toggle = document.createElement("button");
            const submenuId = `submenu-${Math.random().toString(36).slice(2, 9)}`;

            submenu.id = submenu.id || submenuId;
            toggle.className = "menu-subnav-toggle";
            toggle.type = "button";
            toggle.setAttribute("aria-label", `Toggle ${label} submenu`);
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", submenu.id);

            item.insertBefore(toggle, submenu);
        });

        const closeMobileSiblings = (activeItem) => {
            submenuItems.forEach((item) => {
                if (item === activeItem) return;
                item.classList.remove("is-mobile-open");
                item.querySelector(".menu-subnav-toggle")?.setAttribute("aria-expanded", "false");
            });
        };

        const activateItem = (item) => {
            if (!item || item === activeItem) return;
            activeItem = item;
            const submenu = item.querySelector(".menu-subnav");
            items.forEach((entry) => entry.classList.remove("is-active"));
            item.classList.add("is-active");
            if (item.dataset.target) {
                visuals.forEach((visual) => {
                    visual.classList.toggle("active", visual.dataset.visualTarget === item.dataset.target ||
                        visual.id === item.dataset.target);
                });
            }
            panel.innerHTML = submenu?.innerHTML ?? "";
            panel.classList.toggle("is-visible", Boolean(submenu));
        };

        menu.addEventListener("pointerover", (event) => {
            if (mobileQuery.matches) return;
            const link = event.target.closest(".menu-nav-item > a");
            if (link) activateItem(link.parentElement);
        });

        menu.addEventListener("focusin", (event) => {
            if (mobileQuery.matches) return;
            const item = event.target.closest(".menu-nav-item");
            activateItem(item);
        });

        menu.addEventListener("keydown", (event) => {
            if (mobileQuery.matches) return;
            if (event.key === "ArrowRight" && event.target === activeItem?.querySelector(":scope > a")) {
                const firstLink = panel.querySelector("a");
                if (!firstLink) return;
                event.preventDefault();
                firstLink.focus();
            } else if (event.key === "ArrowLeft" && panel.contains(event.target)) {
                event.preventDefault();
                activeItem?.querySelector(":scope > a")?.focus();
            }
        });

        const toggleMobileSubmenu = (item) => {
            const willOpen = !item.classList.contains("is-mobile-open");
            closeMobileSiblings(item);
            item.classList.toggle("is-mobile-open", willOpen);
            item.querySelector(".menu-subnav-toggle")?.setAttribute("aria-expanded", String(willOpen));
        };

        menu.addEventListener("click", (event) => {
            const toggle = event.target.closest(".menu-subnav-toggle");
            const parentLink = event.target.closest(".menu-nav-item.has-submenu > a");

            if (toggle && menu.contains(toggle)) {
                event.preventDefault();
                event.stopPropagation();
                toggleMobileSubmenu(toggle.closest(".menu-nav-item"));
                return;
            }

            if (parentLink && menu.contains(parentLink) && mobileQuery.matches) {
                event.preventDefault();
                event.stopPropagation();
                toggleMobileSubmenu(parentLink.closest(".menu-nav-item"));
            }
        }, { capture: true });

        activateItem(submenuItems.find((item) => item.classList.contains("is-active")) ?? submenuItems[0]);

        panel.addEventListener("click", (event) => {
            const link = event.target.closest("a");
            if (!link) return;
            overlay?.classList.remove("active");
            document.body.style.overflow = "";
        });
    });
})();
