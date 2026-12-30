"""Проверки отказов SCI-14c. Все искажения выполняются во временной копии."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ClaimChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.copy = Path(tmp.name)
        for name in ('assets', 'research'):
            shutil.copytree(ROOT / name, cls.copy / name)
        (cls.copy / 'tools').mkdir()
        for name in ('SOURCES.json', 'qa.cjs', 'tools/claims.cjs'):
            shutil.copyfile(ROOT / name, cls.copy / name)

    def run_catalog(self, *args):
        return subprocess.run(['node', 'qa.cjs', *args], cwd=self.copy,
                              text=True, encoding='utf-8', capture_output=True, timeout=30)

    def reject(self, name, change, expected):
        path = self.copy / name
        before = path.read_text(encoding='utf-8')
        after = change(before)
        self.assertNotEqual(before, after)
        try:
            path.write_text(after, encoding='utf-8')
            result = self.run_catalog('--coverage')
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(expected, result.stderr)
        finally:
            path.write_text(before, encoding='utf-8')

    def corrupt(self, code, edit, expected):
        def change(text):
            db = json.loads(text)
            row, = (r for r in db['claims'] if r['claim_id'] == code)
            edit(row)
            return json.dumps(db, ensure_ascii=False)
        self.reject('research/claims.json', change, expected)

    def test_reports(self):
        result = self.run_catalog('--coverage')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('все ', result.stdout)
        for route, codes in [('family/omega9', ['SF-D1', 'MU-D1', 'O9F-01']),
                             ('food/172421', ['PR-D1', 'AA-LYS', 'TFAT-D1']),
                             ('topic/heart', ['O3F-C2', 'O9F-C3']),
                             ('topic/ldl', ['SF-C3', 'MU-C1']),
                             ('topic/renal', ['WAT-C7', 'PR-C3']),
                             ('topic/kidney', ['WAT-C7', 'PR-C3']),
                             ('topic/t2', ['CHO-C2', 'GLU-C1']),
                             ('topic/insulin', ['CHO-06']),
                             ('nut/1404', ['O3F-01', 'ALA-D1'])]:
            with self.subTest(route=route):
                result = self.run_catalog('--impact', route)
                self.assertEqual(result.returncode, 0, result.stderr)
                for code in codes:
                    self.assertIn(code+' ', result.stdout)

    def test_food_links(self):
        for key, targets in [('171284', {'169414', '171284', '170845'}), ('170845', {'170845', '171284'}),
                             ('169246', {'171956', '173726'}), ('172001', {'172001', '173726'}),
                             ('173424', {'171287', '173424'}), ('168626', {'168626', '169451'})]:
            result = self.run_catalog('--impact', 'food/'+key)
            self.assertEqual(result.returncode, 0, result.stderr)
            hits = [line.split()[1] for line in result.stdout.splitlines() if line.startswith('SCI-07 ')]
            self.assertEqual(len(hits), len(set(hits)))
            self.assertTrue({'food/'+target for target in targets} <= set(hits), hits)

    def test_food_checks(self):
        self.reject('research/SCI-07k-dairy.md',
                    lambda s: s.replace('[lactDiet] ', '', 1),
                    'food/171284 · адреса источников')
        self.reject('research/SCI-07k-dairy.md',
                    lambda s: s.replace('nut/1087, food/170845', 'nut/1087, food/170848', 1),
                    'food/171284 · переход food/170845')
        self.reject('research/SCI-07k-dairy.md',
                    lambda s: s.replace('| 1013 | Лактоза | г | 0 | 0 |',
                                        '| 1013 | Лактоза | г | пропуск | пропуск |', 1),
                    'food/170845 · поле 1013 · пропуск')
        self.reject('research/SCI-07j-fish.md',
                    lambda s: s.replace('324,7 |', '325 |', 1),
                    'food/175139 · поле 1087 · порция')

        pkg = 'research/SCI-07l-eggs-poultry-liver.md'
        self.reject(pkg, lambda s: s.replace('FDC 171287, сырое, без скорлупы.',
                                             'FDC 173424, сырое, без скорлупы.', 1),
                    'food/171287 · форма или порция')
        self.reject(pkg, lambda s: s.replace('| 1106 | Витамин A | мкг RAE | 9442 | 4721 |',
                                             '| 1106 | Витамин A | мкг | 9442 | 4721 |', 1),
                    'food/168626 · поле 1106 · единица')

    def test_topic_links(self):
        for key, dest in [('170420', 'vision'), ('172475', 'muscles'), ('175155', 'vision'),
                          ('175155', 'muscles'), ('172233', 'heart'), ('173430', 'ldl'),
                          ('168409', 'renal'), ('170440', 'kidney'), ('169975', 'kidney')]:
            result = self.run_catalog('--impact', 'food/'+key)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.count('SCI-09 topic/'+dest+' '), 1)
        self.reject('research/SCI-09a-vision-muscles.md',
                    lambda s: s.replace('- food/170420 ·', '- food/172429 ·', 1),
                    'topic/vision · порядок продуктов')
        self.reject('assets/topic-text.js',
                    lambda s: s.replace('age-related-eye-disease-studies-aredsareds2', 'wrong-path', 1),
                    'topic/vision · источник neiAredsFAQ')
        self.reject('assets/topic-text.js',
                    lambda s: s.replace('сразу вызовите скорую помощь', 'подождите', 1),
                    'topic/muscles · проверьте текст темы')
        self.reject('research/SCI-09a-vision-muscles.md',
                    lambda s: s.replace('74 РКИ', '740 РКИ', 1),
                    'PR-07 nut/1003 topic/muscles')

    def test_grains(self):
        pkg = 'research/SCI-07p-grains-bread.md'
        self.reject(pkg, lambda s: s.replace('72,83 | 29,132 |', '72,83 | 291,32 |', 1),
                    'food/168933 · поле 1005 · порция')
        self.reject(pkg, lambda s: s.replace('| 2000 | Сахара всего | г | пропуск | пропуск |',
                                             '| 2000 | Сахара всего | г | 0 | 0 |', 1),
                    'food/168933 · поле 2000 · на 100 г')
        # В статье о манке ссылка на молоко теперь в тексте. Ошибочную форму
        # и возврат к обязательной паре проверяем независимо друг от друга.
        self.reject(pkg, lambda s: s.replace('food/172217', 'food/171284', 1),
                    'food/168933 · переход food/172217')
        self.reject(pkg, lambda s: s.replace('food/172217', 'Пара food/172217', 1),
                    'food/168933')

    def test_diabetes_topics(self):
        for key, topic in [('168928', 't2'), ('168871', 'insulin')]:
            result = self.run_catalog('--impact', 'food/'+key)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.count('SCI-10 topic/'+topic+' '), 1)
        self.reject('assets/topic-text.js', lambda s: s.replace('Ничего не давайте через рот.', ''),
                    'topic/t2 · проверьте текст темы')
        pkg = 'research/SCI-10a-diabetes-insulin.md'
        self.reject(pkg, lambda s: s.replace('39,015 г крахмала', '390,15 г крахмала', 1),
                    'GLU-C1 nut/1011 topic/t2')
        self.reject(pkg, lambda s: s.replace('35,505 г', '355,05 г', 1),
                    'CHO-06 nut/1005 topic/insulin')

    def test_vegetables(self):
        pkg = 'research/SCI-07o-vegetables.md'
        empty = '| 1009 | Крахмал | г | пропуск | пропуск |'
        zero = '| 1009 | Крахмал | г | 0 | 0 |'
        self.reject(pkg, lambda s: s.replace(empty, zero, 1),
                    'food/170440 · поле 1009 · на 100 г')
        self.reject(pkg, lambda s: s.replace(zero, empty, 1),
                    'food/170000 · поле 1009 · пропуск')

    def test_kidney_topics(self):
        pkg = 'research/SCI-09c-kidneys-ckd.md'
        self.reject(pkg, lambda s: s.replace('В 75 г отварного картофеля', 'В 750 г отварного картофеля', 1),
                    'topic/kidney · проверьте текст темы')
        self.reject(pkg, lambda s: s.replace('95,23 + 92,18 × 0,5', '95,23 + 92,18 × 5', 1),
                    'WAT-C7 nut/1051 topic/renal')
        self.reject('assets/topic-text.js',
                    lambda s: s.replace('По дневнику нельзя определить уровень калия в крови.', '', 1),
                    'topic/kidney · проверьте текст темы')

    def test_leafy_greens(self):
        pkg = 'research/SCI-07n-leafy-greens.md'
        self.reject(pkg, lambda s: s.replace('| 1185 | Филлохинон | мкг | пропуск | пропуск |',
                                             '| 1185 | Филлохинон | мкг | 0 | 0 |', 1),
                    'food/172233 · поле 1185 · на 100 г')
        self.reject(pkg, lambda s: s.replace('| 1640 | 82 |', '| 1640 | 820 |', 1),
                    'food/170416 · поле 1185 · порция')

    def test_heart_and_ldl(self):
        self.reject('assets/topic-text.js',
                    lambda s: s.replace('В Казахстане звоните 103.', '', 1),
                    'topic/heart · проверьте текст темы')
        self.reject('research/SCI-09b-heart-ldl.md',
                    lambda s: s.replace('продолжайте принимать его по назначению', 'сделайте перерыв', 1),
                    'topic/ldl · проверьте текст темы')
        self.reject('research/SCI-09b-heart-ldl.md',
                    lambda s: s.replace('71,7 ккал и 5,0489 г', '71,7 ккал и 50,489 г', 1),
                    'MU-C1 nut/1292 topic/ldl')

    def test_legumes(self):
        pkg = 'research/SCI-07m-legumes.md'
        self.reject(pkg, lambda s: s.replace('| 1109 | Альфа-токоферол | мг | пропуск | пропуск |',
                                             '| 1109 | Альфа-токоферол | мг | 0 | 0 |', 1),
                    'food/172475 · поле 1109 · на 100 г')
        self.reject(pkg, lambda s: s.replace('| 1123 | Лютеин и зеаксантин вместе | мкг | 0 | 0 |',
                                             '| 1123 | Лютеин и зеаксантин вместе | мкг | пропуск | пропуск |', 1),
                    'food/172429 · поле 1123 · пропуск')
        self.reject(pkg, lambda s: s.replace('Кипятите при 100 °C не меньше 30 минут', 'Немного прогрейте', 1),
                    'food/175194 · проверьте текст продукта')

    def test_food_guides(self):
        pkg = 'research/SCI-07i-foods.md'
        self.reject(pkg, lambda s: s.replace('| 1114 | Витамин D | мкг | пропуск | пропуск |',
                                             '| 1114 | Витамин D | мкг | 0 | 0 |', 1),
                    'food/171998 · поле 1114 · на 100 г')
        self.reject(pkg, lambda s: s.replace('| 5,05 | 10,1 |', '| 5,05 | 10,2 |', 1),
                    'food/172217 · поле 1013 · порция')
        self.reject(pkg, lambda s: s.replace('Пара food/167746 ', 'Пара food/171705 ', 1),
                    'food/171998 · пара продуктов')
        self.reject('assets/food-text.js', lambda s: s.replace('715 мг ДГК', '715 г ДГК', 1),
                    'food/171998 · проверьте текст продукта')
        self.reject('research/coverage.tsv', lambda s: s.replace(
            'food/169414\tevidence_checked\twritten\tbrief_ready\tplanned\ttext_integrated',
            'food/169414\tevidence_checked\twritten\tbrief_ready\tplanned\tbaseline_only'),
            'Проверьте охват текстов продуктов')

    def test_mixed_units(self):
        self.corrupt('TFAT-D1', lambda r: r['portions'][0].pop('additional_units'), 'единица 1008')
        self.corrupt('AA-TRP', lambda r: r['portions'][0]['additional_units'].update({'1167':'г'}),
                     'единица 1167')

    def test_missing_is_not_zero(self):
        def replace_with_zero(row):
            portion = row['portions'][1]
            portion.pop('missing_reason')
            portion['amount'] = 0
        self.corrupt('ALA-D1', replace_with_zero, 'состав food/169414')
        self.corrupt('AA-VAL', lambda r: r['portions'][2].update(amount=None, missing_reason='пропуск'),
                     'состав food/171413')

    def test_form_and_scope(self):
        self.corrupt('PR-D1', lambda r: r['portions'][0].update(route='food/172421'), 'состав food/172421')
        self.corrupt('LE-C2', lambda r: r.update(portions=[{}]), 'клинический тезис нельзя')
        self.corrupt('O6F-01', lambda r: r.update(target_id='family/omega9'), 'маршрут раздела')
        self.corrupt('SF-D1', lambda r: r.update(quoted_in={'nut/0':'ошибка'}), 'зависимый текст')

    def test_changed_text_and_inventory(self):
        self.reject('assets/carbohydrate-text.js', lambda s: s.replace('Чем заправить тёплую фасоль',
                    'Изменённая статья'), 'SF-D1 nut/1258 family/omega9')
        self.reject('research/coverage.tsv', lambda s: s.replace('food/172420\t','food/999999\t'),
                    'Расхождение приложения и coverage.tsv')


if __name__ == '__main__':
    unittest.main()
