"""Собрать семь проверенных текстов и их источники для автономных карточек."""
import argparse
import csv
import json
import re
from reading import ROOT, cards

PLATE = 'SCI-05a-plate-and-water.md'
SUGARS = 'SCI-05c-starch-and-sugars.md'
ARTICLES = {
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
    return ('// Generated from verified research by tools/carbohydrates.py.\nconst carbohydrateText = ' +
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
