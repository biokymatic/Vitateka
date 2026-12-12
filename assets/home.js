'use strict';

function daySummary(){
 const today = localDay();
 const rows = state.journal.filter(row=>row.date===today);
 const date = new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
 const caption = '<span class="day-head"><strong>Дневной баланс</strong><span>'+date+' ›</span></span>';
 if(!rows.length) return btn('<span class="empty-instrument" aria-hidden="true"></span><span class="empty-copy">'+caption+'<span class="day-empty">Сегодня ещё нет записей <i aria-hidden="true">＋</i></span></span>',
   'today','','day-summary empty');

 function quantity(id){
  const r=balance(rows,id), goal=stdFor(id);
  const partial=r.known!==r.total;
  const progress=r.known && !partial && Number.isFinite(goal) && goal>0 ? r.sum/goal*100 : null;
  return {goal,partial,progress,fill:Math.min(100,Math.max(0,progress||0)).toFixed(1),
          text:r.known ? safe(balanceText(r.sum,id===1008?0:1,partial)) : 'нет данных',
          unit:r.known ? (id===1008?'ккал':'г') : ''};
 }
 const energy=quantity(1008);
 let partial=energy.partial;
 const progressText = energy.progress === null ? '' : safe(balancePercent(energy.progress));
 const ring = '<span class="energy-ring'+(energy.progress===null?' plain':'')+'" style="--filled:'+energy.fill+'%">'+
  '<strong>'+(progressText || energy.text)+'</strong><span>'+
  (progressText ? energy.text+' из '+num(energy.goal,0)+' ккал' : energy.unit)+'</span></span>';
 const list=[1003,1004,1005].map(id=>{
  const n=quantity(id);
  partial=partial||n.partial;
  return '<span class="macro"><span>'+translations[id]+'</span><b>'+n.text+' '+n.unit+
    (n.progress===null?'':' · '+safe(balancePercent(n.progress)))+'</b>'+
    (n.progress===null?'':'<i aria-hidden="true"><i style="width:'+n.fill+'%"></i></i>')+'</span>';
 }).join('');
 const note=partial?'Состав известен не для всех продуктов':!energy.goal?'Выбрать суточные нормы в дневнике':'';
 return btn(caption+'<span class="day-content">'+ring+'<span class="macro-list">'+list+'</span></span>'+
  (note?'<small>'+note+'</small>':''),'today','','day-summary');
}

function home(){
 const categories=[
  ['Витамины','shelves','0'],['Минералы','shelves','1'],
  ['Нутриенты','shelves','2'],['Продукты','catalog'],
  ['Еда для органов','section',sections()[0]],['Женское здоровье','section',sections()[2]],
  ['Диеты и состояния','diets'],['Дневник','diary']
 ];
 const tiles = categories.map(([name, page, id], i) => route(
   '<span class="garden-art" aria-hidden="true"></span><strong>'+name+'</strong>',
   page, id, 'garden-tile leaf-'+i)).join('');
 return '<h1 class="visually-hidden">Главная</h1>'+daySummary()+'<div class="garden">'+tiles+'</div>';
}

// The home cache is day-specific, even if the WebView was suspended overnight.
let midnightRefresh;
function watchDay(){
 clearTimeout(midnightRefresh);
 if(document.hidden || current.p!=='home') return;
 const now = new Date();
 const next = new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
 midnightRefresh=setTimeout(()=>{if(current.p==='home')redraw()},next-now+100);
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden && current.p==='home')redraw();else watchDay();
});
