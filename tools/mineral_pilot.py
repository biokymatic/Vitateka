"""Export the reviewed mineral articles and their references for offline reading."""
import argparse
import json
import re
from reading import ROOT, cards

MAJOR = 'SCI-03a-major-minerals.md'
PILOTS = {
    '1089': ('SCI-03b-trace-elements.md', (1, 2, 2),
             ('iron', 'lpiIron', 'hmb', 'bsgIron', 'teaMealIron', 'ironC', 'normTables')),
    '1087': (MAJOR, (1, 2, 1, 1),
             ('atlasCalcium', 'lpiCalcium', 'caDairyTrial', 'dFractures26', 'caFragilityNHS',
              'caPregWHO', 'caPregReview', 'caStoneFood', 'normTables')),
    '1090': (MAJOR, (1, 2, 1, 2),
             ('dMagODS', 'lpiMagnesium', 'mgCrampsReview', 'mgCramps60', 'mgSleepReview26',
              'mgSleepRCT', 'mgPressure', 'normTables')),
}


def build():
    rows = (ROOT / 'completeness.tsv').read_text(encoding='utf-8').splitlines()[1:]
    reviews = {parts[0]: parts[1:3] for parts in (row.split('\t') for row in rows)}
    sources = json.loads((ROOT.parent / 'SOURCES.json').read_text(encoding='utf-8'))['sources']
    result = {}
    for number, (package, lengths, references) in PILOTS.items():
        key = 'nut/' + number
        status, foundation = reviews[key]
        if status != 'reviewed' or not (ROOT / foundation).is_file():
            raise ValueError(f'{key}: не пройдена проверка полноты')
        body = next(body for target, _, body in cards(package) if target == key)
        parts = re.split(r'^\*\*(.+?)\*\*\n\n', body, flags=re.M)
        sections = [dict(title=title, paragraphs=copy.strip().split('\n\n'))
                    for title, copy in zip(parts[1::2], parts[2::2])]
        if parts[0] or tuple(len(s['paragraphs']) for s in sections) != lengths:
            raise ValueError(f'{key}: проверьте распределение абзацев по вкладкам')
        if any(sources[k]['status'] != 'verified' or not sources[k]['url'].startswith('https://')
               for k in references):
            raise ValueError(f'{key}: проверьте источники')
        result[number] = dict(sections=sections, sources=[[sources[k]['title'], sources[k]['url']]
                                                         for k in references])
    return ('// Generated from verified research by tools/mineral_pilot.py.\nconst mineralText = ' +
            json.dumps(result, ensure_ascii=False, indent=2) + ';\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT.parent / 'assets' / 'mineral-text.js'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите данные командой python tools/mineral_pilot.py')
    else:
        path.write_text(content, encoding='utf-8')
