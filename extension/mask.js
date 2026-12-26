(() => {
  // Isolated extension world. Reopening the popup reuses the same controller.
  if (globalThis.earfirst) return globalThis.earfirst;
  const state = globalThis.earfirst = {key:'site:' + location.origin, enabled:false};
  const band = document.createElement('div');
  band.setAttribute('aria-hidden', 'true');
  band.style.cssText = 'all:initial!important;position:fixed!important;pointer-events:none!important;background:black!important;z-index:2147483647!important;';
  let settings, timer, peeking = false, clipped;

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
    const x = (r.width-width)/2;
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
      if (band.parentElement !== root) root.append(band);
      for (const [name,value] of Object.entries({left:r.left+x,top:r.top+y,width,height}))
        band.style.setProperty(name,value+'px','important');
    }
    return true;
  }

  function down(e) {
    if (e.code !== 'Backquote' || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target?.isContentEditable || e.target?.matches?.('input,textarea,select')) return;
    peeking = true;
    draw();
  }
  function release(e) {
    if (!peeking || (e.type === 'keyup' && e.code !== 'Backquote')) return;
    peeking = false;
    draw();
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.key !== state.key) return;
    settings = message.settings;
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
