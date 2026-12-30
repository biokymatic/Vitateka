const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=path.join(__dirname,'assets'), nodes=new Map(),store=new Map(),handlers={};
function node(id){if(!nodes.has(id))nodes.set(id,{id,value:'',innerHTML:'',style:{},classList:{toggle(){}},dataset:{},scrollTop:0,focus(){},setAttribute(){},removeAttribute(){},scrollIntoView(){},appendChild(el){this.firstChild=el},querySelector(){return node('child')},querySelectorAll(){return []}});return nodes.get(id)}
const context=vm.createContext({console,setTimeout:()=>1,clearTimeout(){},document:{documentElement:node('html'),createElement:()=>({innerHTML:''}),body:node('body'),querySelector:node,addEventListener:(name,cb)=>{handlers[name]=cb},contains:()=>true},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},window:{scrollY:0,scrollTo(){}}});
const scripts=[...fs.readFileSync(path.join(base,'index.html'),'utf8').matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)];
for(const [,file] of scripts)vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),context);
const run=s=>vm.runInContext(s,context);
const impact=process.argv[2]==='--impact', coverageReport=process.argv[2]==='--coverage';
if(impact && !process.argv[3])throw Error('Укажите claim_id или маршрут');
const catalog=run(`({T,V,F,vitamins,ids:[...core,...extraNutrients,...mineralIds],omegaFamilies,
 portionExamples,portionText,nutrientGuides,foodGuides,topicGuides,sources:D.sources,crosslinks:D.crosslinks,amountUnit,balance,food,kitchen:window.foodKitchen})`);
require('./tools/claims.cjs')(catalog,impact?process.argv[3]:null,coverageReport);
if(impact || coverageReport)process.exit(0);
if(process.argv[2]==='--fruit'){
 checkFruitAndDrinks();
 process.exit(0);
}
if(process.argv[2]==='--editorial'){
 checkEditorialFoods();
 process.exit(0);
}
if(process.argv[2]==='--garden'){
 checkGarden();
 process.exit(0);
}
checkGrains();
if(process.argv[2]==='--grains')process.exit(0);
checkEditorialFoods();
checkFruitAndDrinks();
checkGarden();
const call=action=>handlers.submit({preventDefault(){}});
const rows=run('Object.values(V)');
for(const v of rows){const html=run('food('+v.id+')');assert(html.includes('food-'+v.food_id+'.webp'));assert(!html.includes('>undefined<'));for(const file of html.matchAll(/src="([^"]+)"/g))assert(fs.existsSync(path.join(base,file[1])));}
assert.equal(rows.length,134);
const topics=run('Object.entries(T)');
for(const [k,t] of topics){run('topic('+JSON.stringify(k)+')');assert(t.source_ids.every(i=>run('D.sources['+JSON.stringify(i)+']')));}
for(const k of run('Object.keys(vitamins)'))run('vitamin('+JSON.stringify(k)+')');
for(const k of run('[...core,...mineralIds,...extraNutrients]'))run('nutrient('+k+')');
assert(run('D.crosslinks.every(([a,b])=>T[a]&&T[b])'));
assert.equal((run('catalogResults()').match(/class="food-tile"/g)||[]).length,121);
run("go('catalog');foodQuery='чечевица'");assert.equal((run('catalogResults()').match(/class="food-tile"/g)||[]).length,1);
run("go('food',172421);go('food',170108);window.atlasBack()");assert.equal(run('current.id'),'172421');
run('eatForm(172421)');node('#grams').value='150';node('#edate').value=run('localDay()');node('#etime').value='11:10';node('#enote').value='';node('#mealvariant').value='172421';call();
run('buyForm(172421)');node('#bqty').value='400 г';call();
assert(run('state.shop.length===1&&state.journal.length===1'));
run('profileForm()');node('#profile').value='f30';for(const k of [1003,1004,1005,1008])node('#g'+k).value='';call();
run("go('diary')");const iron=run("balance(state.journal,'1089').sum"),fraction=iron/23*100;assert.equal(iron,run('1.5*V[172421].values[1089]'));
assert(run("metric('1089','Железо','мг',23,state.journal,1)").includes(Math.round(fraction)+'%'));
assert(run("metric('1100','Йод','мкг',150,state.journal,1)").includes('нет данных'));
assert(!run("metric('1100','Йод','мкг',150,state.journal,1)").includes('0%'));
assert(run("metric('1089','Железо','мг',1,state.journal,1)").includes('width:100%'));
// Отдельные поля состава проверяем и в расчёте, и в раскрываемых разделах дневника.
function checkTotal(entries, nutrient, expected, known=entries.length) {
 const result=run('balance('+JSON.stringify(entries)+','+JSON.stringify(nutrient)+')');
 const label=entries.map(e=>e.vid+' × '+e.g+' г').join(' + ')+' / '+nutrient;
 assert.equal(result.total,entries.length,label);
 assert.equal(result.known,known,label+' · число записей с данными');
 assert(Math.abs(result.sum-expected)<1e-9,label+': '+result.sum+' вместо '+expected);
}
function checkPortion(vid, g, nutrient, expected) {
 checkTotal([{vid,g}],nutrient,expected);
}
// ED-01. Зелень сравниваем на равную массу, сырую и готовую формы картофеля разделяем.
function checkGarden(){
 const saved=run('JSON.stringify(state)');
 const copy=id=>catalog.foodGuides[id].paragraphs;
 const anchor=(id,dest)=>assert(catalog.foodGuides[id].links.flat()
  .some(([,kind,key])=>kind+'/'+key===dest),id+' → '+dest);
 for(const id of [169997,170000,170026,170416,170420]){
  const html=catalog.food(id), body=copy(id), guide=catalog.foodGuides[id];
  const opening=html.split('class="actions"')[0].replace(/<[^>]*>/g,'');
  if([169997,170416].includes(id)){
   assert(guide.plain && opening.includes(body.join('')) && !/гуакамоле|табуле|С чем сочетать/i.test(html),id);
   continue;
  }
  assert(guide.leadCount>=2 && guide.leadCount<body.length-1,id);
  assert(opening.includes(body.slice(0,guide.leadCount).join('')),id);
  assert(!opening.includes(body[guide.leadCount]),id);
  assert(guide.links.flat().some(([,kind,key])=>kind==='topic' &&
   catalog.T[key]?.section==='Для органов и систем'),id+' · связь с органами');
  assert(!/взвесьте|запишите|в дневнике|обнулите|отмерьте/i.test(body.join(' ')),id);
 }
 anchor(169997,'topic/vision');
 anchor(169997,'topic/bones');
 checkPortion(169997,5,'K',15.5);
 checkPortion(170416,5,'K',82);
 checkTotal([{vid:169997,g:5},{vid:170416,g:5}],'K',97.5);
 checkPortion(169997,5,1093,2.3);
 checkPortion(170416,5,'C',6.65);
 checkPortion(167746,5,'C',2.65);
 checkPortion(170416,5,1089,.31);
 anchor(170416,'nut/1089');
 anchor(170416,'vit/C');
 anchor(170416,'vit/B9');
 for(const id of [169997,170416])assert.match(copy(id).join(' '),/варфарин/i);
 checkPortion(170000,50,2000,2.12);
 anchor(170000,'topic/gut');
 checkTotal([{vid:170000,g:50}],1009,0,1);
 assert.match(copy(170000).at(-1),/печен.*планировании беременности.*витамина A/i);
 checkPortion(170026,150,1009,22.935);
 checkPortion(170026,150,1092,637.5);
 checkPortion(170026,150,1175,.447);
 checkTotal([{vid:170440,g:150}],1009,0,0);
 const potato=catalog.food(170026);
 const warning=potato.split('<section class="paper ').find(s=>/позеленевш.*проросш/i.test(s));
 assert(warning && /горчит.*жжение/.test(warning.split('</section>')[0]));
 assert(potato.indexOf(warning)<potato.indexOf('class="kitchen paper"'));
 anchor(170026,'food/170440');
 anchor(170026,'food/171688');
 checkPortion(170440,100,'C',7.4);
 checkPortion(171688,100,'C',4.6);
 anchor(170026,'topic/muscles');
 checkPortion(170420,80,1123,2074.4);
 checkPortion(170420,80,'B9',50.4);
 checkPortion(170420,80,1079,4.4);
 checkPortion(170420,80,1003,4.288);
 // Сравнение долей в белке. На одинаковую массу еды порядок для метионина иной.
 const pea=catalog.V[170420].values, rice=catalog.V[169757].values;
 checkPortion(170420,80,1214,.2512);
 checkPortion(170420,80,1215,.0648);
 checkPortion(169757,100,1214,.097);
 checkPortion(169757,100,1215,.063);
 assert(pea[1214]/pea[1003]>rice[1214]/rice[1003]);
 assert(pea[1215]/pea[1003]<rice[1215]/rice[1003] && pea[1215]>rice[1215]);
 anchor(170420,'nut/1214');
 anchor(170420,'topic/vision');
 anchor(170420,'food/172429');
 assert.equal(run('JSON.stringify(state)'),saved);
 console.log('ED-01 · пять карточек, связи, предупреждения, порции, нули и пропуски проверены.');
}

// ED-01a, ED-01c и ED-01d. Проверка выбранных форм проходит отдельно от полного прогона.
function checkEditorialFoods(){
 const forms=[171711,171705,171726,170187,172231,168421,168626,168871,168928,168933,169141,169230,169246,169247,169387];
 const openings={
  171711:/Витамин C.*иммунитет.*коллаген/,
  171705:/ненасыщенных жиров.*холестерина/,
  171726:/сахароза.*энерги/,
  170187:/омега-3.*холестерина/,
  172231:/куркумин.*марганец/,
  168421:/кальцием.*костей.*лютеин.*витамин A/i,
  168626:/железом.*B12.*планировании беременности.*исключить.*ретинола/,
  168871:/проса.*магний.*глютена/,
  168928:/крахмал.*белок.*спагетти/,
  168933:/крахмал.*энергию.*твёрдой пшеницы.*аминокислоты/,
  169141:/створки.*клетчатки.*витамин K1/,
  169230:/зубчик.*аллицин.*фруктан/,
  169246:/кольца.*фруктаны.*бактерий/,
  169247:/жилк.*бета-каротина.*сетчатке.*фолаты/,
  169387:/горчицы.*оксид азота.*сосудам.*витамин K1/
 };
 const meta=run('D.metadata.coverage'), variants=Object.values(catalog.V);
 assert.equal(meta.foods,Object.keys(catalog.F).length);
 assert.equal(meta.variants,variants.length);
 const fields=variants.flatMap(v=>Object.keys(v.values));
 assert.equal(meta.nutrient_values,fields.length);
 assert.equal(meta.nutrients_with_data,new Set(fields).size);
 for(const id of forms){
  const guide=catalog.foodGuides[id], html=catalog.food(id), v=catalog.V[id];
  const text=html.replace(/<[^>]*>/g,'');
  assert(guide && fs.existsSync(path.join(base,'food-'+id+'.webp')),id);
  assert(html.includes('food-'+id+'.webp') && !/undefined|NaN|claim_id/.test(text),id);
  const before=html.split('class="actions"')[0].replace(/<[^>]*>/g,'');
  assert(before.includes(guide.paragraphs[0]),id);
  assert.match(guide.paragraphs[0],openings[id],id+' · главное до кнопок');
  const starts=Object.keys(guide.subheads||{}).map(k=>Number(k)-1);
  assert(guide.plain && starts.length && starts[0]>0,id);
  assert(before.includes(guide.title+guide.paragraphs.slice(0,starts[0]).join('')),id);
  const after=html.split('class="actions"').slice(1).join('').replace(/<[^>]*>/g,'');
  const articles=starts.map((start,i)=>guide.subheads[start+1]+
    guide.paragraphs.slice(start,starts[i+1]).join('')).join('');
  assert(after.includes(articles) && !before.includes(guide.paragraphs[starts[0]]),id);
  assert(guide.sources.some(([,url])=>/^https:\/\/(journal\.)?edaplus\.info\//.test(url)),id);
  assert(!html.includes('class="kitchen paper"') && !html.includes('С чем сочетать'),id);
  for(const paragraph of guide.paragraphs){
   assert.equal(text.split(paragraph).length,2,id);
   assert(!/взвесьте|отмерьте|дневник|промойте|на весы|стоит добавить|рецепт|салат|соус/i.test(paragraph),id);
  }
  assert(v.topic_ids.every(key=>catalog.T[key].food_relations[id]),id);
 }
 for(const term of ['куркума','молотая куркума','Curcuma longa','финики','финики Деглет Нур']){
  const matches=run('matchesFood('+JSON.stringify(term)+')');
  assert.deepEqual(variants.filter(v=>matches(v.id)).map(v=>v.id).join(','),term.startsWith('финики')?'171726':'172231');
 }
 const story=id=>catalog.foodGuides[id].paragraphs.join(' ');
 for(const id of [171711,171705,168421])assert.match(story(id),/варфарин/i);
 assert.match(story(171726),/сахара в крови.*диабете/);
 assert.match(story(170187),/аллергии на грецкий орех/);
 assert.match(story(172231),/добавки с куркумином.*печень.*в пище.*срочно/i);
 assert.match(story(172231),/традиционно.*пока неясно.*анализу крови.*артроза колена/i);
 assert.match(story(171711),/антоцианы.*яркого света.*в темноте/i);
 assert.match(story(171705),/моркови.*бета-каротина.*витамина A/);
 assert.match(story(171726),/Аджва.*Деглет Нур/);
 assert.match(story(170187),/ДГК.*память.*разницы/);
 const vitaminLinks=id=>catalog.foodGuides[id].links.flat().filter(([,p])=>p==='vit').map(([,p,k])=>k).sort().join();
 for(const [id,expected] of [[168933,''],[171711,'C,K'],[171705,'A,B9,K'],[171726,''],[171722,''],[169105,'C']]){
  // В статье об авокадо A относится к каротину моркови.
  assert.equal(vitaminLinks(id),expected,id);
 }
 for(const id of [168933,171722,171726])assert.doesNotMatch(story(id),/витамин|фолат|\bB[1-9]/i);
 assert.doesNotMatch(story(171711),/витамин[а-я]* E|\bB[126]\b/i);
 const spice=catalog.V[172231];
 assert.equal(Object.keys(spice.values).length,123);
 assert.equal(catalog.F[172231].group,'Пряности');
 assert.equal(spice.portion_g,1);
 checkPortion(171711,100,1185,19.3);
 checkPortion(171705,70,1292,6.8593);
 checkPortion(171705,70,1079,4.69);
 checkPortion(171726,30,2000,19.005);
 checkPortion(170187,25,1293,11.7935);
 checkTotal([{vid:170187,g:25}],1404,0,0);
 checkPortion(172231,1,1101,0.198);
 checkPortion(172231,1,1089,0.55);
 checkTotal([{vid:172231,g:1}],1009,0,0);
 checkTotal([{vid:172231,g:1},{vid:171711,g:100}],1079,2.627);
 // ED-01c. Для сока и листьев, разных форм печени и сухой крупы границы вывода различаются.
 assert.match(story(168421),/сок кейла.*для сравнения.*свежих листьев/);
 assert.match(story(168626),/сырой печени.*полностью приготовлена/);
 assert.match(story(168871),/целиакии.*«без глютена»/);
 assert.match(story(168928),/здоровых взрослых.*двух часов.*кускуса/);
 for(const id of [168928,168933])assert.match(story(id),/глютен.*целиакии.*аллергии на пшеницу/);
 for(const [id,targets] of [
  [168421,['topic/vision','topic/heart','nut/1087']],
  [168626,['food/169451','vit/B12','nut/1098','nut/1180']],
  [168871,['food/172421','nut/1214','topic/muscles']],
  [168928,['food/169700','nut/1103','topic/insulin']],
  [168933,['food/172217','nut/1013','food/168421']]
 ]){
  const guide=catalog.foodGuides[id];
  const links=new Set(guide.links.flat().map(([,kind,key])=>kind+'/'+key));
  for(const target of targets)assert(links.has(target),id+' → '+target);
  assert(guide.sources.every(([label])=>!label.includes('Health Professional Fact Sheet')),id);
 }
 checkPortion(168421,50,1087,127);
 checkPortion(168626,50,1180,213);
 checkPortion(168626,50,1105,4714);
 checkPortion(168871,150,1214,0.1005);
 checkPortion(172421,100,1214,0.63);
 checkPortion(168928,150,1103,39.6);
 checkPortion(168933,40,1177,28.8);
 for(const [vid,key] of [[168871,1009],[168933,1009],[168933,2000],[168933,1123]]){
  checkTotal([{vid,g:100}],key,0,0);
 }
 // ED-01d. Отбор по обычной порции, независимо от режима таблицы и личного профиля.
 const prominent=run('prominentVitamin');
 const vitaminRows=section=>[...section.matchAll(/data-route="vit" data-id="([^"]+)"/g)].map(m=>m[1]).sort().join();
 const originalPortion=run('portion');
 try{
  for(const mode of ['100','serv']){
   run("portion='"+mode+"'");
   for(const v of variants){
    const html=catalog.food(v.id);
    const summary=html.match(/<summary>(?:Витамины и минералы|Витамины|Минералы)<\/summary>(.*?)<\/details>/s)?.[1]||'';
    const details=html.split('id="all-fields"')[1].split('<div class="card tint">')[0];
    const visible=details.replace(/<div class="line" data-source-only>.*?<\/div>/gs,'');
    const expected=Object.entries(catalog.vitamins).filter(([,item])=>prominent(v,item.fdc_nutrient_id)).map(([key])=>key).sort().join();
    assert.equal(vitaminRows(summary),expected,v.id);
    assert.equal(vitaminRows(visible),expected,v.id);
    assert.equal((details.match(/class="line"/g)||[]).length,Object.keys(v.values).length,v.id);
   }
  }
 }finally{run("portion="+JSON.stringify(originalPortion))}
 for(const [id,expected] of [[169141,'C,K'],[169230,''],[169246,'K'],[169247,'A,B9,K'],[169387,'K']]){
  const v=catalog.V[id];
  const picked=Object.entries(catalog.vitamins).filter(([,item])=>prominent(v,item.fdc_nutrient_id));
  assert.equal(picked.map(([k])=>k).sort().join(),expected,id);
  assert.equal(vitaminLinks(id),expected,id);
  if(id!==169230)assert.match(story(id),/варфарин/);
 }
 for(const [value,visible] of [[undefined,false],[0,false],[8.999,false],[9,true]]){
  assert.equal(prominent({portion_g:100,values:{1162:value}},1162),visible);
 }
 assert(!prominent({portion_g:100,values:{1106:500}},1106));
 assert(!prominent({portion_g:100,values:{1177:150}},1177));
 assert(!prominent({portion_g:100,values:{1167:0.01,1210:1}},1167));
 assert.match(story(169141),/Сырые стручки.*30 минут/);
 assert.match(story(169230),/сырой чеснок.*добавок.*кровотечения.*ботулизма.*четыре дня/);
 assert.match(story(169387),/напитка.*горсти листьев.*пять недель/);
 checkPortion(169230,3,'C',0.936);
 checkPortion(169247,40,'A',348.4);
 checkPortion(169387,20,'K',21.72);
 console.log('ED-01a, ED-01c, ED-01d · '+forms.length+' food guides, articles, links, warnings, portions and missing fields passed.');
}
// ED-01b. Сахара целого плода, а не расчёт напитка по плодам.
function checkFruitAndDrinks(){
 const snapshot=run('JSON.stringify(state)');
 const checks={
  167746:[['иммунитета','железо','коллаген','цитрат','эриоцитрин'],['epLemonFruit','immuneAC','lmIronC','lmTrial','acidEnamel'],/иммун/],
  169105:[['бета-криптоксантин','ретиналь','зеаксантин','пектин','бутират'],['epMandarinFruit','mtRod','mtWall','mtPect','satPig','cholineODS','mtBone'],/сумерках/],
  171722:[['проантоцианидины','посевом мочи','урсоловая кислота','пеонидина','пока неизвестно'],
          ['epCranberryJuice','crPrevent','crPac','crWax','crGuide','crUTI','crKidney','crMemory','crFlow'],/клетчатки.*кишечнику.*проантоцианидины.*лаборатории/],
  juice:[['отжима','клетчатки','фолаты','свободным сахарам'],['epOrangeJuice','juForm','juApple','juPig','juMedNHS','juMedFDA','whoSugars'],/фруктовый сок.*клетчатки/],
  sweetdrinks:[['сахароза','кариеса','фруктозу','печень'],['epDashDrinks','sdBite','sdDecay','sdLiver','sdT2'],/добавленный сахар/]
 };
 function checkArticle(id,html,guide,paragraphs,urls){
  const [terms,refs,opening]=checks[id];
  assert.match(paragraphs[0],opening,id+' · главное в начале');
  assert(!guide.listRange && !html.includes('class="guide-list"'),id+' · связный текст');
  if(guide.plain)assert(!html.includes('class="kitchen '),id+' · без кулинарной пары');
  const blocks=Array.from(html.matchAll(/<section class="paper [^"]*"><h3>(.*?)<\/h3>(.*?)<\/section>/gs));
  const plain=paragraphs.join(' ').toLowerCase();
  for(const term of terms)assert(plain.includes(term),id+' · '+term);
  for(const ref of refs)assert(urls.includes(require('./SOURCES.json').sources[ref].url),id+' · '+ref);
  const article=html.replace(/<[^>]*>/g,'');
  let offset=0;
  for(const paragraph of paragraphs){
   const start=article.indexOf(paragraph);
   assert(start>=offset && start===article.lastIndexOf(paragraph),id+' · порядок и полнота абзацев');
   offset=start+paragraph.length;
  }
  const sections=Object.entries(guide.subheads);
  assert(sections.length>0,id+' · нужны тематические статьи');
  for(const [n,[i,label]] of sections.entries()){
   const matching=blocks.filter(([,heading])=>heading===label);
   assert.equal(matching.length,1,id+' · '+label);
   const end=n+1<sections.length?sections[n+1][0]-1:paragraphs.length;
   assert.equal(matching[0][2].replace(/<[^>]*>/g,''),
                paragraphs.slice(i-1,end).join(''),id+' · '+label);
  }
 }
 for(const id of [167746,169105,171722]){
  const html=catalog.food(id), guide=catalog.foodGuides[id];
  const text=html.replace(/<[^>]*>/g,'');
  assert(guide.plain && guide.title===(id===171722?'Чем полезна':'Чем полезен'));
  checkArticle(id,html,guide,guide.paragraphs,guide.sources.map(s=>s[1]));
  assert(html.split('class="actions"')[0].replace(/<[^>]*>/g,'').includes(guide.paragraphs[0]));
  assert(text.includes(guide.paragraphs.at(-1)));
  assert(!/взвесьте|взвесить|отмерьте|посмотрите|сравните|undefined|NaN/i.test(text),id);
 }
 for(const field of run('Object.keys(D.nutrient_dictionary)')){
  assert(catalog.amountUnit(Number(field)), 'В составе нет единицы для '+field);
 }
 assert.equal(catalog.amountUnit(1062),'кДж');
 assert.equal(catalog.amountUnit(1008),'ккал');
 assert.match(catalog.food(171722).replace(/<[^>]*>/g,''),/Энергия в килоджоулях\s*191 кДж/);
 const cran=catalog.food(171722).split('<h2>Состав')[0];
 assert(cran.includes('Чем полезна') && cran.includes('24 из 100') && cran.includes('18 из 100'));
 assert(cran.includes('варфарина') && cran.includes('помощь нужна срочно'));
 assert.match(catalog.foodGuides[171722].paragraphs[1],/цистит.*риск.*инфекцию клюква не лечит.*пиелонефрита/);
 assert(cran.indexOf('варфарина')<cran.indexOf('18 из 100'));
 assert(cran.includes('инфекцию клюква не лечит'));
 assert(!catalog.food(171722).includes(require('./SOURCES.json').sources.crFloat.url));
 assert.equal(catalog.V[171722].values[1079],2*catalog.V[169105].values[1079]);
 const ratio=key=>catalog.V[169105].values[key]/catalog.V[169097].values[key];
 assert(ratio(1120)>3 && ratio(1120)<4 && Math.abs(ratio(1162)-0.5)<0.01);
 for(const id of ['juice','sweetdrinks']){
  const t=catalog.T[id], html=run('topic('+JSON.stringify(id)+')');
  checkArticle(id,html,t,[t.intro,t.text,t.practice,t.scope].join('\n\n').split('\n\n'),t.source_ids.map(k=>catalog.sources[k].url));
  assert.equal(t.section,'Лучше реже');
  assert(t.related.includes('teeth') && t.related.includes(id==='juice'?'sweetdrinks':'juice'));
  const story=html.split('<h2>Продукты</h2>')[0].replace(/<[^>]*>/g,'');
  assert(story.includes('свободн') && story.includes(t.intro) && !/умножьте|взвесьте|подсчитайте|undefined|NaN/i.test(story));
  if(id==='juice'){
   assert.match(story,/прямого отжима.*концентрат/);
   assert.match(story,/Яблочный, апельсиновый и грейпфрутовый.*фексофенадина/);
  }else assert.match(story,/целой дольке.*свободным сахарам.*добавленные/);
  assert(t.food_order.every(k=>catalog.V[k].topic_ids.includes(id)));
 }
 checkPortion(167746,20,1162,10.6);
 checkTotal([{vid:167746,g:20}],1010,0,0);
 assert(Math.abs(catalog.V[167746].values[1162]-catalog.V[169097].values[1162])<0.3);
 checkPortion(169105,90,1180,9.18);
 checkPortion(169105,90,1120,366.3);
 checkPortion(169105,90,1106,30.6);
 checkPortion(169105,90,2000,9.522);
 checkPortion(171722,50,1079,1.8);
 checkTotal([{vid:171722,g:50}],1120,0,1);
 checkTotal([{vid:167746,g:20},{vid:169105,g:90},{vid:171722,g:50}],1162,41.63);
 assert.equal(run('JSON.stringify(state)'),snapshot);
 console.log('ED-01b · fruit composition, missing values, warnings and drink topics passed.');
}
// SCI-07p и SCI-10a. Готовый гарнир и доля сухой крупы в каше.
function checkGrains(){
 const calculate=run('semolinaPortion');
 const {g}=calculate('60','480','160');
 assert.equal(g,20);
 assert.equal(calculate('61,5','480','160').g,20.5);
 assert.equal(calculate('50','300','100').g,16.67);
 assert.equal(calculate('40','240','240').g,40);
 for(const inputs of [['0','480','160'],['60','0','160'],['60','50','40'],['60','480','481'],
                      ['60','480',''],['60','480','0.001'],['60','20001','160']]){
  assert(calculate(...inputs).error,inputs.join(' / '));
 }
 const porridge=[{vid:168933,g},{vid:172217,g:100}];
 checkPortion(168933,g,1005,14.566);
 checkTotal(porridge,1005,19.346);
 checkTotal(porridge,2000,5.05,1);
 checkPortion(173905,150,1005,18);
 checkPortion(173905,150,1079,2.55);
 checkPortion(168871,150,1005,35.505);
 checkPortion(168871,150,1079,1.95);
 checkPortion(169700,90,1005,20.898);
 checkPortion(172684,70,1093,422.1);
 for(const [key,amount] of [[1005,46.29],[1009,39.015],[2000,0.84],[1079,2.7]]){
  checkPortion(168928,150,key,amount);
 }
 console.log('Passed cooked grains, semolina portions and partial sugar totals.');
}
// Суммы продуктов за весь период, среднее поступление за день и старые записи.
{
 const saved=run('JSON.stringify(state)');
 const potassium=(rows,days=1)=>run("metric('1092','Калий','мг',3500,"+JSON.stringify(rows)+","+days+",'f30')");
 const rows=[{vid:170440,g:25},{vid:'170440',g:'50'},{vid:169975,g:150}];
 checkTotal(rows,1092,501);
 for(const days of [1,7]){
  const html=potassium(rows,days);
  assert(html.includes('<summary>Из каких продуктов набрался калий</summary>'));
  assert(html.includes('data-route="topic" data-id="kidney"'));
  assert.deepEqual([...html.matchAll(/data-route="food" data-id="(\d+)"/g)].map(m=>m[1]),['169975','170440']);
  assert(html.includes(days===1?'>501 мг<':'>71,57 мг<'));
  assert(html.includes(days===1?'150 г · 255 мг':'150 г · 36,43 мг в день'));
  assert(html.includes(days===1?'75 г · 246 мг':'75 г · 35,14 мг в день'));
  assert.equal(html.includes('включая дни без записей'),days===7);
 }
 const both=potassium([{vid:170026,g:150},{vid:170440,g:75}]);
 for(const vid of [170026,170440]){
  assert(both.includes('data-route="food" data-id="'+vid+'"'));
  assert(both.includes(catalog.V[vid].form));
 }
 const gaps=[{vid:170026},{vid:170026,g:-2},{vid:999999,g:150}];
 const partial=potassium(rows.concat(gaps));
 assert(partial.includes('≥ 501 мг')&&partial.includes('записей с данными — 3 из 6'));
 assert(partial.includes('массе порции — 3.')&&!partial.includes('data-id="170026"'));
 assert(potassium(gaps).includes('нет данных')&&!potassium(gaps).includes('data-route="food"'));
 const damaged=[{vid:[170440],g:75},{vid:{id:170440},g:75},{vid:170440,g:[75]}];
 checkTotal(damaged,1092,0,0);
 assert(!potassium(damaged).includes('data-route="food"'));
 assert(run("foodrow([170440]).includes('Продукт из прежнего каталога')"));
 assert(potassium([{vid:172336,g:5}]).includes('5 г · 0 мг'));
 assert(potassium([{vid:170440,g:0.01}],7).includes('0,01 г · &lt;0,01 мг в день'));
 assert(!potassium([]).includes('Из каких продуктов'));
 assert.equal(run('JSON.stringify(state)'),saved);
 console.log('Passed potassium by food form, daily and weekly amounts, old entries, small and zero values.');
}
// SCI-07i–p. The story and pairing use the same food variant as the diary.
{
 const saved = store.get('list.nutrition.v1');
 const screen = () => node('#main').firstChild.innerHTML;
 let anchors = 0;
 for(const [id,guide] of Object.entries(catalog.foodGuides)){
  const v = catalog.V[id], partner = catalog.kitchen[v.food_id].with;
  run("go('food',"+id+");doAction.portion('serv')");
  const html = screen(), text = html.replace(/<[^>]*>/g,'');
  assert.equal((html.match(/<h1>/g)||[]).length,1,id);
  if(guide.plain)assert(!html.includes('С чем сочетать'));
  else assert(html.includes(guide.subheads?.[1]||'Чем полезен') && html.includes('С чем сочетать'));
  assert(!text.includes(v.portion_summary) && !/undefined|NaN|claim_id|\*\*/.test(text),id);
  for(const part of [guide.title,...guide.paragraphs]){
   assert.equal(text.split(part).length,2,id+' · '+part);
  }
  for(const [word,page,key] of guide.links.flat()){
   assert(html.includes('class="inline-link" data-route="'+page+'" data-id="'+key+'">'+word+'</button>'),id+' · '+word);
   run('go('+JSON.stringify(page)+','+JSON.stringify(key)+')');
   assert.equal(run('current.p+"/"+current.id'),page+'/'+key);
   assert(run('window.atlasBack()') && run('portion')==='serv' && screen()===html,id+' · возврат');
   anchors++;
  }
  if(!guide.plain)assert(html.split('class="kitchen paper"')[1].split('</section>')[0].includes('data-route="food" data-id="'+partner+'"'));
  const links = html.split('<summary>Материалы и источники</summary>')[1];
  for(const [,url] of guide.sources){
   assert.equal(links.split('href="'+url.replaceAll('&','&amp;')+'"').length,2,id+' · '+url);
  }
  for(const action of ['eat','buy','price']){
   assert(html.includes('data-do="'+action+'" data-id="'+id+'"'),id+' · '+action);
  }
  run("doAction.portion('100')");
  assert(screen().includes('Порция '+v.portion_g+' г'));
  assert(run('window.atlasBack()'));
 }
 // SCI-07o и SCI-09c. Сырьё и готовая порция, в том числе пропуск рядом с нулём.
 checkPortion(170026,150,1009,22.935);
 checkPortion(170026,150,1092,637.5);
 checkPortion(170440,75,1092,246);
 checkPortion(169975,150,1092,255);
 checkTotal([{vid:170440,g:75}],1009,0,0);
 checkTotal([{vid:170440,g:75},{vid:169975,g:150}],1009,0,1);
 checkTotal([{vid:170026,g:150},{vid:170440,g:75}],1009,22.935,1);
 checkTotal([{vid:168409,g:100},{vid:169975,g:50}],1051,141.32);
 checkPortion(169975,100,'C',36.6);
 checkPortion(169975,100,1079,2.5);
 checkPortion(169975,100,1051,92.18);
 checkPortion(169975,100,1093,18);
 checkPortion(169975,100,'K',76);
 checkPortion(169977,100,'C',57);
 checkPortion(169977,100,'K',38.2);
 checkPortion(169986,100,'C',48.2);
 checkPortion(169986,100,1079,2);
 checkPortion(169977,50,'C',28.5);
 checkPortion(169977,50,'K',19.1);
 checkPortion(169986,100,'B9',57);
 checkPortion(170000,50,2000,2.12);
 checkPortion(169230,3/4,'C',0.234);
 checkPortion(169246,25,'B9',16);
 checkPortion(169230,3,'C',0.936);
 checkPortion(169246,50,'C',6);
 checkPortion(169246,50,'B9',32);
 checkPortion(169246,50,'K',23.5);
 // SCI-07n. Граммы свежих листьев, доля блюда и неполное покрытие.
 checkPortion(168421,50,'C',46.7);
 checkPortion(168421,50,'K',194.8);
 checkPortion(169247,40,'B9',54.4);
 checkPortion(169247,40,'K',41);
 checkPortion(169247,40,1107,2090.4);
 checkPortion(169387,20,'B9',19.4);
 checkPortion(169387,20,'K',21.72);
 checkPortion(168421,20,'K',77.92);
 checkPortion(170416,10/4,'K',41);
 checkPortion(172232,20/4,'K',20.74);
 checkPortion(169997,5,'K',15.5);
 const herbs=[{vid:172233,g:5},{vid:170416,g:5}];
 for(const k of ['K',1107,1123])checkTotal(herbs.slice(0,1),k,0,0);
 checkTotal(herbs,'K',82,1);
 checkTotal(herbs,1107,252.7,1);
 checkTotal(herbs,1123,278.05,1);
 checkTotal(herbs,'C',10.9);
 checkTotal(herbs,'B9',15.1);
 const vitaminK=entries=>run("metric('K','Витамин K · K1','мкг',90,"+JSON.stringify(entries)+",1)");
 const incomplete=vitaminK(herbs);
 assert(incomplete.includes('≥ 82 мкг') && incomplete.includes('записей с данными — 1 из 2'));
 assert(!incomplete.includes('%') && vitaminK(herbs.slice(0,1)).includes('нет данных'));
 // SCI-07m. Форма и доля ингредиента, ноль и пропуск.
 checkPortion(172475,50,1087,341.5);
 checkPortion(172475,50,1003,8.635);
 checkPortion(172475,50,1213,0.696);
 checkTotal([{vid:172475,g:50}],'E',0,0);
 checkPortion(172429,150/2,1079,6.225);
 checkPortion(172429,150/2,1003,6.255);
 checkPortion(172429,75,1123,0);
 checkPortion(170420,80,'B9',50.4);
 checkPortion(170420,40,1123,1037.2);
 checkPortion(175194,150,1089,4.41);
 checkPortion(175194,100,1003,8.67);
 checkPortion(169141,100,1003,1.89);
 checkPortion(169141,100,'K',47.9);
 checkPortion(173806,10,1008,58.7);
 checkPortion(173806,25,'E',1.2325);
 checkPortion(172421,300/3,1003,9.02);
 const salad=[{vid:170393,g:80},{vid:170420,g:80}];
 checkTotal(salad,1107,7004);
 checkTotal(salad,1123,2279.2);
 const peas=[{vid:172475,g:50},{vid:170420,g:80}];
 checkTotal(peas,1003,12.923);
 checkTotal(peas,1087,363.1);
 checkTotal(peas,'E',0.112,1);
 checkTotal(peas,1123,2074.4,1);
 assert(run("metric('E','Витамин E','мг',15,"+JSON.stringify(peas)+",1)").includes('≥ 0,11 мг'));
 assert(!catalog.food(172475).includes(catalog.V[172475].editorial_note));
 for(const [id,words] of [[175194,['6–12 часов','30 минут','Медленноварка']],[169141,['варфарин','30 минут']],
                           [172475,['аллергии на сою']],[173806,['аллергии на арахис','подавиться']]]){
  const beforeDetails=catalog.food(id).split('<details')[0];
  for(const word of words)assert(beforeDetails.includes(word),id+' · '+word);
 }
 const toast=[{vid:171705,g:70},{vid:172688,g:35}];
 checkTotal(toast,1079,6.79);
 checkPortion(172688,40,1079,2.4);
 checkPortion(171998,50,1272,0.7145);
 checkPortion(175155,75,1272,0.39);
 checkPortion(173430,5,1258,2.52445);
 checkPortion(171477,100,'B3',13.712+362/60);
 checkTotal([{vid:171998,g:50},{vid:172217,g:200}],'D',0.2,1);
 checkTotal([{vid:175155,g:75},{vid:175117,g:100}],'D',5.4,1);
 // Порции из статей до округления. У минтая часть полей не заполнена.
 checkPortion(172001,75,'D',9.75);
 checkPortion(174185,180-50,1003,29.718);
 checkPortion(175139,85/2,1087,162.35);
 const fish=[{vid:172001,g:100},{vid:173726,g:100}];
 checkTotal(fish,'D',13,1);
 checkTotal(fish,'B12',4.73,1);
 checkTotal(fish,1272,0.6266);
 checkTotal(fish,1278,0.3226);
 const vitaminD=run("metric('D','Витамин D','мкг',15,"+JSON.stringify(fish)+",1)");
 assert(vitaminD.includes('≥ 13 мкг') && vitaminD.includes('записей с данными — 1 из 2'));
 // Сопоставление в двух направлениях. 1013 отсутствует у йогурта и равен нулю у моцареллы.
 checkPortion(171284,125,2000,5.825);
 checkPortion(171284,125,1087,151.25);
 checkPortion(170845,30,1087,151.5);
 checkPortion(171284,125,1093,57.5);
 checkPortion(170845,30,1093,145.8);
 checkTotal([{vid:171284,g:125},{vid:170845,g:30}],1013,0,1);
 checkPortion(170848,30/4,1087,88.8);
 checkPortion(170848,30/4,1093,88.125);
 checkPortion(171241,30,1091,163.8);
 checkPortion(171241,30,1093,245.7);
 checkPortion(173420,30/2,1093,170.85);
 // В подсказках о витамине D для молочных продуктов доступны только рыбы с данными.
 for(const id of [172217,171284,171241,170845,170848,173420]){
  const links=run('foodSynergy(V['+id+']).html');
  const ids=Array.from(links.matchAll(/data-route="food" data-id="(\d+)"/g),m=>m[1]);
  assert(ids.includes('172001') && ids.every(key=>catalog.V[key].values[1114]>0),id);
 }
 for(const id of [175155,171998,175120]){
  checkTotal([{vid:id,g:100}],'D',0,0);
  assert(run('foodSynergy(V['+id+']).html').includes('data-route="food" data-id="172001"'),id);
 }
 // SCI-07l. Доля ингредиента, масса после готовки и разные единицы витамина A.
 checkPortion(171287,50/4,1003,1.57);
 checkPortion(173424,25,1180,73.45);
 checkPortion(173424,50,1123,176.5);
 checkPortion(171496,60,1003,18.078);
 checkPortion(171059,90,1089,8.127);
 checkPortion(171059,90,1106,7.2);
 checkTotal([{vid:171059,g:90}],'A',0,0);
 checkPortion(169451,50,1105,2474);
 checkPortion(169451,50,1106,2484);
 checkPortion(169451,50,'A',2474+116/6+(5.5+6.5)/12);
 checkPortion(168626,50,1105,4714);
 checkPortion(168626,50,1106,4721);
 checkPortion(168626,50,'A',4714+81/6+11/12);
 checkPortion(174491,50,1089,6.44);
 checkPortion(174491,50,1105,2146.5);
 checkPortion(174491,50,1106,2148);
 checkPortion(174491,50,'A',2150);
 for(const id of [169451,168626,174491]){
  const intro=catalog.foodGuides[id].paragraphs[0];
  assert(intro.includes('планировании беременности') && intro.includes('исключить'),id);
  assert(catalog.foodGuides[id].sources.some(([title,url])=>title.includes('беременности') && url.includes('nhs.uk')),id);
 }
 for(const v of rows){
  assert(!run('foodSynergy(V['+v.id+']).html').includes('data-route="food" data-id="'+v.id+'"'),v.id);
 }
 checkPortion(169414,10,1079,2.73);
 checkPortion(169414,10,1090,39.2);
 const flax='Маленьким детям сырой молотый лён давать не следует.';
 assert(catalog.foodGuides[169414].paragraphs[0].includes(flax) && catalog.food(169414).includes(flax) && run("nutrient('1404')").includes(flax));
 assert.equal(store.get('list.nutrition.v1'),saved);
 console.log('Passed '+Object.keys(catalog.foodGuides).length+' food guides, '+anchors+' authored links, references, return and mixed portions.');
}
// SCI-09. Раздел, связанные статьи и обратный путь к исходной порции.
{
 const saved=store.get('list.nutrition.v1');
 const screen=()=>node('#main').firstChild.innerHTML;
 const to=(page,key)=>run('go('+JSON.stringify(page)+','+JSON.stringify(key)+')');
 let count=0;
 // SCI-09b. Одинаковая масса хлеба и почти равная энергия двух заправок.
 checkPortion(172688,35,1093,159.25);
 checkPortion(173430,10,1008,71.7);
 checkPortion(173430,10,1258,5.0489);
 checkPortion(171413,8,1008,70.72);
 checkPortion(171413,8,1258,1.10464);
 checkPortion(171413,100,1292,72.961);
 assert.equal(catalog.T.renal.section,'Для органов и систем');
 assert.equal(catalog.T.kidney.section,'При заболеваниях и состояниях');
 assert.equal(catalog.T.heart.section,'Для органов и систем');
 assert.equal(catalog.T.ldl.section,'При заболеваниях и состояниях');
 const categories=run('sections()');
 for(const [id,t] of Object.entries(catalog.topicGuides)){
  const section=catalog.T[id].section, anchor='data-route="topic" data-id="'+id+'"';
  assert(categories.includes(section));
  for(const name of categories){
   const page=run('section('+JSON.stringify(name)+')');
   assert.equal(page.split(anchor).length-1,Number(name===section),id+' · '+name);
  }
  to('section',section);
  assert(screen().includes(anchor));
  to('topic',id);
  const html=screen(), text=html.replace(/<[^>]*>/g,'');
  const foodHeading=id==='kidney'?'<h2>Сравнение порций</h2>':'<h2>Продукты</h2>';
  assert(html.includes(foodHeading));
  const beforeFood=html.split(foodHeading)[0];
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert(!beforeFood.includes('<details'));
  if(['heart','renal','kidney'].includes(id))assert(beforeFood.includes('В Казахстане звоните 103.'));
  if(id==='kidney')assert(beforeFood.includes('По дневнику нельзя определить уровень калия в крови.'));
  if(id==='ldl')assert(beforeFood.includes('продолжайте принимать его по назначению'));
  for(const part of [t.headline,t.intro,t.text,t.practice,t.scope].join('\n\n').split('\n\n')){
   assert.equal(text.split(part).length,2,id+' · '+part);
  }
  for(const [word,page,key] of t.links.flat()){
   assert(beforeFood.includes('class="inline-link" data-route="'+page+'" data-id="'+key+'">'+word+'</button>'),id+' · '+word);
  }
  for(const ref of t.source_ids){
   assert.equal(html.split('href="'+catalog.sources[ref].url.replaceAll('&','&amp;')+'"').length,2,ref);
  }
  const routes=[...html.matchAll(/data-route="(\w+)" data-id="(\w+)"/g)];
  assert.equal(routes.length,t.links.flat().length+t.food_order.length+t.related.length,id);
  assert.deepEqual(routes.filter(m=>m[1]==='food').map(m=>m[2]),Array.from(t.food_order));
  for(const [,page,key] of routes){
   to(page,key);
   assert.equal(run('current.p+"/"+current.id'),page+'/'+key);
   if(page==='food'){
    run("doAction.portion('serv')");
    const card=screen();
    assert(card.includes(catalog.V[key].form));
    assert.equal(card.split('data-route="topic" data-id="'+id+'"').length,2);
    to('topic',id);
    assert.equal(screen(),html);
    assert(run('window.atlasBack()') && run('portion')==='serv' && screen()===card,key+' · порция');
   }
   assert(run('window.atlasBack()') && screen()===html,id+' · возврат из '+key);
   count++;
  }
  assert(run('window.atlasBack()') && run("current.p==='section'") && run('current.id')===section);
  assert(run('window.atlasBack()'));
 }
 assert.equal(store.get('list.nutrition.v1'),saved);
 console.log('Passed '+count+' topic links, uncollapsed cautions, meal form and return.');
}
// Same variant in catalog, picker, reopened composition and meal form.
{
 const saved=store.get('list.nutrition.v1'), query=run('foodQuery');
 const search=q=>{
  const html=run('foodQuery='+JSON.stringify(q)+';catalogResults()');
  run('pickResults(foodQuery)');
  return [
   Array.from(html.matchAll(/class="food-tile" data-route="food" data-id="(\d+)"/g),m=>+m[1]),
   Array.from(node('#pickresults').innerHTML.matchAll(/data-do="pick" data-id="(\d+)"/g),m=>+m[1])
  ];
 };
 assert.deepEqual(search('')[0].sort(),Object.values(catalog.F).map(f=>f.id).sort());
 for(const [text,id] of [['сырое яйцо',171287],['ЯЙЦО  вкрутую',173424],['печень говяжья сырая',169451],
                         ['тушеная печень',168626],['печень, куриная',174491],['курага',173941]]){
  assert.deepEqual(search(text),[[id],[id]],text);
 }
 for(const text of ['сырое вкрутую','тушёная сырая','constructor']){
  assert.deepEqual(search(text),[[],[]],text);
 }
 assert.deepEqual(search('болгарский перец')[0].sort(),[169383,170108,170427]);
 assert.deepEqual(search('греча')[0],[170686]);
 run('foodGroup=F[173424].group');
 assert.deepEqual(search('курага')[0],[]);
 run('foodGroup="";foodQuery='+JSON.stringify(query));
 let checks=0;
 for(const v of rows.filter(v=>v.id!==v.food_id)){
  for(const unit of ['100','serv']){
   run("go('food',"+v.food_id+");doAction.portion('"+unit+"');doAction.form("+v.id+")");
   const screen=()=>node('#main').firstChild.innerHTML, before=screen();
   assert(run("current.id")==v.id && run('portion')===unit && before.includes(v.form),v.id);
   run("go('nut','1003')");
   assert(run('window.atlasBack()') && run('portion')===unit && screen()===before,v.id);
   run("doAction.eat(current.id)");
   assert.equal(+run('modal.vid'),v.id);
   assert(node('#overlay').innerHTML.includes('value="'+v.id+'" selected'));
   run('closeSheet();window.atlasBack()');
   checks++;
  }
 }
 const grams=node('#grams');
 grams.id='grams';
 const change=id=>handlers.change({target:{id:'mealvariant',value:String(id)}});
 run('eatForm(172421)');
 change(172420);assert.equal(+grams.value,50);
 change(172421);assert.equal(+grams.value,150);
 handlers.input({target:grams});
 change(172420);assert.equal(+grams.value,150);
 run('closeSheet();eatForm(173424)');
 grams.value='12,5';handlers.input({target:grams});change(171287);
 assert.equal(grams.value,'12,5');
 run("closeSheet();eatForm(173424,null,'25')");
 grams.value='25';change(171287);assert.equal(grams.value,'25');
 run("closeSheet();eatForm(172421,{id:'edit',vid:172421,g:150,date:localDay(),time:'12:00'})");
 grams.value='150';change(172420);assert.equal(grams.value,'150');
 run('closeSheet()');
 assert.equal(store.get('list.nutrition.v1'),saved);
 console.log('Passed '+checks+' form switches with return, form-specific search and mass preservation.');
}
checkPortion(170162,25,1098,0.54875); // медь в мг
checkPortion(173905,150,1101,0.87);
checkPortion(172336,5,1316,0.932);
checkPortion(172336,5,1404,0.45685);
checkPortion(175117,100,1278,0.909);
checkPortion(175117,100,1272,1.105);
checkPortion(171998,50,1272,0.7145);
checkPortion(171413,5,1292,3.64805);
checkPortion(170562,20,1293,4.6274);
checkPortion(173430,10,1258,5.0489);

function dailyMetric(section,id,entries) {
 const body=run(`(()=>{
  const original=state.journal;
  try {
   state.journal=${JSON.stringify(entries)}.map(e=>({...e,date:day}));
   const overview=diary(), section=${JSON.stringify(section)};
   return section===null?overview:pendingSections.get(section)();
  } finally {
   state.journal=original;
   diary();
  }
 })()`);
 const title=section==='Витамины'?'Витамин '+id:run('translations['+JSON.stringify(id)+']');
 const row=body.split('<div class="metric ').find(part=>part.includes('<strong>'+title+'</strong>'));
 assert(row,'Нет строки '+title);
 return row;
}
const component=(id,entries)=>dailyMetric('Другие компоненты пищи',id,entries);
const mineral=(id,entries)=>dailyMetric('Минералы',id,entries);
const canola={vid:172336,g:5},sunflower={vid:171025,g:5};
const manganese=mineral(1101,[{vid:173905,g:150}]);
assert(manganese.includes('0,87 мг')&&!manganese.includes('%'));
const molybdenum=mineral(1102,[{vid:172421,g:150}]);
assert(molybdenum.includes('нет данных')&&!molybdenum.includes('%'));
assert(mineral(1098,[{vid:170162,g:25}]).includes('61%'));
assert(component(1316,[sunflower]).includes('нет данных')); // «около 65%» в названии не заменяет поле 1316
assert(component(1316,[{vid:170562,g:20}]).includes('нет данных'));
assert(component(1404,[{vid:169414,g:10}]).includes('нет данных'));
const partialLA=component(1316,[canola,sunflower]);
assert(partialLA.includes('≥ 0,93 г')&&partialLA.includes('1 из 2')&&!partialLA.includes('%'));
assert(component(1278,[{vid:172421,g:150}]).includes('>0 г<')); // опубликованный ноль
assert(component(1258,[{vid:173430,g:10}]).includes('% предела'));
console.log('Passed individual mineral and fatty-acid portions, missing values, zeros, partial totals and limits.');
// SCI-14b. Независимые примеры из SCI-05a/b. В таблицах аминокислоты даны в граммах.
{
 const macro=(id,entries)=>dailyMetric(null,id,entries);
 const niacin=entries=>dailyMetric('Витамины','B3',entries);
 const oil={vid:171413,g:5}, lentils={vid:172421,g:150};
 checkPortion(171413,5,1004,5);
 checkPortion(171413,5,1008,44.2); // энергия из 1008, а не 5 × 9
 checkPortion(172420,100,1003,24.63);
 checkPortion(172421,150,1003,13.53);
 checkTotal([lentils,oil],1003,13.53); // у масла известный ноль
 checkTotal([lentils,oil],1004,5.57);
 checkTotal([lentils,oil],1008,218.2);
 const fat=macro(1004,[lentils,oil]);
 assert(fat.includes('5,57 г')&&fat.includes('Суточная норма · 57 г')&&fat.includes('>10%</b>'));
 assert(!fat.includes('предела'));
 const chicken={vid:171477,g:100}, bread={vid:172688,g:40};
 checkPortion(171477,100,1210,0.362);
 checkTotal([chicken],'B3',19.7453333333); // 13,712 мг + 362 мг / 60
 assert(component(1210,[chicken]).includes('>0,36 г<'));
 assert(niacin([chicken]).includes('>19,75 мг НЭ<'));
 assert(niacin([bread]).includes('нет данных')); // есть ниацин, нет триптофана
 const partialB3=niacin([chicken,bread]);
 assert(partialB3.includes('≥ 19,74 мг НЭ')&&partialB3.includes('1 из 2'));
 assert(run("amtFor({values:{1210:0.362}},'B3')===null")); // нет ниацина
 assert(niacin([oil]).includes('>0 мг НЭ<'));
 checkPortion(172217,200,1003,6.3);
 checkPortion(172217,200,1213,0.598);
 assert(component(1213,[{vid:172217,g:200}]).includes('>0,6 г<'));
 checkPortion(172421,150,1214,0.945);
 checkPortion(169757,150,1214,0.1455);
 const garnish=[{vid:169757,g:100},{vid:172421,g:50}];
 checkTotal(garnish,1214,0.412);
 checkTotal(garnish,1003,7.2);
 assert(component(1214,[{vid:169757,g:150}]).includes('>0,15 г<'));
 assert(component(1214,garnish).includes('>0,41 г<'));
 const buckwheat={vid:170686,g:150}, breakfast=[buckwheat,bread];
 checkPortion(170686,150,1219,0.2595);
 checkTotal(breakfast,1003,10.05);
 checkTotal(breakfast,1219,0.2595,1);
 assert(macro(1003,breakfast).includes('>10,05 г<'));
 assert(component(1219,[bread]).includes('нет данных'));
 assert(component(1219,[oil]).includes('>0 г<'));
 const valine=component(1219,breakfast);
 assert(valine.includes('≥ 0,25 г')&&valine.includes('1 из 2')&&!valine.includes('%'));
}
console.log('Passed protein and fat totals, niacin equivalents, four amino acids and incomplete mixed meals.');

// UX-05. Для чёрной смородины есть углеводы, а ячейка клетчатки пуста.
{
 assert.equal(run('balanceText(0.29,2,true)'),'≥ 0,29');
 assert.equal(run('balancePercent(100)'),'100%');
 assert.equal(run('balancePercent(100,true)'),'≥ 100%');
 assert.equal(run('balancePercent(127.9,true)'),'≥ 127%');
 assert.equal(run('balancePercent(99.8,true)'),'≥ 99%');
 const chickpeas={vid:173757,g:328}, currants={vid:173963,g:100};
 const fiber=entries=>dailyMetric(null,1079,entries);
 checkTotal([chickpeas,currants],1079,24.928,1);
 checkTotal([chickpeas,currants],1005,105.3176);
 const incomplete=fiber([chickpeas,currants]);
 assert(incomplete.includes('≥ 24,92 г')&&incomplete.includes('>≥ 99%</b>')&&incomplete.includes('1 из 2'));
 const complete=fiber([chickpeas]);
 assert(complete.includes('>24,93 г<')&&complete.includes('>&lt;100%</b>'));
 assert(fiber([{...chickpeas,g:329}]).includes('>&gt;100%</b>'));
 assert(fiber([currants]).includes('нет данных')&&!fiber([currants]).includes('width:'));
 assert(fiber([]).includes('нет записей'));
 assert(fiber([{vid:172217,g:200}]).includes('>0 г<'));
 const small=[{vid:169757,g:1}]; // 0,004 г волокон
 assert(fiber(small).includes('&lt;0,01 г')&&fiber(small).includes('&lt;1%'));
 assert(fiber([...small,currants]).includes('&gt; 0 г'));
 const weekly=run("metric(1079,'Клетчатка','г',25,[{vid:173757,g:328},{vid:173963,g:100}],7)");
 assert(weekly.includes('≥ 3,56 г')&&weekly.includes('>≥ 14%</b>'));
 const summary=entries=>run(`(()=>{
  const original=state.journal;
  try {
   state.journal=${JSON.stringify(entries)}.map(e=>({...e,date:localDay()}));
   return daySummary();
  } finally {state.journal=original}
 })()`);
 // 214,5 г масла дают 1896,18 ккал из 1900, 215 г — 1900,6.
 assert(summary([{vid:171413,g:214.5}]).includes('&lt;100%'));
 assert(summary([{vid:171413,g:215}]).includes('&gt;100%'));
 const partial=summary([{vid:171413,g:5.3},{vid:42,g:100}]);
 assert(partial.includes('≥ 46')&&!partial.includes('≥ 47')&&!partial.includes('из 1'));
}
console.log('Passed complete and incomplete bounds at 0 and 100 percent, daily and weekly, and the home summary.');
{
 const buckwheat={vid:170686,g:150}, chickpeas={vid:173757,g:50}, currants={vid:173963,g:100};
 const milk={vid:172217,g:200}, broccoli={vid:170379,g:100}, grapes={vid:174683,g:100};
 const portionCases=[
  [1005,170686,150,[29.91,4.05,1.35,null],[1079,1009,1011]],
  [1079,173757,50,[3.8,13.71],[1051]],
  [1009,169704,150,[37.185,0],[1011,1079]],
  [1010,170393,80,[2.872,3.792],[1011,1012]],
  [1011,174683,100,[7.2,8.13,0.15,15.48],[1012,1010,1009]],
  [1012,171688,150,[8.85,3.6,15.585],[1079,1010]],
  [1013,172217,200,[10.1,9.56,6.3],[1003]]
 ];
 const original=store.get('list.nutrition.v1');
 const main=()=>node('#main').firstChild.innerHTML;
 const secondPortions={
  1005:[173757,50,[13.71,3.8,2.4,null]], 1079:[170686,150,[4.05,29.91]],
  1009:[170686,150,[null,0.3]], 1010:[174683,100,[0.15,15.48]],
  1011:[169704,150,[0,0,0.36,0.36]], 1012:[174683,100,[8.13,0.9,15.48]],
  1013:[171257,20,[0.682,0.926,0.488]]
 };
 const gramsLabel=value=>value===null?'нет данных':value.toLocaleString('ru-RU',{maximumFractionDigits:2})+' г';
 function checkServing(output,fields,vid,g,values,other) {
  const name=run('F[V['+vid+'].food_id].name');
  assert(output.includes('>'+run('translations['+fields[0]+']')+'</strong>'));
  assert(output.includes('Ещё в порции · '+name+'</strong>'));
  const numbers=Array.from(output.matchAll(/<b class="num">([^<]+)<\/b>/g),m=>m[1]);
  assert.deepEqual(numbers,[values[0],other,...values.slice(1)].map(gramsLabel));
  for(const [i,value] of values.entries()){
   const k=fields[i];
   checkTotal([{vid,g}],k,value??0,value===null?0:1);
   if(i>0)assert(output.includes('>'+run('translations['+k+']')+'</span><b class="num">'+gramsLabel(value)+'</b>'));
  }
 }
 for(const [id,vid,g,expected,links] of portionCases){
  run("go('nut',"+id+")");
  const html=main(),example=run('portionExamples['+id+']');
  assert.equal(example.vid,vid);
  assert.equal(example.grams,g);
  assert.equal(example.fields[0],id);
  assert.equal(example.fields.length,expected.length);
  assert(html.includes('src="food-'+vid+'.webp"'));
  assert(html.includes('data-route="food" data-id="'+vid+'"'));
  assert(!html.includes('undefined')&&!html.includes('NaN'));
  assert.equal((html.match(/role="tab"/g)||[]).length,3);
  assert.equal((html.match(/role="tabpanel"/g)||[]).length,3);
  assert.equal((html.match(/<a href="https:\/\//g)||[]).length,run('portionText['+id+'].sources.length')+1);
  for(const link of links)assert(html.includes('data-route="nut" data-id="'+link+'"'),id+' → '+link);
  for(const {title} of run('portionText['+id+'].sections'))assert.equal(html.split(title).length,2);
  const output=html.match(/<output id="portion-result"[^>]*>(.*?)<\/output>/)[1];
  const [other,weight,values]=secondPortions[id];
  assert.equal(example.compare.vid,other);
  assert.equal(example.compare.grams,weight);
  checkServing(output,example.fields,vid,g,expected,values[0]);
  run('doAction.chooseServing("'+other+'")');
  assert.equal(node('#portion-grams').value,String(weight));
  checkServing(node('#portion-result').innerHTML,example.fields,other,weight,values,expected[0]);
  if(id===1005||id===1079){
   const depth=run('stack.length'), next=id===1005?1079:1005;
   run('doAction.chooseServing("'+vid+'")');
   change('80,5');
   run('doAction.chooseServing("'+other+'")');
   change('62,5');
   run('doAction.switchPortionNutrient()');
   assert.equal(run('current.id'),String(next));
   assert.equal(run('current.detailTab'),'portion');
   assert(main().includes('value="62,5"')&&main().includes('80,5 г'));
   assert(main().includes('data-id="'+other+'" aria-pressed="true"'));
   assert(main().includes('>'+(id===1005?'4,75':'12,46')+' г</b>'));
   run('doAction.switchPortionNutrient()');
   assert.equal(run('current.id'),String(id));
   assert.equal(run('stack.length'),depth);
   assert(main().includes('value="62,5"')&&main().includes('80,5 г'));
  } else {
   const row=component(id,[{vid,g},{vid:0,g:100}]);
   assert(row.includes('data-route="nut" data-id="'+id+'"')&&row.includes('1 из 2'));
   assert(!row.includes('class="track')&&!row.includes('%')&&!row.includes('Выберите группу'));
  }
  const foods=html.split('id="detail-nut-'+id+'-foods"')[1]+run("pendingSections.has('Ещё продукты')?pendingSections.get('Ещё продукты')():''");
  const ids=Array.from(foods.matchAll(/data-route="food" data-id="(\d+)"/g),m=>Number(m[1]));
  assert.deepEqual(ids,Array.from(run('rankedPortions('+id+').map(v=>v.id)')));
  if(id===1013){
   assert(foods.indexOf('Другие записи')>foods.indexOf('171257')&&foods.indexOf('Другие записи')<foods.indexOf('170379'));
   assert(html.split('</section><section class="detail-panel"')[0].includes('срочно вызовите скорую помощь'));
  }
  if(id===1012)assert(html.split('</section><section class="detail-panel"')[0].includes('пробуя фруктозу, опасно'));
  run('window.atlasBack()');
 }
 const carbs=dailyMetric(null,1005,[buckwheat]);
 assert(carbs.includes('>29,91 г<')&&carbs.includes('>10%</b>')&&carbs.includes('data-id="1079"'));
 assert(dailyMetric(null,1079,[buckwheat]).includes('>16%</b>'));
 assert(component(1009,[buckwheat]).includes('нет данных'));
 assert(component(1011,[{vid:169704,g:150}]).includes('>0 г<'));
 assert(component(2000,[grapes]).includes('>15,48 г<'));
 assert(component(2000,[grapes,currants]).includes('≥ 15,48 г'));
 assert(!run("diary();pendingSections.get('Остальной состав')()").includes('Сахара, всего'));
 for(const id of [1009,1010,1011,1012,1013,2000])assert(!component(id,[grapes]).includes('<b>'));
 assert(component(1013,[milk]).includes('>10,1 г<')&&!component(1013,[milk]).includes('брокколи'));
 assert(dailyMetric(null,1005,[milk]).includes('>9,56 г<'));
 assert(component(1013,[broccoli]).includes('>0,21 г<')&&component(1013,[broccoli]).includes('менее 0,1 г'));
 assert(run('food(170379)').includes('брокколи указана лактоза'));
 checkPortion(chickpeas.vid,150,1079,11.4);

 run("go('nut',1079);current.detailTab='portion'");
 function change(value) {
  const input=node('#portion-grams');
  input.id='portion-grams';
  input.value=value;
  handlers.input({target:input});
  return node('#portion-result').innerHTML;
 }
 for(const text of ['','0','-5','3.4.5','1e3','20000,1','" /><i>']){
  assert(change(text).includes('Укажите массу'));
  run('doAction.portionMeal()');
  assert(!run('modal'));
 }
 run("go('food',173757);window.atlasBack()");
 assert(!main().includes('<i>')&&main().includes('&quot; /&gt;&lt;i&gt;'));
 assert(change('0,01').includes('&lt;0,01 г'));
 assert(change('62,5').includes('>4,75 г<'));
 assert.equal(change('62.5'),change('62,5'));
 run("go('food',173757);window.atlasBack()");
 assert.equal(run('current.detailTab'),'portion');
 assert(main().includes('value="62,5"')&&main().includes('>4,75 г<'));
 run('doAction.portionMeal()');
 assert.equal(run('modal.vid'),173757);
 assert(node('#overlay').innerHTML.includes('value="62,5"'));
 run('closeSheet();window.atlasBack()');
 // Each pair refers to two exact food variants. Quantities are independent fixtures.
 const comparisonCases=[
  [1051,168409,100,95.23,'95,23 г',170686,150,113.445,'113,45 г','Отдельно выпитая вода'],
  [1180,173424,50,146.9,'146,9 мг',173757,150,64.2,'64,2 мг','Верхний допустимый уровень'],
  [1107,170393,80,6628,'6628 мкг (≈ 6,63 мг)',168462,40,2250.4,'2250,4 мкг (≈ 2,25 мг)','Входит в расчёт витамина A'],
  [1122,170457,120,3087.6,'3087,6 мкг (≈ 3,09 мг)',167765,180,8157.6,'8157,6 мкг (≈ 8,16 мг)','не входит в расчёт витамина A'],
  [1123,168462,40,4879.2,'4879,2 мкг (≈ 4,88 мг)',173424,50,176.5,'176,5 мкг (≈ 0,18 мг)','общая величина']
 ];
 assert.deepEqual(Object.keys(run('portionText')).sort(),[...portionCases,...comparisonCases].map(r=>String(r[0])).sort());
 const compact=text=>text.replace(/[\u00a0\u202f]/g,'');
 for (const [id,vid,g,amount,label,other,weight,second,otherLabel,hint] of comparisonCases) {
  const first={vid,g}, alternate={vid:other,g:weight};
  checkTotal([first],id,amount);
  checkTotal([alternate],id,second);
  const metric=component(id,[first]);
  assert(metric.includes(hint)&&metric.includes('data-route="nut" data-id="'+id+'"'));
  assert(!metric.includes('class="track')&&!metric.includes('%')&&!metric.includes('Выберите группу'));
  assert(component(id,[first,{vid:0,g:50}]).includes('записей с данными — 1 из 2'));
  assert(component(id,[]).includes('нет записей'));
  run("go('nut',"+id+");current.detailTab='portion'");
  const article=compact(main());
  assert(!article.includes('undefined')&&!article.includes('NaN'));
  assert.equal((article.match(/role="tab"/g)||[]).length,3);
  assert.equal((article.match(/data-do="chooseServing"/g)||[]).length,2);
  assert.equal((article.match(/<a href="https:\/\//g)||[]).length,run('portionText['+id+'].sources.length')+1);
  const [overview,panel]=article.split('id="detail-nut-'+id+'-portion"');
  assert(panel.includes('value="'+g+'"')&&panel.includes('>'+label+'</b>')&&panel.includes('>'+otherLabel+'</b>'));
  assert.equal((panel.match(/<output /g)||[]).length,1);
  if(id===1107)assert(overview.includes('data-route="vit" data-id="A"')&&overview.includes('курили раньше'));
  if(id===1123)assert(overview.includes('офтальмолог')&&overview.includes('data-route="vit" data-id="A"'));
  if(id===1122)assert(overview.includes('data-route="nut" data-id="1107"'));
  change('62,5');
  run('doAction.chooseServing("0")');
  assert.equal(run('selectedServing(portionExamples[current.id]).vid'),vid);
  run('doAction.chooseServing("'+other+'")');
  assert.equal(node('#portion-grams').value,String(weight));
  assert(node('#portion-food').innerHTML.includes('data-id="'+other+'"'));
  assert(node('#portion-result').innerHTML.includes('62,5 г'));
  assert(change('0').includes('Укажите массу'));
  run('doAction.portionMeal()');
  assert(!run('modal'));
  run('doAction.chooseServing("'+vid+'")');
  assert.equal(node('#portion-grams').value,'62,5');
  assert(!node('#portion-result').innerHTML.includes('comparison'));
  run('doAction.chooseServing("'+other+'")');
  assert.equal(node('#portion-grams').value,'0');
  assert.equal(change('18.25'),change('18,25'));
  run("go('food',"+other+");window.atlasBack()");
  assert(main().includes('value="18,25"')&&main().includes('data-id="'+other+'" aria-pressed="true"'));
  assert.equal(run('current.detailTab'),'portion');
  run('doAction.portionMeal()');
  assert.equal(run('modal.vid'),other);
  assert(node('#overlay').innerHTML.includes('value="18,25"'));
  run('closeSheet();doAction.chooseServing("'+vid+'")');
  assert.equal(node('#portion-grams').value,'62,5');
  assert(compact(change(String(g))).includes('>'+label+'</b>'));
  change('0,01');
  if(id===1122)assert(node('#portion-result').innerHTML.includes('&lt;0,01 мг'));
  run("window.atlasBack();go('nut',"+id+")");
  assert.equal(compact(main()),article);
  run('window.atlasBack()');
 }
 checkPortion(170393,80,'A',1336.4666666666667);
 checkPortion(170393,80,1106,668);
 checkPortion(170393,80,1107,6628);
 assert(component(1122,[chickpeas]).includes('>0 мкг<'));
 for(const id of [1180,1107,1122,1123]){
  const absent=rows.find(v=>v.values[id]==null);
  assert(absent && component(id,[{vid:absent.id,g:50}]).includes('нет данных'));
 }
 assert.equal(store.get('list.nutrition.v1'),original);
 assert.equal(run('state.journal.length'),1);
}
console.log('Passed 12 serving pairs, totals and fibre toggle, diary links, zero vs missing, editing, Back and cancel.');
// Тексты SCI-14b в прежнем каркасе. Проверяем, что виден полный текст, а ссылки ведут к нужной форме.
{
 const saved=store.get('list.nutrition.v1');
 const guides=run('nutrientGuides');
 const families={omega3:[1404,1278,1272],omega6:[1316],omega9:[1292]};
 const expected=[1003,1004,1404,1278,1272,1316,1258,1292,1293,1210,1213,1214,1219].map(k=>'nut/'+k)
  .concat(Object.keys(families).map(k=>'family/'+k));
 assert.deepEqual(Object.keys(guides).sort(),expected.sort());
 let anchors=0;
 for(const [route,guide] of Object.entries(guides)){
  const [page,key]=route.split('/');
  run("go('"+page+"','"+key+"')");
  const html=node('#main').firstChild.innerHTML;
  const text=html.replace(/<[^>]*>/g,'');
  assert(!/undefined|NaN|claim_id|\*\*/.test(html),route);
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert(!html.includes('role="tab"')&&!html.includes('id="portion-grams"'),route);
  for(const section of guide.sections){
   for(const part of [section.title,...section.paragraphs])assert.equal(text.split(part).length,2,route+' · '+part);
   for(const [word,to,id] of section.links.flat()){
    assert(html.includes('data-route="'+to+'" data-id="'+id+'">'+word+'</button>'),route+' → '+word);
    run("go('"+to+"','"+id+"')");
    if(to==='food')assert(node('#main').firstChild.innerHTML.includes(run('V['+id+'].form')));
    assert(run('window.atlasBack()'));
    assert.equal(node('#main').firstChild.innerHTML,html,route+' · возврат');
    anchors++;
   }
  }
  assert(html.includes('Материалы и источники'));
  assert.equal((html.match(/<a href="https:\/\//g)||[]).length,guide.sources.length+1);
  for(const [label,url] of guide.sources)assert(html.includes('href="'+url+'">'+label+'</a>'));
  if(page==='nut'){
   const list=run("pendingSections.get('Сравнить продукты по порции')()");
   const ids=Array.from(list.matchAll(/data-route="food" data-id="(\d+)"/g),m=>+m[1]);
   assert.deepEqual(ids,Array.from(run('rankedPortions('+key+').map(v=>v.id)')));
  }else{
   const forms=html.split('<div class="chip">')[1].split('</div>')[0];
   assert.deepEqual(Array.from(forms.matchAll(/data-route="nut" data-id="(\d+)"/g),m=>+m[1]),families[key]);
   assert(!run("diary();pendingSections.get('Другие компоненты пищи')()").includes('data-id="'+key+'"'));
   checkTotal([{vid:175117,g:100}],key,0,0);
  }
  run('window.atlasBack()');
 }
 assert.equal(store.get('list.nutrition.v1'),saved);
 checkTotal([{vid:173430,g:5},{vid:172336,g:5}],1258,2.8927);
 checkTotal([{vid:171998,g:50},{vid:171998,g:50}],1272,1.429);
 checkPortion(171705,70,1079,4.69);
 checkTotal([{vid:172336,g:5},{vid:169414,g:10}],1404,0.45685,1);
 assert(component(1404,[{vid:169414,g:10}]).includes('нет данных'));
 assert(component(1316,[{vid:170562,g:20}]).includes('нет данных'));
 assert(component(1293,[{vid:170562,g:20}]).includes('>4,63 г<'));
 assert(run("nutrient(1003).includes('С началом диализа')"));
 assert(run("nutrient(1210).includes('Это предупреждение относится к добавкам')"));
 assert(run("nutrient(1272).includes('хорошо приготовленную рыбу')"));
 console.log('Passed '+expected.length+' integrated texts, '+anchors+' anchors, quantities, family routes and read-only navigation.');
}
run("balanceRange='week'");assert(run('diary()').includes('из 7'));
assert(component(1293,[{vid:170562,g:20}]).includes('>0,66 г<')); // среднее за неделю
// Exercise the same deferred mineral section which opens in the diary.
const mineralSection = () => run("diary();pendingSections.get('Минералы')()");
const savedStandard = run('state.standard'), savedProfile = run('state.profile');
const adultMinerals = mineralSection();
assert(adultMinerals.includes('Как читать шкалу натрия') && adultMinerals.includes('2000 мг натрия'));
assert(adultMinerals.includes('https://www.who.int/news-room/fact-sheets/detail/sodium-reduction'));
assert(adultMinerals.includes('Как учтён хлорид') && adultMinerals.includes('нет данных'));
for(const standard of ['girl11','baby1']){
 run("state.standard="+JSON.stringify(standard));
 assert(!mineralSection().includes('2000 мг натрия'));
}
run("state.standard='';state.profile='Женщины 19–50 лет'");
assert(mineralSection().includes('Как читать шкалу натрия'));
run("state.profile=''");
assert(!mineralSection().includes('Как читать шкалу натрия'));
assert(!run("metric('1088','Хлорид','мг',2300,[],1)").includes('Как учтён хлорид'));
assert(run("mineralBalanceHelp('1088',null,1,2)").includes('В сумму вошли порции'));
assert(!run("mineralBalanceHelp('1088',null,2,2)"));
run("state.standard="+JSON.stringify(savedStandard)+";state.profile="+JSON.stringify(savedProfile));
const p=JSON.parse(store.get('list.nutrition.v1'));assert(p.journal.length===1&&p.shop.length===1&&p.profile);
console.log('Passed',rows.length,'food variants,',topics.length,'topics, 121 images, all nutrients, search, back stack, meal entry, purchases, saved state and daily/weekly/partial/missing calculations. Fe',iron,'mg for 150g,',fraction.toFixed(2),'percent.');
assert(run('!T.bleeding && T.menses.title==="Ритм цикла"'));
assert(run('Object.values(V).every(v=>v.topic_ids.every(id=>!!T[id]))'));
assert(run("food(169097).includes('data-route=\"vit\" data-id=\"C\"') && food(169097).includes('data-route=\"food\" data-id=\"172421\"')"));
run("go('home','',true)");
for(const name of ['touchstart','touchend','touchmove','pointermove'])assert(!handlers[name]);
assert.deepEqual(Array.from(run('tabs.map(([key])=>key)')),['home','catalog','diets','diary']);
assert(run("diary().indexOf('Нутритивный баланс')<diary().indexOf('Здоровье и заметки') && diary().indexOf('Здоровье и заметки')<diary().indexOf('Ритм цикла')"));
for(const key of ['catalog','diets','diary','home']){
 run("doAction.root('"+key+"')");assert.equal(run('current.p'),key);
 const page=node('#main').firstChild;run("doAction.root('"+(key==='home'?'catalog':'home')+"');doAction.root('"+key+"')");assert.equal(node('#main').firstChild,page);
}
assert.equal(run('stdFor(1008)'),1900);
assert.equal(run('stdFor(1003)'),57);
assert.equal(run('stdFor(1079)'),25);
assert(!run('diary()').includes('data-do="target"'));
const partial=run("(()=>{let measured=Object.values(V).find(v=>v.values[1010]>0),unknown=Object.values(V).find(v=>v.values[1010]==null);return metric('1010','Сахароза','г',10,[{vid:measured.id,g:100},{vid:unknown.id,g:100}],1)})()");assert(partial.includes('≥')&&partial.includes('1 из 2'));
console.log('Passed illustrated mineral and vitamin navigation, cycle merge, crosslinks, isolated targets, four persistent tab surfaces, touch gestures and diary health placement.');

for(const v of rows){
 const guide=catalog.foodGuides[v.id];
 const title=guide?.plain?guide.title:guide?.subheads?.[1]||'Чем полезен';
 assert(run('food('+v.id+')').includes(title),v.id);
}
for(const k of run('Object.keys(vitamins)'))assert(run('vitamin('+JSON.stringify(k)+')').includes('Чем полезен'));
assert(!run('catalogResults()').includes('<img'));
for(const [key,p] of Object.entries(run('standardProfiles'))){
 assert(run('D.minerals_ref['+JSON.stringify(p.micro)+'] && D.kz_vitamin_reference.daily_values['+JSON.stringify(p.micro)+']'));
 for(let level=0;level<5;level++)assert(run('selectedStandard('+JSON.stringify(key)+','+level+').macros.every(n=>n>0)'));
}
run("state.standard='f30';state.activity=2;state.targets={1089:999};state.goals={1008:999}");
assert.equal(run('stdFor(1008)'),2550);
assert.deepEqual(Array.from(run("selectedStandard('f30',2).macros")),[2550,80,79,379]);
assert.equal(run("selectedStandard('preg30',2).macros[0]"),2800);
assert.equal(run("selectedStandard('lact119',1).macros[0]"),2700);
assert.equal(run("selectedStandard('f75',2).macros[0]"),2000);
assert.equal(run("selectedStandard('boy14',2).macros[0]"),2500);
assert(run("metric('1089','Железо','мг',23,state.journal,1)").includes('23 мг'));
run("go('cycle');cycleEdit()");for(let i=0;i<5;i++)node('#feeling'+i).checked=i===2;
node('#cstart').checked=true;node('#cflow').value='Умеренные';node('#ctext').value='<тест>';call();
assert(run('state.cycle[day].start && state.cycle[day].feelings[0]==="Вздутие"'));
assert(run('cyclePage().includes("&lt;тест&gt;")'));
run("state.cycle['2020-01-03']={feelings:['Вздутие'],text:'',flow:''};state.journal.push({id:'extra',date:'2020-01-03',time:'10:00',g:120,vid:172421})");
assert(run("observationPage().includes('Продукт в повторных записях')"));
run("doAction.pairbuy();doAction.pairbuy()");assert.equal(run('state.shop.filter(x=>!x.bought&&x.vid===172421).length'),1);
run("state.stars[169097]=true;shopFilter='stars'");assert(run("shopping().includes('Апельсин')"));
console.log('Passed population standards, activity bands, pregnancy and lactation adjustments, legacy targets, cycle entries, meal observations and shopping.');

for(const id of ['A','C','D']){
 const html=run("vitamin('"+id+"')");
 assert(html.includes('pilot-vit') && !html.includes('undefined') && !html.includes('claim_id'));
 assert(fs.existsSync(path.join(base,'vit-'+id+'.webp')));
 assert(html.lastIndexOf('Материалы и источники')>html.lastIndexOf('По теме'));
 for (const [_,page,key] of html.matchAll(/data-route="(food|nut|topic|vit)" data-id="([^"]+)"/g)){
  const table={food:'V',topic:'T',vit:'vitamins',nut:'translations'}[page];
  assert(run(table+'['+JSON.stringify(key)+']'),page+'/'+key);
 }
}
assert(run("portionResult('D',175155).includes('нет значения')"));
assert(run("portionResult('D',173424).includes('1,1 мкг')"));

assert(run("readSnapshot(null).damaged === false"));
for(const raw of ['null','[]','42','{','{"journal":null}','{"shop":[null]}']){
 const snapshot=run('readSnapshot('+JSON.stringify(raw)+')');
 assert(snapshot.damaged && Array.isArray(snapshot.value.journal) && Array.isArray(snapshot.value.shop));
}
assert(run("readSnapshot(JSON.stringify({cycle:{day:{text:'утро'}}})).value.cycle.day.feelings.length===0"));
assert(run("balance([{vid:42,g:25},{vid:171241,g:null},{vid:171241,g:30}],1093).known===1"));
console.log('Passed damaged and legacy snapshot shapes and partial nutrient coverage.');

// An earlier diary day survives the article round-trip. Saving once adds only that food.
{
 const oldCount=run('state.journal.length');
 run("day='2025-01-12';go('diary','',true);go('nut',1005);current.detailTab='portion'");
 const mass=node('#portion-grams');
 mass.value='80,5';
 handlers.input({target:mass});
 run('doAction.chooseServing("173757")');
 mass.value='62,5';
 handlers.input({target:mass});
 run('doAction.switchPortionNutrient()');
 assert.equal(run('current.id'),'1079');
 assert.equal(run('state.journal.length'),oldCount);
 run('doAction.portionMeal()');
 const form=node('#overlay').innerHTML;
 for(const key of ['edate','grams','etime']){
  node('#'+key).value=form.match(new RegExp('id="'+key+'"[^>]*value="([^"]*)"'))[1];
 }
 assert.equal(node('#edate').value,'2025-01-12');
 assert.equal(node('#grams').value,'62,5');
 node('#mealvariant').value=String(run('modal.vid'));
 node('#enote').value='';
 call();
 const saved=run("readSnapshot(localStorage.getItem('list.nutrition.v1')).value.journal");
 assert.equal(saved.length,oldCount+1);
 const entry=saved[saved.length-1];
 assert.equal(entry.date,'2025-01-12');
 assert.equal(entry.vid,173757);
 assert.equal(entry.g,62.5);
 checkTotal([entry],1079,4.75);
 checkTotal([entry],1005,17.1375);
 checkTotal([entry],1009,0,0);
}
console.log('Passed selected diary day, decimal serving, explicit save and reading the saved record.');

// Switch to the second food, save only it, then verify the stored amount and the diary calculation.
{
 const count=run('state.journal.length');
 run("go('diary','',true);day='2025-01-13';go('nut',1051);current.detailTab='portion';doAction.chooseServing('170686')");
 node('#portion-grams').value='90,5';
 handlers.input({target:node('#portion-grams')});
 run('doAction.portionMeal()');
 const form=node('#overlay').innerHTML;
 for(const key of ['edate','grams','etime'])node('#'+key).value=form.match(new RegExp('id="'+key+'"[^>]*value="([^"]*)"'))[1];
 assert(form.includes('value="170686" selected'));
 node('#mealvariant').value='170686';
 node('#enote').value='';
 call();
 const saved=run("readSnapshot(localStorage.getItem('list.nutrition.v1')).value.journal");
 assert.equal(saved.length,count+1);
 const entry=saved[count];
 assert.equal(entry.date,'2025-01-13');
 assert.equal(entry.vid,170686);
 assert.equal(entry.g,90.5);
 checkTotal([entry],1051,68.44515);
}
console.log('Passed five paired portions, independent weights, exact food save, micrograms, combined fields and A equivalents.');
