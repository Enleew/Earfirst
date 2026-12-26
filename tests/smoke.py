"""Run with Python and Playwright. Set CHROME_BIN to override Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "extension"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
    page = browser.new_page(viewport={"width": 1000, "height": 700})
    page.set_default_timeout(2500)
    page.set_content("""
    <style>body{margin:0} video{display:block;width:800px;height:450px;object-fit:contain}
    video:fullscreen{width:100%;height:100%}</style>
    <section><video muted autoplay></video></section>
    <script>
      const canvas = document.createElement('canvas');
      canvas.width=800; canvas.height=450;
      const video=document.querySelector('video');
      video.srcObject=canvas.captureStream(10);
      const g=canvas.getContext('2d');
      g.fillStyle='teal'; g.fillRect(0,0,800,450);
      g.fillStyle='white'; g.font='24px sans-serif';
      g.fillText('Listen first',330,375); g.fillText('先听一遍',330,420);
      window.chrome = window.chrome || {};
      chrome.runtime={onMessage:{addListener(fn){window.receive=fn}}};
    </script>""")
    page.wait_for_function("video.videoWidth === 800")
    code = (root/'mask.js').read_text()
    def open_popup():
        state = page.evaluate(code)
        page.evaluate("""()=>{
          document.querySelector('iframe')?.remove();
          const f=document.createElement('iframe');
          f.style='position:fixed;right:0;top:0;width:350px;height:600px;z-index:2147483647';
          document.body.append(f);
        }""")
        popup = page.frames[-1]
        popup.set_content((root/'popup.html').read_text().split('<script')[0])
        popup.add_style_tag(path=str(root/'popup.css'))
        popup.evaluate("""state=>{
          window.chrome=window.chrome||{};
          chrome.tabs={query:async()=>[{id:1}],sendMessage:(_,msg)=>new Promise(resolve=>parent.receive(msg,{},resolve))};
          chrome.scripting={executeScript:async()=>[{result:state}]};
          chrome.storage={local:{get:async()=>parent.saved||{},set:v=>parent.saved=v}};
        }""", state)
        popup.add_script_tag(path=str(root/'popup.js'))
        popup.wait_for_selector('#toggle:enabled')
        return popup

    ui = open_popup()
    ui.click('#toggle')
    band = page.locator('div[aria-hidden]')
    band.wait_for()
    box = band.bounding_box()
    assert box['y'] > 375 and box['y'] < 420 < box['y'] + box['height']
    page.evaluate('window.focus()')
    page.keyboard.down('Backquote')
    assert band.count() == 0
    page.keyboard.up('Backquote')
    assert band.count() == 1
    ui.locator('#width').fill('60')
    page.wait_for_function("document.querySelector('div').offsetWidth === 480")
    assert ui.evaluate("Object.values(parent.saved)[0].width") == 60
    page.evaluate("video.style.width='400px'")
    page.wait_for_function("document.querySelector('div').offsetWidth === 240")
    page.evaluate("document.querySelector('section').requestFullscreen()")
    page.wait_for_selector("section > div")
    page.evaluate("document.exitFullscreen()")
    page.evaluate("video.requestFullscreen()")
    page.wait_for_function("video.style.clipPath.startsWith('polygon')")
    page.evaluate("document.exitFullscreen()")
    page.wait_for_function("!video.style.clipPath")

    ui = open_popup()
    assert ui.inner_text('#toggle') == 'Turn off'
    assert ui.locator("#width").input_value() == "60"
    ui.click('#toggle')
    band.wait_for(state='detached')
    browser.close()
    print('Passed positioning, peek, slider, resize, fullscreen, reopen and removal')
