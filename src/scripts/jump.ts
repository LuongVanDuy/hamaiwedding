// The links to each part still glide there, but leave the address bar as it was: no #loi-moi to come back to
// after a reload, and nothing extra in the link a guest might pass on.
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
  const section = link && document.getElementById(link.hash.slice(1));
  if (!section) return;
  event.preventDefault();
  section.scrollIntoView();
  // As a real jump would: reading aloud and the Tab key carry on from here.
  section.tabIndex = -1;
  section.focus({ preventScroll: true });
});

export {};
