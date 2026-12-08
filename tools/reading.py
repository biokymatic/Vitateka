"""Собрать текст для читателя из слоя B. --check не пишет файлы."""
import argparse
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / 'research'
GROUPS = {
    'Витамины': ('SCI-02a-A-C-E-K.md', 'SCI-01-vitamin-d.md',
                 'SCI-02b-B1-B2-B3-B5.md', 'SCI-02c-B6-B7-B9-B12.md'),
    'Минералы': ('SCI-03b-trace-elements.md', 'SCI-03a-major-minerals.md'),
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
        if section.startswith(('food/', 'vit/', 'nut/')):
            header, text = section.split('\n', 1)
            key, title = header.split(' · ', 1)
            if key.startswith('nut/') and '**B · Для читателя.**' not in text:
                continue
            body = text.split('**B · ')[1].split('**C · ')[0].split('** ', 1)[1].strip()
            if key.startswith('vit/'):
                title = 'Витамин ' + key[4:]
            yield key, title, body


def build():
    valid = {s.split('\t')[0] for s in (ROOT / 'coverage.tsv').read_text(encoding='utf-8').splitlines()}
    reviewed = {s.split('\t')[0] for s in (ROOT / 'completeness.tsv').read_text(encoding='utf-8').splitlines()
                if s.startswith(('vit/', 'nut/')) and s.split('\t')[1] == 'reviewed'}
    seen = set()
    sources = []
    out = ['<!-- Сгенерировано tools/reading.py из B. Редактировать исходные пакеты. -->',
           '# Витатека · Для чтения',
           'Здесь собраны карточки в новой редакции. Выберите раздел, затем нажмите на название карточки. Подборка подготовлена для обсуждения.']
    out += [' · '.join('['+k+'](#'+k.lower().replace(',', '').replace(' ', '-')+')' for k in GROUPS)]
    for group, files in GROUPS.items():
        out.append('## '+group)
        entries, links = [], []
        for pkg in files:
            batch = [e for e in cards(pkg) if e[0].startswith('food/') or e[0] in reviewed]
            if batch:
                entries.extend(batch)
                label = ', '.join(e[1] for e in batch) if group == 'Минералы' else group
                if group == 'Витамины':
                    label = ', '.join(e[0][4:] for e in batch)
                links.append(f'[{label}]({pkg})')
        sources.append(' · '.join(links))
        def sort_key(row):
            return re.sub(r'\d+', lambda m: m.group().zfill(3), row[1])
        for key, title, body in sorted(entries, key=sort_key):
            if (key not in valid or key in seen or not body or
                    re.search(r'USDA|claim_id|vit-[A-Z]-|(?:nut|food|topic|vit)/|\*\*[ABC] ·',body)):
                raise ValueError(key)
            seen.add(key)
            out += ['<details>\n<summary><b>'+title+'</b></summary>', body, '</details>']
    if len(seen) != 40 + len(reviewed) or not reviewed <= seen:
        raise ValueError(len(seen))
    out.append('## Материалы и источники')
    out.extend(sources)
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
