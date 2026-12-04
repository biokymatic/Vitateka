'use strict';
// Loaded before the first paint. No access to the journal's storage key.
const appearance = (() => {
 const key = 'vitateka.appearance.v1';
 const palettes = {apricot:'Абрикос', vanilla:'Ваниль', sage:'Шалфей'};
 const modes = {organic:'Flora', classic:'Forma'};
 const defaults = {palette:'apricot', geometry:'organic', motion:true};
 const root = document.documentElement;
 const valid = (names, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(names,id);
 let prefs = {...defaults}, effect = null;
 try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && typeof saved === 'object') {
   if (valid(palettes, saved.palette)) prefs.palette = saved.palette;
   if (saved.geometry != null) prefs.geometry = valid(modes,saved.geometry) ? saved.geometry : 'classic';
   if (typeof saved.motion === 'boolean') prefs.motion = saved.motion;
  }
 } catch (_) { /* Defaults work without storage. */ }
 function apply(){
  root.dataset.theme = prefs.palette;
  root.dataset.geometry = prefs.geometry;
 }
 apply();

 function cancel(){
  if (effect) effect.cancel();
  effect = null;
 }
 function animate(){
  if (!prefs.motion || document.hidden || !window.matchMedia ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2)) return;
  const wave = $('#theme-wave');
  if (!wave || !wave.animate) return;
  const origin = $('#head .brand img').getBoundingClientRect();
  wave.style.left = origin.left + origin.width/2 + 'px';
  wave.style.top = Math.max(origin.top+origin.height/2, 0) + 'px';
  const a = wave.animate([{opacity:0,transform:'scale(.1)'},{opacity:.36,offset:.16},
                         {opacity:0,transform:'scale(2.8)'}],{duration:490,easing:'ease-out'});
  effect = a;
  a.onfinish = () => { if(effect === a) effect = null; };
 }
 document.addEventListener('visibilitychange',cancel);

 function syncBrand(home, expanded){
  const brand = $('#head .brand');
  brand.setAttribute('aria-label', home?'Оформление Витатеки':'На главную');
  if (home) {
   brand.setAttribute('aria-controls','overlay');
   brand.setAttribute('aria-expanded',String(!!expanded));
   brand.setAttribute('aria-haspopup','dialog');
  } else {
   for(const name of ['aria-controls','aria-expanded','aria-haspopup']) brand.removeAttribute(name);
  }
 }
 function syncMenu(){
  for(const button of $('#overlay').querySelectorAll('[data-choice]')){
   button.setAttribute('aria-pressed',String(prefs[button.dataset.choice] === button.dataset.id));
  }
  $('#theme-motion').checked = prefs.motion;
 }
 function choose(field,id){
  const next = {...prefs};
  if (field==='reset') Object.assign(next,defaults);
  else if (field==='motion') next.motion=!!id;
  else if (field==='palette' && valid(palettes,id)) next.palette=id;
  else if (field==='geometry' && valid(modes,id)) next.geometry=id;
  else return;
  if (JSON.stringify(next)===JSON.stringify(prefs) && field!=='reset') return;
  const changed = next.palette!==prefs.palette || next.geometry!==prefs.geometry;
  prefs = next;
  cancel();
  apply();
  syncMenu();
  try { localStorage.setItem(key,JSON.stringify(prefs)); }
  catch (_) { notify('Оформление изменилось, но сохранить его на устройстве не удалось.'); }
  if(changed) try { animate(); } catch (_) { cancel(); }
 }
 function open(){
  function options(field,names){
   return Object.keys(names).map(id => {
    const hint = field === 'palette' ? '' :
     '<small>'+(id==='organic'?'Живые формы':'Чёткие линии')+'</small>';
    return '<button type="button" data-choice="'+field+'" data-do="'+field+'" data-id="'+id+'">'+
      '<span class="sample '+id+'" aria-hidden="true"></span><strong>'+names[id]+'</strong>'+hint+'</button>';
   }).join('');
  }
  sheet('Оформление','<div class="appearance-picker">'+
   '<h3>Стиль</h3><div class="choices" role="group" aria-label="Стиль">'+options('geometry',modes)+'</div>'+
   '<h3>Палитра</h3><div class="choices swatches" role="group" aria-label="Палитра">'+options('palette',palettes)+'</div>'+
   '<label class="check"><input type="checkbox" id="theme-motion"> Магические переходы</label>'+
   btn('Сбросить оформление','themeReset','','quiet reset-theme')+'</div>',{type:'appearance'});
  syncMenu();
  syncBrand(true,true);
  $('#theme-motion').onchange = e=>choose('motion',e.target.checked);
 }
 return {syncBrand,open,choose,cancel};
})();
