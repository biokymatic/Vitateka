'use strict';
// РК № 69-НҚ. В основной строке последовательно указаны ккал, белки, жиры, углеводы.
// Таблицы 22–25 используют иные возрастные границы, чем таблицы 26–27.
const standardProfiles={};
function standard(key,label,micro,macros,fiber,group,limit=true){
 standardProfiles[key]={label,micro,macros,fiber,group,limit};
}
const workday='I группа · преимущественно умственный труд, КФА 1,4';
const elder='Возрастная норма · таблица 25';
const childGroup='Возрастная норма · таблица 22';
for(const [sex,label] of [['f','Женщины'],['m','Мужчины']]){
 const f=sex==='f';
 const young=f?[1950,59,59,298]:[2450,74,74,374];
 const adult=f?[1900,57,57,290]:[2350,71,71,358];
 const senior=f?[2100,63,63,320]:[2400,72,72,366];
 const older=f?[2000,60,60,305]:[2200,66,66,336];
 for(const [id,range,ref,macro,fiber,desc] of [
  ['19','19–29 лет','19–50 лет',young,f?25:38,workday],
  ['30','30–50 лет','19–50 лет',adult,f?25:38,workday],
  ['51','51–59 лет','51–70 лет',adult,f?21:30,workday],
  ['60','60–70 лет','51–70 лет',senior,f?21:30,elder],
  ['71','71–74 года','старше 70 лет',senior,f?21:30,elder],
  ['75','75 лет и старше','старше 70 лет',older,f?21:30,elder]
 ])standard(sex+id,label+' · '+range,label+' '+ref,macro,fiber,desc);
}
const specialStages=[
 ['preg','Беременность','Беременные',[250,6,6,43],28],
 ['lact1','Кормление · 1–6 мес.','Кормящие',[500,17,16,72],29],
 ['lact2','Кормление · 7–12 мес.','Кормящие',[500,13,16,76],29]
];
for(const [k,title,micro,add,fiber] of specialStages){
 for(const [age,label,base] of [['19','19–29 лет','f19'],['30','30–59 лет','f30']]){
  const values=standardProfiles[base].macros.map((n,i)=>n+add[i]);
  standard(k+age,title+' · '+label,micro,values,fiber,workday+' · с прибавкой по таблице 24');
 }
}
const youngProfiles=[
 ['baby1','До 6 месяцев','Младенцы 0–6 мес.',[740,13,48,65],null,false],
 ['baby2','6–11 месяцев','Младенцы 6–12 мес.',[1100,22,48,146],null,false],
 ['child1','1 год','Дети 1–3 года',[1200,30,49,159],19,false],
 ['child2','2–3 года','Дети 1–3 года',[1400,39,50,200],19],
 ['child4','4–6 лет','Дети 4–6 лет',[1800,50,60,266],25],
 ['child7','7–8 лет','Дети 7–10 лет',[2100,63,65,315],25],
 ['boy9','Мальчики · 9–10 лет','Дети 7–10 лет',[2100,63,65,315],31],
 ['girl9','Девочки · 9–10 лет','Дети 7–10 лет',[2100,63,65,315],26],
 ['boy11','Мальчики · 11–13 лет','Юноши 10–18 лет',[2500,75,78,375],31],
 ['boy14','Юноши · 14 лет','Юноши 10–18 лет',[2500,75,78,375],38],
 ['boy15','Юноши · 15–18 лет','Юноши 10–18 лет',[3000,90,93,450],38],
 ['girl11','Девушки · 11–18 лет','Девушки 10–18 лет',[2400,72,75,360],26]
];
for(const [k,title,micro,macro,fiber,limit] of youngProfiles)standard(k,title,micro,macro,fiber,childGroup,limit);
const childMinerals=[
 [400,200,30,5,2,90,6,200,null,null,.3],
 [500,500,70,10,4,90,10,250,null,null,.5],
 [700,400,80,10,5,90,17,350,400,1,.8],
 [800,500,100,10,5,90,22,450,600,1.2,1.1],
 [1000,800,200,12,8,120,24,700,900,1.2,1.7],
 [1300,1200,300,15,10,150,40,800,2000,1.5,2.1],
 [1300,1200,300,20,8,150,40,850,2000,1.5,2.1]
];
for(const [index,profile] of Object.keys(atlasData.kz_vitamin_reference.daily_values).slice(0,7).entries())atlasData.minerals_ref[profile]=childMinerals[index];
atlasData.sources.normTables={title:'МЗ РК · полные таблицы 22–27 и 4.4.1',url:'https://academypm.org/wp-content/uploads/2023/07/MR-Normy-fiziol-potrebnostej-FINAL.pdf'};
atlasData.sources.saturated={title:'ВОЗ · насыщенные жиры для взрослых и детей с 2 лет',url:'https://www.who.int/publications/i/item/9789240073630'};
function standardForm(){
 const groups=[['Взрослые',Object.keys(standardProfiles).filter(k=>/^[fm][0-9]/.test(k))],['Беременность и кормление',Object.keys(standardProfiles).filter(k=>/^(preg|lact)/.test(k))],['Дети и подростки',youngProfiles.map(x=>x[0])]];
 const rows=groups.map(([name,keys])=>'<optgroup label="'+name+'">'+options(keys.map(k=>[k,standardProfiles[k].label]),state.standard)+'</optgroup>').join('');
 sheet('Суточные нормы','<form id="profileform"><label>Группа по нормам Казахстана<select required id="profile"><option value="">Выберите группу</option>'+rows+'</select></label>'+'<div id="activityFields">'+activityFields(state.standard,state.activity)+'</div>'+explain('Групповые нормы МЗ РК. Выбранный профиль применяется к просмотру всех дней.')+formEnd('Применить нормы'),{type:'profile'});
}
function stdFor(key){
 const p=selectedStandard(state.standard,state.activity);if(!p)return null;
 const macroIndex=[1008,1003,1004,1005].indexOf(Number(key));
 if(macroIndex!==-1)return p.macros[macroIndex];
 if(+key===1079)return p.fiber;
 if(+key===1258&&p.limit)return p.macros[0]*.1/9;
 return null;
}
const activityNames=['I · очень лёгкая, КФА 1,4','II · лёгкая, КФА 1,6','III · умеренная, КФА 1,9','IV · тяжёлая, КФА 2,2','V · очень тяжёлая, КФА 2,4'];
const adultRows={
 f19:[[1950,59,59,298],[2200,69,68,327],[2600,81,81,387],[3000,90,90,458]],
 f30:[[1900,57,57,290],[2150,67,67,320],[2550,80,79,379],[2950,89,89,450]],
 m19:[[2450,74,74,374],[2800,88,87,417],[3300,103,103,491],[3850,125,124,558],[4200,142,140,593]],
 m30:[[2350,71,71,358],[2700,84,84,402],[3200,100,100,476],[3700,120,119,537],[4050,137,135,572]]
};
function adultBase(key){
 if(!key)return '';
 if(/^[mf](19|30|51)$/.test(key))return key.replace('51','30');
 if(/^(preg|lact[12])(19|30)$/.test(key))return 'f'+key.slice(-2);
 return '';
}
function selectedStandard(key,level){
 const p=standardProfiles[key],base=adultBase(key);
 if(!p||!base)return p;
 const table=adultRows[base],i=Number(level)||0,valid=table[i]?i:0;
 const macros=table[valid].map((n,j)=>n+p.macros[j]-table[0][j]);
 return {...p,macros,group:activityNames[valid]+(base.startsWith('f')&&key!==base&&!key.startsWith('f')?' · с прибавкой по таблице 24':'')};
}
function activityFields(key,level){
 const base=adultBase(key),p=selectedStandard(key,level);
 if(!p)return explain('Выберите возрастную группу, чтобы увидеть нормы.');
 const choose=base?'<label>Привычная физическая нагрузка<select id="activity">'+options(adultRows[base].map((_,i)=>[i,activityNames[i]]),Math.min(Number(level)||0,adultRows[base].length-1))+'</select></label>'+explain('Учтите рабочее время, дорогу пешком, домашние дела и тренировки за обычную неделю. Группа характеризует среднюю нагрузку за сутки.'):'';
 return choose+'<div class="card sage"><b>'+num(p.macros[0],0)+' ккал в сутки</b><br><small>Белки '+p.macros[1]+' г · жиры '+p.macros[2]+' г · углеводы '+p.macros[3]+' г</small></div>';
}
