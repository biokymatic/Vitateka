"""Негативные проверки очереди. Исходники и ведомость проекта не меняются."""
import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import editor
import reading
from carbohydrates import bind_links


class EditorTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        root = Path(tmp.name)
        rows = editor.catalog()
        self.key = 'food/171722'
        self.row = rows[self.key]
        self.file = root / self.row['package']
        self.file.write_bytes((reading.ROOT / self.file.name).read_bytes())
        for obj, name, value in [(reading, 'ROOT', root), (editor, 'LEDGER', root / 'ledger.json'),
                                 (editor, 'ROOT', root),
                                 (editor, 'catalog', lambda: {self.key: self.row})]:
            swap = patch.object(obj, name, value)
            swap.start()
            self.addCleanup(swap.stop)
        self.before = self.file.read_bytes()
        self.version = editor.signature(self.key, self.row)
        self.draft = dict(id=self.key, version=self.version, title='Каталог', list='2–3',
                          paragraphs=[['CR-3', '', 'Вступление.'], ['CR-5', '', 'Первое.'],
                                      ['CR-4', '', 'Второе.'], ['вкус', '', 'Сочетание.']])

    def test_export_preserves_text_layout_and_sources(self):
        for args in (['--ids', self.key], ['--limit', '3']):
            with patch('sys.argv', ['editor.py', 'draft', *args]), patch('sys.stdout', io.StringIO()) as out:
                editor.main()
            drafts = json.loads(out.getvalue())
            self.assertEqual([d['id'] for d in drafts], [self.key])
            self.assertEqual(drafts[0]['version'], self.version)
            editor.write(drafts, editor.catalog())
            self.assertEqual(self.file.read_bytes(), self.before)
            self.assertFalse(editor.LEDGER.exists())

    def test_export_does_not_invent_claims(self):
        text = self.before.decode()
        self.file.write_text('\n'.join(line for line in text.split('\n') if not line.startswith('Основания · ')))
        original = self.file.read_bytes()
        export = editor.draft_for(self.key, self.row)
        self.assertTrue(all(ids == '' for ids, _, _ in export['paragraphs']))
        for ids in ('', '   '):
            export['paragraphs'][0][0] = ids
            with self.assertRaises(ValueError):
                editor.write([export], editor.catalog())
        self.assertEqual(self.file.read_bytes(), original)

    def test_export_rejects_mismatched_paragraphs(self):
        block = editor.section(self.key, self.row)
        broken = block.replace('Основания · ', 'Основания · CR-3 | ', 1)
        self.file.write_text(self.before.decode().replace(block, broken, 1))
        with self.assertRaisesRegex(ValueError, 'привязки абзацев'):
            editor.draft_for(self.key, self.row)

    def test_export_checks_stage_and_version(self):
        with self.assertRaises(ValueError):
            editor.draft_for(self.key, dict(self.row, integration='baseline_only'))
        exported = editor.draft_for(self.key, self.row)
        editor.write([self.draft], editor.catalog())
        revised = self.file.read_bytes()
        with self.assertRaisesRegex(ValueError, 'устаревший'):
            editor.write([exported], editor.catalog())
        self.assertEqual(self.file.read_bytes(), revised)

    def test_links_include_word_endings(self):
        guide = {'paragraphs': ['Каша густеет благодаря крахмалу.']}
        for word in ('крахмал', 'хмалу'):
            with self.assertRaisesRegex(ValueError, 'обрывает слово'):
                bind_links(self.key, [guide], {'nut/1009'}, [(word, 'nut/1009')])
        bind_links(self.key, [guide], {'nut/1009'}, [('крахмалу', 'nut/1009')])
        self.assertEqual(guide['links'], [[['крахмалу', 'nut', '1009']]])

    def make_legacy(self):
        # Тестируем прежнюю подачу независимо от текущей редакции клюквы.
        editor.write([self.draft], editor.catalog())
        section = editor.section(self.key, self.row)
        old = section.rstrip() + '\nПара food/171688 (яблоко).'
        self.file.write_text(self.file.read_text().replace(section, old, 1))
        self.version = self.draft['version'] = editor.signature(self.key, self.row)

    def test_changed_section_reopens_only_this_route(self):
        self.make_legacy()
        self.draft['title'] = 'Новая версия'
        done = {self.key: self.version}
        self.assertFalse(editor.queue(editor.catalog(), done))
        editor.write([self.draft], editor.catalog())
        section = editor.section(self.key, self.row)
        self.assertIn('Основания · CR-3 | CR-5 | CR-4 | вкус', section)
        self.assertIn('Пара food/171688', section)
        self.assertIn('[crPrevent]', section)
        self.assertEqual(editor.queue(editor.catalog(), done), [self.key])

    def test_invalid_batch_does_not_write(self):
        for bad in (dict(self.draft, version='old'), dict(self.draft, list='1–3'),
                    dict(self.draft, list='2–4')):
            with self.assertRaises(ValueError):
                editor.write([bad], editor.catalog())
        with self.assertRaises(ValueError):
            editor.write([self.draft, self.draft], editor.catalog())
        self.assertEqual(self.file.read_bytes(), self.before)

    def test_busy_writer_does_not_change_files(self):
        with editor.workspace_lock(), patch('sys.argv', ['editor.py', 'write']), \
             patch('sys.stdin', io.StringIO(json.dumps([self.draft]))):
            with self.assertRaisesRegex(SystemExit, 'Очередь уже занята'):
                editor.main()
        self.assertEqual(self.file.read_bytes(), self.before)
        with editor.workspace_lock():
            self.assertFalse(editor.LEDGER.exists())

    def test_pending_science_is_not_eligible(self):
        self.row = dict(self.row, science='pending')
        with self.assertRaises(ValueError):
            editor.write([self.draft], editor.catalog())
        self.assertEqual(self.file.read_bytes(), self.before)

    def test_extended_intro_round_trip(self):
        draft = dict(self.draft, leadCount=2, list='')
        editor.write([draft], editor.catalog())
        exported = editor.draft_for(self.key, self.row)
        self.assertEqual(exported['leadCount'], 2)
        self.assertEqual(exported['paragraphs'], draft['paragraphs'])
        saved = self.file.read_bytes()
        editor.write([exported], editor.catalog())
        self.assertEqual(saved, self.file.read_bytes())
        editor.write([dict(exported, leadCount=1)], editor.catalog())
        self.assertNotIn('До кнопок · ', editor.section(self.key, self.row))

    def test_extended_intro_boundaries(self):
        for count in (0, -1, 3, 4, True, 2.5, '2'):
            with self.subTest(count=count), self.assertRaises(ValueError):
                editor.write([dict(self.draft, leadCount=count, list='')], editor.catalog())
        for note in ['Список · 2–3', 'Заголовок 3 · Повтор', 'До кнопок · 2']:
            with self.subTest(note=note), self.assertRaises(ValueError):
                reading.subheadings('До кнопок · 2\n' + note, {1, 3, 4})
        with self.assertRaises(ValueError):
            reading.subheadings('До кнопок · 2', range(4, 7))
        self.assertEqual(self.file.read_bytes(), self.before)

    def test_list_cannot_split_section(self):
        with self.assertRaises(ValueError):
            reading.subheadings('Список · 2–4\nЗаголовок 3 · Блок', {1, 3, 4})
        with self.assertRaises(ValueError):
            reading.subheadings('Список · 2–4', range(4, 8))

    def test_plain_excludes_old_layout(self):
        for conflict in ('Список · 2–3', 'До кнопок · 2', 'Заголовок 1 · Начало',
                         'Переходы. Пара food/123456 (другая форма).', reading.PLAIN_FOOD):
            with self.subTest(conflict=conflict), self.assertRaises(ValueError):
                reading.subheadings(reading.PLAIN_FOOD+'\n'+conflict, {1, 3})

    def test_legacy_cannot_finish_new_pass(self):
        self.make_legacy()
        with patch('sys.argv', ['editor.py', 'finish', self.key]), self.assertRaisesRegex(
                ValueError, 'составе и пользе'):
            editor.main()
        self.assertFalse(editor.LEDGER.exists())

    def test_article_headings_round_trip(self):
        paragraphs = [['CR-3', '', 'Вступление.'], ['CR-5', 'Свежие ягоды', 'Первое.'],
                      ['CR-4', 'Состав', 'Второе.']]
        editor.write([dict(self.draft, plain=True, list='', paragraphs=paragraphs)], editor.catalog())
        exported = editor.draft_for(self.key, self.row)
        self.assertEqual(exported['paragraphs'], paragraphs)
        before = self.file.read_bytes()
        editor.write([exported], editor.catalog())
        self.assertEqual(before, self.file.read_bytes())
        for label in ('Заголовок 1 · Первый', 'Заголовок 4 · За пределами',
                      'Заголовок 2 · Первый\nЗаголовок 2 · Повтор'):
            with self.assertRaises(ValueError):
                reading.food_layout(reading.PLAIN_FOOD+'\n'+label, 3)

    def test_plain_round_trip(self):
        self.make_legacy()
        draft = dict(self.draft, plain=True, list='', paragraphs=self.draft['paragraphs'][:2])
        editor.write([draft], editor.catalog())
        exported = editor.draft_for(self.key, self.row)
        self.assertTrue(exported['plain'])
        self.assertEqual(exported['paragraphs'], draft['paragraphs'])
        self.assertNotIn('Пара food/', editor.section(self.key, self.row))
        for invalid in (dict(exported, leadCount=1), dict(exported, list='2–3'),
                        dict(exported, paragraphs=self.draft['paragraphs'])):
            with self.assertRaises(ValueError):
                editor.write([invalid], editor.catalog())
        with self.assertRaises(ValueError):
            reading.subheadings('Подача · состав и польза', range(4, 8))

    def test_failed_screen_keeps_ledger_empty(self):
        self.draft.update(plain=True, list='', paragraphs=self.draft['paragraphs'][:2])
        with patch('sys.argv', ['editor.py', 'write', '--finish']), \
             patch('sys.stdin', io.StringIO(json.dumps([self.draft]))), \
             patch.object(editor, 'generate'), patch.object(editor, 'screen', side_effect=AssertionError):
            with self.assertRaises(AssertionError):
                editor.main()
        self.assertFalse(editor.LEDGER.exists())


if __name__ == '__main__':
    unittest.main()
