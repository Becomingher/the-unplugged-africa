/* The Unplugged Africa globe: drifts over Africa, drag to turn, returns home; tap a country to zoom and read */
(async function(){
  // if the 3D engine or WebGL is unavailable, say so instead of showing an empty sky
  const canGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  if (typeof Globe === 'undefined' || !canGL) {
    const g0 = document.getElementById('globe');
    // show a still picture of the globe instead, so visitors never see an empty sky
    if (g0) { g0.style.opacity = 1; g0.innerHTML = '<img src="globe-still.webp" alt="The Earth, centred on Africa" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:min(92%,92vw);width:auto;max-width:none;pointer-events:none;-webkit-mask-image:radial-gradient(circle,#000 58%,transparent 70%);mask-image:radial-gradient(circle,#000 58%,transparent 70%)">'; }
    document.querySelectorAll('.scene .ui').forEach(u => u.hidden = true);
    console.warn('globe could not load: ' + (typeof Globe === 'undefined' ? 'engine missing' : 'WebGL unavailable'));
    return;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOME = {lat:-4, lng:15};
  // camera height that makes the globe fill ~80% of the narrower side of its frame
  // (portrait phones need the camera much further back than wide screens)
  const FIT = .9, FOV = 50 * Math.PI / 180;
  const fitAlt = (w, h, fill = FIT) => {
    const k = fill * Math.min(w, h) / h * Math.tan(FOV / 2);
    return 1 / Math.sin(Math.atan(k)) - 1;
  };
  const BASE_ALT = () => { const g = document.getElementById('globe'); return fitAlt(g.clientWidth || innerWidth, g.clientHeight || innerHeight); };
  // scale a close-up altitude tuned for wide screens to the current frame
  const scaleAlt = a => { const f = (1 + BASE_ALT()) / (1 + fitAlt(16, 9)); return (1 + a) * f - 1; };
  const NAMES = {'Dem. Rep. Congo':'DR Congo','Central African Rep.':'Central African Republic','Bosnia and Herz.':'Bosnia and Herzegovina',
    'Dominican Rep.':'Dominican Republic','Eq. Guinea':'Equatorial Guinea','S. Sudan':'South Sudan','Solomon Is.':'Solomon Islands',
    'Falkland Is.':'Falkland Islands','Fr. S. Antarctic Lands':'French Southern Lands','N. Cyprus':'Northern Cyprus','W. Sahara':'Western Sahara',
    'eSwatini':'Eswatini','United States of America':'United States'};

  /* ---------- starfield ---------- */
  const sc = document.getElementById('stars'), sx = sc.getContext('2d');
  function stars(){
    const d = Math.min(devicePixelRatio||1,2), w = sc.clientWidth, h = sc.clientHeight;
    sc.width = w*d; sc.height = h*d; sx.setTransform(d,0,0,d,0,0); sx.clearRect(0,0,w,h);
    let seed = 7; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;
    const n = Math.round(w*h/14000);           // the nebula image carries the star dust; these are the few bright ones
    for(let i=0;i<n;i++){
      const x=rnd()*w, y=rnd()*h, r=rnd()<.94? rnd()*.8+.2 : rnd()*1.4+.8, a=rnd()*.6+.15;
      sx.fillStyle=`rgba(242,236,226,${a})`; sx.beginPath(); sx.arc(x,y,r,0,7); sx.fill();
      if(r>1.3){ const g=sx.createRadialGradient(x,y,0,x,y,r*6); g.addColorStop(0,'rgba(245,232,214,.35)'); g.addColorStop(1,'rgba(245,232,214,0)');
        sx.fillStyle=g; sx.beginPath(); sx.arc(x,y,r*6,0,7); sx.fill(); }
    }
  }

  /* ---------- data (fetched while the globe boots) ---------- */
  const dataP = Promise.all([
    fetch('countries.json').then(r=>r.json()),
    fetch('flags.json').then(r=>r.json()).catch(()=>({})),
    fetch('africa.json').then(r=>r.json()).catch(()=>({})),
    fetch('islands.json').then(r=>r.json()).catch(()=>({features:[]}))
  ]);
  let feats = [];

  /* ---------- globe ---------- */
  const el = document.getElementById('globe');
  let selected = null;
  const CLEAR = 'rgba(0,0,0,0)';
  const globe = Globe({animateIn:false})(el)
    .backgroundColor(CLEAR)
    .globeImageUrl('earth-2k.jpg')
    .bumpImageUrl('bump-1k.jpg')
    .onGlobeReady(() => {
      el.classList.add('ready');
    })
    .showAtmosphere(true)
    .atmosphereColor('#f2e6d6')
    .atmosphereAltitude(0.2)
    .showGraticules(false)
    .polygonsData([])
    .polygonAltitude(f => f === selected ? 0.008 : 0.004)
    .polygonCapColor(f => f === selected ? 'rgba(214,134,84,0.55)' : CLEAR)
    .polygonSideColor(() => CLEAR)
    .polygonStrokeColor(f => f === selected ? 'rgba(255,240,225,0.9)' : CLEAR)
    .polygonsTransitionDuration(250)
    .polygonLabel(() => '')
    .onPolygonClick(f => select(f))
    .onPolygonHover(f => { el.style.cursor = f ? 'pointer' : ''; })
    .onGlobeClick(() => { if (selected) deselect(); })
    .htmlElementsData([])
    .htmlLat(f => f.lat).htmlLng(f => f.lng)
    .htmlAltitude(0.01)
    .htmlElement(f => {
      const wrap = document.createElement('div'); wrap.className = 'mk';
      const small = innerWidth < 560;
      const card = !!f.info;
      // leader line: up-right to the name on desktop; straight down to the readout on phones
      const [x1,y1,x2,y2] = small && card ? [0,9,0,30] : small ? [6,-6,28,-44] : [6,-6,44,-56];
      const tag = `<div class="tag">${f.flag}<span>${f.label}</span></div>`;
      wrap.innerHTML =
        `<svg class="lead" width="1" height="1"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,.7)" stroke-width="1"/></svg>`+
        `<div class="pin"></div>`+
        (card ? `<div class="card">${tag}<div class="info" hidden></div></div>` : tag);
      f._el = wrap;
      return wrap;
    });

  globe.renderer().domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault(); console.warn('globe: graphics context lost');
    let tried = false; try { tried = sessionStorage.getItem('tuaGlobeRetry') === '1'; sessionStorage.setItem('tuaGlobeRetry','1'); } catch (_) { tried = true; }
    if (!tried) setTimeout(() => location.reload(), 600);   // retry once per visit, never loop
  }, {once:true});

  const mat = globe.globeMaterial();
  if (mat){ mat.shininess = 14; mat.bumpScale = 6; }

  // drag with resistance: slower turn per pixel, quick settle instead of a long free spin
  const ctr = globe.controls();
  ctr.enableZoom = false;          // the page scrolls; zoom is on the + / − buttons
  ctr.rotateSpeed = .2;
  ctr.enableDamping = true; ctr.dampingFactor = .24;
  ctr.minDistance = 130; ctr.maxDistance = 1400;
  ctr.autoRotate = false;

  function size(){ globe.width(el.clientWidth).height(el.clientHeight); stars(); sizeNear(); if (booted && mode === 'idle') alt = BASE_ALT(); }
  var booted = false;            // size() first runs before the camera state below exists
  new ResizeObserver(size).observe(el); size();


  /* ---------- a few near stars that orbit with the globe (parallax) ----------
     They sit in 3D space around the Earth, so they slide past as it turns.
     Their canvas is behind the globe, so the planet hides any that pass behind it. */
  var nc = document.getElementById('near'), nx = nc.getContext('2d'), nd = 1;   // var: size() may run before this line
  function sizeNear(){ if (!nc) return; nd = Math.min(devicePixelRatio||1, 2); nc.width = nc.clientWidth*nd; nc.height = nc.clientHeight*nd; }
  const NEAR = (() => {
    let s = 3; const r = () => (s = (s*16807)%2147483647)/2147483647;
    return Array.from({length: 26}, () => ({
      lat: (r()*2-1)*75, lng: r()*360-180, alt: .35 + r()*1.4,
      size: .8 + r()*1.8, a: .35 + r()*.5, tw: r()*6.28
    }));
  })();
  function drawNear(now){
    nx.setTransform(nd,0,0,nd,0,0); nx.clearRect(0,0,nc.clientWidth,nc.clientHeight);
    const ox = el.offsetLeft, oy = el.offsetTop;
    for (const p of NEAR){
      const c = globe.getScreenCoords(p.lat, p.lng, p.alt); if (!c) continue;
      const x = c.x + ox, y = c.y + oy;
      const a = p.a * (.75 + .25*Math.sin(now/900 + p.tw));
      const g = nx.createRadialGradient(x,y,0,x,y,p.size*5);
      g.addColorStop(0,`rgba(250,244,234,${a})`); g.addColorStop(.25,`rgba(245,232,214,${a*.35})`); g.addColorStop(1,'rgba(245,232,214,0)');
      nx.fillStyle = g; nx.beginPath(); nx.arc(x,y,p.size*5,0,7); nx.fill();
      nx.fillStyle = `rgba(255,255,255,${Math.min(1,a+.2)})`; nx.beginPath(); nx.arc(x,y,p.size*.6,0,7); nx.fill();
    }
    requestAnimationFrame(drawNear);
  }
  sizeNear(); requestAnimationFrame(drawNear);

  /* ---------- idle drift + return home ---------- */
  let alt = BASE_ALT(), curAlt = alt;
  let mode = 'idle';            // idle | user | tween | focus
  booted = true;
  let driftStart = performance.now();
  let timer = null;
  const back = document.getElementById('back');
  globe.pointOfView({...HOME, altitude:alt}, 0);

  function drift(now){
    if(mode === 'idle' && !reduce){
      const t = (now - driftStart)/1000;
      globe.pointOfView({ lat: HOME.lat + 1.6*Math.sin(t*0.21), lng: HOME.lng + 5*Math.sin(t*0.13),
        altitude: (curAlt += (alt-curAlt)*0.08) }, 0);
    }
    requestAnimationFrame(drift);
  }
  requestAnimationFrame(drift);

  function tween(pov, ms, then){
    mode = 'tween'; clearTimeout(timer);
    globe.pointOfView(pov, ms);
    timer = setTimeout(() => then && then(), ms + 30);
  }
  function goHome(){
    unlockTilt();
    alt = BASE_ALT();
    tween({...HOME, altitude:alt}, 1700, () => { curAlt = alt; driftStart = performance.now(); mode = 'idle'; });
  }
  function scheduleHome(delay){ clearTimeout(timer); timer = setTimeout(goHome, delay); }

  function refresh(){ globe.polygonsData(feats); globe.htmlElementsData(selected ? [selected] : []); }

  /* ---------- on-globe readout with type-out ---------- */
  const FIELDS = [
    ['resources','Key resources'], ['capital','Capital'], ['area','Land area'],
    ['population','Population', 'UN estimate'], ['languages','Languages'], ['currency','Currency'],
    ['religion','Religion'], ['leadership','Leadership']
  ];
  let typeRun = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  async function typeInto(el, text, run, cps){
    if (reduce){ el.textContent = text; return; }
    const c = document.createElement('span'); c.className = 'caret';
    const t = document.createTextNode(''); el.textContent = ''; el.append(t, c);
    const step = Math.max(1, Math.round(text.length / 90));
    for (let i = 0; i < text.length; i += step){
      if (run !== typeRun) return;
      t.data = text.slice(0, i + step);
      await wait(1000 / cps);
    }
    c.remove();
  }
  async function readout(f){
    const run = ++typeRun, d = f.info;
    let el = f._el; for (let i = 0; !el && i < 20; i++){ await wait(30); el = f._el; }
    const info = el && el.querySelector('.info'); if (!info) return;
    info.innerHTML = '<p class="known"></p>' + FIELDS.map(([k,label,note]) =>
      `<div class="row" hidden><b>${label}${note ? ` <small>(${note})</small>` : ''}</b><span></span></div>`).join('');
    await wait(reduce ? 0 : 800);                         // let the zoom land first
    if (run !== typeRun) return;
    info.hidden = false;
    await typeInto(info.querySelector('.known'), d.known, run, 110);
    const rows = info.querySelectorAll('.row');
    for (let i = 0; i < FIELDS.length; i++){
      if (run !== typeRun) return;
      rows[i].hidden = false;
      await wait(reduce ? 0 : 60);
      await typeInto(rows[i].querySelector('span'), d[FIELDS[i][0]], run, 160);
    }
  }

  function select(f){
    typeRun++; if (selected) selected._el = null;
    unlockTilt();                                         // a country can be anywhere, north or south
    selected = f; f._el = null; refresh(); back.hidden = false;
    el.parentElement.classList.add('focused');
    let lat = f.lat, lng = f.lng;
    if (f.info){                                          // leave room for the readout beside/below the pin
      const za = scaleAlt(f.zoomAlt);
      if (innerWidth < 560) lat -= za * 13;   // phones: country high, readout below it
      else { lng += za * 11; lat -= za * 4; }
      readout(f);
    }
    tween({lat, lng, altitude:scaleAlt(f.zoomAlt)}, 1300, () => { mode = 'focus'; });
  }
  function deselect(){
    typeRun++; selected = null; refresh(); back.hidden = true; goHome();
    el.parentElement.classList.remove('focused');
  }
  back.onclick = deselect;

  // phones: vertical swipes scroll the page; only sideways swipes turn the globe
  let lastPointer = 'mouse';
  el.addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, true);
  ctr.addEventListener('start', () => {
    if (mode !== 'focus') mode = 'user'; clearTimeout(timer);
    if (lastPointer === 'touch') { const p = ctr.getPolarAngle(); ctr.minPolarAngle = ctr.maxPolarAngle = p; }
  });
  const unlockTilt = () => { ctr.minPolarAngle = 0; ctr.maxPolarAngle = Math.PI; };
  ctr.addEventListener('end', () => {
    unlockTilt();
    curAlt = globe.pointOfView().altitude;
    if (selected) return;                 // stay on the chosen country until Back or a click on the sea
    alt = curAlt; scheduleHome(1400);
  });

  function zoomBy(f){
    const p = globe.pointOfView();
    const next = Math.max(0.45, Math.min(BASE_ALT() * 1.6, p.altitude * f));
    if (mode === 'idle') { alt = next; return; }          // drift eases into it
    const keep = mode;
    tween({lat:p.lat, lng:p.lng, altitude:next}, 500, () => {
      curAlt = next;
      if (selected || keep === 'focus') mode = 'focus';
      else { alt = next; mode = 'user'; scheduleHome(1400); }
    });
  }
  document.getElementById('zin').onclick = () => zoomBy(1/1.3);
  document.getElementById('zout').onclick = () => zoomBy(1.3);
  setTimeout(() => el.classList.add('ready'), 3000);   // never stay hidden if the texture is slow

  // countries become clickable as soon as their shapes arrive
  {
    const [world, flags, facts, islands] = await dataP;

  feats = topojson.feature(world, world.objects.countries).features
    .filter(f => f.properties.name !== 'Antarctica');
  const have = new Set(feats.map(f => f.id));
  islands.features.forEach(f => { if (!have.has(f.id)) feats.push(f); });   // Cape Verde, Comoros, Mauritius, São Tomé, Seychelles
  feats.forEach(f => {
    f.info = facts[f.id] || null;
    f.label = f.info ? f.info.name : (NAMES[f.properties.name] || f.properties.name);
    f.flag = flags[f.id || f.properties.name] || '';
    // anchor on the largest landmass so France, the US etc. don't point at the ocean
    let main = f.geometry;
    if (f.geometry.type === 'MultiPolygon') {
      const parts = f.geometry.coordinates.map(c => ({type:'Polygon', coordinates:c}));
      main = parts.reduce((a,b) => d3.geoArea(b) > d3.geoArea(a) ? b : a);
    }
    [f.lng, f.lat] = d3.geoCentroid(main);
    f.zoomAlt = Math.max(f.info ? 0.6 : 0.45, Math.min(2.0, 0.3 + Math.sqrt(d3.geoArea(main)) * 3));
  });
    globe.polygonsData(feats);
  }
})();
