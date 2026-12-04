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
    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass  # In-flight image requests can be cancelled on navigation.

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
    if init:
        p.add_init_script(init)
    p.goto(url)
    p.evaluate('document.fonts.ready.then(()=>true)')
    return p

def bench(browser, label):
    since, tabs, cards, ready = [], [], [], []
    for i in range(5):
        p = start(browser)
        p.wait_for_timeout(160)
        ready.append(round(p.evaluate("performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd")))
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
    print(label, browser.version, "DOMContentLoaded",ready,"FCP",since, "tab roundtrip median",round(median(tabs),2),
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


def check_home(browser):
    meal="""write(s=>{s.standard='f19';s.journal=[{id:'example',vid:172421,g:150,date:localDay(),time:'13:00'},{id:'sample',vid:170686,g:200,date:localDay(),time:'13:00'},{id:'almond',vid:170567,g:25,date:localDay(),time:'10:00'},{id:'egg',vid:173424,g:100,date:localDay(),time:'07:30'}]});render()"""
    for w in (320,360,390,430):
        p=start(browser,width=w)
        assert p.locator('.garden-tile').count()==8
        assert 'нет записей' in p.locator('.day-summary').inner_text()
        p.evaluate(meal)
        for color in ['apricot','sage','vanilla']:
            for mode in ['organic','classic']:
                p.evaluate("""([c,m])=>{appearance.open();appearance.choose('palette',c);
                    appearance.choose('geometry',m);closeSheet()}""",[color,mode])
                assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
                if w==390 or w==320 and mode=='organic' and color=='apricot':
                    p.screenshot(path=snap/f'home-{w}-{color}-{mode}.png')
        p.evaluate("document.documentElement.style.fontSize='22px'")
        assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
        p.close()
    p=start(browser)
    for i in range(8):
        p.locator('.garden-tile').nth(i).click()
        assert p.evaluate('current.p') == (['shelves']*3 + ['catalog','section','section','diets','diary'])[i]
        if i<3:
            assert p.evaluate('current.id')==str(i)
            p.locator('.specimen-card').first.click()
            p.evaluate('window.atlasBack()')
            assert p.evaluate('current.id')==str(i)
        if i in (4,5):
            assert p.locator('[data-route=topic]').count()>1
        assert p.evaluate("window.atlasBack() && current.p==='home'")
    p.locator('[data-do=findfood]').click()
    p.fill('#search','ке')
    p.evaluate('window.atlasBack()')
    p.locator('.brand').click()
    p.locator('[data-id=sage]').click()
    p.evaluate('window.atlasBack()')
    p.locator('[data-do=findfood]').click()
    assert p.input_value('#search')=='ке'
    p.evaluate("window.atlasBack();day='2020-01-01';balanceRange='week'")
    p.evaluate(meal)
    assert p.locator('.macro>i').count()==3
    assert p.evaluate("""$('.energy-ring strong').textContent === num(balance(state.journal,1008).sum,0)""")
    p.evaluate("delete V[172421].values[1008];delete V[170686].values[1003];stateRevision++;render()")
    assert '≥ ' in p.locator('.energy-ring').inner_text()
    assert p.locator('.macro>i').count()==2
    p.evaluate("state.standard='';stateRevision++;render()")
    assert not p.locator('.macro>i').count()
    p.locator('[data-do=today]').click()
    assert p.evaluate("current.p==='diary' && day===localDay() && balanceRange==='day'")
    p.close()
    print("Eight destinations, four widths, six variants, Back, search, daily totals and missing values passed")

def check_vitamins(browser):
    p=start(browser)
    for w in (320,360,390,430):
        p.set_viewport_size({'width':w,'height':844})
        for mode in ('organic','classic'):
            p.evaluate("m=>{appearance.open();appearance.choose('geometry',m);closeSheet()}",mode)
            for v in 'DCA':
                p.evaluate("k=>go('vit',k)",v)
                p.locator('.plate-art').evaluate("img=>img.decode()")
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                assert not p.locator('article details[open]').count()
                if w==390:
                    p.screenshot(path=snap/f'{v}-{mode}.png')
                assert p.evaluate("window.atlasBack() && current.p==='home'")
    p.set_viewport_size({'width':390,'height':844})
    p.evaluate("appearance.open();appearance.choose('reset');closeSheet();go('vit','D')")
    serving=p.locator('.vit-serving')
    assert '1,1 мкг' in serving.inner_text()
    p.locator('[data-id="175155"]').click()
    assert 'нет значения' in serving.inner_text()
    p.locator('[data-id="172001"]').click()
    assert '13 мкг' in serving.inner_text()
    serving.locator('button').click()
    assert p.evaluate("current.p==='food' && window.atlasBack() && current.id==='D'")
    assert '13 мкг' in serving.inner_text()
    p.evaluate("go('vit','C')")
    p.locator('[data-id="168153"]').click()
    assert '69,5 мг' in serving.inner_text()
    assert p.locator('article .inline-link[data-id="1089"]').count()==1
    p.evaluate("go('vit','A')")
    p.locator('summary',has_text='Сравнить продукты').click()
    p.wait_for_selector('details[open] [data-route="food"]')
    assert 'RAE' in p.locator('details[open]').first.inner_text()
    p.locator('.plate-art').evaluate("img=>img.dispatchEvent(new Event('error'))")
    assert p.locator('.plate-art').is_hidden()
    assert p.locator('h1').is_visible()
    p.close()
    print("Pilot D/C/A, portions, null, nested links, Back, units and image fallback passed")

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'))
        baseline = '--baseline' in sys.argv
        bench(browser, 'before' if baseline else 'after')
        if not baseline:
            check(browser)
            check_home(browser)
            check_vitamins(browser)
        browser.close()
        server.shutdown()
        assert not errors, errors
