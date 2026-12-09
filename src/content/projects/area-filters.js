const projectAreaFilters = [
    { id: "all", label: /* i18n */ "All" },
    { id: "under-500", label: /* i18n */ "Under 500 m²", min: 0, max: 500 },
    { id: "500-999", label: /* i18n */ "500–999 m²", min: 500, max: 1000 },
    { id: "1000-2499", label: /* i18n */ "1,000–2,499 m²", min: 1000, max: 2500 },
    { id: "2500-4999", label: /* i18n */ "2,500–4,999 m²", min: 2500, max: 5000 },
    { id: "5000-plus", label: /* i18n */ "5,000+ m²", min: 5000, max: Infinity },
    { id: "unspecified", label: "TBD" }
];

const projectAreaEmptyMessage = /* i18n */ "No projects match your filters.";

function matchesProjectArea(project, filter) {
    if (filter.id === "all") return true;
    const area = project.areaM2;
    const hasArea = Number.isFinite(area) && area > 0;
    if (filter.id === "unspecified") return !hasArea;
    return hasArea && area >= filter.min && area < filter.max;
}
