'use strict';
const D=window.ATLAS, F=D.food_cards, V=D.food_variants, T=D.diet_topics, vitamins=D.vitamins;
const byName=Object.values(F).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
const $=s=>document.querySelector(s);
const safe=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const numberFormats=new Map();
function num(x,places=1){
 if(x==null)return 'нет данных';
 if(!numberFormats.has(places))numberFormats.set(places,new Intl.NumberFormat('ru-RU',{maximumFractionDigits:places}));
 return numberFormats.get(places).format(x);
}
const norm=s=>String(s).toLowerCase().replace(/ё/g,'е').trim();
const localDay=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const clock=()=>new Date().toTimeString().slice(0,5);
const stamp=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const val=(v,n)=>Object.prototype.hasOwnProperty.call(v.values,n)?v.values[n]:null;
const unit={G:'г',MG:'мг',UG:'мкг',KCAL:'ккал',KJ:'кДж',IU:'МЕ'};
const translations={1003:'Белки',1004:'Жиры',1005:'Углеводы',1008:'Энергия',1051:'Вода',1079:'Клетчатка',1087:'Кальций',1089:'Железо',1090:'Магний',1091:'Фосфор',1092:'Калий',1093:'Натрий',1095:'Цинк',1098:'Медь',1100:'Йод',1101:'Марганец',1102:'Молибден',1103:'Селен',1105:'Ретинол',1106:'Витамин A',1107:'Бета-каротин',1108:'Альфа-каротин',1109:'Витамин E · альфа-токоферол',1114:'Витамин D',1120:'Бета-криптоксантин',1122:'Ликопин',1123:'Лютеин и зеаксантин',1162:'Витамин C',1165:'Витамин B1',1166:'Витамин B2',1167:'Ниацин',1170:'Витамин B5',1175:'Витамин B6',1176:'Биотин',1177:'Фолаты',1178:'Витамин B12',1180:'Холин',1185:'Витамин K1',1186:'Фолиевая кислота',1187:'Пищевые фолаты',1190:'Фолат, DFE',1210:'Триптофан',1253:'Холестерин',1258:'Насыщенные жирные кислоты',1292:'Мононенасыщенные жирные кислоты',1293:'Полиненасыщенные жирные кислоты',2000:'Сахара, всего'};
const mineralIds=[1087,1090,1092,1091,1093,1088,1089,1095,1100,1103,1098,1101,1102];
// Подписи к исходным полям USDA. Ккал и кДж показывают одну и ту же энергию.
Object.assign(translations,{
 1007:'Зола (минеральный остаток)',1014:'Мальтоза',1018:'Этиловый спирт',
 1057:'Кофеин',1058:'Теобромин',1062:'Энергия в килоджоулях',1075:'Галактоза',
 1088:'Хлорид',1099:'Фторид',1104:'Витамин A в международных единицах',
 1110:'Витамин D в международных единицах',1111:'Витамин D2 · эргокальциферол',
 1112:'Витамин D3 · холекальциферол',1125:'Бета-токоферол',1126:'Гамма-токоферол',
 1127:'Дельта-токоферол',1128:'Альфа-токотриенол',1129:'Бета-токотриенол',
 1130:'Гамма-токотриенол',1131:'Дельта-токотриенол',1183:'Витамин K2 · менахинон-4',
 1184:'Витамин K · дигидрофиллохинон',1198:'Бетаин',1211:'Треонин',1212:'Изолейцин',
 1215:'Метионин',1216:'Цистин',1217:'Фенилаланин',1218:'Тирозин',1220:'Аргинин',
 1221:'Гистидин',1222:'Аланин',1223:'Аспарагиновая кислота',1224:'Глутаминовая кислота',
 1225:'Глицин',1226:'Пролин',1227:'Серин',1228:'Гидроксипролин',
 1242:'Добавленный витамин E',1246:'Добавленный витамин B12',1257:'Трансжирные кислоты, всего',
 1283:'Фитостеролы',1285:'Стигмастерол',1286:'Кампестерол',1288:'Бета-ситостерол',
 1329:'Мононенасыщенные трансжирные кислоты',1331:'Полиненасыщенные трансжирные кислоты'
});
const minerals={1087:'Ca',1090:'Mg',1092:'K',1091:'P',1093:'Na',1088:'Cl',1089:'Fe',1095:'Zn',1100:'I',1103:'Se',1098:'Cu',1101:'Mn',1102:'Mo'};
const core=[1003,1004,1005,1079,1051];
const extraNutrients=[1009,1010,1011,1012,1013,1404,1278,1272,1316,1180,1107,1122,1123,1258,1292,1293,1210,1213,1214,1219];
Object.assign(translations,{1009:'Крахмал',1010:'Сахароза',1011:'Глюкоза',1012:'Фруктоза',1013:'Лактоза',1404:'АЛК · омега-3',1278:'ЭПК · омега-3',1272:'ДГК · омега-3',1316:'Линолевая кислота · омега-6',1213:'Лейцин',1214:'Лизин',1219:'Валин'});
const vitFor={};Object.keys(vitamins).forEach(k=>vitFor[vitamins[k].fdc_nutrient_id]=k);

const empty=()=>({journal:[],shop:[],prices:{},stars:{},cycle:{},profile:'',notes:{},goals:{},targets:{}});
const storageKey='list.nutrition.v1';
let state=empty(), stateRevision=0, storedRaw=null, keepOriginal=false, loadError=false;
const isRecord=value=>value!==null && typeof value==='object' && !Array.isArray(value);

function readSnapshot(raw){
 const defaults=empty();
 if(raw===null)return {value:defaults, damaged:false};
 let parsed;
 try{parsed=JSON.parse(raw)}catch{return {value:defaults, damaged:true}}
 if(!isRecord(parsed))return {value:defaults, damaged:true};
 // Unknown keys stay intact when an older build opens newer data.
 const value={...defaults,...parsed};
 let damaged=false;
 for(const key of Object.keys(defaults)){
  if(key==='profile' || !(key in parsed))continue;
  if(Array.isArray(defaults[key])){
   if(!Array.isArray(parsed[key])){value[key]=[];damaged=true;continue}
   value[key]=parsed[key].filter(isRecord);
   if(value[key].length!==parsed[key].length)damaged=true;
  }else if(!isRecord(parsed[key])){value[key]={};damaged=true}
 }
 for(const [date,record] of Object.entries(value.cycle)){
  if(!isRecord(record)){delete value.cycle[date];damaged=true;continue}
  if(!Array.isArray(record.feelings)){
   if(record.feelings!=null)damaged=true;
   value.cycle[date]={...record,feelings:[]};
  }
 }
 return {value,damaged};
}

function rememberOriginal(raw){
 const base=storageKey+'.recovery';
 let key=base, index=0;
 let existing=localStorage.getItem(key);
 while(existing!==null && existing!==raw){
  key=base+'.'+(++index);
  existing=localStorage.getItem(key);
 }
 if(existing===null)localStorage.setItem(key,raw);
}

try{
 storedRaw=localStorage.getItem(storageKey);
 const snapshot=readSnapshot(storedRaw);
 state=snapshot.value;
 keepOriginal=snapshot.damaged;
 loadError=keepOriginal;
}catch{loadError=true}

function write(edit){
 try{
  const raw=localStorage.getItem(storageKey);
  const snapshot=raw===storedRaw?{value:state,damaged:keepOriginal}:readSnapshot(raw);
  const next=JSON.parse(JSON.stringify(snapshot.value));
  edit(next);
  const encoded=JSON.stringify(next);
  if(snapshot.damaged)rememberOriginal(raw);
  localStorage.setItem(storageKey,encoded);
  storedRaw=encoded;
  keepOriginal=false;
  state=next;
  stateRevision++;
  return true;
 }catch{
  notify('Не удалось сохранить изменения на устройстве.');
  return false;
 }
}
let current={p:'home',id:'',scroll:0},stack=[],modal=null,timer,previousFocus;
let day=localDay(),portion='100',foodQuery='',foodGroup='',shopFilter='plan',detailScope='all',balanceRange='day';
const icons={
 search:'<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6"/>',
 home:'<path class="house" d="m2.4 10 9.6-8 9.6 8-1.8 1.8-1.1-.9v10H14v-6.4h-4v6.4H5.3v-10l-1.1.9z"/>',
 catalog:'<path d="M12 7.7C8.1 5.3 3.8 6.6 3.8 12c0 4.2 2.8 9 5.8 9 1.1 0 1.5-.6 2.4-.6s1.4.6 2.5.6c3 0 5.8-4.8 5.8-9 0-5.2-4-6.8-8.3-4.3Zm0 0c.4-2.9 2.4-5.5 5.4-5.6-.2 2.8-2.2 4.5-5.4 4.6m-.4.7c0-1.9-.7-3.3-2.2-4.2"/>',
 diets:'<path d="M2.3 10.6h19.4c-.4 4.5-3.4 8.5-8.2 8.7v1.4h-3v-1.4c-4.5-.5-7.8-3.9-8.2-8.7ZM15 10.4l5-7.6c.6-.9 1.9.1 1.3 1l-4.4 6.6"/>',
 diary:'<rect x="5.3" y="2.5" width="15" height="19" rx="2"/><path d="M3 6h4M3 10h4m-4 4h4m-4 4h4m3-11h7m-7 4h7m-7 4h5"/>',
 shop:'<path d="M4.7 7.8h14.6l1.3 12.4a1.4 1.4 0 0 1-1.4 1.4H4.9a1.4 1.4 0 0 1-1.4-1.4zM8.7 9V5.8a3.3 3.3 0 1 1 6.6 0V9"/>'
};
function icon(k){return '<svg aria-hidden="true" width="24" height="24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" viewBox="0 0 24 24">'+icons[k]+'</svg>'}
function btn(text,act,arg='',cl=''){return '<button type="button" class="'+cl+'" data-do="'+act+'" data-id="'+safe(arg)+'">'+text+'</button>'}
function route(text,p,id='',cl=''){return '<button type="button" class="'+cl+'" data-route="'+p+'" data-id="'+safe(id)+'">'+text+'</button>'}
function link(text,url){return /^https:\/\//.test(url||'')?'<a href="'+safe(url)+'">'+safe(text)+'</a>':''}
function sources(ids){return '<div class="stack">'+(ids||[]).filter(k=>D.sources[k]).map(k=>link(D.sources[k].title,D.sources[k].url)).join('')+'</div>'}
function more(title,body,open=false){return '<details'+(open?' open':'')+'><summary>'+safe(title)+'</summary>'+body+'</details>'}
function heading(ey,title){return '<div class="ey">'+safe(ey)+'</div><h1>'+safe(title)+'</h1>'}
function explain(s){return '<p class="muted">'+safe(s)+'</p>'}
function notify(msg){$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2200)}
const tabs=[['home','Главная'],['catalog','Продукты'],['diets','Диеты'],['diary','Дневник']];
const tabNames=new Set(tabs.map(([key])=>key));
const tabScroll=new Map();
function go(p,id='',root=false){
 closeSheet();
 if(root&&p===current.p){stack=[];window.scrollTo(0,0);return}
 current.scroll=window.scrollY;
 if(tabNames.has(current.p))tabScroll.set(current.p,current.scroll);
 if(root)stack=[];else stack.push({...current});
 current={p,id:String(id),scroll:root?(tabScroll.get(p)||0):0};
 if(p==='food')portion='100';
 render();
 window.scrollTo(0,current.scroll);
}
window.atlasBack=function(){
 if(modal){closeSheet();return true}
 if(stack.length){current=stack.pop();portion=current.portion||'100';render();window.scrollTo(0,current.scroll||0);return true}
 if(current.p!=='home'){go('home','',true);return true}
 return false;
};
function sheet(title,body,mode){previousFocus=document.activeElement;modal=mode;const o=$('#overlay');o.innerHTML='<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">'+btn('Закрыть','close','','quiet close')+'<h2 id="sheetTitle">'+safe(title)+'</h2>'+body+'</section>';o.hidden=false;document.body.style.overflow='hidden';o.querySelector('.close').focus()}
function closeSheet(){
 if(!modal)return;
 if(modal.type==='appearance'){appearance.syncBrand(current.p==='home',false)}
 modal=null;$('#overlay').hidden=true;$('#overlay').innerHTML='';document.body.style.overflow='';if(previousFocus&&document.contains(previousFocus))previousFocus.focus()}
function options(items,active){return items.map(i=>{let v=Array.isArray(i)?i[0]:i,t=Array.isArray(i)?i[1]:i;return '<option value="'+safe(v)+'"'+(String(v)===String(active)?' selected':'')+'>'+safe(t)+'</option>'}).join('')}
function pic(food, cls='pic') {
  if(cls==='pic'||cls==='gallery-image')return '<span aria-hidden="true" class="thumb '+(cls==='gallery-image'?'mini':cls)+' f'+food.id+'"></span>';
  return '<img class="'+cls+' food-art" alt="" decoding="async" src="food-'+food.id+'.webp">';
}
const groupList=Array.from(new Set(byName.map(f=>f.group))).sort((a,b)=>['Овощи','Фрукты','Крупы','Орехи','Яйца','Рыба','Грибы','Пряности'].findIndex(x=>a.startsWith(x))-['Овощи','Фрукты','Крупы','Орехи','Яйца','Рыба','Грибы','Пряности'].findIndex(x=>b.startsWith(x)));
function listrow(title,sub,p,id,thumb=''){return route(thumb+'<span class="copy"><strong>'+safe(title)+'</strong>'+(sub?'<small>'+safe(sub)+'</small>':'')+'</span><span class="arrow">›</span>',p,id,'listbtn')}
// Старые записи могут хранить номер строкой. Массивы и объекты с ним не отождествляем.
function storedVariant(id){
 if(typeof id!=='number' && typeof id!=='string')return null;
 return Object.prototype.hasOwnProperty.call(V,id)?V[id]:null;
}
function foodrow(id,sub){
 const v=storedVariant(id);
 if(!v)return '<div class="listbtn"><span class="copy"><strong>Продукт из прежнего каталога</strong><small>'+safe(sub||'Состав недоступен')+'</small></span></div>';
 const f=F[v.food_id];return listrow(f.name,sub||v.form,'food',id,pic(f));
}
const vitaminArt={A:170393,C:169097,D:172001,E:170567,K:168462,B1:170562,B2:173424,B3:171477,B5:169252,B6:173944,B7:173424,B9:172421,B12:171998};
const shelfNames=['Витамины','Минералы','Другие нутриенты'];
function shelvesPage(id){
 const shelf=[0,1,2].includes(Number(id))?Number(id):0;
 const names={A:'Ретиноиды',C:'Аскорбиновая кислота',D:'Кальциферолы',E:'Токоферолы',K:'Филлохинон',B1:'Тиамин',B2:'Рибофлавин',B3:'Ниацин',B5:'Пантотеновая кислота',B6:'Пиридоксин',B7:'Биотин',B9:'Фолаты',B12:'Кобаламин'};
 const tile=(title,descr,p,id,food)=>route('<strong>'+safe(title)+'</strong>'+art('food-'+food,'specimen')+'<small>'+safe(descr)+'</small>',p,id,'specimen-card');
 const shelves=[
  ()=>Object.keys(vitamins).map(k=>tile(k,names[k],'vit',k,vitaminArt[k])),
  ()=>mineralIds.map(k=>tile(minerals[k],translations[k],'nut',k,mineralPictures[k])),
  ()=>['omega3','omega6','omega9'].map((k,i)=>tile(['ω-3','ω-6','ω-9'][i],['Омега-3','Омега-6','Омега-9'][i],'family',k,[171998,170562,171413][i])).concat(core.concat(extraNutrients.filter(k=>![1404,1272,1278,1316].includes(k))).map(k=>listrow(translations[k],'','nut',k)))
 ];
 return '<h1 class="visually-hidden">Атлас питания</h1>'+
 '<div class="shelf-tabs">'+shelfNames.map((n,i)=>'<button data-do="shelf" data-id="'+i+'" aria-pressed="'+(shelf===i)+'">'+n+'</button>').join('')+'</div>'+
 '<div class="shelf-title"><h2>'+shelfNames[shelf]+'</h2><span>'+[Object.keys(vitamins).length,mineralIds.length,core.length+extraNutrients.length-1][shelf]+'</span></div>'+
 '<div class="specimens">'+shelves[shelf]().join('')+'</div>'+route('Об атласе и источниках','about','','quiet');
}
function sectionRows(){return sections().map((n,i)=>listrow(n,Object.values(T).filter(t=>t.section===n).length+' тем','section',n,pic(F[[168462,170379,169134,167746][i]]))).join('')}
function sections(){return ['Для органов и систем','При заболеваниях и состояниях','Питание для женщин','Лучше реже']}
function diets(){return heading('Рацион и здоровье','Диеты')+sectionRows()+listrow('Как собрать разнообразный рацион','','topic','base')}
function section(id){return heading('Диеты',id)+Object.keys(T).filter(k=>T[k].section===id).map(k=>listrow(T[k].title,'','topic',k)).join('')}
function topic(id){return topicArticle(id)}
const foodAliases={'помидор':'томат','помидоры':'томат','греча':'гречка','курага':'курага','болгарский перец':'перец сладкий','орешки':'орех','финики':'финик','финики деглет нур':'финик деглет нур','curcuma longa':'куркума'};
// Все слова должны относиться к одной форме продукта.
const searchIndex=new Map(Object.values(V).map(v=>[v.id,norm(F[v.food_id].name+' '+v.form)]));
function matchesFood(query){
 const q=norm(query);
 const phrase=Object.prototype.hasOwnProperty.call(foodAliases,q)?foodAliases[q]:q;
 const words=phrase.split(/[\s,]+/).filter(Boolean);
 return id=>words.every(word=>searchIndex.get(id).includes(word));
}
function catalogResults(){
 const matches=matchesFood(foodQuery),cards=[];
 for(const f of byName){
  if(foodGroup&&f.group!==foodGroup)continue;
  const id=matches(f.id)?f.id:f.variant_ids.find(matches);
  if(id===undefined)continue;
  const caption='<span class="gallery-copy"><strong>'+safe(f.name)+'</strong><small>'+safe(V[id].form)+'</small></span>';
  cards.push(route(pic(f,'gallery-image')+caption,'food',id,'food-tile'));
 }
 return '<p class="found">Найдено продуктов: '+cards.length+'</p><div class="food-grid">'+cards.join('')+'</div>'+(cards.length?'':explain('Попробуйте другую форму слова или снимите фильтр.'));
}
function catalog(){return heading('Справочник','Продукты')+'<label>Поиск<input class="input" id="search" type="search" placeholder="Морковь, курага, гречка…" value="'+safe(foodQuery)+'"></label><label>Группа<select id="group">'+options([['','Все группы']].concat(groupList),foodGroup)+'</select></label>'+'<div id="results">'+catalogResults()+'</div>'}
function edablock(url){const a=D.eda.articles[url];if(!a)return '';const facts=a.facts||[];return more('Материал Еда+', (a.note?'<p>'+safe(a.note)+'</p>':'')+(facts.length?'<small>Справочный образец из статьи «'+safe(a.title)+'», на 100 г. В дневнике используется выбранная форма USDA.</small><p>'+facts.map(n=>safe(n[0])+' — '+safe(n[1])+' мг').join(' · ')+'</p>':'')+'<div class="stack">'+link('Читать на EdaPlus · '+a.title,url)+a.sections.map(pair=>link(pair[0],url+'#'+pair[1])).join('')+'</div>')}
const storageNotes={A:'Жирорастворимый. Значительная часть запасов хранится в печени. Масса съеденной моркови позволяет оценить поступление, но не дату истощения запасов.',D:'Жирорастворимый. Поступление из пищи — только часть картины: на обеспеченность влияет и синтез в коже.',E:'Жирорастворимый. Часть витамина удерживается в тканях. Разовая порция не определяет интервал до следующего приёма.',K:'Жирорастворимый. Запасы сравнительно невелики, а обмен отличается от витамина A.',B12:'Водорастворимый, но организм создаёт значительные запасы. Они могут сохраняться годами. Поступление за один день не показывает их величину.',C:'Водорастворимый. Организм регулирует всасывание и выведение. Смотрите на регулярность рациона за несколько дней.'};
function reserve(k){return storageNotes[k]||'Водорастворимый витамин. Скорость обмена различается у разных витаминов и людей. Сумма за день показывает поступление с пищей; привычный рацион удобнее оценивать за неделю.'}
function rankedPortions(id){
 return Object.values(V).filter(v=>val(v,id)>0).sort((a,b)=>val(b,id)*b.portion_g-val(a,id)*a.portion_g);
}
function portionRow(v,id){
 const quantity=balanceText(val(v,id)*v.portion_g/100,2,false);
 return foodrow(v.id,v.form+' · '+v.portion_g+' г → '+quantity+' '+amountUnit(id));
}
function nutrientList(id){
 const rows=rankedPortions(id);
 return rows.length?rows.map(v=>portionRow(v,id)).join(''):explain('Для этой формы вещества в выбранных записях нет количественных значений.');
}
function vitamin(id){
 if(Object.prototype.hasOwnProperty.call(pilotText,id))return pilotVitamin(id);
 const v=vitamins[id], src=new Set([...(v.source_ids||[]),'vit','fdc']);
 if(id==='K')src.add('vitk');
 return front('Витамины','Витамин '+id,'food-'+vitaminArt[id])+explain(v.name)+paper('Чем полезен',prose(v.role))+vitaminContext(id)+'<h2>Продукты</h2>'+v.examples.map(v=>foodrow(v)).join('')+vitaminPractice(id)+deferredDetails('Сравнить продукты по порции',()=>nutrientList(v.fdc_nutrient_id))+more('Накопление и регулярность',safe(reserve(id)))+more('Материалы и источники',sources([...src])+edablock(D.eda.vitamins[id]));
}
const mineralPilots = new Map([['1087',calciumCard], ['1089',ironCard], ['1090',magnesiumCard]]);
function nutrient(id){
 if(Object.prototype.hasOwnProperty.call(portionText,id))return portionCard(String(id));
 const pilot=mineralPilots.get(String(id));
 return pilot ? pilot() : nutrientArticle(id);
}
function priceKey(v){return v.food_id+'-'+(v.price_observation_id||'family')}
function priceInfo(v){const custom=state.prices[priceKey(v)],p=D.prices[v.price_observation_id];if(custom)return custom;return p?{value:p.price_kzt,unit:p.unit,date:p.period,place:p.area_label,personal:false}:null}
function amountUnit(id){
 const field=D.nutrient_dictionary[id];
 return id===1106?'мкг RAE':unit[(field&&field.unit||'').toUpperCase()]||'';
}
function mineralOrVit(id){return vitFor[id]?['vit',vitFor[id]]:['nut',id]}
// Редакционный отбор одинаков при просмотре на 100 г и на порцию.
// Берём большую из двух взрослых величин РК 19–50 лет. Профиль дневника не нужен.
function prominentVitamin(v,id){
 const key=vitFor[id], raw=val(v,id);
 if(!key || !(raw>0))return false;
 const refs=D.kz_vitamin_reference.daily_values, i=vitRef[key];
 const daily=Math.max(refs[standardProfiles.f30.micro][i],refs[standardProfiles.m30.micro][i]);
 // Для A нужны РЭ, для B9 учитываем форму фолатов. В строке ниацина
 // показан только сам ниацин, без пересчёта триптофана из дневника.
 const value=key==='B3'?raw:amtFor(v,key);
 return value!=null && value*v.portion_g>=10*daily;
}
// Отдельные формы, добавленные витамины и дубли в других единицах
// доступны вместе с исходными измерениями. Пигменты — самостоятельные вещества.
const vitaminDetails=new Set([1104,1105,1110,1111,1112,1125,1126,1127,1128,1129,1130,1131,
 1183,1184,1186,1187,1190,1242,1246]);
function food(id){
 const v=V[id],f=F[v.food_id],pi=priceInfo(v),src=D.prices[v.price_observation_id],factor=portion==='100'?1:v.portion_g/100;
 const amountRow=(n,sourceOnly=false)=>{
  const nm=translations[n]||D.nutrient_dictionary[n].name;
  const selector=Object.prototype.hasOwnProperty.call(minerals,n)||vitFor[n]||core.includes(+n)||extraNutrients.includes(+n);
  const dest=selector?mineralOrVit(n):null;
  const label=dest?route(safe(nm)+'\u00a0›',dest[0],dest[1],'quiet'):'<span>'+safe(nm)+'</span>';
  const value=val(v,n)==null?'нет данных':num(val(v,n)*factor,3)+' '+amountUnit(+n);
  const note=+n===1013 && +id===170379 ? broccoliLactoseHelp() : '';
  return '<div class="line"'+(sourceOnly?' data-source-only':'')+'>'+label+'<span class="num">'+safe(value)+'</span></div>'+note;
 };
 const money=pi?'<div class="price">'+num(pi.value,2)+' ₸/'+safe(pi.unit)+'</div><small>'+safe((pi.personal?'Моя цена · ':'БНС · ')+pi.place+' · '+pi.date)+'</small>':explain('Можно добавить свою цену за покупку.');
 const nkeys=Object.keys(v.values).sort((a,b)=>+a-+b);
 const vitaminIds=Object.values(vitamins).map(item=>item.fdc_nutrient_id).filter(n=>prominentVitamin(v,n));
 const mineralsHere=mineralIds.filter(n=>val(v,n)>0);
 const microTitle=vitaminIds.length?(mineralsHere.length?'Витамины и минералы':'Витамины'):'Минералы';
 const microRows=vitaminIds.concat(mineralsHere).map(n=>amountRow(n)).join('');
 const fields=nkeys.map(n=>amountRow(n,vitFor[n]?!vitaminIds.includes(+n):vitaminDetails.has(+n) || val(v,n)===0)).join('');
 const showAll='<input type="checkbox" id="all-fields"><label for="all-fields">Все значения USDA · '+nkeys.length+'</label>';
 const guide=foodGuides[v.id], plain=guide&&guide.plain;
 const kitchen=plain?null:window.foodKitchen[f.id], partner=kitchen&&F[kitchen.with];
 const synergy=plain?{refs:[],html:''}:foodSynergy(v);
 const relevantSources=synergy.refs.concat(...v.interaction_ids.map(k=>k==='fat-a'?['fat','a']:k==='c-fe'?['iron','vitc']:[]));
 let lead,detail='',pairing;
 if(guide){
  const paragraphs=guideCopy(guide.paragraphs,guide);
  const subheads=guide.subheads||{};
  // В новой подаче первый подзаголовок отделяет вступление от мини-статей.
  // Только в старой подаче последний абзац зарезервирован для пары.
  if(!plain)pairing=paragraphs.pop();
  const leadCount=plain?Math.min(paragraphs.length,...Object.keys(subheads).map(n=>n-1)):guide.leadCount||1;
  lead=paper(plain?guide.title:subheads[1]||'Чем полезен',paragraphs.slice(0,leadCount).join(''));
  for(let start=leadCount; start<paragraphs.length;){
   let end=start+1;
   while(end<paragraphs.length&&!subheads[end+1])end++;
   detail+=paper(subheads[start+1]||guide.title,paragraphs.slice(start,end).join(''));
   start=end;
  }
 }else{
  const sentences=kitchen.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[kitchen.text];
  const introduction=sentences.length>1?sentences.shift().trim():'';
  lead=productNutrition(v)+(introduction?paper('Что важно знать',prose(introduction)):'')+
   (v.portion_summary?'<p class="portion-note">'+safe(v.portion_summary)+'</p>':'');
  pairing='<p>'+linkedText(sentences.join('').trim())+'</p>';
 }
 const pair=plain?'':'<section class="kitchen paper"><h2>С чем сочетать</h2>'+pairing+
  listrow(partner.name,'Открыть состав и порцию','food',partner.id,pic(partner))+'</section>';
 const sourceIds=['fdc',...relevantSources];
 if(src)sourceIds.push(src.source);
 if(f.id===168626||f.id===174491)sourceIds.push('preg');
 const links=new Map(guide?guide.sources.map(([title,url])=>[url,title]):[]);
 for(const key of sourceIds){
  const item=D.sources[key];
  if(item&&!links.has(item.url))links.set(item.url,item.title);
 }
 const references=(plain?'':edablock(D.eda.foods[id]||D.eda.foods[v.food_id]))+explain('USDA SR Legacy · FDC '+v.id)+
  '<div class="stack">'+Array.from(links,([url,title])=>link(title,url)).join('')+'</div>';
 return front(f.group,f.name,'food-'+f.id)+'<p class="form-label">'+safe(v.form)+'</p>'+lead
  +'<div class="actions">'+btn('＋ В дневник','eat',id,'primary')+btn(state.shop.some(x=>x.vid==id&&!x.bought)?'В списке покупок ✓':'＋ В покупки','buy',id)+'</div>'
  +btn(state.stars[f.id]?'★ В избранном':'☆ Сохранить продукт','star',f.id,'quiet')
  +(f.variant_ids.length>1?'<h3>Форма продукта</h3><div class="chip">'+f.variant_ids.map(n=>btn(safe(V[n].form),'form',n,n==id?'chosen':'')).join('')+'</div>':'')
  +detail+pair+(!plain&&v.editorial_note&&!(guide&&v.id===172475)?more('Подробнее о продукте','<p>'+safe(v.editorial_note)+'</p>'):'')
  +synergy.html+'<h2>Состав</h2><div class="seg">'+btn('На 100 г','portion','100',portion==='100'?'chosen':'')+btn('Порция '+v.portion_g+' г','portion','serv',portion==='serv'?'chosen':'')+'</div><div class="card">'+[1008,1003,1004,1005,1079].map(n=>amountRow(n)).join('')+'</div>'
  +(microRows?more(microTitle,microRows):'')
  +more('Подробный состав',showAll+fields+explain('USDA SR Legacy · FDC '+id+'. Углеводы по разности включают клетчатку. Исходные названия отдельных фракций приведены на английском.'))
  +'<div class="card tint"><h3>Цена при покупке</h3>'+money
  +'<div class="actions">'+btn(pi?'Изменить цену':'Добавить цену','price',id)+'</div>'+(src?'<small>'+safe(v.price_basis||src.item)+(pi&&pi.personal?' · БНС: '+src.price_kzt+' ₸/'+src.unit+' ('+src.period+')':'')+'</small>':'')+'</div><h2>Диеты и темы</h2>'+v.topic_ids.map(k=>listrow(T[k].title,T[k].food_relations[id],'topic',k)).join('')
  +more('Материалы и источники',references);
}
function shopping(){
 const items=state.shop.filter(x=>(shopFilter==='bought')===Boolean(x.bought));
 return heading('Мой список','Покупки')+'<div class="actions">'+btn('＋ Выбрать продукт','picker','shop','primary')+'</div><div class="seg">'+btn('Купить · '+state.shop.filter(x=>!x.bought).length,'shopfilter','plan',shopFilter==='plan'?'chosen':'')+btn('Куплено · '+state.shop.filter(x=>x.bought).length,'shopfilter','bought',shopFilter==='bought'?'chosen':'')+btn('Избранное','shopfilter','stars',shopFilter==='stars'?'chosen':'')+'</div>'+(shopFilter==='stars'?favoriteRows():items.length?items.map(x=>{let v=storedVariant(x.vid),p=v?priceInfo(v):null;return '<div class="card">'+foodrow(x.vid)+'<small>'+safe(x.qty||'Количество не указано')+(p?' · '+num(p.value,2)+' ₸/'+safe(p.unit):' · Цена не заполнена')+'</small><div class="actions">'+btn(x.bought?'Вернуть в список':'Отметить купленным','bought',x.id,'primary')+(v?btn('Править','buyedit',x.id,'smallbtn'):btn('Удалить покупку','delshop',x.id,'smallbtn'))+'</div></div>'}).join(''):explain(shopFilter==='plan'?'Список пока пуст. Выберите продукт и при желании укажите количество.':'Здесь появятся отмеченные покупки.'));
}
function favoriteRows(){
 const fav=byName.filter(f=>state.stars[f.id]);
 return fav.length?fav.map(f=>'<div class="fav-row">'+foodrow(f.id)+btn('＋ Купить','buy',f.id,'smallbtn')+'</div>').join(''):explain('Здесь появятся продукты, которые вы сохранили звёздочкой в каталоге.');
}
function entryField(id,lbl,type,value,extra=''){return '<label>'+safe(lbl)+'<input id="'+id+'" class="input" type="'+type+'" value="'+safe(value)+'" '+extra+'></label>'}
function err(s){const el=$('#formerror');if(el){el.textContent=s;el.scrollIntoView({block:'nearest'})}return false}
function formEnd(button){return '<div id="formerror" class="error" role="alert"></div><button type="submit" class="primary">'+button+'</button></form>'}
function parseAmount(value){const s=value.trim().replace(',','.');return s&&/^\d+(\.\d+)?$/.test(s)?Number(s):NaN}
function inputNum(id){return parseAmount($('#'+id).value)}
const massError='Укажите массу больше 0 и до 20 000 г.';
function portionGrams(text){
 const g=parseAmount(text);
 return g>0 && g<=20000 ? g : null;
}
function dateOK(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const t=new Date(s+'T12:00:00');return !isNaN(t)&&localDay(t)===s}
function editPrice(vid){
 const v=V[vid],p=priceInfo(v),custom=state.prices[priceKey(v)],units=['кг','100 г','л','шт.','10 шт.','упаковка'];if(p&&!units.includes(p.unit))units.push(p.unit);
 sheet('Цена при покупке','<p>'+safe(F[v.food_id].name)+'</p><form id="priceform" novalidate>'+entryField('cost','Цена, ₸','text',p?p.value:'','inputmode="decimal" maxlength="12"')+'<label>За какую единицу<select id="punit">'+options(units,p?p.unit:'кг')+'</select></label>'+entryField('place','Город или магазин','text',custom?custom.place:'','placeholder="Например, Петропавловск" maxlength="80"')+entryField('pdate','Дата цены','date',custom?custom.date:localDay())+(custom?btn('Сбросить мою цену','resetprice',vid,'quiet'):'')+formEnd('Сохранить цену'),{type:'price',vid});
}
const mealMassLabels={
 168871:'Масса варёного пшена, г',
 168928:'Масса варёных макарон без соуса, г',
 168933:'Масса сухой манки, г',
 169700:'Масса готового кускуса, г',
 172684:'Масса хлеба до подсушивания, г'
};
function porridgeFields(){
 const field=(key,label,example)=>entryField('porridge-'+key,label,'text','',
  'inputmode="decimal" maxlength="9" placeholder="Например, '+example+'"');
 return '<details id="porridge"><summary>Сколько манки в моей порции</summary>'+
  explain('Перемешайте кашу. Взвесьте её без посуды, до добавления масла и фруктов. Молоко учтите отдельно.')+
  field('dry','Сухая манка на всю кашу, г',60)+
  field('cooked','Вся готовая каша, г',480)+
  field('serving','Ваша порция каши, г',160)+
  '<p id="porridge-result" role="status">Укажите все три массы.</p>'+
  '<button type="button" data-do="useSemolina" disabled>Подставить массу крупы</button></details>';
}
function semolinaPortion(dry,cooked,serving){
 const grams=[dry,cooked,serving].map(portionGrams);
 if(grams.includes(null))return {error:massError};
 const [grain,total,part]=grams;
 if(total<=grain)return {error:'Готовая каша должна весить больше сухой крупы.'};
 if(part>total)return {error:'Порция не может быть больше всей каши.'};
 // Округляем только итог до сотых грамма, как в подписи записи.
 const g=Math.round(grain*part*100/total)/100;
 return g>0 ? {g} : {error:'Получилось меньше 0,01 г крупы. Проверьте массы.'};
}
function updatePorridge(){
 const values=['dry','cooked','serving'].map(key=>$('#porridge-'+key).value);
 const result=values.some(s=>!s.trim()) ? {error:'Укажите все три массы.'} : semolinaPortion(...values);
 $('#porridge-result').textContent=result.error || 'В вашей порции '+num(result.g,2)+' г сухой манки.';
 $('#porridge [data-do="useSemolina"]').disabled=!!result.error;
 return result.g;
}
function useSemolina(){
 const g=updatePorridge();
 if(!g)return;
 $('#grams').value=String(g).replace('.',',');
 modal.autoPortion=false;
 $('#porridge').open=false;
 $('#formerror').textContent='';
 $('#grams').focus();
}
function eatForm(vid,entry,grams){
 const v=V[vid],f=F[v.food_id],id=entry?entry.id:null;
 const autoPortion=!entry&&grams===undefined;
 const initialGrams=entry?entry.g:autoPortion?v.portion_g:grams;
 // В одну строку списка на телефоне не помещается полное описание крупы.
 const form=mealMassLabels[v.id] && f.variant_ids.length===1
  ? '<p class="form-label">'+safe(v.form)+'</p><input type="hidden" id="mealvariant" value="'+v.id+'">'
  : '<label>Форма<select id="mealvariant">'+options(f.variant_ids.map(n=>[n,V[n].form]),vid)+'</select></label>';
 sheet(entry?'Изменить запись':'Приём пищи','<p><b>'+safe(f.name)+'</b></p><form id="eatform" novalidate>'+
  form+
  entryField('grams',mealMassLabels[v.id]||'Масса съедобной части, г','text',initialGrams,'inputmode="decimal" maxlength="9"')+
  (v.id===168933?porridgeFields():'')+
  '<div class="split">'+entryField('edate','Дата','date',entry?entry.date:(activeTab()==='diary'?day:localDay()))+
  entryField('etime','Время','time',entry?entry.time:clock())+'</div>'+
  '<label>Заметка<textarea id="enote" maxlength="400" placeholder="Например, без заправки">'+safe(entry?entry.note:'')+'</textarea></label>'+
  formEnd('Сохранить запись'),{type:'eat',id,vid,autoPortion});
}
function buyForm(vid,entry){
 let v=V[vid];
 sheet(entry?'Изменить покупку':'Добавить в покупки','<p>'+safe(F[v.food_id].name+' · '+v.form)+'</p><form id="buyform" novalidate>'+entryField('bqty','Сколько купить','text',entry?entry.qty:'','placeholder="Например, 500 г или 2 упаковки" maxlength="80"')+(entry?btn('Удалить покупку','delshop',entry.id,'quiet'):'')+formEnd('Сохранить'),{type:'buy',vid,id:entry&&entry.id});
}
function picker(mode){
 sheet('Выберите продукт','<label>Поиск<input type="search" id="pickq" class="input" placeholder="Название или форма продукта"></label><div id="pickresults"></div>',{type:'picker',mode});pickResults('')
}
function pickResults(query){
 const matches=matchesFood(query);
 const found=Object.values(V).filter(v=>matches(v.id)).sort((a,b)=>F[a.food_id].name.localeCompare(F[b.food_id].name,'ru'));
 $('#pickresults').innerHTML=found.map(v=>btn(pic(F[v.food_id])+'<span class="copy"><strong>'+safe(F[v.food_id].name)+'</strong><small>'+safe(v.form)+'</small></span>','pick',v.id,'listbtn')).join('')||explain('Таких продуктов не найдено.');
}
const vitRef={A:0,D:1,E:2,K:3,C:4,B1:5,B2:6,B3:7,B6:8,B12:9,B9:10,B5:11,B7:12};
const minRef={'1087':[0,1],'1091':[1,1],'1090':[2,1],'1089':[3,1],'1095':[4,1],'1100':[5,1],'1103':[6,1],'1098':[7,.001],'1092':[8,1],'1093':[9,1000],'1088':[10,1000]};
function amtFor(v,k){
 if(!v)return null;
 const x=v.values;
 if(k==='A'){let keys=[1105,1107,1108,1120];if(keys.some(n=>x[n]==null))return null;return x[1105]+x[1107]/6+(x[1108]+x[1120])/12}
 if(k==='B3'){return x[1167]==null||x[1210]==null?null:x[1167]+x[1210]*1000/60}
 if(k==='B9')return x[1186]===0&&x[1177]!=null?x[1177]:null;
 return val(v,vitamins[k]?vitamins[k].fdc_nutrient_id:k);
}
function historyPeriod(){const start=new Date(day+'T12:00:00');if(balanceRange==='week')start.setDate(start.getDate()-6);return {from:localDay(start),to:day,days:balanceRange==='week'?7:1}}
function mealGrams(entry){
 if(typeof entry.g!=='number' && typeof entry.g!=='string')return null;
 const g=Number(entry.g);
 return Number.isFinite(g) && g>0?g:null;
}
function mealCaption(entry){
 const grams=mealGrams(entry);
 return [entry.time,grams===null?'Масса не указана':num(grams,2)+' г'].filter(Boolean).join(' · ');
}
function mealsOn(date){
 return state.journal.filter(e=>e.date===date).sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
}
function balance(rows,k,byFood){
 let sum=0,known=0;
 for(const entry of rows){
  const v=storedVariant(entry.vid), grams=mealGrams(entry), value=amtFor(v,k);
  if(grams===null || value===null)continue;
  const amount=value*grams/100;
  known++;
  sum+=amount;
  // Разбивка и шкала учитывают одни и те же записи до округления.
  if(byFood){
   const item=byFood.get(v.id)||{id:v.id,grams:0,amount:0};
   item.grams+=grams;
   item.amount+=amount;
   byFood.set(v.id,item);
  }
 }
 return {sum,known,total:rows.length};
}
// Сумма неполного состава — нижняя граница. Она не должна вырасти при округлении.
// Возвращаем текст, экранирование выполняется на границе HTML.
function balanceText(value,places,partial){
 const scale=10**places;
 if(value>0 && value<1/scale)return partial?'> 0':'<'+num(1/scale,places);
 if(!partial)return num(value,places);
 // Сравниваем после деления: например, 0,29 × 100 чуть меньше 29.
 const units=Math.round(value*scale);
 const lower=units/scale>value?(units-1)/scale:units/scale;
 return '≥ '+num(lower,places);
}
function balancePercent(pct,partial=false){
 if(pct>100 && pct<100.5)return '>100%';
 if(!partial && pct<100 && pct>=99.5)return '<100%';
 return balanceText(pct,0,partial)+'%';
}
function mineralBalanceHelp(key,profile,known,total){
 if(key==='1088' && known<total){
  const coverage=known?'В сумму вошли порции, для которых известно количество хлорида.':'Для записанных продуктов в справочнике нет количества хлорида.';
  return more('Как учтён хлорид', '<p>'+coverage+' Даже когда в составе указан натрий, вычислить по нему хлорид нельзя. Например, пищевая сода содержит натрий без хлорида.</p>');
 }
 if(key!=='1093' || !profile)return '';
 const adult=Object.values(standardProfiles).some(p=>p.micro===profile && p.group!==childGroup);
 if(!adult)return '';
 return more('Как читать шкалу натрия','<p>100% — количество натрия, которое в нормах Казахстана считается достаточным для вашей группы. ВОЗ рекомендует взрослым получать меньше 2000 мг натрия в сутки. В пересчёте это меньше 5 г соли из всей еды за день, включая хлеб, сыр и соусы.</p>'+link('Нормы потребления в Казахстане',D.sources.normTables.url)+link('Рекомендация ВОЗ о соли',D.sources.salt.url));
}
function potassiumBreakdown(byFood,days,missing){
 const weekly=days===7;
 const period=weekly?'Вес продуктов указан за семь дней. Чтобы показать среднее количество калия за день, делим сумму на семь, включая дни без записей.':'Здесь собраны все порции за день. Разные способы приготовления учитываются отдельно.';
 const items=Array.from(byFood.values()).sort((a,b)=>b.amount-a.amount||a.id-b.id);
 const foods=items.map(({id,grams,amount})=>foodrow(id,V[id].form+' · '+balanceText(grams,2,false)+' г · '+
  balanceText(amount/days,2,false)+' мг'+(weekly?' в день':''))).join('');
 const gaps=missing?explain('Пропущено записей без данных о калии или массе порции — '+missing+'.'):'';
 return more('Из каких продуктов набрался калий',(items.length?explain(period):'')+foods+gaps+
  explain('По количеству калия в еде нельзя судить о его уровне в крови. Если врач назначил ограничение, ориентируйтесь на него, даже когда шкала заполнена не до конца.')+
  route('Питание при болезни почек','topic','kidney','quiet'));
}
function metric(k,name,u,target,rows,days,profile){
 const byFood=+k===1092&&rows.length?new Map():null;
 const r=balance(rows,k,byFood), partial=r.known<r.total, n=r.sum/days;
 const formOnly=k==='E'||k==='K',hasGoal=Number.isFinite(target)&&target>0;
 const pct=!formOnly&&hasGoal&&r.known?n/target*100:null;
 const cap=+k===1258&&hasGoal;
 const amount=r.known?balanceText(n,2,partial)+' '+u:r.total?'нет данных':'нет записей';
 let note=hasGoal?(cap?'Предел · до ':['1093','1088'].includes(String(k))?'Достаточное поступление · ':'Суточная норма · ')+num(target,2)+' '+(k==='E'?'мг ТЭ':u):!state.profile?'Выберите группу' :(!state.standard&&[1008,1003,1004,1005,1079].includes(+k)?'Уточните возрастную группу':'Отдельная норма в таблицах не указана');
 if(formOnly&&hasGoal)note+=' · в составе измерена только одна форма';
 if(partial)note+=' · записей с данными — '+r.known+' из '+r.total;
 const context=portionExamples[k];
 if(!hasGoal && context && context.diaryNote){
  // No meaningful denominator. The number is still useful when only some entries have data.
  const coverage=partial?' · записей с данными — '+r.known+' из '+r.total:'';
  return '<div class="metric quantity"><div class="row">'+route('<strong>'+safe(name)+'</strong>','nut',k,'substance-link')+
   '<span class="num">'+safe(amount)+'</span></div><small>'+safe(context.diaryNote+coverage)+'</small>'+
   carbohydrateBalanceHelp(k,rows)+'</div>';
 }
 const track=pct!==null?'<div class="track"><div class="fill" style="width:'+Math.max(0,Math.min(100,pct))+'%"></div></div>':'<div class="track '+(r.total?'unknown':'vacant')+'"></div>';
 return '<div class="metric '+(cap?'limit':'')+'"><div class="row"><strong>'+safe(name)+'</strong><span class="num">'+safe(amount)+'</span></div>'+track+'<div class="metric-foot"><small>'+safe(note)+'</small>'+(pct!==null?'<b>'+safe(balancePercent(pct,partial))+(cap?' предела':'')+'</b>':'')+'</div>'+
  (byFood?potassiumBreakdown(byFood,days,r.total-r.known):'')+
  mineralBalanceHelp(String(k),profile,r.known,r.total)+carbohydrateBalanceHelp(k,rows)+'</div>';
}
function profileForm(){standardForm()}
function broccoliLactoseHelp(){
 return more('Почему у брокколи указана лактоза?',explain(broccoliLactoseNote)+nutrientButton(1013));
}
function carbohydrateBalanceHelp(key,rows){
 if(+key===1013 && rows.some(e=>storedVariant(e.vid)===V[170379] && mealGrams(e)!==null))return broccoliLactoseHelp();
 if(+key===1005)return more('Как связаны углеводы и клетчатка',
  '<p>Клетчатка уже входит в общее количество углеводов. Отдельная шкала показывает, сколько волокон вы получили с едой. Складывать эти строки не нужно.</p>'+
  '<p>В нормах Казахстана отдельно говорится об усвояемых углеводах. Поскольку в справочнике учтены и волокна, процент на шкале стоит воспринимать как ориентир.</p>'+
  '<div class="chip">'+nutrientButton(1005)+nutrientButton(1079)+'</div>');
 if(+key===2000)return more('Какие сахара учтены',
  '<p>Здесь собраны сахара из всех источников, включая фрукты и молоко. По этой строке нельзя определить, сколько сахара добавили при приготовлении.</p>'+
  '<div class="chip">'+[1010,1011,1012,1013].map(id=>nutrientButton(id)).join('')+'</div>');
 return '';
}
function diary(){
 const otherComponents=[1051,2000,...extraNutrients];
 const todayRows=mealsOn(day);const period=historyPeriod(),rows=state.journal.filter(x=>x.date>=period.from&&x.date<=period.to);const standard=selectedStandard(state.standard,state.activity),prof=standard?standard.micro:state.profile,reference=D.kz_vitamin_reference.daily_values[prof],mref=D.minerals_ref[prof];
 const vrows=()=>Object.keys(vitamins).map(k=>{const foodid=vitamins[k].fdc_nutrient_id;let u=k==='A'?'мкг РЭ':k==='B3'?'мг НЭ':amountUnit(foodid);return metric(k,'Витамин '+k+(k==='K'?' · K1':k==='E'?' · α-токоферол':''),u,reference?reference[vitRef[k]]:null,rows,period.days)}).join('');
 const mineralsBody=()=>mineralIds.map(id=>{
  const key=String(id),ref=minRef[key],value=mref && ref?mref[ref[0]]:null;
  const target=value!=null?value*ref[1]:null;
  const unit=id===1088?'мг':amountUnit(id)||(id===1101?'мг':'мкг');
  return metric(key,translations[key],unit,target,rows,period.days,prof);
 }).join('');
 return heading('Дневник','Мой рацион')+'<label>День<input type="date" id="day" class="input date" value="'+day+'"></label><div class="actions">'+btn('＋ Добавить продукт','picker','meal','primary')+'</div>'+
 (todayRows.length?todayRows.map(e=>{const v=storedVariant(e.vid);return '<div class="card"><div class="row"><b>'+safe(v?F[v.food_id].name:'Продукт из прежнего каталога')+'</b><small>'+safe(mealCaption(e))+'</small></div><small>'+safe(v?v.form:'Состав недоступен')+'</small>'+(e.note?'<p>'+safe(e.note)+'</p>':'')+'<div class="pl">'+(v?btn('Изменить','editmeal',e.id,'quiet'):'')+btn('Удалить','delmeal',e.id,'quiet')+'</div></div>'}).join(''):explain('В этот день ещё нет записей. Добавьте продукт и вес порции.'))+
 '<h2>Нутритивный баланс</h2>'+(standard?'<p class="profile-meta">'+safe(standard.group)+'</p>':explain(prof?'Для расчёта энергии и БЖУ уточните возраст. Нормы витаминов и минералов уже взяты из сохранённой группы.':'Выберите группу один раз. Дневник подставит суточные нормы по возрасту и полу.'))+btn(standard?safe(standard.label)+' · изменить':prof?safe(prof)+' · уточнить возраст':'Выбрать группу','profile','','listbtn')+'<div class="seg">'+btn('За день','range','day',balanceRange==='day'?'chosen':'')+btn('Среднее за 7 дней','range','week',balanceRange==='week'?'chosen':'')+'</div>'+(balanceRange==='week'?explain(period.from+' — '+period.to+'. Записано дней: '+new Set(rows.map(e=>e.date)).size+' из 7. Сумма внесённой еды делится на 7; незаполненные дни снижают среднее.'):'')+'<div class="card">'+[1008,1003,1004,1005,1079].map(k=>metric(k,translations[k],amountUnit(k),stdFor(k),rows,period.days)).join('')+'</div>'+deferredDetails('Витамины',vrows)+deferredDetails('Минералы',mineralsBody)+deferredDetails('Другие компоненты пищи',()=>otherComponents.map(k=>metric(k,translations[k],amountUnit(k),stdFor(k),rows,period.days)).join(''))+deferredDetails('Остальной состав',()=>Object.keys(D.nutrient_dictionary).filter(k=>!vitFor[k]&&!mineralIds.includes(+k)&&![1008,...core,...otherComponents].includes(+k)).map(k=>metric(k,translations[k]||D.nutrient_dictionary[k].name,amountUnit(+k),null,rows,period.days)).join(''))+more('Как читать баланс',explain('Шкала показывает долю суточной нормы, которую покрывает записанная еда. Нормы относятся к группам населения. Процент выше 100 сам по себе не означает избыток. Знак ≥ означает «не меньше». Если состав известен лишь частично, дневник округляет учтённое количество вниз. Знак > 0 означает, что известный вклад положительный, но меньше шага округления. Пропуск в составе отличается от указанного нуля.')+explain('Энергия и БЖУ — таблицы 22–25, минералы и витамины — таблицы 26–27 МЗ РК. Клетчатка — таблица 4.4.1. Насыщенные жиры показаны отдельно как предел ВОЗ в пересчёте с 10% суточной энергии группы. Для веществ без отдельной нормы показано количество.')+explain('Для витаминов E и K справочник содержит отдельные формы. РЭ витамина A и ниациновые эквиваленты пересчитываются из состава еды. Если данных для пересчёта мало, поле остаётся неполным.')+sources(['kz','normTables','fao','saturated']))+more('Как долго сохраняются витамины',Object.keys(storageNotes).map(k=>'<p>'+route('Витамин '+k,'vit',k,'quiet')+' '+safe(storageNotes[k])+'</p>').join('')+sources(['a','b12','vitc','d']))+
 '<section class="journal-health"><h2>Здоровье и заметки</h2>'+
 listrow('Ритм цикла','Женское здоровье и самочувствие по дням','cycle','','<span class="health-art" aria-hidden="true">☾</span>')+
 btn('<span class="health-art">'+icon('diary')+'</span><span class="copy"><strong>Заметка дня</strong><small>'+safe(state.notes[day]||'Добавить наблюдение за выбранный день')+'</small></span><span class="arrow">›</span>','daynote','','listbtn note-row')+'</section>';
}
function about(){return heading('Справка','Об атласе')+'<div class="card"><h3>Витатека · 0.6.1</h3><p>120 иллюстрированных продуктов, 133 формы и 13 113 значений состава. Энциклопедия, дневник, покупки и изменения цен работают на устройстве без подключения к сети.</p></div><h2>Еда+</h2><p>Подборка включает '+Object.keys(D.eda.articles).length+' проверенных страниц продуктов и витаминов. В карточках доступны кулинарные заметки, отдельные табличные сведения и переходы к разделам первоисточника. Для открытия сайта нужен интернет.</p>'+link('Открыть EdaPlus','https://edaplus.info/')+'<h2>Лекторий</h2><p>Владимир Дадали разбирает роль витаминов и микроэлементов в повседневном питании. Конкретные сочетания в статьях атласа сопровождаются ссылками на материалы по соответствующему веществу.</p>'+sources(['dadali'])+'<h2>Данные и расчёты</h2><p>Состав конкретной формы продукта приведён по USDA. Цены БНС датированы октябрём и ноябрём 2026 года. Собственная цена хранится рядом со справочной. При удалении приложения личные записи стираются.</p>'+more('Источники',sources(Object.keys(D.sources)))+explain('Клинические материалы имеют статус редакционного прототипа. Дневник оценивает поступление с пищей, а не уровень веществ в организме.')}
let pendingSections=new Map();
function deferredDetails(title,build,key=title){
 pendingSections.set(key,build);
 return '<details data-section="'+safe(key)+'"><summary>'+safe(title)+'</summary><div></div></details>';
}
document.addEventListener('toggle',e=>{
 const el=e.target,key=el.dataset&&el.dataset.section;
 if(el.open&&pendingSections.has(key)){el.lastElementChild.innerHTML=pendingSections.get(key)();pendingSections.delete(key)}
},true);
const pages={home,shelves:shelvesPage,catalog,cycle:cyclePage,observations:observationPage,vit:vitamin,food,nut:nutrient,family:familyPage,diets,section,topic,diary,shop:shopping,about};
const tabCache=new Map();
let previousTab=null;
function mountChrome(){
 $('#head').innerHTML=btn('<img src="vitateka-mark.webp" width="40" height="40" alt=""><span>Витатека</span>','brand','','brand')+'<button class="bag" aria-label="Поиск продуктов" data-do="findfood">'+icon('search')+'</button><button class="bag" aria-label="Покупки" data-route="shop">'+icon('shop')+'</button>';
 $('#nav').innerHTML=tabs.map(([key,title])=>'<button type="button" data-do="root" data-id="'+key+'">'+icon(key)+'<span>'+title+'</span></button>').join('');
}
function render(){
 const {p,id}=current;
 appearance.syncBrand(p==='home',modal&&modal.type==='appearance');
 const main=$('#main');
 document.body.classList.toggle('home-surface',p==='home');
 watchDay();
 const version=p==='home'?stateRevision+'/'+localDay():p==='diary'?[stateRevision,day,balanceRange].join('/'):'';
 let view=tabCache.get(p);
 if(!view||view.version!==version){
  pendingSections=new Map();
  const element=document.createElement('div');
  element.innerHTML=(tabNames.has(p)?'':btn('‹ Назад','back','','backlink'))+(pages[p]||home)(id);
  view={element,version,sections:pendingSections};
  if(tabNames.has(p))tabCache.set(p,view);
 }
 pendingSections=view.sections;
 if(main.firstChild!==view.element){
  main.textContent='';
  main.appendChild(view.element);
 }
 const parent=activeTab();
 if(parent!==previousTab){
  for(const button of $('#nav').querySelectorAll('button')){
   if(button.dataset.id===parent)button.setAttribute('aria-current','page');
   else button.removeAttribute('aria-current');
  }
  previousTab=parent;
 }
}
function activeTab(){
 for(const page of [current,...stack.slice().reverse()]){
  if(['cycle','observations','diary'].includes(page.p))return 'diary';
  if(['topic','section','diets'].includes(page.p))return 'diets';
  if(['shop','home','catalog'].includes(page.p))return page.p;
 }
 return 'home';
}
function redraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
const doAction={
 useSemolina,
 detailTab:selectDetailTab,
 chooseServing,
 switchPortionNutrient,
 portionMeal:openPortionMeal,
 vitPortion:changeVitaminPortion,
 brand:()=>current.p==='home'?appearance.open():go('home','',true),
 setMotion:id=>appearance.setMotion(id),
 shelf:id=>{current.id=String(id);redraw()},
 today:()=>{day=localDay();balanceRange='day';go('diary')},
 findfood:()=>{if(current.p!=='catalog')go('catalog');$('#search').focus()},
 topicact:action=>{if(action==='note'){doAction.daynote()}else if(action==='lunch'){orderFoods([172421,170686,170108])}else{go(action)}},
 weekdate:id=>{day=id;redraw()},cycleedit:cycleEdit,cycledelete:()=>{const d=day;confirmDelete('Удалить запись цикла?',s=>delete s.cycle[d])},
 cycleday:id=>{day=id;go('cycle')},pairbuy:()=>orderFoods([172421,170108]),
 magbuy:()=>{const ids=Array.from(document.querySelectorAll('[data-mag]:checked'),e=>Number(e.dataset.mag));if(ids.length)orderFoods(ids);else notify('Отметьте хотя бы один продукт.')},
 root:id=>go(id,'',true),back:()=>window.atlasBack(),close:closeSheet,
 form:id=>{current.id=String(id);redraw()},
 portion:id=>{portion=id;current.portion=id;redraw()},
 star:id=>{if(write(s=>{if(s.stars[id])delete s.stars[id];else s.stars[id]=true}))redraw()},
 price:editPrice,eat:id=>eatForm(id),buy:id=>{const existing=state.shop.find(x=>x.vid==id&&!x.bought);buyForm(id,existing)},
 resetprice:id=>{if(write(s=>delete s.prices[priceKey(V[id])])){closeSheet();redraw();notify('Восстановлена справочная цена')}},
 picker:picker,pick:id=>{const mode=modal.mode;closeSheet();if(mode==='shop')doAction.buy(id);else eatForm(id)},
 shopfilter:id=>{shopFilter=id;redraw()},buyedit:id=>{let e=state.shop.find(x=>x.id===id);buyForm(e.vid,e)},
 bought:id=>{if(write(s=>{const x=s.shop.find(x=>x.id===id);const old=s.shop.find(y=>y.id!==x.id&&y.vid==x.vid&&y.bought!==x.bought);if(old&&!x.bought){old.qty=x.qty||old.qty;s.shop=s.shop.filter(y=>y.id!==x.id)}else if(old){old.qty=old.qty||x.qty;s.shop=s.shop.filter(y=>y.id!==x.id)}else{x.bought=!x.bought}})){redraw();notify('Список обновлён')}},
 delshop:id=>confirmDelete('Удалить покупку?',s=>{s.shop=s.shop.filter(x=>x.id!==id)}),
 editmeal:id=>{const e=state.journal.find(x=>x.id===id);eatForm(e.vid,e)},
 delmeal:id=>confirmDelete('Удалить запись?',s=>{s.journal=s.journal.filter(x=>x.id!==id)}),
 confirmdel:()=>{const op=modal.remove;if(write(op)){closeSheet();redraw();notify('Удалено')}},
 daynote:()=>sheet('Заметка дня','<form id="noteform"><label>'+safe(day)+'<textarea id="daytext" maxlength="2000">'+safe(state.notes[day]||'')+'</textarea></label>'+formEnd('Сохранить заметку'),{type:'note'}),
 profile:profileForm,range:id=>{balanceRange=id;redraw()}
};
function confirmDelete(title,op){sheet(title,'<p>Запись будет удалена с этого устройства.</p><div class="actions">'+btn('Отмена','close')+btn('Удалить','confirmdel','','primary')+'</div>',{type:'confirm',remove:op})}
document.addEventListener('click',ev=>{if(ev.target===$('#overlay')){closeSheet();return}const n=ev.target.closest('button');if(!n)return;if(n.dataset.route){go(n.dataset.route,n.dataset.id);return}const fn=doAction[n.dataset.do];if(fn)fn(n.dataset.id)});
document.addEventListener('input',ev=>{
 // Ручной ввод, правка записи и вес из сравнения не должны заменяться типовой порцией.
 if(ev.target.id==='grams'&&modal&&modal.type==='eat')modal.autoPortion=false;
 if(ev.target.id.startsWith('porridge-'))updatePorridge();
 if(ev.target.id==='portion-grams')updatePortionMass(ev.target.value);
 if(ev.target.id==='search'){foodQuery=ev.target.value;$('#results').innerHTML=catalogResults()}
 if(ev.target.id==='pickq')pickResults(ev.target.value);
});
document.addEventListener('change',ev=>{const el=ev.target;if(el.id==='profile'||el.id==='activity'){const key=$('#profile').value,level=Number(($('#activity')||{}).value)||0;const rows=adultRows[adultBase(key)];$('#activityFields').innerHTML=activityFields(key,rows?Math.min(level,rows.length-1):0);if(el.id==='activity'&&$('#activity'))$('#activity').focus()}if(el.id==='group'){foodGroup=el.value;$('#results').innerHTML=catalogResults()}if(el.id==='day'){if(dateOK(el.value)&&el.value<=localDay()){day=el.value;redraw()}else{el.value=day;notify('Выберите сегодняшний или прошедший день.')}}if(el.id==='observationFood'){observationFood=Number(el.value);redraw()}if(el.id==='mealvariant'&&modal&&modal.autoPortion)$('#grams').value=V[el.value].portion_g});
document.addEventListener('submit',ev=>{
 ev.preventDefault();if(!modal)return;
 const type=modal.type;if(type==='cycle')return cycleSave();let op=null,msg='',mealDay;
 // Enter в расчёте не должен сохранить исходные 40 г или прежнюю массу при правке.
 if(type==='eat' && +modal.vid===168933 && $('#porridge').open)
  return err('Подставьте массу крупы или сверните расчёт, чтобы оставить введённую массу.');
 if(type==='price'){const x=inputNum('cost'),date=$('#pdate').value;if(!Number.isFinite(x)||x<0||x>1e8)return err('Введите цену от 0 до 100 000 000 ₸.');if(!dateOK(date))return err('Укажите дату цены.');let v=V[modal.vid],price={value:x,unit:$('#punit').value,place:$('#place').value.trim()||'Моя запись',date,personal:true};op=s=>{s.prices[priceKey(v)]=price};msg='Цена сохранена'}
 if(type==='eat'){const g=portionGrams($('#grams').value),d=$('#edate').value,time=$('#etime').value;if(g===null)return err(massError);if(!dateOK(d)||d>localDay())return err('Укажите сегодняшний или прошедший день.');if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return err('Введите время.');const id=modal.id,e={id:id||stamp(),vid:Number($('#mealvariant').value),g,date:d,time,note:$('#enote').value.trim()};op=s=>{if(id)s.journal=s.journal.map(x=>x.id===id?e:x);else s.journal.push(e)};mealDay=d;msg='Запись сохранена в дневнике'}
 if(type==='buy'){const vid=Number(modal.vid),id=modal.id,qty=$('#bqty').value.trim();op=s=>{if(id)s.shop.find(e=>e.id===id).qty=qty;else if(!s.shop.some(x=>x.vid===vid&&!x.bought))s.shop.push({id:stamp(),vid,qty,bought:false})};msg='Покупка сохранена'}
 if(type==='note'){const value=$('#daytext').value.trim(),key=day;op=s=>{if(value)s.notes[key]=value;else delete s.notes[key]};msg='Заметка сохранена'}
 if(type==='profile'){
  const key=$('#profile').value,profile=standardProfiles[key];
  if(!profile)return err('Выберите группу.');
  const activity=Number(($('#activity')||{}).value)||0;op=s=>{s.standard=key;s.profile=profile.micro;s.activity=activity};msg='Суточные нормы применены';
 }
 if(op&&write(op)){if(mealDay)day=mealDay;closeSheet();redraw();notify(msg)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal){e.preventDefault();closeSheet()}if(e.key==='Tab'&&modal){const focusables=Array.from($('#overlay').querySelectorAll('button,input,textarea,select,a[href],summary')).filter(el=>el.offsetParent);const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});

mountChrome();
render();
if(loadError)notify('Не удалось прочитать сохранённые данные.');
