'use strict';
const atlasData = window.ATLAS;
const articleSources = {
  dadali: ['Лекторий ГЦОЗ · В. А. Дадали о витаминах и микроэлементах','https://gcmp.ru/doc_vitamins/'],
  adhesions: ['NIDDK · спайки после воспаления или операции','https://www.niddk.nih.gov/health-information/digestive-diseases/abdominal-adhesions'],
  insulin: ['NIDDK · инсулинорезистентность и предиабет','https://www.niddk.nih.gov/health-information/diabetes/overview/what-is-diabetes/prediabetes-insulin-resistance'],
  adrenal: ['Endocrine Society · надпочечники','https://www.endocrine.org/patient-engagement/endocrine-library/adrenal-insufficiency'],
  digestion: ['NIDDK · как работает пищеварение','https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works'],
  reflux: ['NIDDK · питание при рефлюксе','https://www.niddk.nih.gov/health-information/digestive-diseases/acid-reflux-ger-gerd-adults/eating-diet-nutrition']
};
for (const [key,[title,url]] of Object.entries(articleSources)) atlasData.sources[key]={title,url};
const organs='Для органов и систем', conditions='При заболеваниях и состояниях', womens='Питание для женщин';
function addArticle(id,section,title,text,practice,scope,source_ids,food_relations,edges) {
 atlasData.diet_topics[id]={section,title,text,practice,scope,source_ids,food_relations,review:'Справочный материал. Клиническая рецензия пока не проводилась.'};
 for(const f of Object.keys(food_relations))atlasData.food_variants[f].topic_ids.push(id);
 for(const e of edges)atlasData.crosslinks.push([id,e]);
}
const articles=atlasData.diet_topics;
articles.menses.title='Ритм цикла';
articles.bones.title='Кости';
Object.assign(articles.stomach,{
 text:'Желудок принимает пищу, перемешивает её с желудочным соком и понемногу передаёт дальше в кишечник. Здесь начинается переваривание белка. Один и тот же продукт может ощущаться по-разному в зависимости от порции, текстуры и того, с чем его съели.',
 practice:'Для завтрака попробуйте овсяную кашу с ягодами, к обеду — запечённую тыкву или суп. Выберите привычную порцию и удобную текстуру. Если варёные овощи сегодня приятнее сырых, их можно использовать в том же блюде.',
 scope:'Если тяжесть или изжога повторяются, запишите время еды, порцию и ощущения. В разделе о рефлюксе можно отдельно прочитать о времени ужина и индивидуальной переносимости.',
 source_ids:[...articles.stomach.source_ids,'digestion','reflux']
});
articles.renal.text='Почки фильтруют кровь, выводят лишнюю воду и помогают сохранять баланс солей. В обычном меню основной источник натрия часто скрывается в готовой еде — хлебе, сыре, колбасе и соусах.';
articles.hair.text='Волос растёт из фолликула в коже. Основу волоса составляет белок кератин. Регулярные источники белка в рационе дают строительный материал для растущих волос.';
articles.reproduction.text='Работа яичников и смена фаз цикла связаны с гормональными сигналами мозга. Для этой системы важна доступность энергии. Если расход на тренировки долго превышает поступление с едой, цикл может измениться.';
articles.endo.text='При эндометриозе ткань, похожая на слизистую матки, растёт за её пределами. Боль иногда меняется в течение цикла и может мешать сну, работе или обычным делам. В дневнике удобно отметить, когда это произошло и как долго продолжалось.';
articles.pcos.text='Синдром поликистозных яичников связан с изменениями гормональной регуляции. Овуляция может происходить реже, а интервалы между менструациями — меняться. У части людей со СПКЯ также снижается чувствительность тканей к инсулину.';
addArticle('adhesions',womens,'Спайки малого таза','Спайки — это перемычки из соединительной ткани между поверхностями органов. Они могут образоваться после операции или воспаления. Иногда о них узнают случайно. По характеру боли определить наличие спаек невозможно.','Для приёма запишите, когда начались ощущения, какие операции и воспалительные заболевания были раньше. Возьмите имеющиеся выписки. В дневнике можно отметить, мешала ли боль ходить, спать или есть.','Питание подбирают по переносимости. Диета не растворяет спайки. Сильная боль в животе вместе с рвотой, вздутием и задержкой стула или газов требует срочной медицинской помощи.',['adhesions'],{},['endo']);
addArticle('insulin',conditions,'Инсулинорезистентность','Инсулин помогает клеткам использовать глюкозу после еды. При инсулинорезистентности мышцы, печень и жировая ткань слабее отвечают на его сигнал. Некоторое время поджелудочная железа может компенсировать это, выделяя больше инсулина.','Вариант завтрака — овсянка, натуральный йогурт и горсть ягод. Размер порции и любимые добавки можно сохранить в дневнике. Так проще увидеть, какие завтраки удобно повторять.','Перепады аппетита или сонливость сами по себе не указывают на диагноз. Врач оценивает факторы риска и результаты анализов, в том числе глюкозу крови и гликированный гемоглобин.',['insulin'],{173905:'Основа каши',171284:'Несладкая добавка',171711:'Ягоды к завтраку'},['pcos','t2']);
// Связи у ранее существовавшей темы уже частично присутствуют в базе.
for(const [key,ref] of Object.entries(topicReferences)){
 if(!atlasData.sources[key])atlasData.sources[key]=ref;
}
for(const [id,guide] of Object.entries(topicGuides)){
 // У существующей темы сохраняется её раздел, в том числе для заболеваний.
 const section=articles[id] ? articles[id].section : organs;
 articles[id]={section,...guide,review:'Справочный материал. Клиническая рецензия пока не проводилась.'};
 for(const vid of Object.keys(guide.food_relations)){
  const targets=atlasData.food_variants[vid].topic_ids;
  if(!targets.includes(id))targets.push(id);
 }
 for(const dest of guide.related){
  if(!atlasData.crosslinks.some(pair=>pair.includes(id)&&pair.includes(dest)))atlasData.crosslinks.push([id,dest]);
 }
}
addArticle('adrenals',organs,'Надпочечники','Небольшие железы над почками вырабатывают несколько гормонов. Кортизол участвует в ответе на нагрузку и регуляции уровня глюкозы. Альдостерон помогает организму регулировать натрий, калий и объём жидкости.','В обычном меню можно опираться на регулярные приёмы пищи. Особого продукта для «подзарядки» надпочечников не существует. Если самочувствие меняется, запишите обстоятельства и время появления симптомов.','При диагностированной надпочечниковой недостаточности лечение и рекомендации по соли назначает врач. Самостоятельное изменение соли или добавок может не подходить.',['adrenal'],{},['renal']);
addArticle('reflux',conditions,'Питание при рефлюксе','Когда содержимое желудка возвращается в пищевод, может появляться изжога или кислый привкус во рту. У разных людей дискомфорт возникает в разных обстоятельствах.','Если симптомы чаще возникают лёжа, попробуйте закончить ужин хотя бы за три часа до сна. Запишите время еды и ощущения, чтобы обсудить повторяющиеся эпизоды.','При трудностях с глотанием или регулярной изжоге стоит обратиться к врачу. Ограничения в рационе подбирают по симптомам.',['reflux'],{},['stomach']);
const organIntro={
 gut:'В тонком кишечнике всасывается большая часть питательных веществ. В толстом кишечнике микробы используют часть пищевых волокон из растительной пищи.',
 bones:'Кость постоянно обновляется. Кальций и фосфор придают ей прочность, а белок формирует основу, в которой удерживаются минералы.',
 nerves:'Нервные клетки обмениваются сигналами. Жиры входят в состав их оболочек, а витамин B12 нужен для нормальной работы нервной системы.',
 hepatic:'Печень перерабатывает вещества, которые поступают после еды, и хранит часть витаминов. Она также вырабатывает желчь, необходимую для переваривания жиров.',
 thyroid:'Щитовидная железа вырабатывает гормоны, которые регулируют использование энергии тканями. Для их образования нужен йод.',
 skin:'Кожа удерживает влагу и защищает тело от внешней среды. Её клетки обновляются, а коллаген придаёт коже прочность.',
 teeth:'Эмаль покрывает зуб и защищает его при жевании. Для здоровья зубов важны состав еды и то, как часто в течение дня зубы контактируют с сахаром.'
};
articles.hepatic.text='В повседневном меню подойдут обычные блюда из овощей, бобовых, круп и рыбы. Стакан воды вместо привычной сладкой газировки — один конкретный шаг, который легко повторять.';
const topicArt={stomach:'stomach-drawing',bones:'bone-drawing',muscles:'muscle-drawing',thyroid:'thyroid-drawing',menses:'moon-phases'};
const topicMeals={stomach:['Еда на каждый день','stomach-plate'],insulin:['Собрать завтрак','breakfast-bowl'],pcos:['Идея сытного обеда','lentil-dish']};
const plainLinks=[
 [/витамин(?:а|ом|у|е)?\s+[CcСс](?![a-zа-яё])/iu,'vit','C'],
 [/витамин(?:а|ом|у|е)?\s+D(?![a-zа-яё])/iu,'vit','D'],
 [/кальци(?:й|я|ю|ем|и)/iu,'nut','1087'],[/желез(?:о|а|у|ом|е)(?![а-яё])/iu,'nut','1089'],
 [/магни(?:й|я|ю|ем|и)/iu,'nut','1090'],[/фосфор(?:а|ом|у|е)?(?![а-яё])/iu,'nut','1091']
];
function linkedText(value){
 const found=[];
 for(const [pattern,p,id] of plainLinks){
  if(current.p===p && current.id===id)continue;
  const match=pattern.exec(value);
  if(match)found.push({start:match.index,end:match.index+match[0].length,label:match[0],p,id});
 }
 found.sort((a,b)=>a.start-b.start);
 let end=0,html='';
 for(const m of found.slice(0,2)){
  html+=safe(value.slice(end,m.start))+route(safe(m.label),m.p,m.id,'inline-link');end=m.end;
 }
 return html+safe(value.slice(end));
}
function prose(value){return '<p>'+linkedText(value)+'</p>'}
function art(name,cl='article-art'){return '<img class="'+cl+'" alt="" decoding="async" src="'+safe(name)+'.webp">'}
function front(category,title,image){
 return '<header class="article-front"><div>'+heading(category,title)+'</div>'+(image?art(image):'')+'</header>';
}
const topicAction={
 adhesions:['Записать вопросы к приёму','note'],endo:['Отметить самочувствие','cycle'],menses:['Открыть мини-дневник','cycle'],insulin:['Записать завтрак','diary'],pcos:['Собрать обед','lunch']
};
function orderFoods(ids){
 if(write(s=>{for(const vid of ids)if(!s.shop.some(e=>e.vid==vid&&!e.bought))s.shop.push({id:stamp(),vid,qty:'',bought:false})})){
  shopFilter='plan';go('shop');
 }
}
atlasData.sources.magnesiumODS={title:'NIH ODS · магний',url:'https://ods.od.nih.gov/factsheets/Magnesium-Consumer/'};
function nutrientArticle(id){
 const key=String(id),name=translations[key]||(D.nutrient_dictionary[key]||{}).name||'Нутриент';
 const category=minerals[key]?'Минералы':'Другие нутриенты';
 const guide=nutrientGuides['nut/'+key];
 const chunks=(nutrientTexts[key]||'').match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[];
 const refs=minerals[key]?['mininfo','fdc','kz']:['fdc','vit'];
 const picture=mineralPictures[key]?'food-'+mineralPictures[key]:'';
 const sourceFoods=rankedPortions(+key).slice(0,3).map(v=>v.id);
 return front(category,name,picture)+
 (guide?guideSections(guide):
  paper('Что это и зачем нужно',prose(chunks[0]||name))+
  (chunks.length>1?paper('Что важно знать',prose(chunks.slice(1).join('').trim())):''))+
 '<h2>Пищевые источники</h2>'+(sourceFoods.length?sourceFoods.map(v=>foodrow(v)).join(''):explain('В каталоге пока нет количественных измерений для этого вещества.'))+
 deferredDetails('Сравнить продукты по порции',()=>nutrientList(+key))+
 (guide?workshopReferences(guide.sources):more('Материалы и источники',sources(refs)));
}
function topicArticle(id){
 const t=T[id],related=Array.from(new Set(D.crosslinks.filter(p=>p.includes(id)).map(p=>p[0]===id?p[1]:p[0])));
 const tail=(related.length?'<h2>По теме</h2>'+related.map(k=>listrow(T[k].title,'','topic',k)).join(''):'')+
 more('Материалы и источники',explain(t.review)+sources(t.source_ids));
 if(topicGuides[id]){
  const paragraphs=[t.intro,...t.text.split('\n\n'),t.practice,...t.scope.split('\n\n')];
  const copy=paragraphs.map((text,i)=>pilotParagraph(text,t.links[i]));
  return front(t.section,t.title,topicArt[id])+paper(t.headline,copy.slice(0,3).join(''))+
   paper(id==='muscles'?'Что известно о добавках':'На практике',copy[3])+
   paper('Что учесть',copy.slice(4).join(''))+
   '<h2>Продукты</h2>'+t.food_order.map(vid=>foodrow(vid,t.food_relations[vid])).join('')+tail;
 }
 const intro=organIntro[id],meal=topicMeals[id],action=topicAction[id];
 const call=action?btn(action[0],'topicact',action[1],'primary'):'';
 return front(t.section,t.title,topicArt[id])+(intro?'<p class="lede">'+linkedText(intro)+'</p>':'')+
 paper(t.section==='Лучше реже'?'Как влияет на организм':t.section===organs?'О питании':id==='menses'?'В дни цикла':'Что важно знать',prose(t.text))+
 (id==='menses'?call:'')+
 (Object.keys(t.food_relations).length?'<h2>'+(t.section==='Лучше реже'?'Чем заменить':'Продукты')+'</h2>'+Object.entries(t.food_relations).map(([f,why])=>foodrow(f,why==='пример для обсуждения'?V[f].form:why)).join(''):'')+
 (t.practice?paper(meal?meal[0]:id==='adhesions'||id==='endo'?'К консультации':'На практике',(meal?art(meal[1],'dish-art'):'')+prose(t.practice)+(id==='menses'?'':call)):'')+
 paper('Что учесть',prose(t.scope))+tail;
}
