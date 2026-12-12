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

# Короткие подписи для чтения на телефоне. Библиографические названия остаются в SOURCES.json.
LABELS = {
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


def build():
    with (ROOT / 'completeness.tsv').open(encoding='utf-8', newline='') as stream:
        reviews = {row['target_id']: row for row in csv.DictReader(stream, delimiter='\t')}
    sources = json.loads((ROOT.parent / 'SOURCES.json').read_text(encoding='utf-8'))['sources']
    result = {}
    for number, (package, refs) in ARTICLES.items():
        key = 'nut/' + number
        review = reviews[key]
        foundation = review['package']
        if review['completeness'] != 'reviewed' or key not in (ROOT / foundation).read_text(encoding='utf-8'):
            raise ValueError(f'{key}: проверьте научный пакет')
        body, = (body for target, _, body in cards(package) if target == key)
        parts = re.split(r'^\*\*(.+?)\*\*\n\n', body, flags=re.M)
        if len(parts) != 5 or parts[0] or not all(part.strip() for part in parts[1:]):
            raise ValueError(f'{key}: ожидаются два раздела обзора')
        sections = [dict(title=title, paragraphs=copy.strip().split('\n\n'))
                    for title, copy in zip(parts[1::2], parts[2::2])]
        links = []
        for ref in refs.split():
            source = sources[ref]
            if (source['status'] != 'verified' or not source['url'].startswith('https://')
                    or foundation not in source['scope_by_package']):
                raise ValueError(f'{key}: проверьте источник {ref}')
            links.append([LABELS.get(ref, source['title']), source['url']])
        result[number] = dict(sections=sections, sources=links)
    return ('// Generated from verified research by tools/carbohydrates.py.\nconst portionText = ' +
            json.dumps(result, ensure_ascii=False, indent=2) + ';\n')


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
