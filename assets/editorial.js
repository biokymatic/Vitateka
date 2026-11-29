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
addArticle('muscles',organs,'Мышцы','Мышцы сокращаются, чтобы поддерживать позу и двигать тело. Их белки постоянно обновляются. Пища даёт для этого аминокислоты, а углеводы и жиры служат источниками энергии для движения.','Белковые продукты удобно распределить по привычным приёмам пищи. Например, утром — йогурт с овсянкой, днём — чечевичный суп, вечером — рыба с овощами. Можно начать с того приёма, где таких продуктов обычно мало.','Потребность в еде зависит от нагрузки и общего рациона. В карточке продукта выберите реальную порцию, чтобы увидеть вклад белка.',['fdc','who'],{171284:'К завтраку',172421:'Для супа',175155:'К ужину'},['bones']);
addArticle('adrenals',organs,'Надпочечники','Небольшие железы над почками вырабатывают несколько гормонов. Кортизол участвует в ответе на нагрузку и регуляции уровня глюкозы. Альдостерон помогает организму регулировать натрий, калий и объём жидкости.','В обычном меню можно опираться на регулярные приёмы пищи. Особого продукта для «подзарядки» надпочечников не существует. Если самочувствие меняется, запишите обстоятельства и время появления симптомов.','При диагностированной надпочечниковой недостаточности лечение и рекомендации по соли назначает врач. Самостоятельное изменение соли или добавок может не подходить.',['adrenal'],{},['renal']);
addArticle('reflux',conditions,'Питание при рефлюксе','Когда содержимое желудка возвращается в пищевод, может появляться изжога или кислый привкус во рту. У разных людей дискомфорт возникает в разных обстоятельствах.','Если симптомы чаще возникают лёжа, попробуйте закончить ужин хотя бы за три часа до сна. Запишите время еды и ощущения, чтобы обсудить повторяющиеся эпизоды.','При трудностях с глотанием или регулярной изжоге стоит обратиться к врачу. Ограничения в рационе подбирают по симптомам.',['reflux'],{},['stomach']);
const organIntro={
 vision:'Сетчатка воспринимает свет, а зрительный нерв передаёт сигнал в мозг.',
 heart:'Сердце прокачивает кровь, доставляя кислород к тканям. Сосуды помогают распределять этот поток по организму.',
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
function mineralFeature(id){
 if(id==='1089')return paper('С чем подать чечевицу?',art('lentil-dish','dish-art')+prose('Витамин C в сладком перце помогает усвоить железо из чечевицы. Нарежьте перец небольшими кусочками и добавьте перед подачей.')+btn('Добавить пару в покупки','pairbuy','','primary'));
 if(id==='1087')return paper('Читаем упаковку',art('calcium-label','dish-art')+prose('Например, в обогащённом напитке указано 120 мг кальция на 100 мл. Выберите объём, чтобы пересчитать именно этот пример.')+'<label>Объём стакана<select id="calcium-serving">'+options([100,150,200,250,300].map(n=>[n,n+' мл']),200)+'</select></label><output id="calcium-result">240 мг кальция</output>');
 if(id==='1090')return paper('Что добавить в кашу?',prose('Выберите добавки для следующей покупки.')+[170556,170567,170162].map(k=>'<label class="check ingredient">'+pic(F[k])+'<span>'+safe(F[k].name)+'</span><input type="checkbox" data-mag="'+k+'"></label>').join('')+btn('В список покупок','magbuy','','primary'));
 return '';
}
const mineralLead={
 1089:['Железо — микроэлемент в составе белков крови и мышц.','Гемоглобин переносит кислород от лёгких к тканям. В мышцах другой белок, миоглобин, помогает удерживать кислород для работы.','При обильных менструациях организм теряет больше железа с кровью. Если кровотечения мешают обычной жизни, с врачом стоит обсудить и их причину, и проверку уровня железа.',[172421,175194,171059,170556]],
 1087:['Кальций — минеральная основа костей и зубов. Небольшая его часть находится в крови и мягких тканях.','Кальций нужен и для сокращения мышц, и для передачи сигналов между нервными клетками. Витамин D помогает усваивать его из пищи.','У тофу состав зависит от вещества, которым свернули соевое молоко. Ищите сульфат кальция в составе. У растительных напитков количество добавленного кальция указывают на этикетке.',[171284,175139,172475]],
 1090:['Магний — минерал, который присутствует в мышцах, костях и других тканях.','Он нужен для передачи нервных сигналов, работы мышц и использования энергии из еды.','Семечки удобно сравнивать по ложке или небольшой горсти. Сравнение двух продуктов по 100 г может скрыть разницу между реальными порциями.',[170556,170567,170162,172421]]
};
const mineralRefs={1089:'iron',1087:'bone',1090:'magnesiumODS'};
atlasData.sources.magnesiumODS={title:'NIH ODS · магний',url:'https://ods.od.nih.gov/factsheets/Magnesium-Consumer/'};
function nutrientArticle(id){
 const key=String(id),name=translations[key]||(D.nutrient_dictionary[key]||{}).name||'Нутриент',feature=mineralLead[key];
 const category=minerals[key]?'Минералы':'Другие нутриенты';
 const chunks=(nutrientTexts[key]||'').match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[];
 const refs=minerals[key]?['mininfo','fdc','kz']:['fdc','vit'];
 if(mineralRefs[key])refs.push(mineralRefs[key]);
 if([1009,1010,1011,1012,1013].includes(+key))refs.push('edasugar','who');
 if([1292,1293,1258,1316,1404,1278,1272].includes(+key))refs.push('edafats','omega');
 const picture=key==='1089'?'iron-cells':mineralPictures[key]?'food-'+mineralPictures[key]:'';
 const sourceFoods=feature?feature[3]:Object.values(V).filter(v=>val(v,+key)>0).sort((a,b)=>val(b,+key)*b.portion_g-val(a,+key)*a.portion_g).slice(0,3).map(v=>v.id);
 return front(category,name,picture)+(feature?'<p class="lede">'+safe(feature[0])+'</p>':'')+
 paper(feature?'Чем полезно':'Что это и зачем нужно',prose(feature?feature[1]:chunks[0]||name))+
 (feature||chunks.length>1?paper('Что важно знать',prose(feature?feature[2]:chunks.slice(1).join('').trim())):'')+
 '<h2>Пищевые источники</h2>'+(sourceFoods.length?sourceFoods.map(v=>foodrow(v)).join(''):explain('В каталоге пока нет количественных измерений для этого вещества.'))+
 mineralFeature(key)+deferredDetails('Сравнить продукты по порции',()=>nutrientList(+key))+
 more('Материалы и источники',sources(refs));
}
function topicArticle(id){
 const t=T[id],related=Array.from(new Set(D.crosslinks.filter(p=>p.includes(id)).map(p=>p[0]===id?p[1]:p[0])));
 const intro=organIntro[id],meal=topicMeals[id],action=topicAction[id];
 const call=action?btn(action[0],'topicact',action[1],'primary'):'';
 return front(t.section,t.title,topicArt[id])+(intro?'<p class="lede">'+linkedText(intro)+'</p>':'')+
 paper(t.section==='Лучше реже'?'Как влияет на организм':t.section===organs?'О питании':id==='menses'?'В дни цикла':'Что важно знать',prose(t.text))+
 (id==='menses'?call:'')+
 (Object.keys(t.food_relations).length?'<h2>'+(t.section==='Лучше реже'?'Чем заменить':'Продукты')+'</h2>'+Object.entries(t.food_relations).map(([f,why])=>foodrow(f,why==='пример для обсуждения'?V[f].form:why)).join(''):'')+
 (t.practice?paper(meal?meal[0]:id==='adhesions'||id==='endo'?'К консультации':'На практике',(meal?art(meal[1],'dish-art'):'')+prose(t.practice)+(id==='menses'?'':call)):'')+
 paper('Что учесть',prose(t.scope))+(related.length?'<h2>По теме</h2>'+related.map(k=>listrow(T[k].title,'','topic',k)).join(''):'')+
 more('Материалы и источники',explain(t.review)+sources(t.source_ids));
}
