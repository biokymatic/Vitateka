"""Проверенные материалы об органах, системах и состояниях. Источник текста — слой B."""
import argparse
import csv
import json
import re

from carbohydrates import LABELS, bind_links
from reading import ROOT, archive_refs, cards, subheadings

PACKAGES = ('SCI-09a-vision-muscles.md', 'SCI-09b-heart-ldl.md',
            'SCI-09c-kidneys-ckd.md', 'SCI-10a-diabetes-insulin.md',
            'ED-01b-fruit.md')
LINKS = {
    'juice': [('клетчатки', 'nut/1079'), ('витамин C', 'vit/C'),
              ('железо', 'nut/1089'), ('фолаты', 'vit/B9'),
              ('калий', 'nut/1092'), ('витамин A', 'vit/A')],
    'sweetdrinks': [('вода', 'nut/1051'), ('Сахароза', 'nut/1010'),
                    ('глюкозу', 'nut/1011'), ('фруктозу', 'nut/1012'),
                    ('кальций', 'nut/1087')],
    'vision': [('витамин A', 'vit/A'), ('бета-каротина', 'nut/1107'),
               ('Лютеин и зеаксантин', 'nut/1123'), ('ДГК', 'nut/1272'),
               ('Жир', 'nut/1004')],
    'muscles': [('белка', 'nut/1003'), ('Лейцин', 'nut/1213'), ('валин', 'nut/1219')],
    'heart': [('натрия', 'nut/1093'), ('омега-3', 'family/omega3')],
    'ldl': [('насыщенных жиров', 'nut/1258'), ('мононенасыщенные жиры', 'nut/1292'),
            ('клетчатка', 'nut/1079')],
    'renal': [('вода', 'nut/1051'), ('натрия', 'nut/1093'), ('калия', 'nut/1092'),
              ('белка', 'nut/1003')],
    'kidney': [('калия', 'nut/1092'), ('белка', 'nut/1003'), ('натрий', 'nut/1093'),
               ('фосфор', 'nut/1091')],
    't2': [('углеводов', 'nut/1005'), ('крахмал', 'nut/1009'), ('глюкозы', 'nut/1011'),
           ('клетчатка', 'nut/1079'), ('белок', 'nut/1003')],
    'insulin': [('глюкозы', 'nut/1011'), ('углеводов', 'nut/1005'), ('воды', 'nut/1051')],
}
NAMES = {
    **LABELS,
    'whoSugars': 'ВОЗ · рекомендации по потреблению сахаров',
    'whoIntrinsic': 'ВОЗ · сахара целого плода и сока',
    'a': 'NIH · как каротиноиды превращаются в витамин A',
    'hypoNHS': 'NHS · как помочь при низком уровне сахара в крови',
    'waterNKF': 'Национальный почечный фонд США · вода и почки',
    'nnrWater': 'Северные рекомендации по питанию · водный баланс',
    'oVital': 'Исследование VITAL · добавки омега-3',
    'o9Predimed18': 'Исследование PREDIMED · средиземноморский рацион',
    'fatDivas': 'Исследование DIVAS · замена жиров и ЛПНП',
    'sfRisk26': 'Обзор исследований · насыщенные жиры и исходный риск',
    'fiberLipids23': 'Обзор исследований · добавки растворимой клетчатки',
    'whoSfa': 'ВОЗ · чем заменить насыщенные жиры',
    'neiAredsFAQ': 'NEI · кому могут помочь формулы AREDS и AREDS2',
    'proTrain': 'Обзор исследований · белок, нагрузка и сила',
    'sportODS': 'NIH · спортивные добавки и выносливость',
    'leuLace': 'Исследование LACE · лейцин и подвижность',
    'valEndurance26': 'Обзор исследований · аминокислоты и выносливость',
}


def build():
    with (ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        routes = {r['target_id']: r for r in csv.DictReader(stream, delimiter='\t')}
    sources = json.loads((ROOT.parent / 'SOURCES.json').read_text(encoding='utf-8'))['sources']
    topics, references = {}, {}
    for package in PACKAGES:
        content = (ROOT / package).read_text(encoding='utf-8')
        for route, caption, body in cards(package):
            # В одном редакционном пакете могут быть и продукты, и тематические статьи.
            if not route.startswith('topic/'):
                continue
            kind, key = route.split('/')
            row = routes[route]
            if (kind != 'topic' or key in topics or row['package'] != package or
                    (row['science'], row['editorial'], row['visual_spec']) !=
                    ('evidence_checked', 'written', 'brief_ready')):
                raise ValueError(f'{route} · проверьте статус и пакет')
            title, headline = caption.split(' · ')
            section = content.split('## ' + route + ' · ')[1].split('\n## ')[0]
            basis, rest = section.split('**B · ')
            plan = rest.split('**C · ')[1]
            paragraphs = body.split('\n\n')
            if not rest.startswith(headline + '.** ') or len(paragraphs) < 6:
                raise ValueError(f'{route} · проверьте заголовок и абзацы статьи')
            # Первый абзац открывает тему. Все пояснения с пятого абзаца видны до списка продуктов.
            copy = {'paragraphs': paragraphs}
            for _, dest in LINKS[key]:
                if dest not in re.findall(r'\b(?:nut|vit|family)/\w+', plan):
                    raise ValueError(f'{route} · переход {dest} отсутствует в плане')
            bind_links(route, [copy], routes, LINKS[key])
            foods = {}
            for vid, label in re.findall(r'^- food/(\d+) · (.+)$', plan, re.M):
                if 'food/'+vid not in routes or vid in foods:
                    raise ValueError(f'{route} · проверьте форму {vid}')
                foods[vid] = label
            related = re.findall(r'\btopic/(\w+)', plan)
            if not foods or any('topic/'+dest not in routes or dest == key for dest in related):
                raise ValueError(f'{route} · проверьте связи с продуктами и темами')
            refs = list(dict.fromkeys(re.findall(r'\[(\w+)\]', basis)))
            if not refs or 'fdc' not in refs or 'csv' not in refs:
                raise ValueError(f'{route} · проверьте источники состава')
            archive = archive_refs(plan, basis)
            for ref in refs:
                source = sources[ref]
                if (source['status'] != 'verified' or not source['url'].startswith('https://')
                        or not source.get('scope_by_package', {}).get(package)):
                    raise ValueError(f'{route} · проверьте источник {ref}')
                # Ссылка на версию USDA ведёт к странице загрузок, а не на большой ZIP.
                if ref != 'csv' and ref not in archive:
                    references[ref] = dict(title=NAMES.get(ref, source['title']), url=source['url'])
            topics[key] = dict(title=title, headline=headline, intro=paragraphs[0],
                               text='\n\n'.join(paragraphs[1:3]), practice=paragraphs[3],
                               scope='\n\n'.join(paragraphs[4:]), links=copy['links'],
                               food_order=list(foods), food_relations=foods, related=related,
                               source_ids=[ref for ref in refs if ref != 'csv' and ref not in archive],
                               **subheadings(plan, range(4, len(paragraphs) + 1)))
    if topics.keys() != LINKS.keys():
        raise ValueError('Сверьте темы и внутритекстовые ссылки')
    return ('// Generated by tools/topics.py from research.\nconst topicGuides = '
            + json.dumps(topics, ensure_ascii=False, indent=2)
            + ';\nconst topicReferences = ' + json.dumps(references, ensure_ascii=False, indent=2) + ';\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT.parent / 'assets' / 'topic-text.js'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите тексты командой python tools/topics.py')
    else:
        path.write_text(content, encoding='utf-8')
