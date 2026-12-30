/* The button in the top bar of every app that goes back to the start screen of plekje. */
function homeButton(lang) {
  const label = lang === 'en' ? 'Back to all apps' : 'Terug naar alle apps';
  return `<a class="home-button" href="../" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2"/></svg></a>`;
}
// Swiping back can bring up this page as it was. Load it again, so it never saves old data over a restored backup.
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
// In the preview on claude.ai the apps open inside the start screen, so there the button asks it to close.
if (window.parent !== window) document.addEventListener('click', (e) => {
  if (!e.target.closest('.home-button')) return;
  e.preventDefault();
  window.parent.postMessage('plekje:home', '*');
});
