"""Собрать текст для читателя из слоя B. --check не пишет файлы."""
import argparse
import csv
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / 'research'
GROUPS = {
    'От дольки до стакана': ('ED-01b-fruit.md',),
    'Первая редакционная пятёрка': ('ED-01a-foods.md',),
    'Витамины': ('SCI-02a-A-C-E-K.md', 'SCI-01-vitamin-d.md',
                 'SCI-02b-B1-B2-B3-B5.md', 'SCI-02c-B6-B7-B9-B12.md'),
    'Минералы': ('SCI-03b-trace-elements.md', 'SCI-03a-major-minerals.md'),
    'Основные нутриенты': ('SCI-05a-plate-and-water.md',),
    'Каротиноиды': ('SCI-06a-carotenoids.md',),
    'Холин': ('SCI-06d-choline.md',),
    'Крахмал и сахара': ('SCI-05c-starch-and-sugars.md',),
    'Аминокислоты': ('SCI-05b-amino-acids.md',),
    'Жирные кислоты': ('SCI-04a-omega.md', 'SCI-04b-fat-classes.md'),
    'Продукты из примеров дневника': ('SCI-07i-foods.md',),
    'Рыба': ('SCI-07j-fish.md',),
    'Йогурт и сыры': ('SCI-07k-dairy.md',),
    'Яйца, птица и субпродукты': ('SCI-07l-eggs-poultry-liver.md',),
    'Бобовые': ('SCI-07m-legumes.md',),
    'Листовая зелень и пряные травы': ('SCI-07n-leafy-greens.md',),
    'Органы, системы и состояния': ('SCI-09a-vision-muscles.md', 'SCI-09b-heart-ldl.md',
                                     'SCI-09c-kidneys-ckd.md', 'SCI-10a-diabetes-insulin.md'),
    'Орехи, семена и масла': ('SCI-07h-foods.md',),
    'Крупы и гарниры': ('SCI-07g-foods.md', 'SCI-07p-grains-bread.md'),
    'Овощи': ('SCI-07e-foods.md', 'SCI-07o-vegetables.md'),
    'Фрукты и ягоды': ('SCI-07f-foods.md',),
}


def archive_refs(plan, basis):
    """У ссылки может остаться только историческая роль в A."""
    rows = [s for s in plan.splitlines() if s.startswith('Только в A')]
    if not rows:
        return set()
    if len(rows) != 1 or not rows[0].startswith('Только в A · '):
        raise ValueError('Проверьте пометку «Только в A»')
    skip = set(rows[0].split(' · ', 1)[1].split())
    if not skip or skip & {'csv', 'fdc'} or not skip <= set(re.findall(r'\[(\w+)\]', basis)):
        raise ValueError('Сверьте архивные ссылки с A')
    return skip


PLAIN_FOOD = 'Подача · состав и польза'


def food_layout(plan, size):
    # В новом формате подзаголовок может начинать даже последний абзац.
    allowed = range(1, size+1) if PLAIN_FOOD in plan.splitlines() else {1, *range(3, size)}
    return subheadings(plan, allowed)


def subheadings(plan, allowed):
    """Необязательные заголовки C. Номера абзацев B начинаются с единицы."""
    lines = plan.splitlines()
    formats = [line for line in lines if line.startswith('Подача')]
    if formats:
        if (formats != [PLAIN_FOOD] or 1 not in allowed or 'Пара food/' in plan or
                any(s.startswith(('Список', 'До кнопок')) for s in lines)):
            raise ValueError('Проверьте подачу продукта без списка и кулинарной пары')
        allowed = set(allowed) - {1}  # Заголовок вступления берётся из B.
    result = {}
    for line in lines:
        if not line.startswith('Заголовок '):
            continue
        match = re.fullmatch(r'Заголовок ([1-9][0-9]*) · (.+)', line)
        if not match or int(match[1]) not in allowed or match[1] in result or not match[2].strip():
            raise ValueError(f'Проверьте заголовок и номер абзаца в C: {line}')
        result[match[1]] = match[2].strip()
    layout = {'subheads': result} if result else {}
    if formats:
        layout['plain'] = True
        return layout
    food = 1 in allowed
    lead = 1
    intro = [line for line in plan.splitlines() if line.startswith('До кнопок')]
    if intro:
        match = re.fullmatch(r'До кнопок · ([1-9][0-9]*)', intro[0])
        if not food or len(intro) != 1 or not match:
            raise ValueError('Проверьте число абзацев до кнопок в C')
        lead = int(match[1])
        # Первый абзац после кнопок идёт под заголовком B. Последний оставляем для пары.
        if lead < 2 or lead >= max(allowed) or any(1 < int(n) <= lead + 1 for n in result):
            raise ValueError('До кнопок нужен цельный текст, после них — раздел B и сочетание')
        layout['leadCount'] = lead
    rows = [line for line in plan.splitlines() if line.startswith('Список')]
    if rows:
        match = re.fullmatch(r'Список · ([1-9][0-9]*)–([1-9][0-9]*)', rows[0])
        if not match or len(rows) != 1:
            raise ValueError('Проверьте границы списка в C')
        first, last = map(int, match.groups())
        # Единственный список находится внутри одной секции, вне лида и пары.
        valid = (lead < first < last <= max(allowed) and
                 not any(first < int(n) <= last for n in result)) if food else (first, last) == (2, 3)
        if not valid:
            raise ValueError('Список выходит за границы раздела')
        layout['listRange'] = [first, last]
    return layout


def cards(pkg, *, headings=False):
    # Прежние A/B/C храним в исходных пакетах. В выдаче у формы одна редакция.
    with (ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        active = {r['target_id']: r['package'] for r in csv.DictReader(stream, delimiter='\t')}
    source = (ROOT / pkg).read_text(encoding='utf-8')
    if pkg.startswith('SCI-01-'):
        body = source.split('## B. Текст для экрана · vit/D\n')[1].split('## C.')[0]
        yield 'vit/D', 'Витамин D', body.strip()
        return
    for section in re.split(r'^## ', source, flags=re.M):
        if section.startswith(('food/', 'topic/', 'vit/', 'nut/', 'family/')):
            header, text = section.split('\n', 1)
            key, title = header.split(' · ', 1)
            if key.startswith('food/') and active[key] != pkg:
                continue
            if key.startswith(('nut/', 'family/')) and '**B · Для читателя.**' not in text:
                continue
            body = text.split('**B · ')[1].split('**C · ')[0].split('** ', 1)[1].strip()
            if headings and key.startswith('food/'):
                paragraphs = body.split('\n\n')
                plan = text.split('**C · ')[1]
                if PLAIN_FOOD in plan.splitlines():
                    labels = food_layout(plan, len(paragraphs)).get('subheads', {})
                    for num, label in labels.items():
                        paragraphs[int(num)-1] = '**'+label+'**\n\n'+paragraphs[int(num)-1]
                    body = '\n\n'.join(paragraphs)
            if key.startswith('vit/'):
                title = 'Витамин ' + key[4:]
            yield key, title, body


def review_status(valid):
    """Все маршруты веществ входят в ведомость, но читать можно только проверенные."""
    expected = {key for key in valid if key.startswith(('vit/', 'nut/', 'family/'))}
    status = {}
    with (ROOT / 'completeness.tsv').open(encoding='utf-8', newline='') as stream:
        for row in csv.DictReader(stream, delimiter='\t'):
            key = row['target_id']
            if key in status or row['completeness'] not in {'pending', 'in_progress', 'reviewed'}:
                raise ValueError(f'Проверьте строку ведомости: {key}')
            status[key] = row['completeness']
            if status[key] == 'reviewed' and not (ROOT / row['package']).is_file():
                raise ValueError(f'Отсутствует научный пакет для {key}')
    if expected != status.keys():
        raise ValueError(f'Расхождение с coverage.tsv: {sorted(expected ^ status.keys())}')
    return {key for key, value in status.items() if value == 'reviewed'}


def build():
    valid = {s.split('\t')[0] for s in (ROOT / 'coverage.tsv').read_text(encoding='utf-8').splitlines()}
    reviewed = review_status(valid)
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
            batch = [e for e in cards(pkg, headings=True) if e[0].startswith(('food/', 'topic/')) or e[0] in reviewed]
            if batch:
                entries.extend(batch)
                label = ', '.join(e[1] for e in batch) if group in ('Минералы', 'Жирные кислоты') else group
                if group == 'Крупы и гарниры':
                    label = 'Пшено, макароны, манка, кускус и ржаной хлеб' if pkg.startswith('SCI-07p') else 'Гречка, овсянка, рис и другие крупы'
                if group == 'Овощи':
                    label = 'Картофель, капуста, чеснок и лук' if pkg.startswith('SCI-07o') else 'Томат, тыква, огурец и другие овощи'
                if group == 'Органы, системы и состояния':
                    label = ', '.join(e[1].split(' · ')[0] for e in batch)
                if group == 'Витамины':
                    label = ', '.join(e[0][4:] for e in batch)
                links.append(f'[{label}]({pkg})')
        sources.append(' · '.join(links))
        def sort_key(row):
            return re.sub(r'\d+', lambda m: m.group().zfill(3), row[1])
        # В пакете жирных кислот сначала знакомим с семейством, затем с формами.
        if group != 'Жирные кислоты':
            entries.sort(key=sort_key)
        for key, title, body in entries:
            if (key not in valid or key in seen or not body or
                    re.search(r'USDA|claim_id|vit-[A-Z]-|(?:nut|food|topic|vit|family)/|\*\*[ABC] ·',body)):
                raise ValueError(key)
            seen.add(key)
            out += ['<details>\n<summary><b>'+title+'</b></summary>', body, '</details>']
    packages = {name for group in GROUPS.values() for name in group}
    with (ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        articles = {r['target_id'] for r in csv.DictReader(stream, delimiter='\t')
                    if r['target_id'].startswith(('food/', 'topic/')) and r['package'] in packages}
    if seen != reviewed | articles or len(articles) < 104:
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
