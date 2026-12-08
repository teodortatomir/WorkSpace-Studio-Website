const { motion, AnimatePresence, useScroll, useTransform } = window.Motion;
const { useState, useEffect, useMemo, useRef } = React;

<!--@include {"file":"content/projects/catalog.js"} -->

const customProjectsData = (window.WorkspaceCMS?.getEntriesByType("project") || []).map((entry, index) => ({
    id: `cms-${index}-${entry.slug}`,
    title: entry.title,
    cat: entry.category || "Custom Project",
    type: entry.projectType || "Corporate",
    img: entry.coverImage || "../projects-pictures/skytower-hero.jpg",
    link: entry.sourceLink || `../cms/entry.html?type=project&slug=${encodeURIComponent(entry.slug)}`
}));

const allProjectsData = [...customProjectsData, ...projectsData];

function ProjectsScene() {
    const [filter, setFilter] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [visibleCount, setVisibleCount] = useState(9);
    const projectsRef = useRef(null);
    const caseStudyRef = useRef(null);
    const isMobile = window.innerWidth < 768;
    const testimonials = [
        {
            brand: "Edenred",
            text: "Besides the final result, their high level of professionalism, flexibility and friendly approach determined us to recommend them to other business with no hesitation, especially to those seeking products and solutions adjusted to their individual needs and requirements – performed at the higher standards."
        },
        {
            brand: "Qualitest",
            text: "Workspaces’ team showed a lot of flexibility and ingenuity in updating the design and implementation of the project in accordance with the Romanian laws and always keeping in check with the time table."
        },
        {
            brand: "Coca Cola",
            text: "They proved to be a hardworking partner that contributed significantly in achieving the excellent standards for the completed project."
        },
        {
            brand: "Playtika",
            text: "We were pleased with the ability of Workspace to provide a balanced solution of high quality products, keeping in line with the legislation, schedule and budget."
        }
    ];
    const [activeTab, setActiveTab] = useState(0);
    const activeTestimonial = testimonials[activeTab];
    const testimonialLogo = getProjectLogo(activeTestimonial.brand);

    useEffect(() => {
        const timer = setInterval(() => {
            setActiveTab((prev) => (prev + 1) % testimonials.length);
        }, 8000);

        return () => clearInterval(timer);
    }, [testimonials.length]);

    // EFECT PARALAX FIXED WINDOW (RHINO STYLE)
    const { scrollYProgress } = useScroll({
        target: caseStudyRef,
        offset: ["start end", "end start"]
    });
    
    const yBackground = useTransform(scrollYProgress, [0, 1], ["-20%", "20%"]);

    const scrollToProjects = () => {
        const offset = 0; // Match your navbar height
        const element = projectsRef.current;
        const headerOffset = offset;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
            top: offsetPosition,
            behavior: "smooth"
        });
    };

    const handleViewMore = () => {
        setVisibleCount(prev => prev + 9);
    };

    const filteredProjects = useMemo(() => {
        const filtered = allProjectsData.filter(p => {
            const matchesFilter = filter === "All" || p.type === filter;
            const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesFilter && matchesSearch;
        });
        return filtered.slice(0, visibleCount).map(project => ({
            ...project,
            logo: getProjectLogo(project.title)
        }));
    }, [filter, searchQuery, visibleCount]);

    const getCount = (cat) => cat === "All" ? allProjectsData.length : allProjectsData.filter(p => p.type === cat).length;
    const categories = ["All", "Corporate", "Tech", "Exclusive", "Beauty"];

    return (
        <div className="page-wrapper bg-white">
            {/* HERO SECTION */}
            <section className="hero-abstract">
                <motion.figure
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    className="projects-hero-visual"
                >
                    <img src="../index-photos/team.jpg" alt="Workspace Studio workplace project with collaborative office zones" />
                </motion.figure>
            </section>

            <section className="projects-intro">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.08 }}
                    className="projects-intro-copy"
                >
                    <span>Projects</span>
                    <h1>Modern workspaces shaped with clarity, precision, and presence.</h1>
                    <p>Explore commercial interiors, headquarters, hospitality spaces, and workplace environments delivered across different industries.</p>
                </motion.div>
            </section>

            {/* PROJECTS SECTION */}
            <main ref={projectsRef} className="projects-container">
                <div className="toolbar-visual">
                    <div className="filter-bar-editorial">
                        {categories.map(cat => (
                            <button key={cat} onClick={() => { setFilter(cat); setVisibleCount(9); }} className={`filter-link ${filter === cat ? 'active' : ''}`}>
                                {projectCategoryLabels[cat]} <span className="count-sup">{getCount(cat)}</span>
                            </button>
                        ))}
                    </div>
                    <div className="search-container-visual">
                        <div className="search-glass">
                            <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                            <input type="text" placeholder="Search by name..." className="search-input-visual" onChange={(e) => setSearchQuery(e.target.value)} />
                        </div>
                    </div>
                </div>

                <motion.div layout className="dynamic-grid-editorial">
                    <AnimatePresence mode='popLayout'>
                        {filteredProjects.map((p, i) => ( // Adăugăm 'i' pentru index
                            <motion.div 
                                key={`${p.id}-${p.link}`}
                                layout
                                initial={{ opacity: 0, y: 40 }} // Pornim de puțin mai de jos pentru un "lift" mai lung
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: "-100px" }} // Apare când e 100px în interiorul ecranului
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ 
                                    duration: 0.9,          // S-a mărit de la 0.6 la 0.9 secunde pentru o apariție mai lentă
                                    ease: [0.16, 1, 0.3, 1], // Curbă "Cubic Bezier" pentru o mișcare mai fluidă, arhitecturală
                                    delay: (i % 3) * 0.15    // Stagger: decalează cardurile din același rând cu 0.15s
                                }}
                                className="project-card-editorial group"
                            >
                                <a href={p.link} className="block no-underline">
                                    <div className="img-container-editorial">
                                        <div className={`discover-badge-editorial${p.logo?.badgeClass || ""}`}>
                                            {p.logo ? (
                                                <img src={p.logo.src} alt={p.logo.alt} className={p.logo.imageClass} />
                                            ) : (
                                                <span>View Project</span>
                                            )}
                                        </div>
                                        <img src={p.img} alt={p.title} className="img-editorial" loading="lazy" />
                                    </div>
                                    <div className="content-editorial">
                                        <span className="cat-tag-editorial">{p.cat}</span>
                                        <h3 className="title-editorial">{p.title}</h3>
                                        <div className="hover-line-zen"></div>
                                    </div>
                                </a>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </motion.div>
                
                {/* BUTTON DISAPPEARS LOGIC */}
                {visibleCount < projectsData.filter(p => {
                    const matchesFilter = filter === "All" || p.type === filter;
                    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase());
                    return matchesFilter && matchesSearch;
                }).length && (
                    <div className="view-more-container">
                        <button onClick={handleViewMore} className="view-more-btn">
                            Load More Projects
                            <span className="btn-line"></span>
                        </button>
                    </div>
                )}
            </main>

            <section className="testimonial-slider-section">
                <div className="testimonial-container">
                    {/* Container cu înălțime minimă pentru a preveni jumping-ul layout-ului */}
                    <div className="testimonial-fixed-height-wrapper" style={{ position: 'relative', width: '100%', minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <AnimatePresence mode="wait">
                            <motion.div 
                                key={activeTab}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
                                className="testimonial-content"
                            >
                                <img className="testimonial-brand" src={testimonialLogo.src} alt={activeTestimonial.brand} />
                                <p className="testimonial-quote">"{activeTestimonial.text}"</p>
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            </section>

            <section className="projects-cta-section">
                <motion.div
                    className="projects-cta"
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    viewport={{ once: true }}
                >
                    <span>Have a workplace project in mind?</span>
                    <h2>It all starts with a "hello".</h2>
                    <a href="../contact/contact.html">Get in touch</a>
                </motion.div>
            </section>

            

            {/* FOOTER */}
            <footer className="site-footer main-footer">
                <div className="site-footer-inner">
                    <div className="site-footer-top">
                        <nav className="site-footer-nav" aria-label="Footer navigation">
                            <a className="site-footer-link" href="../projects-scene/proiecte.html">Projects</a>
                            <a className="site-footer-link" href="../index.html#services">Services</a>
                            <a className="site-footer-link" href="../partners/partners.html">Brands &amp; Partners</a>
                            <a className="site-footer-link" href="../about/about.html">About</a>
                            <a className="site-footer-link" href="../insights/insights.html">Insights</a>
                            <a className="site-footer-link" href="https://shop.workspaces.ro/en/catalog" target="_blank" rel="noopener noreferrer">Shop</a>
                            <a className="site-footer-link" href="../contact/contact.html">Contact / Start a Project</a>
                        </nav>
                        <a className="site-footer-link site-footer-action" href="../index.html">Back to Home</a>
                    </div>
                    <div className="site-footer-bottom">
                        <p className="site-footer-copy">&copy; 2026 Workspace Studio. All rights reserved.</p>
                        <div className="site-footer-socials">
                            <a className="site-footer-link" href="https://www.instagram.com/workspace__studio/" target="_blank" rel="noopener noreferrer">Instagram</a>
                            <a className="site-footer-link" href="https://www.facebook.com/WorkspaceStudio.ro/" target="_blank" rel="noopener noreferrer">Facebook</a>
                            <a className="site-footer-link" href="https://www.linkedin.com/company/workspace-studio/posts/?feedView=all" target="_blank" rel="noopener noreferrer">LinkedIn</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('projects-root'));
root.render(<ProjectsScene />);
