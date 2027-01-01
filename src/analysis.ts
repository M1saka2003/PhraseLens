export type Part={label:string, text:string, gloss:string, gap:string}
export type Sentence={parts:Part[],translation:string,core:string,notes:string[][]}
// Short, locally written reading cues. They explain the label, not a second model prediction.
const guides:[RegExp,string][]=[
  [/引导词|关系代词|关系副词/,'它把从句接到主句里。先找出它带出的那一小句，再看这部分修饰谁或补充什么。'],
  [/定语从句/,'这一小句通常用来说明前面的名词。试着问“哪一个？”或“什么样的？”，翻译时常把它放在名词前，加上“的”。'],
  [/宾语从句/,'把整段当成一个整体，想一想它回答了前面动词或介词提出的什么问题。例如 I know where he lives 中，后半句回答“我知道什么”。'],
  [/主语从句/,'这一整小句充当主语。可以先把它换成“这件事”，再看后面的谓语说了什么。'],
  [/表语从句/,'这一小句跟在系动词后面，用来说明主语的内容或状态。'],
  [/同位语/,'这一部分补充说明前面的名词具体指谁、指什么，或包含什么内容。'],
  [/宾语补|宾补/,'它补充说明宾语做了什么、是什么或处于什么状态。可以试着把宾语和这部分连起来读。'],
  [/形式主语/,'这里先用一个词占住主语的位置，真正要说的内容在后面。'],
  [/间接宾语/,'它通常表示动作涉及的人。比如“借给我一本书”里，“我”是间接宾语，“一本书”是直接宾语。'],
  [/主语/,'先问“这里说的是谁或什么？”再找描述它的动作或状态。被动句中，主语也可能是接受动作的一方。'],
  [/助动词/,'和主要动词连起来读。它可以帮助提问、表示否定，或说明时态、语态等，常常不用单独翻译。'],
  [/系动词/,'它连接主语和后面对主语的说明。比如 She is happy 中的 is 把“她”和“开心”连起来。'],
  [/(?<!非)谓语|谓动/,'看主语做了什么、发生了什么，或处于什么状态。注意一起出现的助动词和否定词。'],
  [/目的状语/,'想一想“做这件事是为了什么？”这部分常常可以译为“为了……”。'],
  [/状语/,'它交代动作或整句话的背景。可以问“什么时候、在哪里、为什么、怎样，或在什么条件下？”'],
  [/定语/,'它补充说明名词，帮你判断具体是哪一个、什么样的。英语里较长的修饰语常放在名词后面。'],
  [/表语/,'它跟在 be、seem 等系动词后面，说明主语是什么、怎么样。'],
  [/宾语/,'从前面的动词或介词往后找，想一想它涉及的是谁或什么。问句里的宾语有时会移到句首。'],
  [/不定式/,'常见形式是 to 加动词原形。要结合前后文判断它说明要做的事、目的，还是修饰前面的名词。'],
  [/非谓语|分词|动名词/,'这个动词形式没有单独作谓语。找出它和谁有关，再看它是在修饰别的词，还是把动作当作一件事来讲。'],
  [/介词短语/,'把介词和它后面带的内容放在一起读，再看这个整体是在补充说明哪个词或哪件事。'],
  [/连词|连接词/,'找出它连接的两部分，再判断它们之间是并列、转折、因果，还是其他关系。']
]
export function guide(label:string){return guides.find(([rule])=>rule.test(label))?.[1]??''}
export function tone(s:string){
  if(/从句|独立主格/.test(s))return 'coral'
  if(/主语/.test(s))return 'purple'
  if(/谓语|动词|助动|系动/.test(s)&&!/非谓|动名/.test(s))return 'green'
  if(/状语|分词|不定式|非谓/.test(s))return 'ochre'
  if(/宾语|补语|表语/.test(s))return 'orange'
  if(/连词|连接|标点|插入/.test(s))return 'neutral'
  return 'blue'
}
const invalid='返回的词组和原文没有对齐。请重试，或把长句分开分析。'
function chars(source:string){
  const pos:number[]=[],units:string[]=[]
  for(let i=0;i<source.length;){
    const c=String.fromCodePoint(source.codePointAt(i)!)
    if(/[\p{L}\p{N}]/u.test(c)){pos.push(i);units.push(c.toLowerCase())}
    i+=c.length
  }
  return {pos,units}
}
function asText(v:unknown){return typeof v==='string'?v.trim():''}
export function parse(input:string,output:string):Sentence[]{
  const source=input.trim()
  const {pos,units}=chars(source)
  let list:any
  try {
    const start=output.search(/[\[{]/)
    const end=Math.max(output.lastIndexOf('}'),output.lastIndexOf(']'))
    const resp=JSON.parse(output.slice(start,end+1))
    list=(Array.isArray(resp)?resp:[resp]).flatMap(o=>o.sentences??(o.parts?[o]:[]))
  }catch{throw Error('这次回答没有按约定格式返回。请重新分析，或减少一次输入的句数。')}
  if(!Array.isArray(list)||!list.length)throw Error(invalid)
  const spans:{part:Part,start:number,end:number}[]=[]
  let offset=0
  const result=list.map((s:any)=>{
    const translation=asText(s?.translation)
    if(!Array.isArray(s?.parts)||!s.parts.length||!translation)throw Error(invalid)
    const parts:Part[]=[]
    for(const row of s.parts){
      const [label,text,gloss]=(Array.isArray(row)?row:[row?.role??row?.label,row?.text,row?.gloss??row?.meaning??row?.translation]).map(asText)
      if(!text && /标点/.test(label))continue
      if(!text||!label)throw Error(invalid)
      const check=chars(text).units
      if(!check.length)continue
      const start=offset
      for(const c of check) if(c!==units[offset++])throw Error(invalid)
      const part={label,text:'',gloss:gloss||'',gap:''}
      parts.push(part);spans.push({part,start,end:offset})
    }
    const notes:string[][]=[]
    for(const n of Array.isArray(s.notes)?s.notes:[]){
      const [title,body]=Array.isArray(n)?n:typeof n==='string'?['',n]:[n?.title??n?.text,n?.explanation??n?.detail]
      if(asText(body))notes.push([asText(title),asText(body)])
    }
    if(!parts.length||!asText(s.core)||!notes.length)throw Error('这次缺少句子主干或讲解，请重新分析。')
    return {parts,translation,core:asText(s.core),notes}
  })
  if(!offset || offset!==units.length)throw Error(invalid)
  let left=0
  spans.forEach(({part,end},idx)=>{
    const next=spans[idx+1]
    let right=next?pos[end]:source.length
    if(next){
      const last=pos[end-1]
      const tail=source.slice(last+String.fromCodePoint(source.codePointAt(last)!).length,right)
      const border=tail.search(/\s|[(“‘\[{]/u)
      if(border>=0)right-=tail.length-border
    }
    part.text=source.slice(left,right)
    left=right
    if(next){while(left<source.length && /\s/.test(source[left]))left++}
    part.gap=source.slice(right,left)
  })
  if(spans.map(({part})=>part.text+part.gap).join('')!==source)throw Error(invalid)
  return result
}

export function batches(text:string):string[]{
  const t=text.trim()
  if(!t || !/[a-z]/i.test(t))throw Error('请先输入英文句子。')
  if(t.length>12000)throw Error('一次最多分析 12,000 个字符，请分段粘贴。')
  const segmenter = new (Intl as any).Segmenter('en',{granularity:'sentence'})
  const groups:string[]=[]
  let buffer='',count=0
  for(const {segment} of segmenter.segment(t)){
    if(segment.trim().length>1800)throw Error('其中一个句子超过 1,800 个字符，请分段后再试。')
    if(count>=3 || (buffer && (buffer+segment).length>650)){
      if(buffer.trim())groups.push(buffer)
      buffer='';count=0
    }
    buffer+=segment;count++
  }
  if(buffer.trim())groups.push(buffer)
  return groups
}
export const sample = 'The book that you lent me last week helped me understand why small habits matter.'
export const example=parse(sample,JSON.stringify({sentences:[{
  parts:[['主语','The book','那本书'],['定语从句','that you lent me last week','你上周借给我的'],['谓语','helped','帮助了'],['宾语','me','我'],['宾语补足语','understand','理解'],['宾语从句','why small habits matter.','为什么小习惯很重要']],
  core:'The book helped me understand why small habits matter.',
  translation:'你上周借给我的那本书让我明白了，为什么小习惯也很重要。',
  notes:[['The book … helped me understand …','先找“谁做了什么”。主语是那本书，helped 是 help 的过去式。help someone (to) do 表示“帮某人做某事”，这里省略了 to。'],
    ['that you lent me last week','哪本书？就是你上周借给我的那本。这个定语从句修饰 book。you 是主语，lent 是谓语，me 是间接宾语，that 指代书，作直接宾语。'],
    ['why small habits matter','理解了什么？这个从句整体作 understand 的宾语。why 表示“为什么”，small habits 是主语，matter 是动词，意思是“很重要”。这里用陈述语序。']]
}]}))

