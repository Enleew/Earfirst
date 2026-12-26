const $ = selector => document.querySelector(selector);
const inputs = [...document.querySelectorAll('input')];
const defaults = {bottom: 4, height: 9, width: 100};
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
  settings = (await chrome.storage.local.get(key))[key] ?? {...defaults};
  $('#toggle').onclick = () => { enabled = !enabled; send(); };
  function adjust() {
    enabled = true;
    settings.bottom = Math.min(settings.bottom, 100 - settings.height);
    chrome.storage.local.set({[key]:settings});
    send();
  }
  for (const input of inputs) input.oninput = () => {
    settings[input.id] = Number(input.value);
    adjust();
  };
  $('#reset').onclick = () => { settings = {...defaults}; adjust(); };
  await send();
}
init().catch(fail);
