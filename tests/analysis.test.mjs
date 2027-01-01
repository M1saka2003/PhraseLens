import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, guide, batches, example, sample } from '../src/analysis.ts'

const original = sentences => sentences.flatMap(s=>s.parts.map(p=>p.text+p.gap)).join('')
const item = {parts:[['主语','I','我'],['谓语','read','读书']],core:'I read.',translation:'我读书。',notes:['一般现在时。']}
test('built-in sample maps back to the original',()=>assert.equal(original(example),sample))
test('preserve punctuation, case and spacing across sentence boundaries',()=>{
  const text = '“I  read!”\nI read.'
  const answer = JSON.stringify([{sentences:[item,{...item,parts:[...item.parts,['标点','','']]}]}])
  assert.equal(original(parse(text,answer)),text)
})
test('reject incomplete or rewritten analyses',()=>{
  assert.throws(()=>parse('I read books.',JSON.stringify(item)))
  assert.throws(()=>parse('I walk.',JSON.stringify(item)))
  assert.throws(()=>parse('I read.',JSON.stringify({...item,notes:[]})))
})
test('batching and English input limits',()=>{
  const text = 'One. Two. Three. Four.'
  assert.equal(batches(text).length,2)
  assert.equal(batches(text).join(''),text)
  assert.throws(()=>batches('！'))
  assert.throws(()=>batches('a'.repeat(1801)))
})
test('specific grammar labels take precedence',()=>{
  assert.match(guide('宾语补足语'),/补充说明宾语/)
  assert.match(guide('非谓语动词'),/没有单独作谓语/)
  assert.match(guide('定语从句'),/哪一个/)
})
