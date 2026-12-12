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

// Each example describes a specific food variant. Only the mass is editable.
// The values and units come from the same records as the diary.
const carbohydrateExamples = {
  1005: {
    vid:170686, grams:150, fields:[1005,1079,2000,1009],
    links:[[['варёной гречки','food',170686]],[['крахмала','nut',1009],['глюкозы','nut',1011]]],
    secondLinks:[[['клетчатки','nut',1079]]],
    note:'Клетчатка и сахара входят в общую строку. Количество крахмала для этой гречки не указано. По остатку его точно не определить.',
    question:'Как считают углеводы в справочнике?',
    detail:'Из 100 г продукта вычитают массу воды, белка, жира, минерального остатка и, если он есть, спирта. Клетчатка остаётся в числе углеводов. Усвоится только часть этого количества. Инсулин помогает мышцам использовать глюкозу и запасать её.'
  },
  1079: {
    vid:173757, grams:50, fields:[1079,1005],
    links:[[['варёного нута','food',173757]],[['воду','nut',1051]]],
    secondLinks:[[['чёрной смородины','food',173963]]],
    note:'Укажите вес варёного нута в своей тарелке. Бульон и остальные ингредиенты супа сюда не входят.',
    question:'Все волокна действуют одинаково?',
    detail:'Одни волокна образуют с водой густой гель, другие бактерии кишечника легко расщепляют. Эти свойства могут сочетаться. В исследованиях при запоре некоторые добавки с волокнами помогали сделать стул регулярнее, но порой усиливали газообразование.'
  },
  1009: {
    vid:169704, grams:150, fields:[1009,1011],
    links:[[['бурого риса','food',169704],['Глюкозу','nut',1011]]],
    note:'В рисе указано 0 г свободной глюкозы. Глюкоза, которая высвободится из крахмала при пищеварении, в эту строку не входит.',
    related:1079,
    question:'Что называют устойчивым крахмалом?',
    detail:'Часть крахмала проходит через тонкую кишку без расщепления и ведёт себя как пищевые волокна. В толстой кишке её могут использовать бактерии. Сколько такого крахмала в этой порции, по общей цифре узнать нельзя.'
  },
  1010: {
    vid:170393, grams:80, fields:[1010,2000],
    links:[[['сырой моркови','food',170393]],[['глюкозу','nut',1011],['фруктозу','nut',1012]]],
    note:'Здесь учтена сама морковь. В строку «Сахара, всего» уже входит её сахароза.',
    question:'Что значит «без добавления сахара»?',
    detail:'Если в сок не добавляли сахар, в нём всё равно есть сахара из плодов. ВОЗ относит их к свободным. К этой же группе относятся сахара мёда, сиропов и сахар, добавленный при приготовлении. Общее количество сахаров включает ещё и те, что находятся внутри целых плодов или в молоке.'
  },
  1011: {
    vid:174683, grams:100, fields:[1011,1012,1010,2000],
    links:[[['винограда','food',174683],['фруктоза','nut',1012],['сахарозы','nut',1010]],[['крахмала','nut',1009]]],
    note:'Все значения относятся к ягодам. По этим граммам нельзя предсказать показание глюкометра или рассчитать дозу инсулина.'
  },
  1012: {
    vid:171688, grams:150, fields:[1012,1079,2000],
    links:[[['яблока с кожурой','food',171688],['клетчатки','nut',1079]]],
    note:'Взвесьте съедобную часть яблока с кожурой. Для сока этот расчёт не подходит.',
    related:1010,
    question:'Всасывание и наследственная непереносимость',
    detail:'Когда фруктоза не полностью всасывается в кишечнике, может появиться вздутие. При редкой наследственной непереносимости нарушена дальнейшая переработка фруктозы. Это опасно для печени и почек. При подозрении на такое заболевание нужна срочная консультация врача.'
  },
  1013: {
    vid:172217, grams:200, fields:[1013,1005,1003],
    links:[[['цельного молока','food',172217]]],
    secondLinks:[[['молочные белки','nut',1003]]],
    note:'Это обычное молоко. Даже безлактозное коровье молоко опасно при аллергии на молочный белок.',
    question:'Почему лактозы больше, чем углеводов?',
    detail:'Лактозу определяют отдельно, а общее количество углеводов получают по разности. Такие оценки могут расходиться. В этой записи расхождение есть уже в справочнике. Витатека показывает обе исходные оценки.'
  }
};

function portionComposition(example, text) {
  const g=portionGrams(text);
  if (g===null) return safe(massError);
  const rows=[{vid:example.vid,g}];
  return example.fields.map(id=>{
    const result=balance(rows,id);
    const value=result.known ? balanceText(result.sum,2,false)+' '+amountUnit(id) : 'нет данных';
    return '<span class="line"><span>'+safe(translations[id])+'</span><b class="num">'+safe(value)+'</b></span>';
  }).join('');
}

function updateCarbohydratePortion(text) {
  current.carbGrams=text;
  $('#carb-result').innerHTML=portionComposition(carbohydrateExamples[current.id],text);
}

function openPortionMeal() {
  const input=$('#carb-grams');
  if (portionGrams(input.value)===null) {
    input.focus();
    return;
  }
  // Keep the original decimal text. Nothing is written before explicit confirmation.
  eatForm(carbohydrateExamples[current.id].vid,null,input.value.trim());
}

function carbohydratePortion(id, example) {
  const text=current.carbGrams===undefined ? String(example.grams) : current.carbGrams;
  const target=stdFor(id);
  const standard=selectedStandard(state.standard,state.activity);
  const norm=target ? explain('Суточная норма для вашего профиля — '+num(target,2)+' г. '+standard.label+'.'+
    (id==='1005'?' Сравнение с общими углеводами приблизительное.':'')) : '';
  return foodrow(example.vid)+paper('Состав порции',
    '<div class="measure-fields">'+entryField('carb-grams','Масса съедобной части, г','text',text,
      'inputmode="decimal" maxlength="9" aria-describedby="carb-result"')+'</div>'+
    '<output id="carb-result" for="carb-grams" aria-live="polite" aria-atomic="true">'+
    portionComposition(example,text)+'</output><p>'+safe(example.note)+'</p>'+norm+
    '<div class="actions">'+btn('Внести в дневник','portionMeal','','primary')+'</div>');
}

const broccoliLactoseNote='У сырой брокколи в американской таблице указано 0,21 г лактозы на 100 г, а в британском анализе другого образца — менее 0,1 г. Дневник использует американскую запись. По одной этой цифре исключать брокколи из рациона не стоит.';

function carbohydrateFoods(id) {
  const rows=rankedPortions(id), row=v=>portionRow(v,id);
  if (id===1013) {
    const dairy=v=>v.id===172217 || v.id===171257;
    return paper('Молочные продукты',rows.filter(dairy).map(row).join(''))+
      paper('Другие записи справочника',explain(broccoliLactoseNote)+
        explain('Для хлеба приведён один промышленный образец. Уточните состав своего хлеба на упаковке.')+
        rows.filter(v=>!dairy(v)).map(row).join(''));
  }
  return paper('Сравнить порции',
    explain('Сверяйте вес и способ приготовления. Здесь показаны продукты, для которых указано количество больше нуля.'))+
    rows.slice(0,3).map(row).join('')+
    (rows.length>3?deferredDetails('Ещё продукты',()=>rows.slice(3).map(row).join('')):'');
}

function carbohydrateCard(id) {
  const example=carbohydrateExamples[id], article=carbohydrateText[id], food=F[V[example.vid].food_id];
  const [first,second]=article.sections;
  const details=example.question ? more(example.question,workshopCopy(example.detail)+
    (example.related?nutrientButton(example.related):'')) : '';
  const inPortion=id==='1013';
  const panels=[
    {id:'role',title:'Обзор',html:workshopSection(first,example.links)+workshopSection(second,example.secondLinks)+(inPortion?'':details)},
    {id:'portion',title:'Порция',html:carbohydratePortion(id,example)+(inPortion?details:'')},
    {id:'foods',title:'Продукты',html:carbohydrateFoods(Number(id))}
  ];
  return '<article class="pilot-vit workshop-detail">'+workshopCover('Нутриенты',translations[id],
    'food-'+food.id+'.webp',food.name,296,270)+workshopTabs(panels)+workshopReferences(article.sources)+'</article>';
}
