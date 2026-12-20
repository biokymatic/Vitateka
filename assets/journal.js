'use strict';
const feelings=['Комфортно','Боль','Вздутие','Утомляемость','Чувствительность груди'];
const flowLevels=['','Нет выделений','Мажущие','Скудные','Умеренные','Обильные'];
let cycleDateFormat;
function dateLabel(key){
 if(!cycleDateFormat)cycleDateFormat=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric'});
 const date=new Date(key+'T12:00:00');
 return Number.isNaN(date.getTime())?'Дата не указана':cycleDateFormat.format(date);
}
function cycleDayField(){
 return '<label>Дата записи<input class="input date" id="day" type="date" max="'+localDay()+'" value="'+safe(day)+'"></label>';
}
function cycleLabel(date,starts){
 const start=starts.find(k=>k<=date);
 if(!start)return '';
 const offset=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000);
 return offset===0?'Наблюдение · начало цикла':'Дней с отмеченного начала · '+offset;
}
function cycleMeals(date){
 const meals=mealsOn(date);
 return meals.length?meals.map(e=>foodrow(e.vid,mealCaption(e))).join(''):explain('За этот день продукты ещё не внесены.');
}
function cycleWeek(){
 const end=new Date(day+'T12:00:00');
 const names=['вс','пн','вт','ср','чт','пт','сб'];
 return '<div class="cycle-week">'+Array.from({length:7},(_,i)=>{
  const d=new Date(end);d.setDate(end.getDate()+i-6);
  const key=localDay(d);return '<button data-do="weekdate" data-id="'+key+'" aria-label="'+dateLabel(key)+'" aria-pressed="'+(key===day)+'"><small>'+names[d.getDay()]+'</small><strong>'+d.getDate()+'</strong><i>'+((state.cycle||{})[key]?'•':'')+'</i></button>';
 }).join('')+'</div>';
}
function foodObservation(records){
 const foodsByDay=new Map(records.map(([date])=>[date,new Set()]));
 for(const e of state.journal){
  const set=foodsByDay.get(e.date),v=storedVariant(e.vid);
  if(set && v)set.add(v.food_id);
 }
 const counts=new Map();
 for(const set of foodsByDay.values())for(const id of set)counts.set(id,(counts.get(id)||0)+1);
 const repeated=byName.filter(f=>counts.get(f.id)>=2);
 if(!repeated.length)return '';
 const food=repeated.find(f=>f.id===observationFood)||repeated[0];
 const dates=records.filter(([date])=>foodsByDay.get(date).has(food.id));
 const marked=dates.filter(([,n])=>n.feelings.length);
 const frequency=feelings.map(f=>[f,marked.filter(([,n])=>n.feelings.includes(f)).length]).filter(([,count])=>count>0);
 return paper('Еда и самочувствие','<label>Продукт в повторных записях<select id="observationFood">'+options(repeated.map(f=>[f.id,f.name]),food.id)+'</select></label><p>Дней с этим продуктом и записью цикла — '+dates.length+'. Из них с отметкой самочувствия — '+marked.length+'.</p>'+
  (frequency.length?'<ul>'+frequency.map(([f,n])=>'<li>'+safe(f)+' · '+n+' из '+marked.length+' дн.</li>').join('')+'</ul>':'')+
  '<small>Сопоставление по дате. В тот же день могли быть другие блюда, нагрузки и события.</small>');
}
let observationFood=null;
function cyclePage(){
 const notes=state.cycle||{},n=notes[day]||{};
 return front('Личный дневник','Ритм цикла','moon-phases')+cycleWeek()+cycleDayField()+
 paper('Как прошёл день?',((n.feelings||[]).length?'<p>'+safe(n.feelings.join(' · '))+'</p>':(!notes[day]?explain('Можно отметить ощущения, выделения или начало цикла.'):''))+
 (n.start?'<p class="flag">Отмечено начало цикла</p>':'')+(n.flow?'<p>Выделения · '+safe(n.flow)+'</p>':'')+
 (n.text?'<p class="note-text">'+safe(n.text)+'</p>':'')+'<div class="actions">'+btn(n.feelings?'Изменить запись':'Добавить запись','cycleedit','','primary')+(notes[day]?btn('Удалить','cycledelete'):'')+'</div>')+
 '<h2>Еда в этот день</h2>'+cycleMeals(day)+btn('＋ Добавить продукт','picker','meal','quiet')+
 listrow('Мои наблюдения','Самочувствие и еда по датам','observations')+listrow('О питании в дни цикла','','topic','menses');
}
function observationDay(date,entry,starts,open){
 const title=dateLabel(date);
 function content(){
  const text=entry.text?'<p class="note-text">'+safe(entry.text)+'</p>':'';
  const flow=entry.flow?'<p>'+safe(entry.flow)+'</p>':'';
  return '<small>'+safe(cycleLabel(date,starts))+'</small><p>'+safe(entry.feelings.join(' · '))+'</p>'+
   flow+text+'<h3>Еда в этот день</h3>'+cycleMeals(date)+btn('Открыть этот день','cycleday',date,'quiet');
 }
 return open?more(title,content(),true):deferredDetails(title,content,'cycle/'+date);
}
function observationPage(){
 const records=Object.entries(state.cycle||{}).sort(([a],[b])=>b.localeCompare(a));
 if(!records.length)return front('Ритм цикла','Мои наблюдения','peony')+paper('Первая запись',prose('Отметьте самочувствие в мини-дневнике. Здесь появятся отмеченные дни и еда из дневника питания.')+route('Открыть дневник цикла','cycle','','primary'));
 const starts=records.filter(([,n])=>n.start).map(([date])=>date);
 const counts=feelings.map(f=>[f,records.filter(([,n])=>n.feelings.includes(f)).length]).filter(([,n])=>n>1);
 const summary=counts.length?counts.map(([f,n])=>'<li>'+safe(f)+' · '+n+' из '+records.length+' дн.</li>').join(''):'';
 return front('Ритм цикла','Мои наблюдения','peony')+
 paper('Что повторялось',summary?'<ul>'+summary+'</ul>'+prose('Подсчёт относится к заполненным дням. Совпадение с блюдом в один день не устанавливает причину ощущения.'):prose('Когда одинаковая отметка встретится хотя бы в двух днях, здесь появится её частота среди заполненных дней.'))+
 foodObservation(records)+records.map(([date,n],i)=>observationDay(date,n,starts,i===0)).join('');
}
function cycleEdit(){
 const n=(state.cycle||{})[day]||{};
 sheet('Запись за '+dateLabel(day),'<form id="cycleform"><label class="check"><input type="checkbox" id="cstart" '+(n.start?'checked':'')+'>Первый день менструации</label><fieldset><legend>Самочувствие</legend>'+feelings.map((f,i)=>'<label class="check"><input type="checkbox" id="feeling'+i+'" '+((n.feelings||[]).includes(f)?'checked':'')+'>'+f+'</label>').join('')+'</fieldset><label>Выделения<select id="cflow">'+options(flowLevels.map(x=>[x,x||'Не отмечено']),n.flow||'')+'</select></label><label>Своя заметка<textarea id="ctext" maxlength="1500">'+safe(n.text||'')+'</textarea></label>'+formEnd('Сохранить запись'),{type:'cycle',date:day});
}
function cycleSave(){
 const entry={start:$('#cstart').checked,flow:$('#cflow').value,feelings:feelings.filter((_,i)=>$('#feeling'+i).checked),text:$('#ctext').value.trim()};
 if(!entry.start&&!entry.flow&&!entry.feelings.length&&!entry.text)return err('Выберите отметку или добавьте заметку.');
 const date=modal.date;
 if(!dateOK(date)||date>localDay())return err('Выберите сегодняшний или прошедший день.');
 if(write(s=>{s.cycle=s.cycle||{};s.cycle[date]=entry})){closeSheet();redraw();notify('Запись сохранена')}
}
