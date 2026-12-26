const $ = selector => document.querySelector(selector);
const inputs = [...document.querySelectorAll('input')];
const defaults = {bottom: 4, height: 9, width: 100, center: 50, blur: false};
let tabId, key, enabled, settings;

const language = document.createElement('button');
language.id = 'language';
language.disabled = true;
$('#toggle').before(language);
let zh = false, statusKey = 'loading';
const statusText = {
  loading: ['Looking for a video…', '正在查找视频…'],
  failed: ['Open a regular webpage with a video and try again.', '请打开包含视频的普通网页后重试。'],
  off: ['Off · Adjust a slider to start.', '已关闭 · 调整滑块即可开启'],
  on: ['On · Settings saved for this site.', '已开启 · 已保存当前网站的设置'],
  waiting: ['On · Waiting for a video in the main page.', '已开启 · 正在等待主页面加载视频']
};

function translate() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  language.textContent = zh ? 'EN' : '中文';
  language.lang = zh ? 'en' : 'zh-CN';
  language.title = zh ? 'Switch to English' : '切换到简体中文';
  $('#status').textContent = statusText[statusKey][Number(zh)];
  $('#toggle').textContent = enabled ? (zh ? '关闭' : 'Turn off') : (zh ? '开启' : 'Turn on');
  $('small').textContent = zh ? '按住 Shift 拖动遮挡条，或拖动四角调整大小' :
    'Hold Shift on the video to move or resize from a corner';
  const labels = zh ? ['距底部', '高度', '宽度'] : ['Distance from bottom', 'Height', 'Width'];
  inputs.forEach((input, i) => { input.parentElement.firstChild.nodeValue = labels[i] + ' '; });
  $('#blur').textContent = zh ? (settings?.blur ? '模糊 · 开' : '模糊 · 关') :
    (settings?.blur ? 'Blur · On' : 'Blur · Off');
  $('#reset').textContent = zh ? '重置' : 'Reset';
  $('kbd').previousSibling.nodeValue = zh ? ' 按住 ' : ' Hold ';
  $('kbd').nextSibling.nodeValue = zh ? ' 临时查看字幕' : ' on the page to peek';
}

language.onclick = () => {
  zh = !zh;
  translate();
  chrome.storage.local.set({language: zh ? 'zh-CN' : 'en'});
};

function fail() {
  statusKey = 'failed';
  translate();
  $('#toggle').disabled = true;
  $('main').hidden = true;
}

function render() {
  $('#toggle').disabled = false;
  translate();
  $('main').hidden = false;
  const preview = $('section div');
  preview.style.left = settings.center + '%';
  preview.style.background = settings.blur ? 'rgba(0,0,0,.18)' : 'black';
  preview.style.backdropFilter = settings.blur ? 'blur(5px)' : 'none';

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
    statusKey = !enabled ? 'off' : found ? 'on' : 'waiting';
    translate();
  } catch { fail(); }
}

async function init() {
  const saved = (await chrome.storage.local.get('language')).language;
  zh = saved ? saved === 'zh-CN' : navigator.language.startsWith('zh');
  language.disabled = false;
  translate();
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
