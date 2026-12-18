/* Keep existing gallery and project bookmarks valid after separating the prelude. */
function forwardLegacyGalleryLink() {
  const { hash, search } = window.location;
  if (/^#(?:world|selected|projects|photography|contact)$/.test(hash) ||
      /^#work\/[A-Za-z0-9]+$/.test(hash)) {
    window.location.replace('./home.html' + search + hash);
  }
}
forwardLegacyGalleryLink();
window.addEventListener("hashchange", forwardLegacyGalleryLink);
