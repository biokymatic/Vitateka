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

    def test_changed_section_reopens_only_this_route(self):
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

    def test_list_cannot_split_section(self):
        with self.assertRaises(ValueError):
            reading.subheadings('Список · 2–4\nЗаголовок 3 · Блок', {1, 3, 4})
        with self.assertRaises(ValueError):
            reading.subheadings('Список · 2–4', range(4, 8))

    def test_failed_screen_keeps_ledger_empty(self):
        with patch('sys.argv', ['editor.py', 'write', '--finish']), \
             patch('sys.stdin', io.StringIO(json.dumps([self.draft]))), \
             patch.object(editor, 'generate'), patch.object(editor, 'screen', side_effect=AssertionError):
            with self.assertRaises(AssertionError):
                editor.main()
        self.assertFalse(editor.LEDGER.exists())


if __name__ == '__main__':
    unittest.main()
