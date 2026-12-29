'use strict';
const vitaminScenes = {
 D: {label:'Кости и мышцы',plate:'Яйцо вкрутую и йогурт с тыквенными семечками',height:365,
     options:[['Яйцо',173424],['Горбуша',172001],['Сельдь',175117],['Форель',175155]]},
 C: {label:'Защита тканей',plate:'Чечевица со свежим перцем и петрушкой',height:327,
     options:[['Перец',170108],['Киви',168153],['Апельсин',169097]]},
 A: {label:'Сумеречное зрение',plate:'Морковь и салат из тёртой моркови с йогуртом',height:327}
};

// The role and cautions are always visible. Only follow-up questions are folded.
function pilotParagraph(text,links){
 // Explicit anchors in approved copy, no automatic linking of every occurrence.
 if(!links)return '<p>'+safe(text)+'</p>';
 let pos=0, parts=[];
 for(const [word,page,id] of links){
  const n=text.indexOf(word,pos);
  if(n<0)continue;
  parts.push(safe(text.slice(pos,n)));
  const button=route(safe(word),page,id,'inline-link');
  pos=n+word.length;
  // У кнопки собственная граница переноса. Знак остаётся рядом, вне текста ссылки.
  const mark=/^[.,!?…]+/.exec(text.slice(pos));
  if(mark){
   parts.push('<span class="inline-term">'+button+mark[0]+'</span>');
   pos+=mark[0].length;
  }else parts.push(button);
 }
 return '<p>'+parts.join('')+safe(text.slice(pos))+'</p>';
}

// Индексы абзацев из C сохраняются для ссылок и проверки источников.
function guideCopy(paragraphs,guide){
 const range=guide.listRange;
 return paragraphs.map((text,i)=>{
  const p=pilotParagraph(text,guide.links[i]), n=i+1;
  if(!range || n<range[0] || n>range[1])return p;
  return (n===range[0]?'<ul class="guide-list">':'')+'<li>'+p+'</li>'+(n===range[1]?'</ul>':'');
 });
}

function portionResult(vit,id){
 const v=V[id], unit=vit==='D'?'мкг':'мг';
 const n=val(v,vitamins[vit].fdc_nutrient_id);
 const value=n===null?'Для этой формы нет значения':num(n*v.portion_g/100,1)+' '+unit+' витамина '+vit;
 return foodrow(id,v.form+' · '+num(v.portion_g)+' г')+'<p>'+value+'</p>';
}
function portionOptions(vit){
 const opts=vitaminScenes[vit].options;
 const selected=opts.find(opt=>opt[1]===current.vitFood) || opts[0];
 const buttons=opts.map(([label,id])=>'<button type="button" data-do="vitPortion" data-id="'+id+'" aria-pressed="'+(id===selected[1])+'">'+label+'</button>').join('');
 return '<div class="vit-options" role="group" aria-label="Выбрать продукт">'+buttons+'</div>'+
        '<div class="vit-serving" aria-live="polite" aria-atomic="true">'+portionResult(vit,selected[1])+'</div>';
}
function changeVitaminPortion(id){
 const v=current.id;
 if(!vitaminScenes[v] || !vitaminScenes[v].options || !vitaminScenes[v].options.some(x=>x[1]===Number(id)))return;
 current.vitFood=Number(id);
 for(const button of $('.vit-options').querySelectorAll('button'))
  button.setAttribute('aria-pressed',String(button.dataset.id===id));
 $('.vit-serving').innerHTML=portionResult(v,Number(id));
}

function pilotVitamin(id){
 const b=pilotText[id], scene=vitaminScenes[id];
 const para=(key,links)=>pilotParagraph(b[key][1],links);
 const box=(key,links)=>paper(b[key][0],para(key,links));
 const safety='<section class="paper important"><h3>'+safe(b.safety[0])+'</h3>'+para('safety')+'</section>';
 const art='<img class="plate-art" src="vit-'+id+'.webp" alt="'+scene.plate+'" width="680" height="'+scene.height+'">';
 const head='<header class="vit-cover"><div><span>'+scene.label+'</span><h1>Витамин '+id+'</h1></div>'+art+'</header>';
 const compare=deferredDetails('Сравнить продукты по порции',()=>
   (id==='A'?explain('Здесь витамин A выражен в мкг RAE. Для суточных норм Казахстана в дневнике используется другой расчёт.'): '')+
   nutrientList(vitamins[id].fdc_nutrient_id));
 const refs=more('Материалы и источники','<div class="stack">'+b.sources.map(([title,url])=>link(title,url)).join('')+
   '</div>'+sources(['fdc'])+edablock(D.eda.vitamins[id]));
 let top, practice, footer;
 if(id==='D'){
  top=para('intro',[['Кальций','nut',1087]])+box('benefit',[['фосфора','nut',1091]])+
     more(b.hormone[0],para('hormone'));
  practice=box('plate',[['Натуральный йогурт','food',171284],['магний','nut',1090]])+
    paper('Сколько витамина D в порции',portionOptions('D'))+
    box('reserve')+safety;
  footer=listrow('Питание для костей','Как получить кальций с едой','topic','bones')+
     foodrow(170556,'Что добавят семечки к завтраку');
 }else if(id==='C'){
  top=para('intro')+box('benefit',[['витамину E','vit','E']]);
  practice=paper(b.plate[0],para('plate',[['чечевице','food',172421],['железо','nut',1089]])+
     portionOptions('C'))+more(b.cold[0],para('cold'))+safety;
  footer=listrow('Если выявлен дефицит железа','Как питание дополняет лечение','topic','defiron')+
     foodrow(173963);
 }else{
  top=para('intro')+box('benefit',[['беременности','topic','gest']])+safety;
  practice=paper(b.plate[0],para('plate',[['бета-каротин','nut',1107]])+
    foodrow(170393,'Бета-каротин · сырая морковь')+foodrow(173424,'Готовый витамин A · яйцо вкрутую'));
  footer=listrow('Питание для глаз','Роль витамина A в зрении','topic','vision')+
    [168449,168463,168626].map(i=>foodrow(i)).join('');
 }
 return '<article class="pilot-vit pilot-'+id+'">'+head+top+practice+compare+'<h2>По теме</h2>'+footer+refs+'</article>';
}
document.addEventListener('error',e=>{
 if(e.target.classList && e.target.classList.contains('plate-art')) e.target.hidden=true;
},true);
