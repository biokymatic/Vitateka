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
function foodSection(route) {
  const lines = packageLines(coverage.get(route).package);
  const start = lines.findIndex(s=>s.startsWith('## '+route+' · '));
  assert(start>=0,'Не найден раздел '+route);
  const end = lines.findIndex((s,i)=>i>start && s.startsWith('## '));
  return lines.slice(start,end<0 ? undefined : end).join('\n').trim();
}

function definition(claim, file) {
  const code = claim.claim_id+' · ';
  const lines = packageLines(file);
  const matches = lines.filter(s=>s.startsWith('**'+code) || s.includes('| '+code));
  assert.equal(matches.length,1,claim.claim_id+' должен иметь одно определение в '+file);
  const line = matches[0];
  const headers = lines.slice(0,lines.indexOf(line)).filter(s=>s.startsWith('## '));
  const heading = headers.length ? headers[headers.length-1] : lines.find(s=>s.includes(' · A · '));
  assert(heading && heading.split(' · ').includes(claim.target_id),code+'проверьте маршрут раздела');
  assert(claim.system && claim.limit && claim.source_ids.length,code+'неполное описание');
  const refs = claim.source_ids.map(key=>{
    const source = sources[key];
    assert(source && source.status==='verified' && source.url.startsWith('https://'),code+key);
    const scope = key==='csv' ? source.checked_location : source.scope_by_package?.[file];
    assert(scope && line.split(/[^\w]+/).includes(key),code+'проверьте источник '+key);
    return [key,source.url,source.doi,source.pmid,scope];
  });
  if (claim.claim_type==='composition') {
    assert(line.startsWith('**'+code+'established.') && claim.evidence==='established',code);
  } else if (claim.claim_type==='physiological_role') {
    assert(line.includes(code+'relevant_checked') && claim.evidence==='established',code);
  } else {
    assert(line.startsWith('| '+code+claim.claim_type+' · ') && line.includes(' · '+claim.evidence+' |'),code);
  }
  return {line,refs};
}

function inspect(claim, app) {
  const {claim_id:id,target_id:target,review_hash:previous,...attributes} = claim;
  const review = reviews.get(target);
  assert(review && review.completeness==='reviewed' && review.package===coverage.get(target).package,id+' · '+target);
  const basis = definition(claim,review.package);
  const key = target.split('/')[1];
  const linked = {};
  // Only a food composition record may establish a numerical food link.
  if (claim.claim_type==='composition') {
    const example = app.portionExamples[key];
    assert(example && example.compare && example.fields[0]===+key,id+' · активная пара');
    const items = [example,example.compare];
    assert.equal(claim.portions.length,items.length,id);
    for (const [i,{route,grams,amount,unit}] of claim.portions.entries()) {
      const {vid,grams:actual} = items[i];
      assert(route==='food/'+vid && !linked[route] && coverage.has(route),id+' · '+route);
      assert(basis.line.includes(route),id+' · нет пищевого примера в слое A '+route);
      assert(grams===actual && grams>0 && unit===app.amountUnit(+key),id+' · масса или единица '+route);
      const result = app.balance([{vid,g:grams}],+key);
      assert(result.known===1 && Number.isFinite(amount) && Math.abs(result.sum-amount)<1e-9,id+' · состав '+route);
      assert(app.food(vid).includes('data-route="nut" data-id="'+key+'"'),route+' → '+target);
      const variant = app.V[vid];
      linked[route] = [variant.form,variant.portion_summary,app.kitchen[variant.food_id],foodSection(route)];
    }
  } else {
    assert(!claim.portions,id+' · клинический тезис нельзя переносить на порцию');
  }
  for (const [route,note] of Object.entries(claim.topics||{})) {
    const topic = app.T[route.split('/')[1]];
    assert(route.startsWith('topic/') && coverage.has(route) && topic && note.trim(),id+' · '+route);
    linked[route] = topic;
  }
  const article = app.portionText[key];
  assert(article,id+' · нет подключённой карточки');
  const hash = createHash('sha256').update(JSON.stringify(
    [id,target,attributes,review.package,basis,article.sections,app.portionExamples[key],linked])).digest('hex');
  return {id,target,hash,previous,routes:Object.keys(linked),file:review.package};
}

module.exports = function checkClaims(app, query) {
  assert.equal(index.version,1);
  const seen = new Set(), pairs = new Set(), stale = [];
  let found = 0;
  for (const entry of index.claims) {
    const {id,target,hash,previous,routes,file} = inspect(entry,app);
    assert(!seen.has(id),'Повтор claim_id '+id);
    seen.add(id);
    if (entry.claim_type==='composition') {
      assert(!pairs.has(target),'Повтор порций '+target);
      pairs.add(target);
    }
    if (query && [id,target,...routes].includes(query)) {
      ++found;
      console.log(id,target,file,routes.join(' '),hash);
      console.log(' ',entry.system,'·',entry.limit);
    }
    if (hash!==previous) stale.push([id,target,...routes].join(' '));
  }
  const active = Object.entries(app.portionExamples).filter(([,s])=>s.compare).map(([id])=>'nut/'+id);
  assert.deepEqual([...pairs].sort(),active.sort(),'Не все сравнения привязаны к проверенному составу');
  if (query) assert(found,'Нет связей для '+query);
  if (stale.length) throw Error('Перечитайте изменившиеся тезисы и зависимости SCI-14c\n'+stale.join('\n'));
  if (!query) console.log('Passed '+seen.size+' indexed claims and '+pairs.size+' paired food comparisons.');
};
