"""Export the reviewed iron copy and its sources to the offline pilot."""
import argparse
import json
import re
from reading import ROOT, cards

PACKAGE = 'SCI-03b-trace-elements.md'
ID = 'nut/1089'
FOUNDATION = 'SCI-14a-iron.md'
SOURCES = ('iron', 'lpiIron', 'hmb', 'bsgIron', 'teaMealIron', 'ironC', 'normTables')


def build():
    status = dict(row.split('\t')[:2] for row in (ROOT/'completeness.tsv').read_text().splitlines())
    assert status[ID] == 'reviewed' and (ROOT/FOUNDATION).is_file()
    body = next(body for key, _, body in cards(PACKAGE) if key == ID)
    parts = re.split(r'^\*\*(.+?)\*\*\n\n', body, flags=re.M)
    headings = ['Чем полезно железо', 'Где искать в еде', 'Когда стоит проверить запасы']
    assert parts[0] == '' and parts[1::2] == headings
    blocks = [part.strip().split('\n\n') for part in parts[2::2]]
    assert [len(x) for x in blocks] == [1, 2, 2]
    db = json.loads((ROOT.parent/'SOURCES.json').read_text())['sources']
    for key in SOURCES:
        assert db[key]['status'] == 'verified' and db[key]['url'].startswith('https://')
    entry = dict(sections=blocks, sources=[[db[k]['title'], db[k]['url']] for k in SOURCES])
    return '// Generated from verified research by tools/mineral_pilot.py.\nconst ironText = ' + json.dumps(entry, ensure_ascii=False, indent=2) + ';\n'


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT.parent/'assets'/'iron-text.js'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите данные командой python tools/mineral_pilot.py')
    else:
        path.write_text(content, encoding='utf-8')
