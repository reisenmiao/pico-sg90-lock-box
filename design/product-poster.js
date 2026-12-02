(() => {
  const poster = document.getElementById('poster');
  const selector = document.getElementById('poster-style');
  const download = document.getElementById('poster-download');
  const artwork = document.getElementById('poster-art');
  const preference = 'smart-phone-lock.posterStyle';

  function applyStyle(value) {
    const style = Array.from(selector.options).some(option => option.value === value) ? value : 'sketch';
    selector.value = style;
    poster.dataset.style = selector.value;
    const suffix = style === 'monochrome' ? '' : '-' + style;
    download.href = 'assets/smart-phone-lock-poster' + suffix + '.pdf?v=4f956d544696';
    const url = new URL(artwork.src);
    url.hash = style === 'monochrome' ? '' : style;
    if (url.href !== artwork.src) artwork.src = url.href;
  }

  let initialStyle;
  try { initialStyle = localStorage.getItem(preference); } catch { /* Storage can be disabled. */ }
  applyStyle(initialStyle);
  selector.addEventListener('change', () => {
    applyStyle(selector.value);
    try { localStorage.setItem(preference, selector.value); } catch { /* Keep the choice for this visit. */ }
  });
  document.getElementById('print-poster').onclick = () => window.print();
  const versions = new Set(Array.from(document.getElementById('productVersion').options, o => o.value));
  for (const link of document.querySelectorAll('#poster a[href^="?version="]')) {
    const version = new URL(link.getAttribute('href'), document.baseURI).searchParams.get('version');
    if (!versions.has(version)) link.removeAttribute('href');
  }
})();
