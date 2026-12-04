'use strict';

function daySummary(){
 const today = localDay();
 const rows = state.journal.filter(row=>row.date===today);
 const date = new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
 const caption = '<span class="day-head"><strong>Мой рацион</strong><span>'+date+' ›</span></span>';
 if(!rows.length) return btn(caption+'<span class="day-empty">Сегодня ещё нет записей <i aria-hidden="true">＋</i></span>',
   'today','','day-summary empty');

 function quantity(id){
  const r=balance(rows,id), goal=stdFor(id);
  const partial=r.known!==r.total;
  const progress=r.known && !partial && Number.isFinite(goal) && goal>0 ? r.sum/goal*100 : null;
  return {goal,partial,progress,fill:Math.min(100,Math.max(0,progress||0)).toFixed(1),
          text:r.known ? (partial?'≥ ':'')+num(r.sum,id===1008?0:1) : 'нет данных',
          unit:r.known ? (id===1008?'ккал':'г') : ''};
 }
 const energy=quantity(1008);
 let partial=energy.partial;
 const ring = '<span class="energy-ring'+(energy.progress===null?' plain':'')+'" style="--filled:'+energy.fill+'%">'+
  '<strong>'+energy.text+'</strong><span>'+(energy.progress===null?energy.unit:'из '+num(energy.goal,0)+' ккал')+'</span></span>';
 const list=[1003,1004,1005].map(id=>{
  const n=quantity(id);
  partial=partial||n.partial;
  return '<span class="macro"><span>'+translations[id]+'</span><b>'+n.text+' '+n.unit+
    (n.progress===null?'':' · '+num(n.progress,0)+'%')+'</b>'+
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
 // Only the painted surface curves. The entire rectangle stays tappable.
 const surface=i=>'<svg aria-hidden="true" class="petal" viewBox="-1 -1 202 122" preserveAspectRatio="none">'+
  '<defs><radialGradient id="wash'+i+'" cx="66%" cy="39%" r="80%">'+
  '<stop offset="0" class="wash"/><stop offset=".83" class="base"/><stop offset="1" class="rim"/>'+
  '</radialGradient></defs><path fill="url(#wash'+i+')" d="M4 38Q9 -3 59 2 C119 14 155 -10 182 9 Q203 24 198 75 Q197 124 151 117 C83 106 22 139 6 103 Q-2 85 4 38 Z"/></svg>';
 const tiles=categories.map(([name,page,id],i)=>route(
   surface(i)+'<span class="garden-art" aria-hidden="true"></span><strong>'+name+'</strong>',
   page,id,'garden-tile leaf-'+i)).join('');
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
