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

/* testimonies carousel: arrows move one quote at a time; swipe works natively */
(function(){
  const track = document.getElementById('tTrack'); if (!track) return;
  const prev = document.getElementById('tPrev'), next = document.getElementById('tNext');
  const step = () => (track.querySelector('.t-slide')?.getBoundingClientRect().width) || track.clientWidth;
  prev.addEventListener('click', () => track.scrollBy({left: -step()}));
  next.addEventListener('click', () => track.scrollBy({left: step()}));
  const update = () => {
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
  };
  track.addEventListener('scroll', () => requestAnimationFrame(update), {passive:true});
  addEventListener('resize', update); update();
})();

/* newsletter: not connected to a mailing service yet */
(function(){
  const f = document.getElementById('news'); if (!f) return;
  f.addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('newsNote').textContent = 'Sign-up opens soon. Your email was not saved.';
  });
})();
