"""Собрать текст для читателя из слоя B. --check не пишет файлы."""
import argparse
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / 'research'
GROUPS = {
    'Витамины': ('SCI-02a-A-C-E-K.md', 'SCI-01-vitamin-d.md'),
    'Орехи, семена и масла': ('SCI-07h-foods.md',),
    'Крупы и гарниры': ('SCI-07g-foods.md',),
    'Овощи': ('SCI-07e-foods.md',),
    'Фрукты и ягоды': ('SCI-07f-foods.md',),
}


def cards(pkg):
    source = (ROOT / pkg).read_text(encoding='utf-8')
    if pkg.startswith('SCI-01-'):
        body = source.split('## B. Текст для экрана · vit/D\n')[1].split('## C.')[0]
        yield 'vit/D', 'Витамин D', body.strip()
        return
    for section in re.split(r'^## ', source, flags=re.M):
        if section.startswith(('food/', 'vit/')):
            header, text = section.split('\n', 1)
            key, title = header.split(' · ', 1)
            body = text.split('**B · ')[1].split('**C · ')[0].split('** ', 1)[1].strip()
            if key.startswith('vit/'):
                title = 'Витамин ' + key[4:]
            yield key, title, body


def build():
    valid = {s.split('\t')[0] for s in (ROOT / 'coverage.tsv').read_text(encoding='utf-8').splitlines()}
    seen = set()
    out = ['<!-- Сгенерировано tools/reading.py из B. Редактировать исходные пакеты. -->',
           '# Витатека · Для чтения',
           'Здесь можно прочитать 45 карточек в новой редакции. Выберите раздел, затем нажмите на название карточки. Подборка подготовлена для обсуждения.']
    out += [' · '.join('['+k+'](#'+k.lower().replace(',', '').replace(' ', '-')+')' for k in GROUPS)]
    for group, files in GROUPS.items():
        out.append('## '+group)
        entries = [entry for pkg in files for entry in cards(pkg)]
        for key, title, body in sorted(entries, key=lambda row: row[1]):
            if (key not in valid or key in seen or not body or
                    re.search(r'USDA|claim_id|vit-[A-Z]-|(?:nut|food|topic|vit)/|\*\*[ABC] ·',body)):
                raise ValueError(key)
            seen.add(key)
            out += ['<details>\n<summary><b>'+title+'</b></summary>', body, '</details>']
    if len(seen) != 45:
        raise ValueError(len(seen))
    out.append('## Материалы и источники')
    for group, files in GROUPS.items():
        out.append(' · '.join('['+(group if len(files)==1 else ('A, C, E и K' if i==0 else 'D'))+']('+pkg+')'
                              for i,pkg in enumerate(files)))
    return '\n\n'.join(out)+'\n'


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--check', action='store_true')
    path = ROOT / 'READING.md'
    content = build()
    if cli.parse_args().check:
        if path.read_text(encoding='utf-8') != content:
            raise SystemExit('Обновите подборку командой python tools/reading.py')
    else:
        path.write_text(content, encoding='utf-8')
