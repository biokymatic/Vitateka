'use strict';

// Each route keeps its own tab in the existing Back stack. Switching a panel
// only toggles visibility. The cover, food selection and focus stay mounted.
function workshopTabs(panels) {
  const active = panels.some(panel=>panel.id===current.detailTab) ? current.detailTab : panels[0].id;
  const prefix = 'detail-'+current.p+'-'+current.id+'-';
  const buttons = panels.map(({id,title}) => {
    const selected = id === active;
    return '<button type="button" role="tab" data-do="detailTab" data-id="'+id+
      '" id="'+prefix+'tab-'+id+'" aria-selected="'+selected+'" aria-controls="'+prefix+id+
      '" tabindex="'+(selected ? '0' : '-1')+'">'+safe(title)+'</button>';
  });
  const contents = panels.map(({id,html})=>'<section class="detail-panel" role="tabpanel" tabindex="0" id="'+
    prefix+id+'" aria-labelledby="'+prefix+'tab-'+id+'"'+(id===active?'':' hidden')+'>'+html+'</section>');
  return '<div class="detail-tabs" role="tablist" aria-label="Разделы карточки">'+
    buttons.join('')+'</div>'+contents.join('');
}

function selectDetailTab(id) {
  const list = document.querySelector('.detail-tabs');
  if (!list) return;
  const buttons = [...list.querySelectorAll('[role="tab"]')];
  if (!buttons.some(button=>button.dataset.id===id)) return;
  current.detailTab = id;
  for (const button of buttons) {
    const selected = button.dataset.id===id;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
}

document.addEventListener('keydown', e => {
  const tab = e.target.closest && e.target.closest('.detail-tabs [role="tab"]');
  if (!tab) return;
  const siblings = [...tab.parentElement.querySelectorAll('[role="tab"]')];
  const at = siblings.indexOf(tab);
  let next;
  switch(e.key) {
    case 'ArrowRight': next = (at+1) % siblings.length; break;
    case 'ArrowLeft': next = (at-1+siblings.length) % siblings.length; break;
    case 'Home': next = 0; break;
    case 'End': next = siblings.length-1; break;
    default: return;
  }
  e.preventDefault();
  selectDetailTab(siblings[next].dataset.id);
  siblings[next].focus();
});

function workshopReferences(items) {
  return more('Материалы и источники', '<div class="stack">'+
    items.map(([title,url])=>link(title,url)).join('')+'</div>'+sources(['fdc']));
}

function workshopNorm(id) {
  const standard = selectedStandard(state.standard,state.activity);
  const profile = standard ? standard.micro : state.profile;
  const mineral = minRef[id];
  let amount, unit;
  if (mineral) {
    const reference = D.minerals_ref[profile];
    if (reference && reference[mineral[0]]!=null) amount = reference[mineral[0]]*mineral[1];
    unit = amountUnit(Number(id));
  } else {
    const reference = D.kz_vitamin_reference.daily_values[profile];
    if (reference) amount = reference[vitRef[id]];
    unit = id==='A' ? 'мкг РЭ' : amountUnit(vitamins[id].fdc_nutrient_id);
  }
  const value = Number.isFinite(amount) ? '<strong class="norm-value">'+num(amount,2)+' '+unit+
    '</strong><p>'+safe(standard ? standard.label : 'Выбранный профиль дневника')+'</p>' :
    '<p>Выберите в дневнике свой профиль, чтобы увидеть суточную норму.</p>';
  return paper('Суточная потребность',value+
    route('Перейти в дневник','diary','','quiet')+sources(['normTables']));
}

function workshopCover(label, name, asset, alt, width, height) {
  return '<header class="vit-cover workshop-cover"><div><span>'+safe(label)+'</span><h1>'+
    safe(name)+'</h1></div><img class="plate-art" src="'+asset+'" alt="'+safe(alt)+'" width="'+width+'" height="'+height+'"></header>';
}

function workshopCopy(text, links) {
  return pilotParagraph(text, links).replace(/\*\*([^*<>]+)\*\*/g, '<strong>$1</strong>');
}

function workshopSection(section, links=[]) {
  return paper(section.title, section.paragraphs.map((text,i)=>workshopCopy(text,links[i])).join(''));
}

function mineralComparison(id) {
  return deferredDetails('Сравнить продукты по порции',()=>nutrientList(Number(id)));
}

function mineralScreen(id, asset, alt, panels, foot='') {
  const isIron = id==='1089';
  return '<article class="pilot-vit workshop-detail">'+workshopCover('Минералы',translations[id],
    asset,alt,isIron?680:296,isIron?327:270)+workshopTabs(panels)+foot+
    workshopReferences(mineralText[id].sources)+'</article>';
}

function ironCard() {
  const [role, foods, health] = mineralText['1089'].sections;
  const panels = [
    {id:'role',title:'Обзор',html:workshopSection(role)},
    {id:'foods',title:'Источники',html:paper(foods.title,workshopCopy(foods.paragraphs[0]))+
      [172421,175194,170556].map(id=>foodrow(id)).join('')+mineralComparison('1089')},
    {id:'pair',title:'Усвоение',html:paper('С чем подать чечевицу',workshopCopy(foods.paragraphs[1],[
      ['сладкого перца','food',170108],['варёной чечевицы','food',172421],['Витамин C','vit','C']]))+
      btn('Чечевицу и перец в покупки','pairbuy','','primary')},
    {id:'health',title:'Запасы',html:paper(health.title,workshopCopy(health.paragraphs[0],[
      ['месячные','topic','menses']]))+listrow('Если выявлен дефицит железа','Питание и лечение','topic','defiron')},
    {id:'norm',title:'Нормы',html:workshopNorm('1089')}
  ];
  return mineralScreen('1089','vit-C.webp','Варёная чечевица со свежим сладким перцем',panels,
    paper('Железо в дневнике',workshopCopy(health.paragraphs[1])));
}

function calciumAnswer(density, volume) {
  if ([density,volume].some(value=>value.trim()==='' || !Number.isFinite(Number(value)) || Number(value)<0))
    return 'Введите содержание кальция и объём порции.';
  const amount=Number(density)*Number(volume)/100;
  if (!Number.isFinite(amount)) return 'Проверьте значения на упаковке и объём порции.';
  return num(amount,2)+' мг кальция';
}

function calciumMeasure() {
  const density=current.calciumDensity ?? '120', volume=current.calciumVolume ?? '200';
  return '<div class="measure-fields">'+
    '<label>Кальций на 100 мл, мг<input type="number" inputmode="decimal" step="any" min="0" id="calcium-density" value="'+safe(density)+'"></label>'+
    '<label>Ваша порция, мл<input type="number" inputmode="decimal" step="any" min="0" id="calcium-serving" value="'+safe(volume)+'"></label></div>'+
    '<output id="calcium-result" for="calcium-density calcium-serving" aria-live="polite">'+safe(calciumAnswer(density,volume))+'</output>';
}

function calciumCard() {
  const [role, foods, label, bone] = mineralText['1087'].sections;
  const panels = [
    {id:'role',title:'Обзор',html:workshopSection(role,[[['фосфором','nut',1091]]])},
    {id:'foods',title:'Продукты',html:workshopSection(foods,[
      [['натурального йогурта','food',171284],['сардины','food',175139],['тофу','food',172475]],
      [['шпинате','food',168462],['брокколи','food',170379],['витамин D','vit','D']]])+mineralComparison('1087')},
    {id:'label',title:'Этикетка',html:paper(label.title,calciumMeasure()+workshopCopy(label.paragraphs[0]))+
      foodrow(171284)},
    {id:'health',title:'Кости',html:workshopSection(bone)+
      listrow('Кости после менопаузы','Питание и повседневная нагрузка','topic','postbone')+
      listrow('Питание при беременности','Потребности в этот период','topic','gest')},
    {id:'norm',title:'Норма',html:workshopNorm('1087')}
  ];
  return mineralScreen('1087','food-171284.webp','Натуральный йогурт',panels);
}

function magnesiumShopping() {
  const picked=current.magnesiumFoods || [];
  const items=[170556,170567,170162].map(id=>{
    const food=F[V[id].food_id];
    return '<label class="check ingredient">'+pic(food)+'<span>'+safe(food.name)+'</span>'+
      '<input type="checkbox" data-mag="'+id+'"'+(picked.includes(id)?' checked':'')+'></label>';
  });
  return paper('Что добавить в кашу?',items.join('')+btn('В список покупок','magbuy','','primary'));
}

function magnesiumCard() {
  const [role, foods, cramps, studies] = mineralText['1090'].sections;
  const panels = [
    {id:'role',title:'Обзор',html:workshopSection(role,[[['калий','nut',1092],['кальций','nut',1087]]])},
    {id:'foods',title:'В тарелке',html:workshopSection(foods,[
      [['тыквенные семечки','food',170556],['фасоль','food',175194],['гречку','food',170686]]])+
      magnesiumShopping()+mineralComparison('1090')},
    {id:'cramps',title:'Судороги',html:workshopSection(cramps)+
      listrow('Питание для мышц','Источники энергии и белка','topic','muscles')},
    {id:'studies',title:'Сон и давление',html:workshopSection(studies)+
      listrow('Артериальное давление','Повседневный рацион','topic','bp')},
    {id:'norm',title:'Норма',html:workshopNorm('1090')}
  ];
  return mineralScreen('1090','food-170556.webp','Сушёные очищенные тыквенные семечки',panels);
}

document.addEventListener('input',e=>{
  if (e.target.id!=='calcium-density' && e.target.id!=='calcium-serving') return;
  current.calciumDensity=$('#calcium-density').value;
  current.calciumVolume=$('#calcium-serving').value;
  $('#calcium-result').textContent=calciumAnswer(current.calciumDensity,current.calciumVolume);
});

document.addEventListener('change',e=>{
  if (e.target.matches('[data-mag]'))
    current.magnesiumFoods=Array.from(document.querySelectorAll('[data-mag]:checked'),el=>Number(el.dataset.mag));
});
