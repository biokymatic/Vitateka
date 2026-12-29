"""Собрать проверенные тексты продуктов в автономный справочник по ID формы."""
import argparse
import csv
import json
import re
from carbohydrates import LABELS, bind_links
from reading import ROOT, archive_refs, cards, food_layout

REFERENCE_NAMES = {
    **LABELS,
    'lpiB6': 'Институт Лайнуса Полинга · витамин B6 и гликоген',
    'lpiB1': 'Институт Лайнуса Полинга · как тиамин участвует в обмене энергии',
    'vitc': 'NIH · витамин C и коллаген',
    'b9': 'NIH · фолаты и деление клеток',
    'odsVitaminE': 'NIH · витамин E',
    'kODS': 'NIH · калий, нервы и мышцы',
    'atlasManganese': 'NIH · марганец и ферменты',
    'atlasCopper': 'NIH · медь и обмен железа',
    'diabetesMeals': 'NIDDK · углеводы и глюкоза крови',
    'carbMed': 'MedlinePlus · виды углеводов',
    'allergenFDA': 'FDA · пищевые аллергены',
    'atlasCalcium': 'NIH · роль кальция',
    'atlasPhosphorus': 'NIH · фосфор в костях и зубах',
    'preg': 'NHS · выбор продуктов при беременности',
    'eggFDA': 'FDA · приготовление и хранение яиц',
    'cholineODS': 'NIH · холин и его пищевые источники',
    'odsVitaminB6': 'NIH · витамин B6 и обмен белков',
    'odsVitaminK': 'NIH · витамин K и варфарин',
    'salt': 'ВОЗ · как пересчитать натрий в соль',
    'celiacDiet': 'NIDDK · питание при целиакии',
    'dMagODS': 'NIH · функции магния',
}
PACKAGES = ('SCI-07i-foods.md', 'SCI-07j-fish.md', 'SCI-07k-dairy.md',
            'SCI-07l-eggs-poultry-liver.md', 'SCI-07m-legumes.md', 'SCI-07n-leafy-greens.md',
            'SCI-07o-vegetables.md', 'SCI-07p-grains-bread.md', 'ED-01a-foods.md',
            'ED-01b-fruit.md')
# Только явные слова из B. Связь с конкретной формой гарнира остаётся в kitchen.js.
LINKS = {
    '167746': [('апельсина', 'food/169097'), ('витамина C', 'vit/C'),
               ('железо', 'nut/1089'), ('чечевице', 'food/172421'),
               ('Кожа', 'topic/skin'), ('клетчатка', 'nut/1079'),
               ('кишечника', 'topic/gut'), ('калий', 'nut/1092'),
               ('мышцам', 'topic/muscles'), ('моче', 'topic/renal'),
               ('зубной эмали', 'topic/teeth')],
    '169105': [('апельсина', 'food/169097'), ('витамин A', 'vit/A'),
               ('сетчатки', 'topic/vision'), ('зеаксантин', 'nut/1123'),
               ('витамином C', 'vit/C'), ('пищевые волокна', 'nut/1079'),
               ('толстой кишке', 'topic/gut'), ('калия', 'nut/1092'),
               ('холина', 'nut/1180'), ('мышц', 'topic/muscles'),
               ('фолатов', 'vit/B9'), ('кости', 'topic/bones')],
    '171722': [('клетчатки', 'nut/1079'), ('кишечнику', 'topic/gut'),
               ('мандарина', 'food/169105'), ('почек', 'topic/renal'),
               ('Витамин E', 'vit/E'), ('витамин C', 'vit/C'),
               ('сосудов', 'topic/heart'), ('марганец', 'nut/1101'),
               ('артериальном давлении', 'topic/bp')],
    '171998': [('белка', 'nut/1003'), ('ЭПК', 'nut/1278'), ('ДГК', 'nut/1272'),
               ('витамина D', 'vit/D')],
    '172217': [('кальция', 'nut/1087'), ('лейцин', 'nut/1213'), ('лактозы', 'nut/1013')],
    '175117': [('ЭПК', 'nut/1278'), ('витамина D', 'vit/D'), ('Натрий', 'nut/1093')],
    '175155': [('витамина B12', 'vit/B12'), ('ДГК', 'nut/1272'), ('витамина D', 'vit/D')],
    '171257': [('насыщенных жирных кислот', 'nut/1258'), ('лактозы', 'nut/1013')],
    '173430': [('насыщенные жирные кислоты', 'nut/1258'), ('оливковым', 'food/171413')],
    '171477': [('белка', 'nut/1003'), ('триптофан', 'nut/1210'), ('витамина B3', 'vit/B3')],
    '169414': [('клетчатки', 'nut/1079'), ('магния', 'nut/1090'),
               ('альфа-линоленовая кислота', 'nut/1404')],
    '171025': [('бета-каротин', 'nut/1107'), ('витамин E', 'vit/E'),
               ('полиненасыщенных жирных кислот', 'nut/1293'), ('линолевой кислоты', 'nut/1316')],
    '171711': [('Витамин C', 'vit/C'), ('сосудов', 'topic/heart'),
               ('Витамин K', 'vit/K'), ('витамин E', 'vit/E'),
               ('давления', 'topic/bp'), ('в темноте', 'topic/vision'),
               ('B1', 'vit/B1'), ('B2', 'vit/B2'),
               ('B6', 'vit/B6'), ('Марганец', 'nut/1101'),
               ('костной ткани', 'topic/bones'), ('клетчатка', 'nut/1079')],
    '171705': [('клетчатки', 'nut/1079'), ('ненасыщенных жиров', 'nut/1004'),
               ('холестерина', 'topic/ldl'), ('Калий', 'nut/1092'),
               ('мышцам', 'topic/muscles'), ('сердцу', 'topic/heart'),
               ('Витамин B9', 'vit/B9'), ('витамин E', 'vit/E'),
               ('Морковь', 'food/170393'), ('бета-каротином', 'nut/1107'),
               ('витамина A', 'vit/A'), ('зрения', 'topic/vision'),
               ('Лютеин и зеаксантин', 'nut/1123'), ('кишечным бактериям', 'topic/gut'),
               ('витамин K', 'vit/K')],
    '171726': [('глюкоза', 'nut/1011'), ('фруктоза', 'nut/1012'),
               ('сахароза', 'nut/1010'), ('клетчатка', 'nut/1079'),
               ('калия', 'nut/1092'), ('магнием', 'nut/1090'),
               ('мышц', 'topic/muscles'), ('витамина B6', 'vit/B6'),
               ('кишечных бактерий', 'topic/gut'), ('диабете', 'topic/t2'),
               ('углеводов', 'nut/1005')],
    '170187': [('омега-3', 'family/omega3'), ('холестерина', 'topic/ldl'),
               ('магний', 'nut/1090'), ('медь', 'nut/1098'),
               ('витамин B6', 'vit/B6'), ('мышцам', 'topic/muscles'),
               ('альфа-линоленовая кислота', 'nut/1404'), ('мозга', 'topic/nerves'),
               ('ДГК', 'nut/1272'), ('толстую кишку', 'topic/gut')],
    '172231': [('сосудов', 'topic/heart'), ('марганец', 'nut/1101'), ('костной ткани', 'topic/bones'),
               ('углеводы', 'nut/1005'), ('железо', 'nut/1089'),
               ('печень', 'topic/hepatic')],
    '172688': [('клетчатки', 'nut/1079'), ('валина', 'nut/1219')],
    '171956': [('белка', 'nut/1003'), ('витамин B12', 'vit/B12')],
    '172001': [('белка', 'nut/1003'), ('витамина D', 'vit/D'),
               ('ЭПК', 'nut/1278'), ('ДГК', 'nut/1272')],
    '173726': [('белка', 'nut/1003'), ('ЭПК', 'nut/1278'), ('ДГК', 'nut/1272'),
               ('горбуши', 'food/172001'), ('витамина D', 'vit/D')],
    '174185': [('белок', 'nut/1003'), ('витамин B12', 'vit/B12')],
    '175120': [('жира', 'nut/1004'), ('ЭПК', 'nut/1278'), ('ДГК', 'nut/1272'),
               ('витамина D', 'vit/D')],
    '175127': [('белка', 'nut/1003'), ('жира', 'nut/1004'), ('витамина B12', 'vit/B12')],
    '175139': [('кальция', 'nut/1087')],
    '171284': [('кальция', 'nut/1087'), ('моцареллы', 'food/170845'), ('лактозу', 'nut/1013')],
    '170845': [('кальция', 'nut/1087'), ('натурального йогурта', 'food/171284'),
               ('Натрия', 'nut/1093')],
    '170848': [('кальция', 'nut/1087'), ('белка', 'nut/1003'), ('натрия', 'nut/1093')],
    '171241': [('кальция', 'nut/1087'), ('фосфора', 'nut/1091'), ('натрий', 'nut/1093')],
    '173420': [('кальция', 'nut/1087'), ('натрия', 'nut/1093')],
    '171287': [('белка', 'nut/1003'), ('холина', 'nut/1180'), ('яйцо вкрутую', 'food/173424')],
    '173424': [('холина', 'nut/1180')],
    '171496': [('белка', 'nut/1003'), ('витамин B6', 'vit/B6')],
    '171059': [('железа', 'nut/1089'), ('витамин B12', 'vit/B12')],
    '169451': [('витамина B12', 'vit/B12'), ('витамина A', 'vit/A'),
               ('тушёная', 'food/168626'), ('Железо', 'nut/1089')],
    '168626': [('витамина A', 'vit/A'), ('сырой печени', 'food/169451'),
               ('железо', 'nut/1089'), ('витамин B12', 'vit/B12'),
               ('Медь', 'nut/1098')],
    '172475': [('кальция', 'nut/1087'), ('белка', 'nut/1003')],
    '172429': [('белка', 'nut/1003'), ('клетчатки', 'nut/1079')],
    '170420': [('лущёный горох', 'food/172429'), ('белка', 'nut/1003'),
               ('клетчатки', 'nut/1079'), ('кишечника', 'topic/gut'),
               ('лизина', 'nut/1214'), ('мышцам', 'topic/muscles'),
               ('витамин B1', 'vit/B1'), ('фолаты', 'vit/B9'),
               ('морковь', 'food/170393'), ('бета-каротин', 'nut/1107'),
               ('лютеин и зеаксантин', 'nut/1123'), ('зрения', 'topic/vision')],
    '175194': [('белка', 'nut/1003'), ('железа', 'nut/1089'),
               ('натрия', 'nut/1093'), ('Витамин C', 'vit/C')],
    '169141': [('клетчатки', 'nut/1079'), ('белка', 'nut/1003'),
               ('красной фасолью', 'food/175194'), ('витамин K', 'vit/K'),
               ('Фолаты', 'vit/B9'), ('витамин C', 'vit/C')],
    '173806': [('белка', 'nut/1003'), ('жира', 'nut/1004')],
    '168421': [('витамина C', 'vit/C'), ('витамина K1', 'vit/K'),
               ('бета-каротин', 'nut/1107'), ('витамин A', 'vit/A')],
    '169247': [('фолатов', 'vit/B9'), ('бета-каротин', 'nut/1107'),
               ('витамин A', 'vit/A'), ('витамина K1', 'vit/K')],
    '169387': [('витамина K1', 'vit/K'), ('кейла', 'food/168421'), ('фолатов', 'vit/B9'),
               ('бета-каротин', 'nut/1107'), ('витамин A', 'vit/A'),
               ('лютеин и зеаксантин', 'nut/1123')],
    '170416': [('железо', 'nut/1089'), ('витамин C', 'vit/C'),
               ('витамин B9', 'vit/B9'), ('витамина K', 'vit/K')],
    '172233': [('витамина C', 'vit/C'), ('фолатов', 'vit/B9'),
               ('петрушки', 'food/170416'), ('витамина K1', 'vit/K')],
    '172232': [('витамина K1', 'vit/K'), ('жир', 'nut/1004'), ('бета-каротина', 'nut/1107')],
    '169997': [('бета-каротин', 'nut/1107'), ('витамин A', 'vit/A'),
               ('видеть в сумерках', 'topic/vision'), ('витамин K', 'vit/K'),
               ('костной ткани', 'topic/bones')],
    '170026': [('крахмала', 'nut/1009'), ('мышцы', 'topic/muscles'),
               ('витамин B6', 'vit/B6'), ('калий', 'nut/1092'),
               ('сердцу', 'topic/heart'), ('толстом кишечнике', 'topic/gut'),
               ('пищевые волокна', 'nut/1079'), ('витамин C', 'vit/C'),
               ('отварной мякоти без кожуры', 'food/170440'), ('яблоке', 'food/171688')],
    '170440': [('калия', 'nut/1092'), ('углеводов', 'nut/1005'), ('Крахмал', 'nut/1009')],
    '169975': [('витамина C', 'vit/C'), ('клетчатки', 'nut/1079'), ('воды', 'nut/1051'),
               ('натрия', 'nut/1093'), ('витамина K1', 'vit/K')],
    '169977': [('витамина C', 'vit/C'), ('белокочанной капусты', 'food/169975'),
               ('железо', 'nut/1089'),
               ('витамина K1', 'vit/K')],
    '169986': [('фолатов', 'vit/B9'), ('витамина C', 'vit/C'), ('клетчатки', 'nut/1079'),
               ('огурцом', 'food/168409')],
    '169230': [('витамина C', 'vit/C')],
    '169246': [('фолатов', 'vit/B9'), ('витамина C', 'vit/C'), ('Витамин K', 'vit/K')],
    '170000': [('пищевых волокон', 'nut/1079'), ('толстого кишечника', 'topic/gut'),
               ('глюкозы', 'nut/1011'), ('фруктозы', 'nut/1012'),
               ('сахарозы', 'nut/1010'), ('варёной чечевицей', 'food/172421'),
               ('витамина A', 'vit/A')],
    '168871': [('углеводов', 'nut/1005'), ('магния', 'nut/1090'),
               ('воды', 'nut/1051'), ('клетчатка', 'nut/1079')],
    '168928': [('углеводов', 'nut/1005'), ('крахмал', 'nut/1009'),
               ('глюкозу', 'nut/1011'), ('кускусе', 'food/169700'),
               ('белок', 'nut/1003')],
    '168933': [('крахмалу', 'nut/1009'), ('углеводов', 'nut/1005'),
               ('магний', 'nut/1090')],
    '169700': [('углеводов', 'nut/1005'), ('клетчатки', 'nut/1079'),
               ('макаронах', 'food/168928')],
    '172684': [('углеводов', 'nut/1005'), ('клетчатки', 'nut/1079'),
               ('натрия', 'nut/1093'), ('воды', 'nut/1051')],
    '174491': [('железа', 'nut/1089'), ('витамина A', 'vit/A'),
               ('витамин B12', 'vit/B12'), ('говяжьей печени', 'food/168626')],
}


def build():
    with (ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        routes = {r['target_id']: r for r in csv.DictReader(stream, delimiter='\t')}
    sources = json.loads((ROOT.parent / 'SOURCES.json').read_text(encoding='utf-8'))['sources']
    result = {}
    for package in PACKAGES:
        content = (ROOT / package).read_text(encoding='utf-8')
        for route, caption, body in cards(package):
            # В одном редакционном пакете могут быть и продукты, и тематические статьи.
            if not route.startswith('food/'):
                continue
            kind, key = route.split('/')
            row = routes[route]
            if (kind != 'food' or key in result or row['package'] != package or
                    (row['science'], row['editorial'], row['visual_spec']) !=
                    ('evidence_checked', 'written', 'brief_ready')):
                raise ValueError(f'{route} · проверьте ведомость и пакет')
            section = content.split('## ' + route + ' · ')[1].split('\n## ')[0]
            basis, rest = section.split('**B · ')
            heading, rest = rest.split('.** ', 1)
            plan = rest.split('**C · ')[1]
            paragraphs = body.split('\n\n')
            layout = food_layout(plan, len(paragraphs))
            if (not caption.endswith(' · ' + heading) or not body.strip() or
                    (not layout.get('plain') and len(paragraphs) < 3)):
                raise ValueError(f'{route} · проверьте заголовок и абзацы')
            for _, destination in LINKS[key]:
                if destination not in re.findall(r'\b(?:food|nut|vit|family|topic)/\w+', plan):
                    raise ValueError(f'{route} · переход {destination} отсутствует в плане')
            guide = dict(title=heading, paragraphs=paragraphs, **layout)
            bind_links(route, [guide], routes, LINKS[key])
            # Источники только из A этой формы. Ссылка на USDA уже есть в карточке.
            refs = []
            archive = archive_refs(plan, basis)
            for ref in dict.fromkeys(re.findall(r'\[(\w+)\]', basis)):
                source = sources[ref]
                if (source['status'] != 'verified' or not source['url'].startswith('https://')
                        or not source.get('scope_by_package', {}).get(package)):
                    raise ValueError(f'{route} · проверьте источник {ref}')
                if ref != 'csv' and ref not in archive:
                    refs.append([REFERENCE_NAMES.get(ref, source['title']), source['url']])
            if not refs or '[csv]' not in basis:
                raise ValueError(f'{route} · проверьте основания текста')
            guide['sources'] = refs
            result[key] = guide
    if result.keys() != LINKS.keys():
        raise ValueError('Сверьте список проверенных продуктов и их переходы')
    return ('// Generated by tools/foods.py from research.\nconst foodGuides = '
            + json.dumps(result, ensure_ascii=False, indent=2) + ';\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT.parent / 'assets' / 'food-text.js'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите тексты командой python tools/foods.py')
    else:
        path.write_text(content, encoding='utf-8')
