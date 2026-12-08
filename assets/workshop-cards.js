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

function workshopCopy(text, links=[]) {
  // The sole emphasised food quantity in this approved copy is plain text when linked.
  return pilotParagraph(text.replace(/\*\*/g,''), links);
}

function ironCard() {
  const [role, foods, health] = ironText.sections;
  const comparison = deferredDetails('Сравнить продукты по порции',()=>nutrientList(1089));
  const panels = [
    {id:'role',title:'Обзор',html:paper('Чем полезно железо',workshopCopy(role[0]))},
    {id:'foods',title:'Источники',html:paper('Где искать в еде',workshopCopy(foods[0]))+
      [172421,175194,170556].map(id=>foodrow(id)).join('')+comparison},
    {id:'pair',title:'Усвоение',html:paper('С чем подать чечевицу',workshopCopy(foods[1],[
      ['сладкого перца','food',170108],['варёной чечевицы','food',172421],['Витамин C','vit','C']]))+
      btn('Чечевицу и перец в покупки','pairbuy','','primary')},
    {id:'health',title:'Запасы',html:paper('Когда стоит проверить запасы',workshopCopy(health[0],[
      ['месячные','topic','menses']]))+listrow('Если выявлен дефицит железа','Питание и лечение','topic','defiron')},
    {id:'norm',title:'Нормы',html:workshopNorm('1089')}
  ];
  return '<article class="pilot-vit workshop-detail">'+
    workshopCover('Минералы','Железо','vit-C.webp','Варёная чечевица со свежим сладким перцем',680,327)+
    workshopTabs(panels)+paper('Железо в дневнике',workshopCopy(health[1]))+
    workshopReferences(ironText.sources)+'</article>';
}
