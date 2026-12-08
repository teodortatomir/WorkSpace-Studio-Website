<!--@include {"file":"shared/scripts/projects/navigation.js"} -->
<!--@include {"file":"shared/scripts/projects/lightbox.js","values":{"project":"petrom"}} -->

lightbox.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeLightbox();
});
