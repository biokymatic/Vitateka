'use strict';

// Development-only index. Keep the full finding, study population and caveats in layer A.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const research = file => read('research/' + file);
const index = JSON.parse(research('claims.json'));
const sources = JSON.parse(read('SOURCES.json')).sources;

function table(file) {
  const [header,...rows] = research(file).trimEnd().split('\n');
  const keys = header.split('\t');
  const result = new Map();
  for (const line of rows) {
    const values = line.split('\t');
    assert.equal(values.length,keys.length,file);
    assert(!result.has(values[0]),'Повтор маршрута '+values[0]);
    result.set(values[0],Object.fromEntries(keys.map((key,i)=>[key,values[i]])));
  }
  return result;
}

const coverage = table('coverage.tsv');
const reviews = table('completeness.tsv');
const parts = new Map();
function packageLines(file) {
  assert(/^[\w.-]+\.md$/.test(file),'Неизвестный пакет '+file);
  if (!parts.has(file)) parts.set(file,research(file).split('\n'));
  return parts.get(file);
}

// Complete sections only. A change to a different food in the same file is unrelated.
function researchSection(route) {
  const row = coverage.get(route);
  // A verified composition can precede the editorial package for this food.
  if (row.science==='pending' && row.package==='—') return null;
  const lines = packageLines(row.package);
  const start = lines.findIndex(s=>s.startsWith('## '+route+' · '));
  assert(start>=0,'Не найден раздел '+route);
  const end = lines.findIndex((s,i)=>i>start && s.startsWith('## '));
  return lines.slice(start,end<0 ? undefined : end).join('\n').trim();
}

// Some packages state the route on each row, others on the section or article.
function checkDefinition(claim, code, line, lines) {
  const targets = [claim.target_id,...(claim.also_applies_to||[])];
  assert.equal(new Set(targets).size,targets.length,code+'повтор маршрута');
  if (line.startsWith('- **'+code)) {
    const type = claim.claim_type==='composition' ? '' : claim.claim_type+' · ';
    assert(line.startsWith('- **'+code+targets.join(', ')+' · '+type+claim.evidence+'.**'),code+'проверьте список маршрутов и тип');
    return;
  }
  assert.equal(targets.length,1,code+'нет списка маршрутов');
  if (line.startsWith('| '+code+'nut/')) {
    assert(line.startsWith('| '+code+claim.target_id+' | csv.') && claim.claim_type==='composition',code+'проверьте маршрут строки');
    return;
  }
  const before = lines.slice(0,lines.indexOf(line));
  const heading = before.filter(s=>s.startsWith('## ')).pop();
  const section = heading ? before.slice(before.lastIndexOf(heading)) : before;
  const header = section.find(s=>s.startsWith('A · nut/')) || heading || section.find(s=>s.includes(' · A · '));
  const route = header?.match(/(?: · |target_id )(nut\/\d+|family\/omega[369])(?:\.| · |$)/)?.[1];
  assert.equal(route,claim.target_id,code+'проверьте маршрут раздела');
  if (claim.claim_type==='composition') {
    assert(line.startsWith('**'+code+'established.'),code);
  } else if (line.includes('| '+code+'relevant_checked |')) {
    assert(claim.claim_type==='physiological_role' && claim.evidence==='established',code);
  } else {
    assert(line.startsWith('| '+code),code+'нет типа утверждения');
    const [,type,...levels] = line.split('|')[1].trim().split(' · ');
    assert(type.split(' и ').includes(claim.claim_type) && levels.pop()===claim.evidence,code);
  }
}

function definition(claim, file) {
  const code = claim.claim_id+' · ';
  const lines = packageLines(file);
  const matches = lines.filter(s=>s.startsWith('**'+code) || s.startsWith('- **'+code) || s.includes('| '+code));
  assert.equal(matches.length,1,claim.claim_id+' должен иметь одно определение в '+file);
  const line = matches[0];
  checkDefinition(claim,code,line,lines);
  assert(claim.system && claim.limit && claim.source_ids.length,code+'неполное описание');
  const refs = claim.source_ids.map(key=>{
    const source = sources[key];
    assert(source && source.status==='verified' && source.url.startsWith('https://'),code+key);
    const scope = key==='csv' ? source.checked_location : source.scope_by_package?.[file];
    assert(scope && line.split(/[^\w]+/).includes(key),code+'проверьте источник '+key);
    return [key,source.url,source.doi,source.pmid,scope];
  });
  return {line,refs};
}

function checkAmounts(app, item, fields, id) {
  const {route,grams,amount,unit,additional={},additional_units:units={},missing_reason:reason} = item;
  assert(Object.keys(units).every(key=>Object.hasOwn(additional,key)),id+' · единица без поля');
  const values = {[fields[0]]:amount,...additional};
  assert(!Object.hasOwn(additional,fields[0]),id+' · повтор главного показателя');
  assert.deepEqual(Object.keys(values).sort(),Array.from(fields,String).sort(),id+' · поля состава '+route);
  const missing = Object.values(values).includes(null);
  assert(missing ? typeof reason==='string' && reason.trim() : reason===undefined,id+' · причина пропуска '+route);
  const vid = Number(route.split('/')[1]);
  for (const field of fields) {
    const expected = values[field];
    const result = app.balance([{vid,g:grams}],field);
    assert.equal(units[field] ?? unit,app.amountUnit(field),id+' · единица '+field);
    const matches = expected===null ? result.known===0 && app.V[vid].values[field]==null :
      result.known===1 && Number.isFinite(expected) && Math.abs(result.sum-expected)<1e-9;
    assert(matches,id+' · состав '+route+' · '+field);
  }
}

function inspect(claim, app) {
  const {claim_id:id,target_id:target,review_hash:previous,...attributes} = claim;
  const review = reviews.get(target);
  assert(review && review.completeness==='reviewed' && review.package===coverage.get(target).package,id+' · '+target);
  const basis = definition(claim,review.package);
  const key = target.split('/')[1];
  const guide = app.nutrientGuides[target];
  const article = guide || app.portionText[key];
  assert(article,id+' · нет подключённой карточки');
  const linked = {};
  // A family explains which rows to read. It has no food quantity of its own.
  if (target.startsWith('family/')) {
    assert(guide && claim.claim_type!=='composition',id+' · нельзя суммировать семейство');
    const forms = app.omegaFamilies[key].forms;
    for (const field of forms) {
      const route = 'nut/'+field;
      assert(app.nutrientGuides[route] && reviews.get(route)?.completeness==='reviewed',id+' · '+route);
      linked[route] = app.nutrientGuides[route].sections;
    }
  }
  for (const route of claim.also_applies_to||[]) {
    const other = reviews.get(route), otherKey = route.split('/')[1];
    assert(route.startsWith('nut/') && other?.completeness==='reviewed' && other.package===review.package &&
      coverage.get(route)?.package===review.package && app.portionText[otherKey],id+' · '+route);
    linked[route] = [app.portionText[otherKey].sections,app.portionExamples[otherKey]];
  }
  // Other articles may quote an example without becoming separate diary indicators.
  for (const [route,note] of Object.entries(claim.quoted_in||{})) {
    const other = app.nutrientGuides[route];
    assert(claim.claim_type==='composition' && route!==target && !linked[route] && other &&
      reviews.get(route)?.completeness==='reviewed' && note.trim(),id+' · зависимый текст '+route);
    linked[route] = other.sections;
  }
  // Only a food composition record may establish a numerical food link.
  if (claim.claim_type==='composition') {
    assert(claim.evidence==='established' && !claim.also_applies_to && claim.source_ids.includes('csv'),id+' · состав');
    const example = app.portionExamples[key];
    assert(Array.isArray(claim.portions) && claim.portions.length,id+' · примеры состава');
    if (!guide) {
      assert(example?.compare && example.fields[0]===+key,id+' · активная пара');
      assert.equal(claim.portions.length,2,id);
    }
    for (const [i,item] of claim.portions.entries()) {
      const {route,grams,amount,unit} = item;
      const vid = Number(route.split('/')[1]);
      assert(route==='food/'+vid && !linked[route] && coverage.has(route) && app.V[vid],id+' · '+route);
      // Static text may mention one or several foods, without editable comparison controls.
      if (!guide) {
        const shown = i===0 ? example : example.compare;
        assert(vid===shown.vid && grams===shown.grams,id+' · отображаемая порция '+route);
      }
      assert(basis.line.match(/food\/\d+/g)?.includes(route),id+' · нет пищевого примера в слое A '+route);
      assert(Number.isFinite(grams) && grams>0 && unit===app.amountUnit(+key),id+' · масса или единица '+route);
      const fields = guide ? [+key,...Object.keys(item.additional||{}).map(Number)] : example.fields;
      checkAmounts(app,item,fields,id);
      // The full food composition lists published fields only.
      if (amount!==null) assert(app.food(vid).includes('data-route="nut" data-id="'+key+'"'),route+' → '+target);
      const variant = app.V[vid];
      linked[route] = [variant.form,variant.portion_summary,app.kitchen[variant.food_id],researchSection(route)];
      if (app.foodGuides[vid]) linked[route].push(app.foodGuides[vid]);
    }
  } else {
    assert(!claim.portions,id+' · клинический тезис нельзя переносить на порцию');
  }
  for (const [route,note] of Object.entries(claim.topics||{})) {
    const topic = app.T[route.split('/')[1]];
    assert(route.startsWith('topic/') && coverage.has(route) && topic && note.trim(),id+' · '+route);
    linked[route] = app.topicGuides[route.slice(6)] ? [topic,researchSection(route)] : topic;
  }
  const context = guide ? guide.sources : app.portionExamples[key];
  const hash = createHash('sha256').update(JSON.stringify(
    [id,target,attributes,review.package,basis,article.sections,context,linked])).digest('hex');
  return {id,target,hash,previous,routes:Object.keys(linked),file:review.package};
}

// Compare the published form and every row of its research table with the offline copy and diary.
// План C указывает основания каждого абзаца B и ссылки, оставленные только в A.
function editorialPlan(route, section) {
  const [basis,rest]=section.split('**B · ');
  const [body,plan]=rest.split('**C · ');
  const archive=new Set((plan.match(/^Только в A · (.+)$/m)?.[1]||'').split(' ').filter(Boolean));
  const rows=plan.match(/^Основания · (.+)$/gm)||[];
  if(!rows.length && coverage.get(route).package!=='ED-01b-fruit.md')return archive;
  assert.equal(rows.length,1,route+' · проверьте строку оснований');
  const entries=rows[0].slice('Основания · '.length).split(' | ');
  assert.equal(entries.length,body.trim().split('\n\n').length,route+' · проверьте основания абзацев');
  const ids=new Map();
  for(const [,id,line] of basis.matchAll(/^\*\*(?:A · )?([A-Z][A-Z0-9]*-(?:D|P|\d+))(?: · |\.\*\* )(.+)$/gm)){
    assert(!ids.has(id),route+' · повтор тезиса '+id);
    ids.set(id,Array.from(line.matchAll(/\[(\w+)\]/g),m=>m[1]).filter(k=>!archive.has(k)));
  }
  for(const [i,entry] of entries.entries()){
    if(entry==='вкус' && !plan.includes('\nПодача · ') && i===entries.length-1 && route.startsWith('food/'))continue;
    for(const id of entry.split(' ')){
      assert(ids.get(id)?.length,route+' · абзац '+(i+1)+' · проверьте тезис и источник '+id);
    }
  }
  return archive;
}

function checkFoodGuides(app) {
  const expected = [...coverage.values()].filter(r=>r.target_id.startsWith('food/') &&
    r.integration==='text_integrated').map(r=>r.target_id);
  assert.deepEqual(Object.keys(app.foodGuides).map(id=>'food/'+id).sort(),expected.sort(),
    'Проверьте охват текстов продуктов');
  for (const route of expected) {
    const vid = Number(route.split('/')[1]);
    const v = app.V[vid], guide = app.foodGuides[vid], article = researchSection(route);
    assert(article.includes('FDC '+vid+', '+v.form+'. Съедобная порция '+v.portion_g+' г.'),
      route+' · форма или порция');
    if (guide.plain) {
      assert(article.includes('\nПодача · состав и польза') && !article.includes('Пара food/'),route);
      const headings=Array.from(article.matchAll(/^Заголовок (\d+) · (.+)$/gm),m=>[m[1],m[2]]);
      assert.deepEqual(Object.entries(guide.subheads||{}),headings,route+' · заголовки мини-статей');
    } else assert(article.includes('Пара food/'+app.kitchen[v.food_id].with+' '),route+' · пара продуктов');
    const archive = editorialPlan(route,article);
    const basis = article.split('**B · ')[0];
    const refs = new Set(Array.from(basis.matchAll(/\[(\w+)\]/g),m=>m[1]));
    const urls = [];
    for (const key of refs) {
      const source = sources[key], file = coverage.get(route).package;
      assert(source?.status==='verified' && source.url.startsWith('https://') &&
        source.scope_by_package?.[file],route+' · источник '+key);
      if (key!=='csv' && !archive.has(key)) urls.push(source.url);
    }
    assert(refs.has('csv') && urls.length,route+' · основания текста');
    assert.deepEqual(Array.from(guide.sources,([,url])=>url),urls,route+' · адреса источников');
    const plan = article.split('**C · ')[1].match(/\b(?:food|nut|vit|family|topic)\/\w+/g) || [];
    for (const [,kind,key] of guide.links.flat()) {
      const dest = kind+'/'+key;
      assert(coverage.has(dest) && dest!==route && plan.includes(dest),route+' · переход '+dest);
    }
    const header = '| Поле | Показатель | Единица | На 100 г | На '+v.portion_g+' г |';
    const table = article.split('\n\n').find(s=>s.startsWith(header));
    assert(table,route+' · таблица состава');
    const fields = new Set();
    for (const line of table.split('\n').slice(2)) {
      const cells = line.split('|').map(s=>s.trim());
      const [,key,,unit,per100,perServing] = cells;
      assert(cells.length===7 && /^\d+$/.test(key) && !fields.has(key),route+' · строка '+line);
      fields.add(key);
      const label = route+' · поле '+key;
      assert.equal(app.amountUnit(Number(key)),unit,label+' · единица');
      const result = app.balance([{vid,g:v.portion_g}],Number(key));
      if (per100==='пропуск') {
        assert(perServing==='пропуск' && v.values[key]==null && !result.known,label+' · пропуск');
      } else {
        assert([per100,perServing].every(n=>/^\d+(,\d+)?$/.test(n)),label+' · число');
        assert.equal(v.values[key],Number(per100.replace(',','.')),label+' · на 100 г');
        assert(result.known===1 && Math.abs(result.sum-Number(perServing.replace(',','.')))<1e-9,
          label+' · порция');
      }
    }
    const body = article.split('**B · ')[1].split('**C · ')[0].trim();
    assert(fields.size && body===guide.title+'.** '+guide.paragraphs.join('\n\n'),
      route+' · проверьте текст продукта');
  }
}

function checkTopicGuides(app) {
  const routes = [...coverage.values()].filter(row=>row.target_id.startsWith('topic/') &&
    row.integration==='text_integrated').map(row=>row.target_id);
  assert.deepEqual(Object.keys(app.topicGuides).map(id=>'topic/'+id).sort(),routes.sort(),
    'Проверьте охват текстов тем');
  for (const route of routes) {
    const id = route.slice(6), t = app.T[id], file = coverage.get(route).package;
    const section = researchSection(route);
    const [basis,copy] = section.split('**B · ');
    const [body,plan] = copy.split('**C · ');
    assert(section.startsWith('## '+route+' · '+t.title+' · '+t.headline+'\n'),route+' · заголовок');
    const paragraphs = [t.intro,t.text,t.practice,t.scope].join('\n\n');
    assert(body.trim()===t.headline+'.** '+paragraphs,route+' · проверьте текст темы');
    const refs = [...new Set(Array.from(basis.matchAll(/\[(\w+)\]/g),m=>m[1]))];
    assert(refs.includes('fdc') && refs.includes('csv'),route+' · таблица состава');
    const archive = editorialPlan(route,section);
    assert.deepEqual(Array.from(t.source_ids),refs.filter(ref=>ref!=='csv' && !archive.has(ref)),route+' · набор источников');
    for (const ref of refs) {
      const src = sources[ref];
      assert(src?.status==='verified' && src.scope_by_package?.[file] &&
        src.url.startsWith('https://') && (archive.has(ref) || app.sources[ref]?.url===src.url),route+' · источник '+ref);
    }
    for (const [,kind,key] of t.links.flat()) {
      const dest = kind+'/'+key;
      assert(coverage.has(dest) && plan.match(/\b(?:nut|vit|family)\/\w+/g)?.includes(dest),
        route+' · переход '+dest);
    }
    const foods = [...plan.matchAll(/^- food\/(\d+) · (.+)$/gm)];
    assert.deepEqual(foods.map(m=>m[1]),Array.from(t.food_order),route+' · порядок продуктов');
    assert.deepEqual(Object.keys(t.food_relations).sort(),Array.from(t.food_order).sort(),route+' · список продуктов');
    for (const [,key,label] of foods) {
      assert(app.V[key] && t.food_relations[key]===label,route+' · подпись food/'+key);
    }
    for (const v of Object.values(app.V)) {
      assert.equal(v.topic_ids.filter(key=>key===id).length,Number(!!t.food_relations[v.id]),
        route+' · обратная ссылка food/'+v.id);
    }
    const related = Array.from(plan.matchAll(/\btopic\/(\w+)/g),m=>m[1]);
    assert.deepEqual(related,Array.from(t.related),route+' · соседние темы');
    for (const other of related) {
      assert(other!==id && app.T[other] &&
        app.crosslinks.filter(pair=>pair.includes(id)&&pair.includes(other)).length===1,route+' · связь '+other);
    }
  }
}

// Direct links in edited articles are useful for review but are not new scientific claims.
function reportArticleLinks(app, query) {
  let matches = 0;
  for (const [id,guide] of Object.entries(app.foodGuides)) {
    const route = 'food/'+id;
    const partner = guide.plain ? null : 'food/'+app.kitchen[app.V[id].food_id].with;
    const mentions = guide.links.flat().some(([,kind,key])=>kind+'/'+key===query);
    const reasons = [];
    if (query===route) reasons.push('сама карточка');
    if (mentions) reasons.push('ссылка в тексте');
    if (query===partner) reasons.push('кулинарная пара');
    if (reasons.length) {
      console.log('SCI-07',route,coverage.get(route).package,'·',reasons.join(', '));
      matches++;
    }
  }
  for (const [id,guide] of Object.entries(app.topicGuides)) {
    const route = 'topic/'+id;
    const reasons = [];
    if (query===route) reasons.push('сама тема');
    if (guide.links.flat().some(([,kind,key])=>kind+'/'+key===query)) reasons.push('ссылка в тексте');
    if (guide.food_order.some(key=>'food/'+key===query)) reasons.push('продукт и обратная ссылка');
    if (guide.related.some(key=>'topic/'+key===query)) reasons.push('соседняя тема');
    if (reasons.length) {
      const file = coverage.get(route).package;
      console.log(file.slice(0,6),route,file,'·',reasons.join(', '));
      matches++;
    }
  }
  return matches;
}

// Compare the inventory with the running app, including every food variant.
function checkInventory(app) {
  const groups = {
    vit:Object.keys(app.vitamins), nut:app.ids, family:Object.keys(app.omegaFamilies),
    food:Object.keys(app.V), topic:Object.keys(app.T)
  };
  const routes = Object.entries(groups).flatMap(([kind,keys])=>keys.map(key=>kind+'/'+key));
  assert.deepEqual(routes.sort(),[...coverage.keys()].sort(),'Расхождение приложения и coverage.tsv');
  const substances = routes.filter(route=>/^(vit|nut|family)\//.test(route));
  assert.deepEqual(substances,[...reviews.keys()].sort(),'Расхождение приложения и completeness.tsv');
}

function reportCoverage(app) {
  const rows = [...coverage.values()];
  console.log('Маршруты · всего / проверены исходные тезисы / ждут проверки / новый текст в приложении');
  for (const group of ['vit','nut','family','food','topic','все']) {
    const items = rows.filter(row=>group==='все' || row.target_id.startsWith(group+'/'));
    const count = (field,...values)=>items.filter(row=>values.includes(row[field])).length;
    console.log(group,items.length,count('science','evidence_checked'),count('science','pending'),
      count('integration','pilot','text_integrated'));
  }
  // Count distinct indexed claims, never duplicate a dependency for repeated portions.
  const queue = new Map();
  for (const claim of index.claims) {
    const routes = [...(claim.portions||[]).map(p=>p.route),...Object.keys(claim.topics||{})];
    for (const route of routes) {
      if (coverage.get(route).science!=='pending') continue;
      if (!queue.has(route)) queue.set(route,new Set());
      queue.get(route).add(claim.claim_id);
    }
  }
  console.log('Карточки в ожидании, связанные с реестром SCI-14c · число тезисов и коды');
  for (const [route,codes] of [...queue].sort(([a,x],[b,y])=>y.size-x.size || a.localeCompare(b))) {
    const [kind,key]=route.split('/');
    const v=app.V[key];
    const label=kind==='food' ? app.F[v.food_id].name+' · '+v.form : app.T[key].title;
    console.log(route, label, '·', codes.size, [...codes].join(', '));
  }
}

module.exports = function checkClaims(app, query, showCoverage=false) {
  checkInventory(app);
  checkFoodGuides(app);
  checkTopicGuides(app);
  assert.equal(index.version,1);
  const seen = new Set(), targets = new Set(), compositions = new Set(), stale = [];
  let found = 0;
  for (const entry of index.claims) {
    const {id,target,hash,previous,routes,file} = inspect(entry,app);
    assert(!seen.has(id),'Повтор claim_id '+id);
    seen.add(id);
    targets.add(target);
    if (entry.claim_type==='composition') {
      assert(!compositions.has(target),'Повтор порций '+target);
      compositions.add(target);
    }
    if (query && [id,target,...routes].includes(query)) {
      ++found;
      console.log(id,target,file,routes.join(' '),hash);
      console.log(' ',entry.system,'·',entry.limit);
    }
    if (hash!==previous) stale.push([id,target,...routes].join(' '));
  }
  const pairs = Object.keys(app.portionExamples).map(key=>'nut/'+key);
  const active = [...pairs,...Object.keys(app.nutrientGuides)];
  for (const route of Object.keys(app.nutrientGuides)) {
    assert.equal(coverage.get(route)?.integration,'text_integrated','Статус текста '+route);
  }
  const expected = [...reviews.values()].filter(row=>row.package.startsWith('SCI-14b-')).map(row=>row.target_id);
  assert.deepEqual(active.sort(),expected.sort(),'Проверьте охват SCI-14b в приложении');
  assert.deepEqual([...targets].sort(),expected,'Не все карточки связаны с тезисами SCI-14c');
  assert.deepEqual([...compositions].sort(),expected.filter(route=>route.startsWith('nut/')),
    'Проверьте все числовые маршруты и исключите двойной учёт семейств');
  if (query) {
    const articles = reportArticleLinks(app,query);
    assert(found || articles,'Нет связей для '+query);
  }
  if (stale.length) throw Error('Перечитайте изменившиеся тезисы и зависимости SCI-14c\n'+stale.join('\n'));
  if (showCoverage) reportCoverage(app);
  else if (!query) console.log('Passed '+seen.size+' indexed claims for '+targets.size+' routes, '+compositions.size+' composition checks and '+pairs.length+' editable pairs.');
};
