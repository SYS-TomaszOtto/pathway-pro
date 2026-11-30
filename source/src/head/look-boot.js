// Runs before the CSS (build.py puts it first in <head>): sets data-style, data-theme, data-mode, data-resolved-mode
// and data-motion on <html> from the saved choice (localStorage 'pathwayPro.look', per device), so the page never
// flashes the wrong look. Storage blocked or empty: Paper, following the system light/dark setting. 22-look.js keeps it up to date after.
window.lookBoot = function () {
  var d = document.documentElement, l = {};
  try { l = JSON.parse(localStorage.getItem('pathwayPro.look')) || {}; } catch (e) { l = window.lookMem || {}; }
  var dark = false;
  try { dark = matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
  var style = ['basic', 'clear', 'paper', 'journal', 'neon', 'terminal', 'glass'].indexOf(l.style) >= 0 ? l.style : 'paper';
  var mode = (l.theme === 'light' || l.theme === 'dark') ? l.theme : 'system';
  var resolved = mode === 'system' ? (dark ? 'dark' : 'light') : mode;
  d.setAttribute('data-style', style);
  d.setAttribute('data-theme', resolved);
  d.setAttribute('data-mode', mode);
  d.setAttribute('data-resolved-mode', resolved);
  if (l.motion === 'off' || l.motion === 'subtle' || l.motion === 'full') d.setAttribute('data-motion', l.motion);
  else d.removeAttribute('data-motion');
};
window.lookBoot();
