const $ = selector => document.querySelector(selector);
const inputs = [...document.querySelectorAll('input')];
const defaults = {bottom: 4, height: 9, width: 100, center: 50, blur: false};
let tabId, key, enabled, settings;

function fail() {
  $('#status').textContent = 'Open a regular webpage with a video and try again.';
  $('#toggle').disabled = true;
  $('main').hidden = true;
}

function render() {
  $('#toggle').disabled = false;
  $('#toggle').textContent = enabled ? 'Turn off' : 'Turn on';
  $('main').hidden = false;
  const preview = $('section div');
  preview.style.left = settings.center + '%';
  preview.style.background = settings.blur ? 'rgba(0,0,0,.18)' : 'black';
  preview.style.backdropFilter = settings.blur ? 'blur(5px)' : 'none';
  $('#blur').textContent = settings.blur ? 'Blur · On' : 'Blur · Off';
  $('#blur').setAttribute('aria-pressed', String(settings.blur));
  for (const input of inputs) {
    input.value = settings[input.id];
    const value = input.value + '%';
    input.previousElementSibling.value = value;
    $('section div').style[input.id] = value;
  }
}

async function send() {
  render();
  try {
    const found = await chrome.tabs.sendMessage(tabId, {enabled, settings, key});
    $('#status').textContent = !enabled ? 'Off · Adjust a slider to start.' :
      found ? 'On · Settings saved for this site.' : 'On · Waiting for a video in the main page.';
  } catch { fail(); }
}

async function init() {
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  tabId = tab.id;
  const [{result}] = await chrome.scripting.executeScript({
    target:{tabId}, files:['mask.js']
  });
  key = result.key;
  enabled = result.enabled;
  settings = {...defaults,...(await chrome.storage.local.get(key))[key]};
  $('#toggle').onclick = () => { enabled = !enabled; send(); };
  function adjust() {
    enabled = true;
    settings.bottom = Math.min(settings.bottom, 100 - settings.height);
    const half = settings.width/2;
    settings.center = Math.max(half, Math.min(100-half, settings.center));
    chrome.storage.local.set({[key]:settings});
    send();
  }
  for (const input of inputs) input.oninput = () => {
    settings[input.id] = Number(input.value);
    adjust();
  };
  $('#blur').onclick = () => { settings.blur = !settings.blur; adjust(); };
  $('#reset').onclick = () => { settings = {...defaults}; adjust(); };
  await send();
}
init().catch(fail);
