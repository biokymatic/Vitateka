"""Очередь редактора. См. research/EDITORIAL.md. Работает из любого каталога."""
import argparse
from contextlib import contextmanager
import csv
import errno
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

import foods
import reading
import topics

ROOT = reading.ROOT.parent
LEDGER = reading.ROOT / 'editorial-review.json'
PRIORITY = ('food/171711', 'food/171705', 'food/171726', 'food/170187', 'food/172231',
            'food/171722', 'food/167746', 'topic/juice', 'food/169105', 'topic/sweetdrinks')


@contextmanager
def workspace_lock():
    """Блокировка живёт до закрытия дескриптора, в том числе при аварийном выходе."""
    directory = ROOT / 'tmp'
    directory.mkdir(exist_ok=True)
    # Не удалять файл при выходе. Все запуски должны открывать один и тот же файл.
    with (directory / 'editor.lock').open('a+b') as handle:
        try:
            if os.name == 'nt':
                import msvcrt
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            if error.errno not in (errno.EACCES, errno.EAGAIN, errno.EDEADLK):
                raise
            raise SystemExit('Очередь уже занята. После завершения другого запуска обновите next.') from error
        yield


def catalog():
    with (reading.ROOT / 'coverage.tsv').open(encoding='utf-8', newline='') as stream:
        rows = [row for row in csv.DictReader(stream, delimiter='\t')
                if row['target_id'].startswith(('food/', 'topic/'))]
    result = {r['target_id']: r for r in rows}
    if not result or len(result) != len(rows):
        raise ValueError('Пустая очередь или повтор ID в coverage.tsv')
    return result


def stage(row):
    if row['science'] != 'evidence_checked':
        return 'исследование'
    if row['integration'] != 'text_integrated':
        return 'интеграция'
    return 'редактура'


def section(route, row):
    path = reading.ROOT / row['package']
    match = re.search(r'^## ' + re.escape(route) + r' · [^\n]+.*?(?=^## |\Z)',
                      path.read_text(encoding='utf-8'), re.M | re.S)
    if not match:
        raise ValueError(f'{route} · нет раздела в {path.name}')
    return match[0].strip()


def signature(route, row, text=None):
    if text is None:
        text = section(route, row)
    kind, key = route.split('/')
    links = (foods if kind == 'food' else topics).LINKS[key]
    content = json.dumps([row['package'], text, links], ensure_ascii=False)
    return hashlib.sha256(content.encode()).hexdigest()


def queue(rows, done):
    unknown = done.keys() - rows.keys()
    if unknown:
        raise ValueError(f'Сверьте удалённые маршруты {sorted(unknown)}')
    def priority(route):
        group = ('редактура', 'интеграция', 'исследование').index(stage(rows[route]))
        rank = PRIORITY.index(route) if route in PRIORITY else len(PRIORITY)
        return group, route not in done, rank, route
    return sorted((route for route, row in rows.items() if route not in done
                   or stage(row) != 'редактура' or signature(route, row) != done[route]),
                  key=priority)


def brief(route, row):
    print(f"\n{route} · {stage(row)} · research/{row['package']}")
    if stage(row) == 'исследование':
        print('Сначала оформить A и проверить основания. Не выдавать старый текст за проверенный.')
        return
    print(section(route, row))
    if stage(row) == 'интеграция':
        print('Подготовить таблицу, источники и переходы по образцу подключённой формы, затем интегрировать.')
    else:
        kind, key = route.split('/')
        print('Ссылки', (foods if kind == 'food' else topics).LINKS[key])
        print('Версия для записи', signature(route, row))


def label_positions(food, size):
    return {1, *range(3, size)} if food else range(4, size+1)


def draft_for(route, row):
    """Снимок текущей редакции для write. Не назначаем тезисы по сходству слов."""
    if stage(row) != 'редактура':
        raise ValueError(f'{route} · сначала проверить A и подключить текст')
    current = section(route, row)
    copy, plan = current.split('**B · ')[1].split('**C · ')
    title, body = copy.strip().split('.** ', 1)
    paragraphs = body.split('\n\n')
    lines = [line.removeprefix('Основания · ') for line in plan.splitlines()
             if line.startswith('Основания · ')]
    claims = [part.strip() for part in lines[0].split('|')] if lines else [''] * len(paragraphs)
    if len(lines) > 1 or len(claims) != len(paragraphs):
        raise ValueError(f'{route} · проверьте привязки абзацев в C')
    layout = reading.subheadings(plan, label_positions(route.startswith('food/'), len(paragraphs)))
    labels = layout.get('subheads', {})
    return dict(id=route, version=signature(route, row, current), title=title,
                **({'plain': True} if layout.get('plain') else {}),
                **({'leadCount': layout['leadCount']} if 'leadCount' in layout else {}),
                list='–'.join(map(str, layout.get('listRange', []))),
                paragraphs=[[claim, labels.get(str(i), ''), text]
                            for i, (claim, text) in enumerate(zip(claims, paragraphs), 1)])


def compose(current, draft):
    """Разворачивает короткую запись редактора в B и C. Исходные A и связи сохраняются."""
    header, rest = current.split('\n', 1)
    basis, old_copy = rest.split('**B · ')
    _, old_plan = old_copy.split('**C · ')
    paragraphs, claims, labels = [], [], []
    for number, (ids, label, text) in enumerate(draft['paragraphs'], 1):
        if not ids.strip() or not text.strip() or any('\n' in value or '**' in value or '|' in value
                                             for value in (ids, label, text)):
            raise ValueError(f'Проверьте абзац {number}')
        claims.append(ids)
        paragraphs.append(text.strip())
        if label:
            labels.append(f'Заголовок {number} · {label}')
    title = draft['title'].strip()
    food = header.startswith('## food/')
    plain = draft.get('plain', False)
    if type(plain) is not bool or (plain and (not food or 'leadCount' in draft or
            draft.get('list') or labels or 'вкус' in claims)):
        raise ValueError('Для простой карточки нужны только абзацы о составе и пользе')
    if len(paragraphs) < (1 if plain else 3 if food else 6):
        raise ValueError('Не хватает абзацев для разделов карточки')
    if not title or '\n' in title or '**' in title or ' · ' in title:
        raise ValueError('Проверьте заголовок')
    body = '\n\n'.join(paragraphs)
    notes = ['Основания · ' + ' | '.join(claims)]
    if plain:
        notes.append(reading.PLAIN_FOOD)
    if 'leadCount' in draft:
        if type(draft['leadCount']) is not int or not food or draft['leadCount'] < 1:
            raise ValueError('Нужно целое число абзацев до кнопок в карточке продукта')
        if draft['leadCount'] > 1:
            notes.append(f"До кнопок · {draft['leadCount']}")
    if draft.get('list'):
        notes.append('Список · ' + draft['list'])
    notes.extend(labels)
    reading.subheadings('\n'.join(notes), label_positions(food, len(paragraphs)))
    # При неизменной разметке сохраняем и исходный порядок архивных ссылок.
    tags = ('Подача · ', 'Основания · ', 'До кнопок · ', 'Список · ', 'Заголовок ')
    lines = old_plan.splitlines()
    plan = old_plan
    if notes != [line for line in lines if line.startswith(tags)]:
        keep = [line for line in lines if not line.startswith(tags)]
        pos = next((n for n, line in enumerate(keep) if line.startswith('- food/')), len(keep))
        plan = '\n'.join(keep[:pos]).strip() + '\n\n' + '\n'.join(notes) + '\n\n' + '\n'.join(keep[pos:])
    if plain:
        # Удаляем только стандартную отметку. Свободный текст плана сверяет редактор.
        plan = re.sub(r'Пара food/\d+ \([^()\n]+\)\. *', '', plan)
        reading.subheadings(plan, label_positions(food, len(paragraphs)))
    return (header.rsplit(' · ', 1)[0] + ' · ' + title + '\n' + basis +
            f'**B · {title}.** {body}\n\n**C · ' + plan.strip())


def write(drafts, rows):
    files, seen = {}, set()
    for draft in drafts:
        route = draft['id']
        row = rows[route]
        if route in seen or stage(row) != 'редактура':
            raise ValueError(f'{route} · повтор, устаревший черновик или нет интеграции')
        seen.add(route)
        path = reading.ROOT / row['package']
        original = section(route, row)
        if draft['version'] != signature(route, row, original):
            raise ValueError(f'{route} · устаревший черновик')
        revised = compose(original, draft)
        text = files.get(path, path.read_text(encoding='utf-8'))
        if text.count(original) != 1:
            raise ValueError(f'{route} · раздел изменился')
        files[path] = text.replace(original, revised, 1)
    for path, text in files.items():
        path.write_text(text, encoding='utf-8')


def generate(check):
    for target, build in [('research/READING.md', reading.build), ('assets/food-text.js', foods.build),
                          ('assets/topic-text.js', topics.build)]:
        path = ROOT / target
        content = build()
        if content != path.read_text(encoding='utf-8'):
            if check:
                raise ValueError(f'{target} · устаревший файл')
            path.write_text(content, encoding='utf-8')
    subprocess.run(['node', 'qa.cjs', '--coverage'], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    for mode in ('--editorial', '--fruit', '--garden'):
        subprocess.run(['node', 'qa.cjs', mode], check=True, cwd=ROOT)


def screen(ids, folder):
    import mobile_qa as qa
    try:
        with qa.sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'))
            for kind, test in [('food', qa.check_food_guides), ('topic', qa.check_topic_guides)]:
                keys = [k.split('/')[1] for k in ids if k.startswith(kind + '/')]
                if not keys:
                    continue
                test(browser, keys)
                if folder:
                    names = {k: screenshot_name(k, qa) for k in keys}
                    qa.capture_guides(browser, folder, names, topics=kind == 'topic')
            browser.close()
        if qa.errors:
            raise ValueError(qa.errors)
    finally:
        qa.server.shutdown()
        qa.server.server_close()


def screenshot_name(key, qa):
    return {**qa.EDITORIAL_FOODS, **qa.FRUIT_FOODS, **qa.FRUIT_TOPICS}.get(key, key)


def apk_test():
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'check.apk'
        subprocess.run([sys.executable, 'build_unsigned.py', str(path)], cwd=ROOT, check=True)
        with zipfile.ZipFile(path) as apk:
            if apk.testzip() or not {'AndroidManifest.xml', 'resources.arsc', 'classes.dex'} <= set(apk.namelist()):
                raise ValueError('Проверьте оболочку Android')
            for f in (ROOT / 'assets').iterdir():
                if f.is_file() and apk.read('assets/' + f.name) != f.read_bytes():
                    raise ValueError(f'Содержимое APK отличается · {f.name}')
        print('Пробный APK · оболочка, целостность архива и все файлы assets проверены.')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest='command', required=True)
    commands.add_parser('status')
    commands.add_parser('next').add_argument('--limit', type=int, default=1)
    export = commands.add_parser('draft', help='подготовить JSON для вычитки и write')
    select = export.add_mutually_exclusive_group()
    select.add_argument('--limit', type=int)
    select.add_argument('--ids', nargs='+')
    writer = commands.add_parser('write', help='черновики JSON через stdin')
    writer.add_argument('--finish', action='store_true')
    writer.add_argument('--screenshots', type=Path)
    writer.add_argument('--apk', action='store_true')
    for mode in ('finish', 'check'):
        parser = commands.add_parser(mode)
        parser.add_argument('ids', nargs='+' if mode == 'finish' else '*')
        parser.add_argument('--screenshots', type=Path)
        parser.add_argument('--apk', action='store_true')
    args = cli.parse_args()
    if args.command in ('status', 'next', 'draft'):
        return run(args, cli)
    with workspace_lock():
        return run(args, cli)


def run(args, cli):
    rows = catalog()
    done = json.loads(LEDGER.read_text(encoding='utf-8')) if LEDGER.exists() else {}
    todo = queue(rows, done)
    if args.command == 'draft':
        if args.limit is not None and args.limit < 1:
            cli.error('--limit должен быть положительным')
        ids = args.ids or [k for k in todo if stage(rows[k]) == 'редактура'][:args.limit or 1]
        if not ids:
            cli.error('Нет готовых к редактуре материалов. Проверьте next')
        if len(ids) != len(set(ids)) or any(k not in rows for k in ids):
            cli.error('Проверьте маршруты и повторы в --ids')
        print(json.dumps([draft_for(k, rows[k]) for k in ids], ensure_ascii=False, indent=2))
        return
    if args.command == 'write':
        drafts = json.load(sys.stdin)
        if not isinstance(drafts, list) or not drafts:
            raise ValueError('Ожидается непустой список черновиков')
        if not args.finish and (args.screenshots or args.apk):
            cli.error('--screenshots и --apk при записи требуют --finish')
        write(drafts, rows)
        if not args.finish:
            return
        args.ids = [draft['id'] for draft in drafts]
        args.command = 'finish'
    if args.command in ('status', 'next'):
        print(f'Проверено в новой редакции {len(rows)-len(todo)} из {len(rows)} продуктов и тем.')
        for category in ('редактура', 'интеграция', 'исследование'):
            keys = [k for k in todo if stage(rows[k]) == category]
            print(category, len(keys), ' '.join(keys[:5]))
        if args.command == 'next':
            for key in todo[:args.limit]:
                brief(key, rows[key])
        return
    if not __debug__:
        raise ValueError('Проверка требует Python без -O')
    ids = args.ids or list(done)
    for key in ids:
        if key not in rows or stage(rows[key]) != 'редактура':
            raise ValueError(f'{key} · сначала проверить A и подключить текст')
        text = section(key, rows[key])
        if '\nОснования · ' not in text:
            raise ValueError(f'{key} · нет привязки абзацев')
        if (args.command == 'finish' and key.startswith('food/') and
                reading.PLAIN_FOOD not in text.split('**C · ')[1].splitlines()):
            raise ValueError(f'{key} · сначала подготовьте карточку о составе и пользе')
    if args.command == 'check' and set(ids).intersection(done, todo):
        raise ValueError('Изменённые карточки требуют перечитывания и finish')
    if args.screenshots:
        args.screenshots = args.screenshots.resolve()
    os.chdir(ROOT)  # Локальный HTTP-сервер mobile_qa использует каталог assets.
    versions = {key: signature(key, rows[key]) for key in ids}
    generate(args.command == 'check')
    if ids:
        screen(ids, args.screenshots)
    if args.apk:
        apk_test()
    if args.command == 'finish':
        if LEDGER.exists() and json.loads(LEDGER.read_text(encoding='utf-8')) != done:
            raise ValueError('Журнал изменился во время проверки, повторите finish')
        if rows != catalog() or any(signature(k, rows[k]) != v for k, v in versions.items()):
            raise ValueError('Материалы изменились во время проверки')
        done.update(versions)
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=LEDGER.parent, delete=False) as tmp:
            json.dump(done, tmp, indent=2, sort_keys=True)
            tmp.write('\n')
        Path(tmp.name).replace(LEDGER)
        print('Следующий материал', next(iter(queue(rows, done)), 'очередь закрыта'))


if __name__ == '__main__':
    main()
