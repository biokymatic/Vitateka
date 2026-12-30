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
    p.on('response', lambda r: errors.append(str(r.status)+' '+r.url) if r.status >= 400 else None)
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
    legacy = '{"palette":"sage","geometry":"classic","motion":false}'
    init = 'if(!localStorage.getItem("vitateka.appearance.v1"))localStorage.setItem("vitateka.appearance.v1",'+repr(legacy)+')'
    p = start(browser, init)
    p.evaluate("""() => {
        write(s=>{s.notes[localDay()]='Проба';s.stars[170162]=true});
        window.beforeDiary = localStorage.getItem(storageKey);
        window.beforeMain = $('#main').firstChild;
    }""")
    assert p.locator('html').get_attribute('data-motion') == 'minimal'
    brand = p.locator('.brand')
    brand.click()
    assert brand.get_attribute('aria-expanded') == 'true'
    assert not p.locator('[data-choice]').count()
    p.screenshot(path=snap/'motion.png')
    p.evaluate("""() => {
        for(let i=0; i<24; i++) {
            const mode = i%2 ? 'normal' : 'minimal';
            document.querySelector('[data-id="'+mode+'"]').click()
        }
    }""")
    assert p.evaluate("window.beforeMain === $('#main').firstChild && window.beforeDiary === localStorage.getItem(storageKey)")
    assert p.evaluate("localStorage.getItem('vitateka.appearance.v1')")==legacy
    assert p.evaluate("window.atlasBack() && !modal && document.activeElement.matches('.brand')")
    p.reload()
    assert p.locator('html').get_attribute('data-motion') == 'normal'
    assert p.locator('html').get_attribute('data-geometry') == 'mechanica'
    p.emulate_media(reduced_motion='reduce')
    assert p.locator('.garden-tile').first.evaluate("e=>getComputedStyle(e,'::before').transitionDuration === '0s'")
    assert p.evaluate("!document.getAnimations().length")
    brand.click()
    p.keyboard.press('Escape')
    assert not p.evaluate('modal')
    p.close()
    for init in ('localStorage.setItem("vitateka.appearance.v1","{")',
                 'Object.defineProperty(window,"localStorage",{get:()=>{throw Error("No storage")}})',
                 'localStorage.setItem("vitateka.mechanica.motion.v1","invalid")'):
        p=start(browser,init)
        p.locator('.brand').click()
        p.locator('[data-id=minimal]').click()
        assert p.locator('html').get_attribute('data-motion') == 'minimal'
        p.close()
    print("Motion preferences, legacy storage, fallbacks, reduced motion, rapid taps, focus and Back passed")


def check_home(browser):
    meal="""write(s=>{s.standard='f19';s.journal=[{id:'example',vid:172421,g:150,date:localDay(),time:'13:00'},{id:'sample',vid:170686,g:200,date:localDay(),time:'13:00'},{id:'almond',vid:170567,g:25,date:localDay(),time:'10:00'},{id:'egg',vid:173424,g:100,date:localDay(),time:'07:30'}]});render()"""
    for w in (320,360,390,430):
        p=start(browser,width=w)
        assert p.locator('.garden-tile').count()==8
        assert 'нет записей' in p.locator('.day-summary').inner_text()
        p.evaluate(meal)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert p.locator('.energy-ring strong').inner_text().endswith('%')
        if w in (320,390):
            p.screenshot(path=snap/f'home-{w}.png')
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
    p.locator('[data-id=minimal]').click()
    p.evaluate('window.atlasBack()')
    p.locator('[data-do=findfood]').click()
    assert p.input_value('#search')=='ке'
    p.evaluate("window.atlasBack();day='2020-01-01';balanceRange='week'")
    p.evaluate(meal)
    assert p.locator('.macro>i').count()==3
    assert p.evaluate("""$('.energy-ring > span').textContent.startsWith(num(balance(state.journal,1008).sum,0)+' из ')""")
    p.evaluate("delete V[172421].values[1008];delete V[170686].values[1003];stateRevision++;render()")
    assert '≥ ' in p.locator('.energy-ring').inner_text()
    assert p.locator('.macro>i').count()==2
    p.evaluate("state.standard='';stateRevision++;render()")
    assert not p.locator('.macro>i').count()
    p.locator('[data-do=today]').click()
    assert p.evaluate("current.p==='diary' && day===localDay() && balanceRange==='day'")
    p.close()
    print("Eight destinations, four widths, Back, search, daily totals and missing values passed")

def check_vitamins(browser):
    p=start(browser)
    for w in (320,360,390,430):
        p.set_viewport_size({'width':w,'height':844})
        for v in 'DCA':
            p.evaluate("k=>go('vit',k)",v)
            p.locator('.plate-art').evaluate("img=>img.decode()")
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert not p.locator('article details[open]').count()
            if w==390:
                p.screenshot(path=snap/f'{v}-mechanica.png')
            assert p.evaluate("window.atlasBack() && current.p==='home'")
    p.set_viewport_size({'width':390,'height':844})
    p.evaluate("go('vit','D')")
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

def check_iron(browser):
    p = start(browser)
    p.locator('.garden-tile', has_text='Минералы').click()
    p.locator('button[data-route="nut"][data-id="1089"]').first.click()
    assert p.get_by_role('heading', name='Железо', exact=True).is_visible()
    assert 'гемоглобин' in p.get_by_role('tabpanel').inner_text()
    p.evaluate("window.originalHero=document.querySelector('.plate-art')")
    p.get_by_role('tab',name='Усвоение').click()
    p.get_by_role('tabpanel').locator('[data-id="172421"]').click()
    assert p.evaluate("current.p==='food' && current.id==='172421' && window.atlasBack()")
    assert p.get_by_role('tab',name='Усвоение').get_attribute('aria-selected')=='true'
    p.get_by_role('tab',name='Нормы').click()
    assert 'Выберите' in p.get_by_role('tabpanel').inner_text()
    p.get_by_role('tabpanel').get_by_role('button',name='Перейти в дневник').click()
    assert p.evaluate("current.p==='diary' && window.atlasBack()")
    p.evaluate("write(s=>{s.standard='f19'});redraw()")
    assert p.locator('.norm-value').inner_text()=='23 мг'
    p.get_by_role('tab',name='Источники').click()
    p.get_by_text('Сравнить продукты по порции', exact=True).click()
    p.locator('details[open] [data-route="food"]').nth(1).wait_for()
    p.get_by_role('tab',name='Источники').focus()
    p.keyboard.press('Home')
    assert p.get_by_role('tab',name='Обзор').get_attribute('aria-selected')=='true'
    p.evaluate("window.originalHero=document.querySelector('.plate-art')")
    for _ in range(5):
        for key in ('ArrowRight','End','ArrowLeft','Home'):
            p.keyboard.press(key)
    assert p.evaluate("originalHero===document.querySelector('.plate-art')")
    for w in (320,360,390,430):
        p.set_viewport_size({'width':w,'height':844})
        p.evaluate("window.scrollTo(0,0)")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if w==390:
            p.screenshot(path=snap/'iron.png')
    p.get_by_role('tab',name='Запасы').click()
    p.get_by_role('button',name='Если выявлен дефицит железа',exact=False).click()
    assert p.evaluate("current.id==='defiron' && window.atlasBack()")
    p.get_by_role('tab',name='Усвоение').click()
    p.get_by_role('button',name='Чечевицу и перец в покупки').click()
    assert p.evaluate("current.p==='shop' && state.shop.filter(x=>[170108,172421].includes(x.vid)).length===2")
    p.close()
    print("Iron: real catalogue, food, condition, diary, profile, shopping, keyboard, nulls and Back passed")


def check_major_minerals(browser):
    p = start(browser)
    p.locator('.garden-tile', has_text='Минералы').click()
    for key, name in [('1087','Кальций'),('1090','Магний')]:
        p.locator(f'[data-route="nut"][data-id="{key}"]').first.click()
        assert p.get_by_role('heading',name=name,exact=True).is_visible()
        assert p.get_by_role('tab',selected=True).inner_text() == 'Обзор'
        assert not p.locator('article details[open]').count()
        for width in (320,360,390,430):
            p.set_viewport_size({'width':width,'height':844})
            for button in p.get_by_role('tab').all():
                button.click()
                assert p.get_by_role('tabpanel').count() == 1
                assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        p.set_viewport_size({'width':390,'height':844})
        if key=='1087':
            p.get_by_role('tab',name='Этикетка').click()
            result=p.locator('#calcium-result')
            assert result.inner_text()=='240 мг кальция'
            p.locator('#calcium-serving').fill('75')
            assert result.inner_text()=='90 мг кальция'
            p.locator('#calcium-density').fill('80')
            assert result.inner_text()=='60 мг кальция'
            for entry in ('','-1'):
                p.locator('#calcium-serving').fill(entry)
                assert 'Введите' in result.inner_text()
            p.locator('#calcium-serving').fill('0')
            assert result.inner_text()=='0 мг кальция'
            p.locator('#calcium-serving').fill('125.5')
            assert result.inner_text()=='100,4 мг кальция'
            p.get_by_role('tabpanel').locator('[data-route="food"]').click()
            assert p.evaluate("current.id==='171284' && window.atlasBack()")
            assert p.get_by_role('tab',selected=True).inner_text()=='Этикетка'
            assert result.inner_text()=='100,4 мг кальция'
            p.locator('#calcium-density').fill('120')
            p.locator('#calcium-serving').fill('200')
            p.locator('#calcium-serving').blur()
            p.evaluate('window.scrollTo(0,0)')
            p.screenshot(path=snap/'calcium.png')
            p.get_by_role('tab',name='Продукты').click()
            p.get_by_role('tabpanel').get_by_role('button',name='витамин D',exact=True).click()
            assert p.evaluate("current.id==='D' && window.atlasBack()")
            p.get_by_role('tab',name='Кости').click()
            p.get_by_role('tabpanel').locator('[data-id="postbone"]').click()
            assert p.evaluate("current.id==='postbone' && window.atlasBack()")
        else:
            p.get_by_role('tab',name='В тарелке').click()
            p.get_by_label('Семечки тыквенные').check()
            p.get_by_label('Миндаль').check()
            p.get_by_role('tab',name='Судороги').click()
            p.get_by_role('tabpanel').locator('[data-id="muscles"]').click()
            assert p.evaluate("current.id==='muscles' && window.atlasBack()")
            p.get_by_role('tab',name='В тарелке').click()
            assert p.get_by_label('Миндаль').is_checked()
            p.get_by_role('button',name='В список покупок').click()
            assert p.evaluate("current.p==='shop' && state.shop.length===2 && window.atlasBack()")
            assert p.get_by_label('Миндаль').is_checked()
            p.get_by_role('button',name='В список покупок').click()
            assert p.evaluate("state.shop.length===2 && window.atlasBack()")
            p.get_by_role('tab',name='Сон и давление').click()
            p.evaluate('window.scrollTo(0,0)')
            p.screenshot(path=snap/'magnesium.png')
            p.get_by_role('tabpanel').locator('[data-id="bp"]').click()
            assert p.evaluate("current.id==='bp' && window.atlasBack()")
        p.get_by_role('tab',name='Норма',exact=True).click()
        assert 'Выберите' in p.get_by_role('tabpanel').inner_text()
        p.evaluate("write(s=>{s.standard='f19'});redraw()")
        expected = '1000' if key=='1087' else '350'
        assert p.locator('.norm-value').inner_text().replace(' ','') == expected+' мг'
        p.locator('summary',has_text='Материалы и источники').click()
        assert p.locator('details[open] a[href^="https://"]').count() >= 5
        p.evaluate("write(s=>{s.standard=''});window.atlasBack()")
    p.close()
    print('Calcium label, magnesium shopping, real links, four widths, profile norms and returning to each selection passed')


GRAIN_MASSES = {
    '168871': ('варёного пшена', '150'),
    '168928': ('варёных макарон без соуса', '150'),
    '168933': ('сухой манки', '40'),
    '169700': ('готового кускуса', '150'),
    '172684': ('хлеба до подсушивания', '35'),
}


EDITORIAL_FOODS = {
    '171711': '01-Голубика',
    '171705': '02-Авокадо',
    '171726': '03-Финик-Деглет-Нур',
    '170187': '04-Грецкий-орех',
    '172231': '05-Куркума',
}


FRUIT_FOODS = {
    '167746': '06-Лимон',
    '169105': '07-Мандарин',
    '171722': '08-Клюква',
}
FRUIT_TOPICS = {'juice': '09-Фруктовый-сок', 'sweetdrinks': '10-Сладкая-газировка'}


def open_topic(page, key):
    page.locator('#nav [data-id="diets"]').click()
    category = page.evaluate('key=>T[key].section', key)
    if key in ('ldl', 'kidney', 't2', 'insulin'):
        assert category == 'При заболеваниях и состояниях'
    if key in FRUIT_TOPICS:
        assert category == 'Лучше реже'
    main = page.locator('main')
    main.locator(f'[data-route="section"][data-id="{category}"]').click()
    main.locator(f'[data-route="topic"][data-id="{key}"]').click()
    assert page.evaluate("current.id") == key


def capture_guides(browser, output, cards, *, topics=False):
    """Снимки запущенного приложения. Меняются только размер окна и раскрытие разделов."""
    output.mkdir(parents=True, exist_ok=True)
    for key, name in cards.items():
        width = 430
        p = browser.new_page(viewport={'width': width, 'height': 844}, device_scale_factor=2,
                             is_mobile=True, has_touch=True, reduced_motion='reduce')
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('response', lambda r: errors.append(str(r.status)+' '+r.url) if r.status >= 400 else None)
        p.goto(url)
        if topics:
            open_topic(p, key)
        else:
            p.locator('#nav [data-id="catalog"]').click()
            base = p.evaluate('id => V[id].food_id', key)
            p.locator(f'main .food-tile[data-id="{base}"]').click()
            if str(base) != key:
                p.locator(f'main [data-do="form"][data-id="{key}"]').click()
        assert p.evaluate('current.id') == key
        p.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode())]).then(()=>true)")
        for full in ((False,) if topics else (False, True)):
            p.evaluate("""full => {
                for(const d of document.querySelectorAll('main details')) {
                    const t=d.querySelector('summary').textContent.trim();
                    if(full || !/^(Витамины и минералы|Витамины|Минералы|Подробный состав)$/.test(t)) d.open=true;
                }
                window.scrollTo(0, 0);
            }""", full)
            p.evaluate("document.fonts.ready.then(()=>true)")
            height = p.evaluate("document.documentElement.scrollHeight")
            p.set_viewport_size({'width': width, 'height': height})
            p.wait_for_function("""() => scrollY===0 && document.documentElement.scrollHeight<=innerHeight &&
                document.documentElement.scrollWidth<=innerWidth &&
                document.querySelector('main > :last-child').getBoundingClientRect().bottom <=
                    document.querySelector('#nav').getBoundingClientRect().top""", timeout=4000)
            assert p.evaluate("""() => {
                const m=document.querySelector('main');
                // Название публикации в источниках может совпасть с заголовком статьи.
                const text=[...m.querySelectorAll('section.paper')].map(el=>el.innerText).join('\\n');
                const t=topicGuides[current.id], g=foodGuides[current.id];
                const parts=t ? [t.headline,t.intro,t.text,t.practice,t.scope].join('\\n\\n').split('\\n\\n')
                              : [g.title,...g.paragraphs,...(g.plain?Object.values(g.subheads||{}):[])];
                if(t)parts.push(...Object.values(t.subheads||{}));
                const urls=t ? t.source_ids.map(k=>D.sources[k].url) : g.sources.map(([,u])=>u);
                return parts.every(s=>text.split(s).length===2)
                    && urls.every(u=>[...m.querySelectorAll('a')].some(a=>
                        a.getAttribute('href')===u && a.getClientRects().length));
            }"""), key
            if full or topics:
                assert p.locator('main details:not([open])').count()==0
            filename = name + ('-состав' if full else '') + '.png'
            p.screenshot(path=output/filename, full_page=True, animations='disabled')
            print(filename, width*2, height*2)
        p.close()



def check_spice(browser):
    p = start(browser, width=390)
    p.locator('#nav [data-id="catalog"]').click()
    p.locator('#group').select_option(label='Пряности')
    p.locator('#search').fill('куркума')
    assert p.locator('.food-tile').count() == 1
    tile = p.locator('.food-tile[data-id="172231"]')
    assert 'food-172231.webp' in tile.locator('.thumb').evaluate('e => getComputedStyle(e).backgroundImage')
    tile.click()
    p.locator('main [data-do="eat"]').click()
    assert p.locator('#mealvariant').input_value() == '172231'
    assert p.locator('#grams').input_value() == '1'
    p.locator('#eatform button[type=submit]').click()
    p.reload()
    assert p.evaluate("""state.journal.length===1 && state.journal[0].vid==172231 &&
        state.journal[0].g===1 && balance(state.journal,1101).sum===0.198 &&
        balance(state.journal,1009).known===0""")
    p.close()
    print('Turmeric search, image, diary and reload passed')


def check_food_guides(browser, only=None):
    p = start(browser, width=320)
    main = p.locator('main')
    catalog = p.locator('#nav [data-id="catalog"]')
    catalog.click()
    initial = p.evaluate("localStorage.getItem('list.nutrition.v1')")
    guides = p.evaluate("foodGuides")
    assert len(guides) >= 56
    if only:
        missing = set(only) - guides.keys()
        assert not missing, ('Нет карточек в приложении', sorted(missing))
        guides = {key: guides[key] for key in only}

    def open_food(page, key):
        base = page.evaluate("key => String(V[key].food_id)", key)
        page.locator(f'main .food-tile[data-id="{base}"]').click()
        if base != key:
            page.locator(f'main [data-do="form"][data-id="{key}"]').click()
        assert page.evaluate('current.id') == key

    for key, guide in guides.items():
        open_food(p, key)
        if key in GRAIN_MASSES:
            main.locator('[data-do="eat"]').click()
            label, grams = GRAIN_MASSES[key]
            assert p.locator('#mealvariant').input_value() == key
            assert p.evaluate('key=>V[key].form', key) in p.locator('#eatform').inner_text()
            assert p.get_by_label(f'Масса {label}, г').input_value() == grams
            assert p.locator('#porridge').count() == int(key == '168933')
            p.locator('#overlay .close').click()
        main.locator('[data-do="portion"][data-id="serv"]').click()
        # Проверяем, где виден текст и куда ведут ссылки, до перехода к другой статье.
        text = main.inner_text()
        lead = main.locator('.form-label + section.paper:visible')
        plain = guide.get('plain', False)
        title = guide['title'] if plain else guide.get('subheads', {}).get('1', 'Чем полезен')
        assert lead.locator('h3').inner_text() == title, key
        starts = sorted(int(i)-1 for i in guide.get('subheads', {}))
        size = len(guide['paragraphs'])
        count = min(starts, default=size) if plain else guide.get('leadCount', 1)
        assert lead.locator('p:visible').all_inner_texts() == guide['paragraphs'][:count], key
        assert lead.evaluate('el => el.nextElementSibling.matches(".actions")'), key
        pair = main.locator('section.kitchen:visible')
        if plain:
            assert main.locator('section.kitchen').count() == 0, key
            blocks = main.locator('div.actions ~ section.paper:visible')
            assert blocks.count() == len(starts), key
            for i, (first, end) in enumerate(zip(starts, starts[1:]+[size])):
                block = blocks.nth(i)
                assert block.locator('h3').inner_text() == guide['subheads'][str(first+1)], key
                assert block.locator('p:visible').all_inner_texts() == guide['paragraphs'][first:end], key
        else:
            assert pair.locator('p').first.inner_text() == guide['paragraphs'][-1], key
        for part in [guide['title'], *guide['paragraphs']]:
            assert text.count(part) == 1, (key, part)
        expected = [link for paragraph in guide['links'] for link in paragraph]
        # После «С чем сочетать» может идти самостоятельная статья о сочетании веществ.
        article = main.locator('section.paper' if plain else 'section.paper:is(:has(~ .kitchen), .kitchen)')
        actual = article.locator('button.inline-link:visible').evaluate_all(
            'buttons => buttons.map(b => [b.textContent, b.dataset.route, b.dataset.id])')
        assert actual == expected, (key, actual, expected)
        links = main.locator('button.inline-link, .kitchen [data-route="food"], .paper .chip [data-route="food"]')
        assert links.count() >= sum(map(len, guide['links'])) + (0 if plain else 1)
        for i in range(links.count()):
            button = links.nth(i)
            dest = button.get_attribute('data-route') + '/' + button.get_attribute('data-id')
            button.click()
            assert p.evaluate("current.p+'/'+current.id") == dest
            assert p.evaluate("window.atlasBack() && portion==='serv'")
            assert main.inner_text() == text
        section = main.get_by_text('Материалы и источники', exact=True)
        section.click()
        urls = main.locator('details[open] a').evaluate_all('(links)=>links.map(a=>a.getAttribute("href"))')
        assert all(urls.count(url) == 1 for _, url in guide['sources'])
        details = main.locator('details:has(#all-fields)')
        details.locator('summary').click()
        toggle = details.get_by_role('checkbox', name='Все значения USDA')
        assert not toggle.is_checked()
        assert details.locator('[data-source-only]:visible').count() == 0
        raw_count = p.evaluate('key=>Object.keys(V[key].values).length', key)
        toggle.check()
        assert details.locator('.line:visible').count() == raw_count, key
        toggle.uncheck()
        assert details.locator('[data-source-only]:visible').count() == 0
        toggle.check()
        if key in FRUIT_FOODS:
            energy = main.locator('.line').filter(has_text='Энергия в килоджоулях')
            expected = {'171722': '95,5', '167746': '24,2', '169105': '200,7'}
            assert energy.locator('.num').inner_text() == expected[key] + ' кДж', key
        for size in (320, 360, 390, 430):
            p.set_viewport_size({'width': size, 'height': 844})
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            # В раскрытом составе число и единица занимают одну строку.
            assert main.evaluate('''m => [...m.querySelectorAll('details[open] .line .num')].every(n=>{
              const r=new Range();
              r.selectNodeContents(n);
              return r.getClientRects().length===1 && n.scrollWidth<=n.clientWidth+1;
            })'''), (key, size)
            if plain:
                # Точка после кнопки-ссылки не должна оказаться в начале новой строки.
                assert main.evaluate('''m => [...m.querySelectorAll('.paper .inline-link')].every(a=>{
                  const t=a.nextSibling;
                  if(!t || t.nodeType!==3 || !/^[.,!?…]/.test(t.textContent))return true;
                  const r=new Range();
                  r.setStart(t,0);r.setEnd(t,1);
                  return r.getBoundingClientRect().top<a.getBoundingClientRect().bottom;
                })'''), (key, size)
            if key == '169977':
                # «Краснокочанная» помещается целиком на второй строке.
                assert main.locator('h1').evaluate("""h =>
                    h.offsetHeight <= 2 * parseFloat(getComputedStyle(h).lineHeight) + 1
                """), (key, size)
        assert p.evaluate("window.atlasBack() && current.p==='catalog'")
    assert p.evaluate("localStorage.getItem('list.nutrition.v1')") == initial
    if only:
        p.close()
        print('Selected food guides, weights, sources and return passed')
        return

    def add_meal(page, key, grams):
        page.locator('#nav [data-id="catalog"]').click()
        open_food(page, key)
        page.locator('main [data-do="eat"]').click()
        assert page.locator('#mealvariant').input_value() == key
        page.locator('#grams').fill(grams)
        page.locator('#eatform button[type=submit]').click()

    add_meal(p, '171998', '50')
    add_meal(p, '172217', '200')
    p.reload()
    assert p.evaluate("""state.journal.length===2 &&
        state.journal.some(e=>e.vid==171998 && e.g===50) &&
        state.journal.some(e=>e.vid==172217 && e.g===200) &&
        balance(state.journal,'D').known===1 && balance(state.journal,'D').sum===0.2""")
    p.locator('#nav [data-id="diary"]').click()
    assert '19,02 г' in main.inner_text()
    p.close()
    # Отдельное хранилище, чтобы витамин D поступал только из горбуши.
    p = start(browser, width=320)
    main = p.locator('main')
    add_meal(p, '172001', '100')
    add_meal(p, '173726', '100')
    for reload_page in (False, True):
        if reload_page:
            p.reload()
        p.locator('#nav [data-id="diary"]').click()
        panel = main.locator('details[data-section="Витамины"]')
        panel.locator('summary').click()
        row = panel.locator('.metric').filter(has=p.get_by_text('Витамин D', exact=True))
        assert '≥ 13 мкг' in row.inner_text()
        assert 'записей с данными — 1 из 2' in row.inner_text()
        assert p.evaluate("balance(state.journal,'B12').known===1 && balance(state.journal,1272).known===2")
    p.close()
    # Вклад укропа по K1 неизвестен. Кроме него в этот день есть 5 г петрушки.
    p = start(browser, width=320)
    main = p.locator('main')
    add_meal(p, '172233', '5')
    add_meal(p, '170416', '5')
    for reload_page in (False, True):
        if reload_page:
            p.reload()
        p.locator('#nav [data-id="diary"]').click()
        panel = main.locator('details[data-section="Витамины"]')
        panel.locator('summary').click()
        row = panel.locator('.metric').filter(has=p.get_by_text('Витамин K · K1', exact=True))
        assert '≥ 82 мкг' in row.inner_text() and '%' not in row.inner_text()
        assert 'записей с данными — 1 из 2' in row.inner_text()
        assert p.evaluate("balance(state.journal,'B9').known===2 && balance(state.journal,'C').known===2")
    p.close()
    # Две порции одной формы за день. Для недели масса общая, калий усреднён.
    p = start(browser, width=320)
    main = p.locator('main')
    for key, grams in [('170440', '25'), ('170440', '50'), ('169975', '150')]:
        add_meal(p, key, grams)
    p.reload()
    p.locator('#nav [data-id="diary"]').click()
    saved = p.evaluate("localStorage.getItem('list.nutrition.v1')")
    for weekly in (False, True):
        if weekly:
            main.locator('[data-do="range"][data-id="week"]').click()
            assert 'Записано дней: 1 из 7' in main.inner_text()
        section = main.locator('details[data-section="Минералы"]')
        section.locator(':scope > summary').click()
        row = section.locator('.metric').filter(has=p.get_by_text('Калий', exact=True))
        row.get_by_text('Из каких продуктов набрался калий', exact=True).click()
        assert row.locator('.num').inner_text() == ('71,57 мг' if weekly else '501 мг')
        buttons = row.locator('[data-route="food"]')
        assert buttons.count() == 2
        assert ('150 г · 36,43 мг в день' if weekly else '150 г · 255 мг') in buttons.first.inner_text()
        assert ('75 г · 35,14 мг в день' if weekly else '75 г · 246 мг') in buttons.last.inner_text()
        before = row.inner_text()
        for button, route in [(buttons.last, 'food/170440'), (row.locator('[data-route="topic"]'), 'topic/kidney')]:
            button.click()
            assert p.evaluate("current.p+'/'+current.id") == route
            assert p.evaluate("window.atlasBack() && current.p==='diary'")
            assert row.inner_text() == before
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert p.evaluate("localStorage.getItem('list.nutrition.v1')") == saved
    p.close()
    # Проверяем поиск в обоих направлениях и правку формы после ввода массы.
    p = start(browser, width=320)
    main = p.locator('main')
    p.locator('#nav [data-id="catalog"]').click()
    p.locator('#search').fill('сырое вкрутую')
    assert main.locator('.food-tile').count() == 0
    p.locator('#search').fill('сырое яйцо')
    main.locator('.food-tile[data-id="171287"]').click()
    main.locator('[data-do="portion"][data-id="serv"]').click()
    main.locator('[data-do="form"][data-id="173424"]').click()
    assert p.evaluate("portion==='serv'")
    main.locator('.inline-link[data-route="nut"][data-id="1180"]').click()
    assert p.evaluate("window.atlasBack() && current.id==='173424' && portion==='serv'")
    main.locator('[data-do="eat"]').click()

    def change_form(original, grams, new):
        form = p.locator('#mealvariant')
        assert form.input_value() == original
        p.locator('#grams').fill(grams)
        form.select_option(new)
        assert p.locator('#grams').input_value() == grams
        p.locator('#eatform button[type=submit]').click()

    change_form('173424', '12,5', '171287')
    p.locator('#nav [data-id="diary"]').click()
    main.locator('[data-do="picker"][data-id="meal"]').click()
    p.locator('#pickq').fill('говяжья печень сырая')
    p.locator('#pickresults [data-do="pick"][data-id="169451"]').click()
    change_form('169451', '25', '168626')
    for reload_page in (False, True):
        if reload_page:
            p.reload()
        p.locator('#nav [data-id="diary"]').click()
        assert p.evaluate("""state.journal.length===2 &&
            state.journal.some(e=>e.vid===171287 && e.g===12.5) &&
            state.journal.some(e=>e.vid===168626 && e.g===25) &&
            Math.abs(balance(state.journal,1003).sum-8.84)<1e-9""")
        assert '8,84 г' in main.inner_text() and '12,5 г' in main.inner_text()
    p.close()
    print('Food guides, inline links, servings, mixed meal and reload passed')


def check_topic_guides(browser, only=None):
    p = start(browser, width=320)
    main = p.locator('main')
    initial = p.evaluate("localStorage.getItem('list.nutrition.v1')")

    guides = p.evaluate('topicGuides')
    for key in only or guides:
        guide = guides[key]
        open_topic(p, key)
        before = main.inner_text()
        if key == 't2':
            warning = before.split('Продукты')[0]
            assert 'сульфонилмочевины' in warning and 'безопасно глотать' in warning
            assert 'В Казахстане звоните 103. Ничего не давайте через рот.' in warning
        if key == 'insulin':
            assert main.locator('img[src="breakfast-bowl.webp"]').is_visible()
            main.get_by_role('button', name='Записать завтрак').click()
            assert p.evaluate("current.p==='diary' && !state.journal.length && window.atlasBack()")
            assert main.inner_text() == before
        if guide.get('subheads'):
            headings = main.locator('section.paper > h3:visible').all_inner_texts()
            assert headings[0] == guide['headline'], key
            assert [h for h in headings if h in guide['subheads'].values()] == list(
                guide['subheads'].values()), (key, headings)
        for part in ('headline', 'intro', 'text', 'practice', 'scope'):
            for paragraph in guide[part].split('\n\n'):
                assert before.count(paragraph) == 1, (key, paragraph)
        links = main.locator('button[data-route]')
        # «По теме» показывает и обратные переходы, например от диабета
        # к сладким напиткам. Одна и та же пара даёт одну кнопку.
        related = set(guide['related'])
        related.update(other for other, g in guides.items() if key in g['related'])
        expected = [f'{route}/{dest}' for row in guide['links'] for _, route, dest in row]
        expected.extend('food/' + vid for vid in guide['food_order'])
        expected.extend('topic/' + dest for dest in related)
        actual = links.evaluate_all("items => items.map(b => b.dataset.route + '/' + b.dataset.id)")
        assert sorted(actual) == sorted(expected), (key, actual, expected)
        for i in range(links.count()):
            button = links.nth(i)
            route = button.get_attribute('data-route')
            dest = button.get_attribute('data-id')
            button.click()
            assert p.evaluate('current.p+"/"+current.id') == route+'/'+dest
            if route == 'food':
                main.locator('[data-do="portion"][data-id="serv"]').click()
                # Ссылка внутри статьи может вести на ту же тему. Здесь нужен
                # обратный переход из списка под составом продукта.
                main.locator(f'.listbtn[data-route="topic"][data-id="{key}"]').click()
                assert main.inner_text() == before
                assert p.evaluate("window.atlasBack() && current.p==='food' && portion==='serv'")
            assert p.evaluate('window.atlasBack()')
            assert main.inner_text() == before
        main.get_by_text('Материалы и источники', exact=True).click()
        actual = main.locator('details[open] a').evaluate_all('(links)=>links.map(a=>a.getAttribute("href"))')
        assert actual == p.evaluate("key=>T[key].source_ids.map(ref=>D.sources[ref].url)", key)
        for size in (320, 360, 390, 430):
            p.set_viewport_size({'width': size, 'height': 844})
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert p.evaluate("localStorage.getItem('list.nutrition.v1')") == initial
    if only:
        p.close()
        print('Selected topic guides and links passed:', ', '.join(only))
        return

    for key, vid, grams in [('muscles', '172475', '50'), ('vision', '170420', '80')]:
        open_topic(p, key)
        main.locator(f'[data-route="food"][data-id="{vid}"]').click()
        main.locator('[data-do="eat"]').click()
        assert p.locator('#mealvariant').input_value() == vid
        p.locator('#grams').fill(grams)
        p.locator('#eatform button[type=submit]').click()
    for reload_page in (False, True):
        if reload_page:
            p.reload()
        p.locator('#nav [data-id="diary"]').click()
        assert p.evaluate("""state.journal.length===2 &&
            state.journal.some(e=>e.vid===172475 && e.g===50) &&
            state.journal.some(e=>e.vid===170420 && e.g===80) &&
            Math.abs(balance(state.journal,1087).sum-363.1)<1e-9""")
        assert '12,92 г' in main.inner_text()
        panel = main.locator('details[data-section="Витамины"]')
        panel.locator('summary').click()
        row = panel.locator('.metric').filter(has=p.get_by_text('Витамин E · α-токоферол', exact=True))
        assert '≥ 0,11 мг' in row.inner_text()
        assert 'записей с данными — 1 из 2' in row.inner_text()
    p.close()
    print('Topic articles, food links both ways, partial data and reload passed')


def check_semolina(browser):
    p = start(browser, width=320)
    diary = p.locator('#nav [data-id="diary"]')
    diary.click()
    p.locator('#day').fill('2025-04-23')
    save = p.locator('#eatform button[type=submit]')
    mass = p.locator('#grams')
    toggle = p.locator('#porridge summary')
    apply = p.locator('[data-do="useSemolina"]')

    def pick(vid):
        p.locator('main [data-do="picker"][data-id="meal"]').click()
        p.locator(f'#pickresults [data-id="{vid}"]').click()
        assert p.locator('#edate').input_value() == '2025-04-23'

    pick(168933)
    assert mass.input_value() == '40'
    p.locator('#enote').fill('Каша к завтраку')
    p.locator('#etime').fill('08:00')
    toggle.click()
    dry, total, part = [p.locator('#porridge-'+key) for key in ('dry', 'cooked', 'serving')]
    dry.fill('60')
    part.fill('20')
    for invalid in ('0', '55', '60', '20001'):
        total.fill(invalid)
        assert apply.is_disabled()
    total.fill('480')
    for invalid in ('', '0', '-1', '481', '10г', '0,001'):
        part.fill(invalid)
        assert apply.is_disabled() and mass.input_value() == '40'
    part.fill('160')
    part.press('Enter')
    assert p.locator('#formerror').is_visible() and not p.evaluate('state.journal.length')
    assert '20 г сухой манки' in p.locator('#porridge-result').inner_text()
    assert p.locator('.sheet').evaluate('s=>s.scrollWidth <= s.clientWidth')
    apply.click()
    assert mass.input_value() == '20' and not p.evaluate('state.journal.length')
    save.click()
    entry = p.evaluate('state.journal[0]')
    assert entry == dict(id=entry['id'], vid=168933, g=20, date='2025-04-23',
                         time='08:00', note='Каша к завтраку')
    p.locator('[data-do="editmeal"]').click()
    toggle.click()
    assert dry.input_value() == '' and mass.input_value() == '20'
    dry.fill('61,5')
    total.fill('480')
    part.fill('160')
    apply.click()
    assert mass.input_value() == '20,5'
    p.locator('#overlay .close').click()
    assert p.evaluate('state.journal') == [entry]
    pick(172217)
    assert not p.locator('#porridge').count()
    mass.fill('100')
    save.click()
    p.reload()
    diary.click()
    p.locator('#day').fill('2025-04-23')
    assert p.evaluate('state.journal[0]') == entry
    assert p.evaluate('state.journal.length===2 && Math.abs(balance(state.journal,1005).sum-19.346)<1e-9')
    p.locator('details[data-section="Другие компоненты пищи"] > summary').click()
    sugar = p.locator('.metric').filter(has=p.get_by_text('Сахара, всего', exact=True)).inner_text()
    assert '≥ 5,05 г' in sugar and '1 из 2' in sugar, sugar
    p.locator(f'[data-do="editmeal"][data-id="{entry["id"]}"]').click()
    assert mass.input_value() == '20'
    mass.fill('22,5')
    save.click()
    assert p.evaluate('state.journal[0]') == dict(entry, g=22.5)
    p.close()
    print('Semolina calculation, confirmation, cancellation, manual edit, milk and reload passed')


def check_nutrient_guides(browser):
    p = start(browser, width=320)
    p.locator('.garden-tile', has_text='Нутриенты').click()
    guides = p.evaluate('nutrientGuides')
    assert len(guides) == 16
    def follow(page, key):
        p.locator(f'main [data-route="{page}"][data-id="{key}"]').first.click()
    initial = p.evaluate("localStorage.getItem('list.nutrition.v1')")
    for route, guide in guides.items():
        page, key = route.split('/')
        family = {'1404':'omega3','1278':'omega3','1272':'omega3','1316':'omega6'}.get(key)
        if family:
            follow('family', family)
        follow(page, key)
        main = p.locator('main')
        assert main.locator('h1').count() == 1
        assert not main.get_by_role('tab').count()
        copy = main.text_content()
        for section in guide['sections']:
            assert all(copy.count(part) == 1 for part in [section['title'], *section['paragraphs']])
        anchors = main.locator('button.inline-link')
        for index in range(anchors.count()):
            link = anchors.nth(index)
            target = link.get_attribute('data-route') + '/' + link.get_attribute('data-id')
            link.click()
            assert p.evaluate("current.p+'/'+current.id") == target
            assert p.evaluate('window.atlasBack()') and main.text_content() == copy
        main.get_by_text('Материалы и источники', exact=True).click()
        assert main.locator('a[href^="https://"]').count() == len(guide['sources']) + 1
        if page == 'nut':
            main.get_by_text('Сравнить продукты по порции', exact=True).click()
            main.locator('details[data-section] [data-route="food"]').first.wait_for()
        for width in (320, 360, 390, 430):
            p.set_viewport_size({'width':width, 'height':844})
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert p.evaluate('window.atlasBack()')
        if family:
            assert p.evaluate('window.atlasBack()')
    assert p.evaluate("localStorage.getItem('list.nutrition.v1')") == initial
    follow('nut','1003')
    follow('food','172420')
    assert p.evaluate('current.id') == '172420'
    p.locator('main [data-do="form"][data-id="172421"]').click()
    p.locator('main [data-do="eat"]').click()
    assert p.locator('#mealvariant').input_value() == '172421'
    p.locator('#grams').fill('150')
    p.get_by_role('button', name='Сохранить запись').click()
    p.reload()
    p.locator('#nav [data-id="diary"]').click()
    assert p.evaluate('state.journal.length===1 && state.journal[0].vid===172421 && state.journal[0].g===150')
    assert p.get_by_text('13,53 г', exact=True).is_visible()
    p.close()
    print('Nutrient guides, directions, four widths and one cooked lentil entry passed')


def check_carbohydrates(browser):
    p = start(browser, width=320)
    p.locator('.garden-tile', has_text='Нутриенты').click()
    for key, grams, value, second, other in [
        (1005,150,'29,91',173757,'13,71 г'), (1079,50,'3,8',170686,'4,05 г'),
        (1009,150,'37,19',170686,'нет данных'), (1010,80,'2,87',174683,'0,15 г'),
        (1011,100,'7,2',169704,'0 г'), (1012,150,'8,85',174683,'8,13 г'),
        (1013,200,'10,1',171257,'0,68 г')
    ]:
        p.locator(f'[data-route="nut"][data-id="{key}"]').click()
        assert p.get_by_role('tab',selected=True).inner_text() == 'Обзор'
        assert p.get_by_role('tabpanel').get_by_role('heading').count() == 2
        for width in (320,360,390,430):
            p.set_viewport_size({'width':width,'height':844})
            for label in ('Обзор','Порция','Продукты'):
                tab = p.get_by_role('tab', name=label, exact=True)
                tab.click()
                assert tab.bounding_box()['height'] >= 44
                assert p.get_by_role('tabpanel').count() == 1
                assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if key != 1013:
            p.get_by_text('Ещё продукты', exact=True).click()
            p.locator('details[open] [data-route="food"]').first.wait_for(state='visible')
        else:
            assert p.get_by_text('Другие записи справочника',exact=True).is_visible()
        p.set_viewport_size({'width':320,'height':844})
        p.get_by_role('tab',name='Продукты').press('ArrowLeft')
        mass = p.locator('#portion-grams')
        result = p.locator('#portion-result')
        assert mass.input_value() == str(grams)
        assert result.locator('.num').first.inner_text() == value+' г'
        assert result.locator('.comparison .num').inner_text() == other
        if key == 1009:
            assert result.locator('.num').last.inner_text() == '0 г'
        mass.fill('80,5')
        choice = p.locator(f'#portion-options [data-id="{second}"]')
        assert choice.bounding_box()['height'] >= 44
        choice.click()
        assert choice.inner_text() in result.locator('.portion-extras').inner_text()
        assert result.locator('.num').first.inner_text() == other
        if key in (1005,1079):
            mass.fill('62,5')
            switch = p.locator('#portion-switch')
            switch.click()
            assert p.evaluate('current.id') == ('1079' if key == 1005 else '1005')
            assert mass.input_value() == '62,5' and choice.get_attribute('aria-pressed') == 'true'
            assert '80,5 г' in result.locator('.comparison').inner_text()
            assert result.locator('.num').first.inner_text() == ('4,75 г' if key == 1005 else '12,46 г')
            assert p.evaluate("document.activeElement.id==='portion-switch'")
            switch.click()
            assert p.evaluate('current.id') == str(key)
        mass.fill('0')
        p.get_by_role('button',name='Внести в дневник').click()
        assert 'Укажите массу' in result.inner_text() and not p.get_by_role('dialog').count()
        mass.fill('62,5')
        answer = result.inner_text()
        p.get_by_role('tabpanel').locator('[data-route="food"]').click()
        assert p.evaluate("current.p==='food' && window.atlasBack()")
        assert mass.input_value()=='62,5' and result.inner_text()==answer
        p.get_by_role('button',name='Внести в дневник').click()
        assert p.locator('#grams').input_value()=='62,5'
        assert p.locator('#mealvariant').input_value() == str(second)
        p.get_by_role('button',name='Закрыть', exact=True).click()
        assert p.evaluate('state.journal.length===0 && window.atlasBack()')
    p.locator('#nav').get_by_role('button',name='Дневник').click()
    p.locator('#day').fill('2025-01-12')
    p.get_by_text('Как связаны углеводы и клетчатка',exact=True).click()
    p.get_by_role('button',name='Углеводы',exact=True).click()
    p.get_by_role('tab',name='Порция').click()
    p.locator('#portion-grams').fill('80,5')
    p.locator('#portion-options [data-id="173757"]').click()
    p.locator('#portion-grams').fill('62,5')
    p.locator('#portion-switch').click()
    assert p.evaluate("current.id==='1079' && state.journal.length===0")
    assert p.locator('#portion-grams').input_value()=='62,5'
    p.get_by_role('button',name='Внести в дневник').click()
    assert p.locator('#edate').input_value()=='2025-01-12'
    p.get_by_role('button',name='Сохранить запись').click()
    p.get_by_role('button',name='‹ Назад').click()
    assert p.get_by_text('4,75 г',exact=True).is_visible()
    assert p.get_by_text('17,14 г',exact=True).is_visible()
    p.reload()
    assert p.evaluate("state.journal.length===1 && state.journal[0].vid===173757 && state.journal[0].g===62.5 && state.journal[0].date==='2025-01-12'")
    p.close()
    print('Carbohydrates, four widths, editable servings, food Back, cancellation, selected day and reload passed')


def check_paired_servings(browser):
    p = start(browser, width=320)
    p.locator('#nav').get_by_role('button', name='Дневник').click()
    p.locator('#day').fill('2025-01-13')
    p.get_by_text('Другие компоненты пищи', exact=True).click()
    for key in (1009,1010,1011,1012,1013):
        row = p.locator(f'.metric.quantity [data-route="nut"][data-id="{key}"]')
        assert row.bounding_box()['height'] >= 44
        row.click()
        assert p.evaluate("current.p==='nut' && current.id==='"+str(key)+"' && window.atlasBack()")
    for key, first, second, amount, other in [
        (1180, 173424, 173757, '146,9 мг', '64,2 мг'),
        (1107, 170393, 168462, '6,63 мг', '2,25 мг'),
        (1122, 170457, 167765, '3,09 мг', '8,16 мг'),
        (1123, 168462, 173424, '4,88 мг', '0,18 мг'),
        (1051, 168409, 170686, '95,23 г', '113,45 г')
    ]:
        row = p.locator(f'.metric.quantity [data-route="nut"][data-id="{key}"]')
        assert row.bounding_box()['height'] >= 44
        row.click()
        overview = p.get_by_role('tabpanel')
        assert overview.get_by_role('heading').count() == 2
        if key == 1107:
            assert 'курили раньше' in overview.inner_text()
        for width in (320, 360, 390, 430):
            p.set_viewport_size({'width':width, 'height':844})
            for title in ('Обзор', 'Продукты', 'Порция'):
                p.get_by_role('tab', name=title, exact=True).click()
                assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        p.set_viewport_size({'width':320, 'height':844})
        result, grams = p.locator('#portion-result'), p.locator('#portion-grams')
        assert amount in result.locator('.num').first.inner_text()
        assert other in result.locator('.num').last.inner_text()
        left = p.locator(f'#portion-options [data-id="{first}"]')
        right = p.locator(f'#portion-options [data-id="{second}"]')
        assert min(item.bounding_box()['height'] for item in [left, right]) >= 44
        grams.fill('62,5')
        right.click()
        assert right.get_attribute('aria-pressed') == 'true'
        assert '62,5 г' in result.locator('.comparison').inner_text()
        grams.fill('0')
        save = p.get_by_role('button', name='Внести в дневник')
        save.click()
        assert 'Укажите массу' in result.inner_text() and not p.get_by_role('dialog').count()
        grams.fill('90,5')
        left.click()
        assert grams.input_value() == '62,5'
        right.click()
        assert grams.input_value() == '90,5'
        before = result.inner_text()
        p.locator(f'#portion-food [data-id="{second}"]').click()
        assert p.evaluate("current.p==='food' && window.atlasBack()")
        assert result.inner_text() == before and grams.input_value() == '90,5'
        save.click()
        assert p.locator('#mealvariant').input_value() == str(second)
        assert p.locator('#edate').input_value() == '2025-01-13'
        if key == 1051:
            p.get_by_role('button', name='Сохранить запись').click()
        else:
            p.get_by_role('button', name='Закрыть', exact=True).click()
            assert p.evaluate('state.journal.length===0')
        assert p.evaluate('window.atlasBack()')
    p.get_by_text('Другие компоненты пищи', exact=True).click()
    assert p.locator('.metric.quantity').first.get_by_text('68,45 г', exact=True).is_visible()
    p.reload()
    assert p.evaluate("state.journal.length===1 && state.journal[0].vid===170686 && state.journal[0].g===90.5")
    p.close()
    print('Five paired servings, independent inputs, units, Back, selected day, save and reload passed')


def check_diary_electrolytes(browser):
    p = start(browser, width=360)
    p.evaluate("""write(s=>{
        s.standard='f30';s.profile='Женщины 19–50 лет';
        s.journal.push({id:'test',vid:171241,date:day,time:'12:20',g:30})
    })""")
    p.locator('#nav').get_by_role('button', name='Дневник').click()
    section = p.locator('details[data-section="Минералы"]')
    section.locator(':scope > summary').click()
    sodium = section.locator('.metric').filter(has=p.get_by_text('Натрий', exact=True))
    assert '245,7 мг' in sodium.inner_text() and '16%' in sodium.inner_text()
    toggle = sodium.locator('summary')
    toggle.focus()
    p.keyboard.press('Enter')
    assert sodium.get_by_text('100% — количество', exact=False).is_visible()
    assert sodium.locator('a[href*="sodium-reduction"]').is_visible()
    chloride = section.locator('.metric').filter(has=p.get_by_text('Хлорид', exact=True))
    assert 'нет данных' in chloride.inner_text() and '%' not in chloride.inner_text()
    chloride.locator('summary').click()
    assert chloride.get_by_text('Для записанных продуктов', exact=False).is_visible()
    p.close()
    print('Diary sodium guidance and chloride coverage passed via the mobile navigation')


def check_saved_data(browser):
    key = 'list.nutrition.v1'
    original = '{"journal":'
    p = start(browser, """if (localStorage.getItem('list.nutrition.v1') === null) {
        localStorage.setItem('list.nutrition.v1', '{"journal":');
        localStorage.setItem('list.nutrition.v1.recovery', 'прежняя копия');
    }""")
    assert p.evaluate('(key)=>localStorage.getItem(key)', key) == original
    p.evaluate("""() => {
        window.realSet = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if (k.includes('.recovery')) throw new DOMException('Full','QuotaExceededError');
            return window.realSet.call(this,k,v);
        }
    }""")
    assert not p.evaluate("write(s=>s.notes.test='проверка')")
    assert p.evaluate('(key)=>localStorage.getItem(key)', key) == original
    assert p.evaluate('stateRevision===0 && !state.notes.test')
    p.evaluate('() => { Storage.prototype.setItem = window.realSet }')
    assert p.evaluate("write(s=>s.notes.test='проверка')")
    p.reload()
    assert p.evaluate("state.notes.test==='проверка'")
    assert p.evaluate('(key)=>localStorage.getItem(key+".recovery")', key) == 'прежняя копия'
    assert p.evaluate('(key)=>localStorage.getItem(key+".recovery.1")', key) == original
    assert p.evaluate('(key)=>localStorage.getItem(key+".recovery.2")', key) is None
    p.close()

    p = start(browser, """if (!localStorage.getItem('list.nutrition.v1')) {
        const d=new Date(), date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
        localStorage.setItem('list.nutrition.v1',JSON.stringify({
            journal:[{id:'old',vid:42,date,g:30,note:'Старая заметка'},{id:'ok',vid:171241,date,g:30,time:'11:30'}],
            shop:[{id:'old-shop',vid:42,qty:'коробка'}],
            cycle:{[date]:{text:'Прогулка у озера'}},futureOption:{keep:true},
            profile:'Женщины 19–50 лет',standard:'f30'
        }));
    }""")
    p.locator('#nav').get_by_role('button', name='Дневник').click()
    assert p.get_by_text('Продукт из прежнего каталога',exact=True).is_visible()
    assert p.get_by_text('Старая заметка',exact=True).is_visible()
    minerals = p.locator('details[data-section="Минералы"]')
    minerals.locator(':scope > summary').click()
    sodium = minerals.locator('.metric').filter(has=p.get_by_text('Натрий', exact=True))
    assert '≥ 245,7 мг' in sodium.inner_text() and '1 из 2' in sodium.inner_text()
    p.locator('[data-route="cycle"]').click()
    p.locator('[data-route="observations"]').click()
    assert p.get_by_text('Мои наблюдения', exact=True).is_visible()
    assert p.evaluate("state.cycle[day].text === 'Прогулка у озера'")
    p.get_by_role('button',name='Покупки',exact=True).click()
    assert p.get_by_text('Продукт из прежнего каталога',exact=True).is_visible()
    assert p.get_by_text('коробка',exact=False).is_visible()
    p.locator('#nav').get_by_role('button',name='Дневник').click()
    p.locator('[data-do="daynote"]').click()
    p.locator('#daytext').fill('После прогулки')
    p.get_by_role('button',name='Сохранить заметку').click()
    p.reload()
    assert p.evaluate("""state.futureOption.keep && state.journal.some(e=>e.vid===42)
        && state.notes[day]==='После прогулки' && state.cycle[day].text==='Прогулка у озера'""")
    p.locator('#nav').get_by_role('button',name='Дневник').click()
    p.locator('[data-do="editmeal"][data-id="ok"]').click()
    p.locator('#edate').fill('2024-12-01')
    p.evaluate("""() => {
        window.realSet = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new DOMException('Full','QuotaExceededError') };
    }""")
    p.get_by_role('button',name='Сохранить запись').click()
    assert p.locator('#eatform').is_visible() and p.evaluate("day===localDay() && state.journal.find(e=>e.id==='ok').date===day")
    p.evaluate('() => { Storage.prototype.setItem = window.realSet }')
    p.get_by_role('button',name='Сохранить запись').click()
    assert p.evaluate("day==='2024-12-01' && state.journal.find(e=>e.id==='ok').date===day")
    p.close()
    print('Saved diary recovery, full storage, retry, older entries, missing food and forward-compatible keys passed')


def check_observation_history(browser):
    p = start(browser, width=360)
    p.evaluate("""write(s=>{
        for(let i=0;i<365;i++){
            const date=new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10);
            s.cycle[date]={text:'Прогулка '+i,start:i%28===0,feelings:['Комфортно']};
            for(const [hour,vid] of [170556,172421,171241,173424].entries()){
                s.journal.push({id:i+'-'+hour,date,g:30,time:'1'+hour+':00',vid});
            }
        }
    })""")
    p.locator('#nav').get_by_role('button',name='Дневник').click()
    p.locator('[data-route="cycle"]').click()
    p.locator('[data-route="observations"]').click()
    dates = p.locator('#main details')
    assert dates.count()==365 and dates.locator('[data-route="food"]').count()==4
    assert '365 из 365' in p.locator('#main').inner_text()
    assert 'Прогулка 364' in dates.first.inner_text()
    first_day = p.locator('details[data-section="cycle/2025-01-01"]')
    first_day.locator('summary').focus()
    p.keyboard.press('Enter')
    first_day.get_by_text('Прогулка 0',exact=True).wait_for(state='visible',timeout=5000)
    assert first_day.locator('[data-route="food"]').count()==4
    first_day.locator('summary').click()
    first_day.locator('summary').click()
    assert first_day.locator('[data-route="food"]').count()==4
    first_day.get_by_role('button',name='Открыть этот день').click()
    assert p.locator('#day').input_value()=='2025-01-01'
    assert p.get_by_text('Прогулка 0',exact=True).is_visible()
    assert p.evaluate('state.journal.length===1460 && Object.keys(state.cycle).length===365')
    p.close()
    print('365 days, all-year summary, on-demand meals, keyboard and opening historical entries passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'))
        baseline = '--baseline' in sys.argv
        if '--editorial' in sys.argv:
            check_food_guides(browser, EDITORIAL_FOODS)
            check_spice(browser)
            if '--screenshots' in sys.argv:
                capture_guides(browser, snap, EDITORIAL_FOODS)
        elif '--fruit' in sys.argv:
            check_food_guides(browser, FRUIT_FOODS)
            check_topic_guides(browser, FRUIT_TOPICS)
            if '--screenshots' in sys.argv:
                capture_guides(browser, snap, FRUIT_FOODS)
                capture_guides(browser, snap, FRUIT_TOPICS, topics=True)
        elif '--grains' in sys.argv:
            check_food_guides(browser, GRAIN_MASSES)
            check_topic_guides(browser, ('t2', 'insulin'))
            check_semolina(browser)
        elif baseline:
            bench(browser, 'before')
        else:
            bench(browser, 'after')
            check(browser)
            check_home(browser)
            check_vitamins(browser)
            check_iron(browser)
            check_major_minerals(browser)
            check_nutrient_guides(browser)
            check_food_guides(browser)
            check_topic_guides(browser)
            check_semolina(browser)
            check_carbohydrates(browser)
            check_paired_servings(browser)
            check_diary_electrolytes(browser)
            check_saved_data(browser)
            check_observation_history(browser)
        browser.close()
        server.shutdown()
        assert not errors, errors
