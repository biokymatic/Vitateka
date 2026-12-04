"""Локальный Chromium/Playwright, только тестовый профиль. Из корня: python tools/mobile_qa.py."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from statistics import median
from tempfile import gettempdir
import os
import shutil
import sys
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

snap = Path(os.getenv('VITA_SCREENSHOTS', gettempdir()))
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory='assets'))
Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % server.server_port
errors = []
def start(browser, init=None, width=390):
    p = browser.new_page(viewport={'width': width, 'height':844}, is_mobile=True, has_touch=True)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(str(r.status)+' '+r.url) if not r.ok else None)
    p.route('**/favicon.ico',lambda r:r.fulfill(status=204))
    if init:
        p.add_init_script(init)
    p.goto(url)
    p.evaluate('document.fonts.ready.then(()=>true)')
    return p

def bench(browser, label):
    since, tabs, cards = [], [], []
    for i in range(5):
        p = start(browser)
        p.wait_for_timeout(160)
        since.append(p.evaluate("performance.getEntriesByName('first-contentful-paint')[0].startTime"))
        if i == 0:
            p.screenshot(path=snap/(label+'.png'))
        for script, out in (("go('catalog','',true); go('home','',true)",tabs),
                            ("go('vit','D');window.atlasBack()",cards)):
            out.append(p.evaluate("""()=>{const t=performance.now()
                for(let n=0;n<20;n++){""" + script.replace(');',');void document.body.offsetHeight;') + """
                    ;void document.body.offsetHeight}
                return (performance.now()-t)/20}"""))
        p.close()
    print(label, browser.version, "cold FCP",since, "tab roundtrip median",round(median(tabs),2),
          "D roundtrip median",round(median(cards),2),"ms")

def check(browser):
    p=start(browser)
    p.evaluate("""() => {
       write(s=>{s.notes[localDay()]='Проба';s.stars[170162]=true});
       window.beforePrefs=localStorage.getItem(storageKey);
       window.beforeMain=$('#main').firstChild;
    }""")
    brand = p.locator('.brand')
    brand.click()
    assert brand.get_attribute('aria-expanded') == 'true'
    p.screenshot(path=snap/'picker.png')
    p.evaluate("""() => {
        for(let i=0;i<24;i++) document.querySelector('[data-id="'+(i%2?'sage':'vanilla')+'"]').click()
    }""")
    p.locator('[data-id="classic"]').click()
    assert p.evaluate("window.beforeMain === $('#main').firstChild && window.beforePrefs === localStorage.getItem(storageKey)")
    assert p.evaluate("window.atlasBack() && !modal && document.activeElement.matches('.brand')")
    assert p.evaluate("document.querySelector('#theme-wave').getAnimations().length===0")
    p.reload()
    assert p.evaluate("document.documentElement.dataset.theme==='sage' && document.documentElement.dataset.geometry==='classic'")
    p.emulate_media(reduced_motion='reduce')
    brand.click()
    p.locator('[data-do=themeReset]').click()
    assert p.evaluate("document.documentElement.dataset.geometry==='organic' && !$('#theme-wave').getAnimations().length")
    p.keyboard.press('Escape')
    assert not p.evaluate('modal')
    p.close()
    for init in ('localStorage.setItem("vitateka.appearance.v1","{")',
                 'Object.defineProperty(window, "localStorage", {get:()=>{throw Error("No storage")}})',
                 'localStorage.setItem("vitateka.appearance.v1",JSON.stringify({palette:"constructor",geometry:"glass"}))'):
        p=start(browser,init)
        assert p.evaluate("document.documentElement.dataset.theme==='apricot'")
        if 'glass' in init:
            assert p.evaluate("document.documentElement.dataset.geometry==='classic'")
        p.locator('.brand').click()
        p.locator('[data-id=sage]').click()
        assert p.evaluate("document.documentElement.dataset.theme==='sage'")
        p.close()
    print("Picker, storage isolation, fallbacks, reduced motion, rapid taps, focus and Back passed")


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'))
        baseline = '--baseline' in sys.argv
        bench(browser, 'before' if baseline else 'after')
        if not baseline:
            check(browser)
        browser.close()
        server.shutdown()
        assert not errors, errors
