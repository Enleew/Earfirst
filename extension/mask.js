(() => {
  // Isolated extension world. Reopening the popup reuses the same controller.
  if (globalThis.earfirst) return globalThis.earfirst;
  const state = globalThis.earfirst = {key:'site:' + location.origin, enabled:false};
  const band = document.createElement('div');
  band.setAttribute('aria-hidden', 'true');
  band.style.cssText = 'all:initial!important;position:fixed!important;pointer-events:none!important;background:black!important;z-index:2147483647!important;';
  let settings, timer, peeking = false, clipped;

  let editing = false, drag, frame;
  const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
  const style = (key, value) => band.style.setProperty(key, value, 'important');
  style('touch-action', 'none');
  style('cursor', 'move');
  const shadow = band.attachShadow({mode:'closed'});
  for (const corner of ['nw','ne','sw','se']) {
    const handle = document.createElement('span');
    handle.dataset.corner = corner;
    handle.style.cssText = 'position:absolute;width:14px;height:14px;background:#89f5bd;' +
      'border:1px solid #102522;border-radius:50%;cursor:' + corner + '-resize;' +
      (corner.includes('n') ? 'top' : 'bottom') + ':-3px;' +
      (corner.includes('w') ? 'left' : 'right') + ':-3px';
    shadow.append(handle);
  }
  function unlock(on) {
    editing = on;
    style('pointer-events', on ? 'auto' : 'none');
    style('outline', on ? '2px solid #89f5bd' : 'none');
    for (const h of shadow.children) h.hidden = !on;
    if (!on && drag) finish();
  }
  unlock(false);
  shadow.addEventListener('pointerdown', e => start(e, e.target.dataset.corner));
  band.addEventListener('pointerdown', e => start(e, ''));
  function start(e, corner) {
    if (!editing || e.button !== 0 || drag) return;
    e.preventDefault();
    e.stopPropagation();
    band.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, corner, ...frame, ...settings};
  }
  band.addEventListener('pointermove', e => {
    const d = drag;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    const dx = 100*(e.clientX-d.x)/d.w;
    const dy = 100*(e.clientY-d.y)/d.h;
    let l = d.center-d.width/2, r = l+d.width;
    let b = 100-d.bottom, t = b-d.height;
    if (!d.corner) {
      l = clamp(l+dx,0,100-d.width);
      t = clamp(t+dy,0,100-d.height);
      r = l+d.width;
      b = t+d.height;
    } else {
      if (d.corner.includes('w')) l = clamp(l+dx,0,r-10);
      else r = clamp(r+dx,l+10,100);
      if (d.corner.includes('n')) t = clamp(t+dy,Math.max(0,b-35),b-1);
      else b = clamp(b+dy,t+1,Math.min(100,t+35));
    }
    Object.assign(settings,{center:(l+r)/2,width:r-l,height:b-t,bottom:100-b});
    draw();
  });
  function finish() {
    if (!drag) return;
    const {id} = drag;
    drag = null;
    if (band.hasPointerCapture(id)) band.releasePointerCapture(id);
    chrome.storage.local.set({[state.key]:settings});
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture'])
    band.addEventListener(name, finish);

  function restore() {
    if (!clipped) return;
    const {video, value, priority} = clipped;
    video.style.setProperty('clip-path', value, priority);
    clipped = null;
  }

  function largestVideo() {
    let best = null, area = 0;
    for (const video of document.querySelectorAll('video')) {
      if (document.fullscreenElement && !document.fullscreenElement.contains(video)) continue;
      const r = video.getBoundingClientRect();
      const w = Math.min(innerWidth,r.right) - Math.max(0,r.left);
      const h = Math.min(innerHeight,r.bottom) - Math.max(0,r.top);
      if (w <= 0 || h <= 0 || w*h <= area || getComputedStyle(video).visibility === 'hidden') continue;
      area = w*h;
      best = video;
    }
    return best;
  }

  function draw() {
    const video = state.enabled && largestVideo();
    const root = document.fullscreenElement || document.documentElement;
    if (clipped && (clipped.video !== video || root !== video || peeking)) restore();
    if (!video || peeking) {
      band.remove();
      return Boolean(video);
    }
    const r = video.getBoundingClientRect();
    let w = r.width, h = r.height;
    // Account for centered letterboxing inside the video element.
    if (video.videoWidth && video.videoHeight && getComputedStyle(video).objectFit === 'contain') {
      const scale = Math.min(w/video.videoWidth, h/video.videoHeight);
      w = video.videoWidth * scale;
      h = video.videoHeight * scale;
    }
    const width = w * settings.width / 100;
    const height = h * settings.height / 100;
    frame = {w,h};
    const x = (r.width-w)/2 + w*settings.center/100 - width/2;
    const y = (r.height+h)/2 - h*settings.bottom/100 - height;
    if (root === video) {
      // Native fullscreen excludes sibling overlays. Cut a hole over the backdrop.
      band.remove();
      clipped ??= {video, value:video.style.clipPath, priority:video.style.getPropertyPriority('clip-path')};
      const a = x+'px', b = y+'px', c = (x+width)+'px', d = (y+height)+'px';
      video.style.setProperty('clip-path',
        'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+
        [a+' '+b,c+' '+b,c+' '+d,a+' '+d,a+' '+b].join(',')+')','important');
    } else {
      style('background',settings.blur ? 'rgba(0,0,0,.18)' : 'black');
      style('backdrop-filter',settings.blur ? 'blur(14px)' : 'none');
      if (band.parentElement !== root) root.append(band);
      for (const [name,value] of Object.entries({left:r.left+x,top:r.top+y,width,height}))
        band.style.setProperty(name,value+'px','important');
    }
    return true;
  }

  function down(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target?.isContentEditable || e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'Shift') return unlock(true);
    if (e.code !== 'Backquote' || drag) return;
    peeking = true;
    draw();
  }
  function release(e) {
    if (e.type === 'blur' || e.key === 'Shift') unlock(false);
    if (!peeking || (e.type === 'keyup' && e.code !== 'Backquote')) return;
    peeking = false;
    draw();
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.key !== state.key) return;
    unlock(false);
    settings = {center:50,...message.settings};
    if (state.enabled !== message.enabled) {
      state.enabled = message.enabled;
      peeking = false;
      const listen = state.enabled ? 'addEventListener' : 'removeEventListener';
      for (const [name, fn] of Object.entries({keydown:down,keyup:release,blur:release,
        scroll:draw,resize:draw,fullscreenchange:draw})) window[listen](name,fn,true);
      clearInterval(timer);
      if (state.enabled) timer = setInterval(draw,350);
    }
    reply(draw());
  });
  return state;
})();
