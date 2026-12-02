/* header: solid once the page scrolls; menu toggle on phones */
(function(){
  const head = document.querySelector('.site-head');
  if (!head) return;
  const onScroll = () => head.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, {passive:true}); onScroll();
  const btn = head.querySelector('.menu-btn');
  if (btn) {
    btn.addEventListener('click', () => {
      const open = head.classList.toggle('menu-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    head.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => {
      head.classList.remove('menu-open'); btn.setAttribute('aria-expanded','false');
    }));
  }
})();

/* testimonials carousel: loops endlessly (arrows and swipe) using clones on both sides */
(function(){
  const track = document.getElementById('tTrack'); if (!track) return;
  const prev = document.getElementById('tPrev'), next = document.getElementById('tNext');
  const orig = [...track.querySelectorAll('.t-slide')], n = orig.length; if (n < 2) return;
  const clone = s => { const c = s.cloneNode(true); c.setAttribute('aria-hidden','true'); c.classList.add('clone'); return c; };
  orig.forEach(s => track.appendChild(clone(s)));
  orig.slice().reverse().forEach(s => track.insertBefore(clone(s), track.firstChild));
  const all = () => track.querySelectorAll('.t-slide');
  const setW = () => all()[2*n].offsetLeft - all()[n].offsetLeft;
  const jump = d => { track.style.scrollBehavior = 'auto'; track.scrollLeft += d; track.offsetHeight; track.style.scrollBehavior = ''; };
  const home = () => { track.style.scrollBehavior = 'auto'; track.scrollLeft = all()[n].offsetLeft - all()[0].offsetLeft; track.style.scrollBehavior = ''; };
  const fix = () => {
    const w = setW(), base = all()[n].offsetLeft - all()[0].offsetLeft;
    if (track.scrollLeft < base - 4) jump(w);
    else if (track.scrollLeft >= base + w - 4) jump(-w);
  };
  const step = () => all()[n].getBoundingClientRect().width || track.clientWidth;
  prev.addEventListener('click', () => track.scrollBy({left: -step(), behavior: 'smooth'}));
  next.addEventListener('click', () => track.scrollBy({left: step(), behavior: 'smooth'}));
  let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(fix, 140); }, {passive:true});
  addEventListener('resize', home); home();
})();

/* Programmes dropdown in the header */
(function(){
  document.querySelectorAll('.nav-drop').forEach(d => {
    const b = d.querySelector('.nav-trigger');
    b.addEventListener('click', e => { e.stopPropagation(); const o = d.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
    document.addEventListener('click', e => { if (!d.contains(e.target)) { d.classList.remove('open'); b.setAttribute('aria-expanded', false); } });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { d.classList.remove('open'); b.setAttribute('aria-expanded', false); b.focus(); } });
  });
})();

/* newsletter: hands the email to The Unplugged Africa's Substack, which confirms the subscription */
(function(){
  document.querySelectorAll('form.news').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const email = f.querySelector('input[type=email]').value.trim();
    window.open('https://theunpluggedafrica.substack.com/subscribe?email=' + encodeURIComponent(email), '_blank', 'noopener');
    const note = f.querySelector('.news-note');
    if (note) note.textContent = 'Almost there: confirm your subscription in the Substack tab that just opened.';
  }));
})();
