'use strict';

const appearance = (() => {
  const motionKey = 'vitateka.mechanica.motion.v1';
  const labels = {minimal: 'Минимум', normal: 'Обычные'};
  let motion = 'normal';
  try {
    const saved = localStorage.getItem(motionKey);
    if (Object.prototype.hasOwnProperty.call(labels, saved)) {
      motion = saved;
    } else if ((JSON.parse(localStorage.getItem('vitateka.appearance.v1')) || {}).motion === false) {
      motion = 'minimal';
    }
  } catch (_) { /* The atlas can open with storage disabled. */ }
  const root = document.documentElement;
  root.dataset.geometry = 'mechanica';
  root.dataset.motion = motion;

  function syncBrand(home, expanded) {
    const brand = $('#head .brand');
    brand.setAttribute('aria-label', home ? 'Витатека. Настройки анимаций' : 'На главную');
    if (home) {
      brand.setAttribute('aria-controls', 'overlay');
      brand.setAttribute('aria-haspopup', 'dialog');
      brand.setAttribute('aria-expanded', String(!!expanded));
    } else {
      for (const attr of ['aria-controls','aria-haspopup','aria-expanded']) brand.removeAttribute(attr);
    }
  }

  function syncOptions() {
    for (const button of $('#overlay').querySelectorAll('[data-do="setMotion"]')) {
      button.setAttribute('aria-pressed', String(button.dataset.id === motion));
    }
  }

  function setMotion(id) {
    if (!Object.prototype.hasOwnProperty.call(labels, id)) return;
    motion = id;
    root.dataset.motion = motion;
    syncOptions();
    try {
      localStorage.setItem(motionKey, motion);
    } catch (_) {
      notify('Настройка действует до закрытия приложения.');
    }
  }

  function open() {
    const choices = Object.entries(labels).map(([value, label]) => btn(label, 'setMotion', value)).join('');
    sheet('Анимации', '<div role="group" aria-label="Движение в интерфейсе" class="motion-choices">' +
      choices + '</div><p>При включённом в системе уменьшении движения эффекты отключаются.</p>', {type:'appearance'});
    syncOptions();
    syncBrand(true, true);
  }

  return {syncBrand, open, setMotion};
})();
