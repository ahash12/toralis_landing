// The menu on the inner pages, same behaviour as the landing page.
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const bar = $('.bar'), tog = $('.toggle'), open = v => { bar.classList.toggle('open', v); tog.setAttribute('aria-expanded', v); };
tog.addEventListener('click', () => open(!bar.classList.contains('open')));
const groups = $$('.group'), phone = matchMedia('(max-width:900px)');
const drop = g => groups.forEach(x => { x.classList.toggle('show', x === g); x.firstElementChild.setAttribute('aria-expanded', phone.matches || x === g); });
const lists = () => { groups.forEach(g => g.firstElementChild.disabled = phone.matches); drop(); }; lists(); phone.addEventListener('change', lists);
groups.forEach(g => {
  g.addEventListener('pointerenter', e => e.pointerType === 'mouse' && drop(g));
  g.addEventListener('pointerleave', e => e.pointerType === 'mouse' && drop());
  g.addEventListener('focusout', e => g.contains(e.relatedTarget) || drop());
  g.firstElementChild.addEventListener('click', e => drop(e.pointerType !== 'mouse' && g.classList.contains('show') ? null : g));
});
addEventListener('pointerdown', e => e.target.closest('.group') || drop());
addEventListener('keydown', e => { if (e.key !== 'Escape') return; const g = groups.find(x => x.classList.contains('show')); if (g?.contains(document.activeElement)) g.firstElementChild.focus(); drop(); open(false); });
$('nav').addEventListener('click', e => { if (e.target.closest('a')) { drop(); open(false); } });
})();
