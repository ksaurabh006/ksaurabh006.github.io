/* Page furniture: formulas, theme button, menu, section highlighting, videos. */
(() => {
  'use strict';
  const root = document.documentElement, $ = id => document.getElementById(id);

  if (window.renderMathInElement) renderMathInElement($('layout-content'), { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });

  /* theme: same storage key as the rest of the site */
  const sun = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>', moon = '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>';
  const btn = $('theme-toggle'), dark = () => root.dataset.theme === 'dark';
  const icon = () => { btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dark() ? sun : moon}</svg>`; };
  btn.addEventListener('click', () => { root.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('sk-theme', root.dataset.theme); } catch (e) { /* storage may be unavailable */ } });
  const themeSeen = new MutationObserver(icon); themeSeen.observe(root, { attributes: true, attributeFilter: ['data-theme'] }); icon();

  /* menu on narrow screens */
  const menu = $('layout-menu'), open = $('nav-open'), nav = v => { document.body.classList.toggle('nav', v); open.setAttribute('aria-expanded', v); };
  open.addEventListener('click', () => nav(!document.body.classList.contains('nav'))); $('nav-close').addEventListener('click', () => nav(false));
  menu.addEventListener('click', e => { if (e.target.closest('a')) nav(false); }); $('layout-content-container').addEventListener('click', () => nav(false)); addEventListener('keydown', e => { if (e.key === 'Escape') nav(false); });

  /* mark the section being read */
  const links = [...menu.querySelectorAll('a[href^="#"]')], heads = links.map(a => $(a.getAttribute('href').slice(1)));
  let wait = 0;
  const mark = () => { wait = 0; let k = 0; heads.forEach((h, i) => { if (h && h.getBoundingClientRect().top < innerHeight * .35) k = i; }); if (innerHeight + scrollY > root.scrollHeight - 4) k = links.length - 1; links.forEach((a, i) => { a.classList.toggle('current', i === k); if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
  addEventListener('scroll', () => { if (!wait) wait = requestAnimationFrame(mark); }, { passive: true }); mark();

  /* one video at a time */
  const videos = [...document.querySelectorAll('video')];
  videos.forEach(v => v.addEventListener('play', () => videos.forEach(o => { if (o !== v) o.pause(); })));
})();
