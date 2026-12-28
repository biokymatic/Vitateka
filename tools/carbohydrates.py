"""Собрать проверенные тексты нутриентов и их источники для автономных карточек."""
import argparse
import csv
import json
import re
from reading import ROOT, cards

PLATE = 'SCI-05a-plate-and-water.md'
SUGARS = 'SCI-05c-starch-and-sugars.md'
PIGMENTS = 'SCI-06a-carotenoids.md'
ARTICLES = {
    '1051': (PLATE, 'nnrWater waterCDC efsaWater normTables waterNKF'),
    '1180': ('SCI-06d-choline.md', 'nnrCholine cholineODS chDepletion07 normTables'),
    '1107': (PIGMENTS, 'a normTables carotOSU fat aredsFollow22'),
    '1122': (PIGMENTS, 'carotOSU lyco1997 fat lycoReviews26 lycoRisk23'),
    '1123': (PIGMENTS, 'carotOSU macular2021 neiAredsFAQ dhaAreds2 amdReview23'),
    '1005': (PLATE, 'sr28Carb nnrCarb brainGlu glucosePhys normTables diabetesMeals whoCarb'),
    '1079': (PLATE, 'nnrFiber fiberNiddk fiberAlarm scfa26 fiberConst22 normTables whoCarb'),
    '1009': (SUGARS, 'nnrCarb starchForm21 rice12 nnrFiber sr28Carb'),
    '1010': (SUGARS, 'siGen whoSugars whoIntrinsic whoOral25 sugars sr28Carb'),
    '1011': (SUGARS, 'nnrCarb brainGlu glucosePhys meterNiddk hypoNiddk sr28Carb'),
    '1012': (SUGARS, 'nnrCarb whoIntrinsic whoSugars hfiReview hfiGen applePress26'),
    '1013': (SUGARS, 'lactNiddk lactDiet lactReview19 lactNHS milkAllergy26 sr28Carb lactSymptoms sr28Broccoli ukBroccoli'),
}

OMEGA = 'SCI-04a-omega.md'
CLASSES = 'SCI-04b-fat-classes.md'
AMINO = 'SCI-05b-amino-acids.md'
# Тексты в существующих блоках, без переключателя порций.
GUIDES = {
    'nut/1003': (PLATE, 'aaMed proTypes macroBio ckd lossNHS'),
    'nut/1004': (PLATE, 'fatMed fat macroBio normTables whoTotal'),
    'family/omega3': (OMEGA, 'omegaHP oLPI oSignals'),
    'nut/1404': (OMEGA, 'omegaHP alaFlax oLPI linseedBfr linseedLabel'),
    'nut/1278': (OMEGA, 'omegaHP oSignals oAvailability'),
    'nut/1272': (OMEGA, 'omegaHP dhaRetina dhaLight oFishFDA oFishCook'),
    'family/omega6': (OMEGA, 'faoFat oLPI o6Flow laStatus26'),
    'nut/1316': (OMEGA, 'oLPI laWater laBarrier'),
    'family/omega9': (OMEGA, 'faoFat o9Synthesis mufaMed whoFatSummary'),
    'nut/1258': (CLASSES, 'whoSfa whoTrans fatDivas sfCell'),
    'nut/1292': (CLASSES, 'mufaMed o9Synthesis faoFat'),
    'nut/1293': (CLASSES, 'puMed oLPI laBarrier'),
    'nut/1210': (AMINO, 'odsNiacin trpMed trpGut26 sleepNCCIH'),
    'nut/1213': (AMINO, 'aaMed leuSignal leuLace'),
    'nut/1214': (AMINO, 'aaMed whoAmino collagenLinks'),
    'nut/1219': (AMINO, 'aaMed bcPath bcExercise25 valEndurance26'),
}

# Только явные упоминания. Сухая и варёная чечевица ведут к разным формам.
ANCHORS = {
    'nut/1003': [('сухой чечевицы', 'food/172420'), ('варёной чечевицы', 'food/172421')],
    'nut/1004': [('оливкового масла', 'food/171413'), ('бета-каротину', 'nut/1107'),
                 ('Шкала насыщенных жиров', 'nut/1258')],
    'family/omega3': [('альфа-линоленовая кислота', 'nut/1404'), ('ЭПК', 'nut/1278'), ('ДГК', 'nut/1272')],
    'nut/1404': [('семечко льна', 'food/169414'), ('рапсовое масло', 'food/172336')],
    'nut/1278': [('атлантической сельди', 'food/175117'), ('дикого атлантического лосося', 'food/171998')],
    'nut/1272': [('пресноводная форель', 'food/175155'), ('дикого атлантического лосося', 'food/171998')],
    'family/omega6': [('линолевая кислота', 'nut/1316'), ('растительная омега-3', 'nut/1404')],
    'nut/1316': [('рапсового масла', 'food/172336'), ('альфа-линоленовая', 'nut/1404')],
    'family/omega9': [('оливкового масла', 'food/171413'), ('Мононенасыщенные жиры', 'nut/1292')],
    'nut/1258': [('сливочного масла', 'food/173430'), ('рапсового масла', 'food/172336')],
    'nut/1292': [('Оливковое масло', 'food/171413'), ('70 г авокадо', 'food/171705')],
    'nut/1293': [('подсолнечных семечек', 'food/170562'), ('семейства омега-6', 'family/omega6')],
    'nut/1210': [('запечённой куриной грудки', 'food/171477'), ('витамина B3', 'vit/B3')],
    'nut/1213': [('цельного молока', 'food/172217'), ('Белки', 'nut/1003')],
    'nut/1214': [('варёного белого риса', 'food/169757'), ('варёной чечевицы', 'food/172421')],
    'nut/1219': [('варёной гречки', 'food/170686'), ('цельнозернового пшеничного хлеба', 'food/172688')],
}

# Короткие подписи для чтения на телефоне. Библиографические названия остаются в SOURCES.json.
LABELS = {
    'aaMed': 'MedlinePlus · незаменимые аминокислоты',
    'proTypes': 'MedlinePlus · функции белков',
    'macroBio': 'NCBI Bookshelf · питательные вещества и пищеварение',
    'ckd': 'NIDDK · питание при хронической болезни почек',
    'lossNHS': 'NHS · непреднамеренное снижение веса',
    'fatMed': 'MedlinePlus · жиры в питании',
    'whoTotal': 'ВОЗ · общее количество жира в рационе',
    'whoSfa': 'ВОЗ · насыщенные жиры и трансжиры',
    'whoTrans': 'ВОЗ · источники трансжиров',
    'fatDivas': 'DIVAS · замена насыщенных жиров',
    'sfCell': 'Обзор · насыщенные жирные кислоты в клетке',
    'oLPI': 'Университет штата Орегон · незаменимые жирные кислоты',
    'mufaMed': 'MedlinePlus · мононенасыщенные жиры',
    'puMed': 'MedlinePlus · полиненасыщенные жиры',
    'omegaHP': 'NIH · формы омега-3 и источники в еде',
    'oSignals': 'Обзор · омега-3 и регуляция воспалительного ответа',
    'alaFlax': 'Исследование · цельный и молотый лён',
    'oAvailability': 'Обзор · усвоение ЭПК и ДГК',
    'dhaRetina': 'Исследование · ДГК в сетчатке',
    'dhaLight': 'Национальный институт глаза США · как мы видим',
    'oFishFDA': 'FDA и EPA · выбор рыбы по содержанию ртути',
    'oFishCook': 'FDA · приготовление рыбы при беременности',
    'faoFat': 'ФАО · жиры и жирные кислоты',
    'o6Flow': 'Простагландины и регуляция кровотока',
    'laStatus26': 'Исследование · линолевая кислота и состав липидов крови',
    'laBarrier': 'Линолевая кислота и кожный барьер',
    'laWater': 'Обзор · как кожа удерживает воду',
    'o9Synthesis': 'Обзор · образование олеиновой кислоты',
    'whoFatSummary': 'ВОЗ · выбор пищевых жиров',
    'odsNiacin': 'NIH · расчёт ниациновых эквивалентов',
    'trpMed': 'MedlinePlus · триптофан',
    'trpGut26': 'Обзор · обмен триптофана в кишечнике',
    'sleepNCCIH': 'NCCIH · безопасность добавок для сна',
    'leuSignal': 'Исследование · как клетки распознают лейцин',
    'leuLace': 'LACE · лейцин и подвижность в пожилом возрасте',
    'collagenLinks': 'NCBI Bookshelf · образование коллагена',
    'whoAmino': 'ВОЗ, ФАО и УООН · белок и аминокислоты',
    'bcPath': 'Обзор · обмен аминокислот BCAA',
    'valEndurance26': 'Обзор · добавки BCAA и выносливость',
    'bcExercise25': 'Обзор · восстановление после нагрузки',
    'nnrWater': 'NNR · как поддерживается водный баланс',
    'waterCDC': 'CDC · откуда поступает вода',
    'efsaWater': 'EFSA · вода в пище и напитках',
    'normTables': 'Минздрав Казахстана · нормы питания',
    'waterNKF': 'Национальный почечный фонд США · когда ограничивают жидкость',
    'nnrCholine': 'NNR · роль холина в организме',
    'cholineODS': 'NIH · источники и формы холина',
    'chDepletion07': 'Исследование · что происходит при нехватке холина',
    'a': 'NIH · витамин A и риск добавок бета-каротина',
    'carotOSU': 'Университет штата Орегон · каротиноиды',
    'fat': 'Обзор · жиры в еде и усвоение каротиноидов',
    'aredsFollow22': 'AREDS2 · наблюдение за участниками в течение десяти лет',
    'lyco1997': 'Исследование · томаты и томатная паста',
    'lycoReviews26': 'Обзор · ликопин и артериальное давление',
    'lycoRisk23': 'Метаанализ · ликопин и факторы риска',
    'macular2021': 'Обзор · плотность макулярного пигмента',
    'neiAredsFAQ': 'Национальный институт глаза США · кому подходит AREDS2',
    'dhaAreds2': 'AREDS2 · результаты клинического испытания',
    'amdReview23': 'Кокрейн · добавки при возрастной макулярной дегенерации',
    'sr28Carb': 'USDA · как рассчитывают углеводы',
    'nnrCarb': 'Обзор NNR · виды углеводов и пищеварение',
    'brainGlu': 'Обзор · как мозг использует глюкозу',
    'glucosePhys': 'NCBI Bookshelf · обмен глюкозы',
    'diabetesMeals': 'NIDDK · планирование питания при диабете',
    'whoCarb': 'ВОЗ · углеводы в питании взрослых и детей',
    'nnrFiber': 'Обзор NNR · виды пищевых волокон',
    'fiberNiddk': 'NIDDK · питание при запоре',
    'fiberAlarm': 'NIDDK · когда при запоре нужен врач',
    'scfa26': 'Обзор · клетчатка и бактерии кишечника',
    'fiberConst22': 'Метаанализ · добавки с клетчаткой при запоре у взрослых',
    'starchForm21': 'Метаанализ · строение крахмала и глюкоза после еды',
    'rice12': 'Исследование · сравнение сортов риса',
    'siGen': 'MedlinePlus · врождённое нарушение расщепления сахарозы',
    'whoSugars': 'ВОЗ · рекомендации по потреблению сахаров',
    'whoIntrinsic': 'ВОЗ · какие сахара относят к свободным',
    'whoOral25': 'ВОЗ · здоровье полости рта',
    'meterNiddk': 'NIDDK · контроль глюкозы при диабете',
    'hypoNiddk': 'NIDDK · низкий уровень глюкозы в крови',
    'hfiReview': 'GeneReviews · диагностика наследственной непереносимости фруктозы',
    'hfiGen': 'MedlinePlus · нарушения обмена и всасывания фруктозы',
    'applePress26': 'Обзор · состав и использование яблочного жмыха',
    'lactNiddk': 'NIDDK · что такое непереносимость лактозы',
    'lactDiet': 'NIDDK · питание при непереносимости лактозы',
    'lactReview19': 'Обзор · усвоение лактозы и симптомы',
    'lactNHS': 'NHS · непереносимость лактозы',
    'milkAllergy26': 'NHS · питание детей с аллергией на молоко',
    'lactSymptoms': 'NIDDK · причины и проявления непереносимости лактозы',
}


def bind_links(key, sections, routes, anchors):
    pending = dict(anchors)
    for section in sections:
        section['links'] = []
        for paragraph in section['paragraphs']:
            anchors = []
            end = 0
            hits = sorted((paragraph.index(word), word) for word in pending if word in paragraph)
            for start, word in hits:
                target = pending.pop(word)
                if start < end or target == key or target not in routes:
                    raise ValueError(f'{key}: проверьте переход {word} → {target}')
                end = start + len(word)
                if (start and paragraph[start-1].isalpha()) or paragraph[end:end+1].isalpha():
                    raise ValueError(f'{key} · ссылка «{word}» обрывает слово. Укажите целое слово в форме из текста')
                anchors.append([word, *target.split('/')])
            section['links'].append(anchors)
    if pending:
        raise ValueError(f'{key}: не найдены слова {list(pending)}')


def build():
    with (ROOT / 'completeness.tsv').open(encoding='utf-8', newline='') as stream:
        reviews = {row['target_id']: row for row in csv.DictReader(stream, delimiter='\t')}
    sources = json.loads((ROOT.parent / 'SOURCES.json').read_text(encoding='utf-8'))['sources']
    with (ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        routes = {row['target_id'] for row in csv.DictReader(stream, delimiter='\t')}

    def article(key, package, refs):
        review = reviews[key]
        foundation = review['package']
        if review['completeness'] != 'reviewed' or key not in (ROOT / foundation).read_text(encoding='utf-8'):
            raise ValueError(f'{key}: проверьте научный пакет')
        body, = (body for target, _, body in cards(package) if target == key)
        parts = re.split(r'^\*\*(.+?)\*\*\n\n', body, flags=re.M)
        count = 3 if key == 'family/omega3' else 2
        if len(parts) != 2 * count + 1 or parts[0] or not all(part.strip() for part in parts[1:]):
            raise ValueError(f'{key}: ожидается разделов обзора {count}')
        sections = [dict(title=title, paragraphs=copy.strip().split('\n\n'))
                    for title, copy in zip(parts[1::2], parts[2::2])]
        if key in GUIDES:
            bind_links(key, sections, routes, ANCHORS[key])
        links = []
        for ref in refs.split():
            source = sources[ref]
            if (source['status'] != 'verified' or not source['url'].startswith('https://')
                    or foundation not in source['scope_by_package']):
                raise ValueError(f'{key}: проверьте источник {ref}')
            links.append([LABELS.get(ref, source['title']), source['url']])
        return dict(sections=sections, sources=links)

    portions = {'nut/' + key: spec for key, spec in ARTICLES.items()}
    expected = {key for key, row in reviews.items() if row['package'].startswith('SCI-14b-')}
    if (ANCHORS.keys() != GUIDES.keys() or portions.keys() & GUIDES.keys()
            or portions.keys() | GUIDES.keys() != expected):
        raise ValueError('Сопоставьте все маршруты SCI-14b с одним текстом на маршрут')
    result = {key: article('nut/' + key, *spec) for key, spec in ARTICLES.items()}
    guides = {key: article(key, *spec) for key, spec in GUIDES.items()}
    return ('// Generated from verified research by tools/carbohydrates.py.\nconst portionText = ' +
            json.dumps(result, ensure_ascii=False, indent=2) + ';\nconst nutrientGuides = ' +
            json.dumps(guides, ensure_ascii=False, indent=2) + ';\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT.parent / 'assets' / 'carbohydrate-text.js'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите данные командой python tools/carbohydrates.py')
    else:
        path.write_text(content, encoding='utf-8')
