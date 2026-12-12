# Витатека · Android 0.6.1

В каталоге assets находится редактируемое приложение: интерфейс, иллюстрации, состав продуктов, материалы и ссылки. В native находится скомпилированная оболочка Android WebView из исходной версии 0.3.0. Для работы с каталогом и дневником интернет не требуется. Внешние ссылки открываются отдельно.

## Действующее ТЗ
[DESIGN.md](DESIGN.md) и [Mechanica](design/MECHANICA.md) — единственный активный эксперимент. [Прежние стили отложены](design/archive/postponed/2026-12-07/README.md), прежний пилот доступен в истории. [Главная Mechanica в работающем приложении](design/pilot/mechanica/README.md). Научная работа продолжается по RESEARCH.md и SCI-14.

## Разработка и проверка

Для просмотра интерфейса на компьютере из корня проекта запустите `python -m http.server --directory assets 8080` и откройте http://localhost:8080. Записи в таком предпросмотре хранятся в браузере компьютера.

Команда `node qa.cjs` выполняет проверки карточек, выбора продуктов, дневника и навигации. Мобильные сценарии для тестового профиля запускаются через `python tools/mobile_qa.py` с Playwright и установленным Chromium.

Для сверки подборки и автономных текстов запустите из корня проекта следующие команды.

```sh
python tools/reading.py --check
python tools/vitamin_pilot.py --check
python tools/mineral_pilot.py --check
python tools/carbohydrates.py --check
```

После правки исследовательского текста в слое B обновите соответствующие файлы той же командой без `--check`. Например, для углеводов нужны `reading.py` и `carbohydrates.py`. Порции приложение пересчитывает по выбранной форме из `assets/data.js`.

## Сборка

Нужны Python 3 и Android SDK Build Tools с командой apksigner. На Windows её можно вызвать как apksigner.bat.

```sh
python build_unsigned.py List-unsigned.apk --version 0.6.1 --version-code 7
apksigner sign --ks signing/list-gallery.p12 --ks-type PKCS12 --ks-key-alias list-gallery --out Vitateka-0.6.1.apk List-unsigned.apk
apksigner verify --verbose --print-certs Vitateka-0.6.1.apk
```

Хранилище ключа и его пароль находятся у владельца отдельно от этого архива. Для каждого следующего выпуска увеличивайте version-code и указывайте новое имя версии. Та же подпись и пакет kz.list.atlas.gallery позволят Android обновить «Лист · Атлас» 0.4.0 и «Витатеку» 0.5.0 и 0.6.0 с сохранением личных данных. Для передачи исходников другому разработчику достаточно папок assets и native и сценариев сборки и проверки. Файл signing/list-gallery.p12 нужен только владельцу выпусков.

Для обновления исходного приложения 0.3.0 нужен его первоначальный ключ. При наличии этого ключа используйте build_unsigned.py с параметром --original-package и подпишите сборку прежним ключом. Этот режим восстанавливает имя пакета kz.list.atlas. Дневник использует прежнее имя локального хранилища и схему записей.
