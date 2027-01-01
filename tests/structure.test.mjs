import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse, batches, forModel, parentsOf, example, sample} from '../src/analysis.ts'

const original=s=>s.parts.map(p=>p.text+p.gap).join('')
const roles=s=>Object.fromEntries(s.parts.map(p=>[p.text,p.label]))
const leaves=tree=>tree.flatMap(node=>node.children?leaves(node.children):[node.id])
function analyze(src,parts,groups=[],notes=['解析'],core=src){
  const data={parts,groups,core,notes,translation:'译文'}
  const [s]=parse(src,JSON.stringify({sentences:[data]}))
  assert.equal(original(s),src)
  assert.deepEqual(leaves(s.tree),s.parts.map((_,i)=>i))
  return s
}

test('the example exposes two clauses, with a parent for each interior word',()=>{
  const s=example[0]
  assert.equal(original(s),sample)
  assert.deepEqual(s.groups.map(g=>g.label),['定语从句','宾语从句'])
  assert.equal(parentsOf(s,3)[0].label,'定语从句')
  assert.equal(parentsOf(s,7).length,0)
})

test('time clause includes all coordinated verbs, even across internal commas',()=>{
  const t='Every time I walked into the quiet library, searched row by row, and found nothing,'
  const main='a slight sense of loss would fill my heart.'
  const s=analyze(t+' '+main,[
    ['引导词','Every time'],['主语','I'],['谓语','walked into','走进'],['宾语','the quiet library'],
    ['并列连词','searched'],['方式状语','row by row'],['并列连词','and'],['谓语','found'],
    ['宾语','nothing'],['主语','a slight sense of loss'],['谓语','would fill'],['宾语','my heart']
  ],[['时间状语从句',t]],['三个并列的谓语是 walked, searched, found。'])
  assert.deepEqual(s.groups.map(g=>g.text),[t,main])
  assert.deepEqual(s.parts.filter(p=>p.label==='并列谓语').map(p=>p.text),['walked','searched','found'])
  assert.equal(roles(s)['into the quiet library,'],'方向状语')
  assert.equal(s.core,'A slight sense of loss would fill my heart.')
  assert.equal(s.tree[0].children[4].label,'并列谓语')
})

test('idiomatic into is not a direction',()=>{
  const s=analyze('I ran into an old friend.',[['主语','I'],['谓语','ran into','偶遇'],['宾语','an old friend']])
  assert.equal(roles(s)['ran into'],'谓语')
  assert.equal(s.parts[2].label,'宾语')
})

test('the same word in the main clause does not erase an accurate short core',()=>{
  const s=analyze('When it rains, I know when to stop at work.',[
    ['引导词','When'],['主语','it'],['谓语','rains'],['主语','I'],['谓语','know'],['宾语','when to stop'],['地点状语','at work']
  ],[['时间状语从句','When it rains']],['说明时间'],'I know when to stop.')
  assert.equal(s.core,'I know when to stop.')
})

test('relative pronoun is a subject, and frequency is separate from the complement',()=>{
  const t='The book was always on loan, which made me sad.'
  const s=analyze(t,[['主语','The book'],['系动词','was'],['表语','always on loan'],['关系代词','which'],['谓语','made'],['宾语','me'],['宾补','sad']],
    [['非限制性定语从句','which made me sad','指代前面整件事']])
  assert.equal(roles(s).always,'频率状语')
  assert.equal(roles(s).which,'关系代词兼主语')
  assert.equal(s.core,'The book was always on loan.')
})

test('promote a duplicated clause and keep an omitted that out of the English',()=>{
  const src='Many times, I almost wanted to give up and told myself I could read it online instead.'
  const s=analyze(src,[['时间状语','Many times'],['主语','I'],['状语','almost'],['谓语','wanted'],
    ['宾语','to give up'],['连词','and'],['谓语','told'],['间接宾语','myself'],
    ['宾语从句','I could read it online instead'],['引导词','(that)','省略'],
    ['主语','I'],['谓语','could read'],['宾语','it'],['方式状语','online'],['状语','instead']])
  assert.equal(s.groups[0].text,'I could read it online instead.')
  assert.equal(roles(s)['Many times,'],'次数状语')
  assert.equal(roles(s).almost,'程度状语')
  assert.equal(roles(s)['to give up'],'不定式作宾语')
  assert.equal(roles(s).wanted,'并列谓语')
  assert.equal(roles(s).told,'并列谓语')
})

test('groups can share an end and arrive in reverse order',()=>{
  const s=analyze('I knew she thought he left.',[
    ['主语','I'],['谓语','knew'],['主语','she'],['谓语','thought'],['主语','he'],['谓语','left']
  ],[['宾语从句','he left'],['宾语从句','she thought he left']])
  assert.deepEqual(parentsOf(s,5).map(p=>p.id),[6,7])
  assert.equal(s.tree[2].children[2].text,'he left.')
})

test('unmatched, crossing and one-word scopes cannot hide or duplicate source words',()=>{
  const s=analyze('When I left, you stayed.',[['时间状语从句','When'],['主语','I'],['谓语','left'],['主语','you'],['谓语','stayed']],
    [['时间状语从句','When'],['主句','I left you'],['定语从句','left you stayed'],['宾语从句','you went']])
  assert.equal(roles(s).When,'引导词')
  assert.ok(s.warnings.length)
  assert.ok(s.groups.every(g=>g.end-g.start>1))
})

test('repair only missing terminal delimiters, reject truncated content',()=>{
  const text=JSON.stringify({sentences:[{translation:'他走了。',parts:[['主语','He'],['谓语','left']],core:'He left.',notes:['过去时。']}]})
  assert.equal(original(parse('He left.',text.slice(0,-3))[0]),'He left.')
  assert.throws(()=>parse('He left.',text.slice(0,-7)))
  assert.throws(()=>parse('He leaves.',text))
})

test('paste without spaces still splits into batches without modifying the source',()=>{
  const input='We left.He waited.They ran.She slept.'
  const chunks=batches(input)
  assert.equal(chunks.length,2)
  assert.equal(chunks.join(''),input)
  assert.deepEqual(chunks.map(forModel),['We left. He waited.','They ran. She slept.'])
  assert.equal(forModel('I paid $1.50 to Mr. Li.'),'I paid $1.50 to Mr. Li.')
})
