export type Part={label:string, text:string, gloss:string, gap:string}
type Scope=Omit<Part,'gap'> & {start:number,end:number}
export type Branch=Omit<Part,'gap'> & {id:number,children?:Branch[]}
export type Sentence={parts:Part[],groups:Scope[],tree:Branch[],warnings:string[],translation:string,core:string,notes:string[][]}
// Short, locally written reading cues. They explain the label, not a second model prediction.
const guides:[RegExp,string][]=[
  [/^主句$/,'先读这一段，找出句子最想告诉你的事，再把旁边的从句加回来。'],
  [/关系代词.*主语/,'这个词把定语从句接到前文，同时充当从句的主语。看它后面的动词，就能知道它在从句里做了什么。'],
  [/关系代词.*宾语/,'这个词指代前面的内容，在从句中作宾语。可以先找从句的主语和动词，再问动作涉及谁或什么。'],
  [/非限制性定语从句/,'这部分给前文补充信息。先读逗号前的内容，再看从句解释的是某个名词，还是刚说的整件事。'],
  [/时间状语从句/,'把框里整段当成时间背景，先读主句，再问“这件事在什么时候发生？”'],
  [/并列谓语/,'往前找共用的主语。几个动作都要和这个主语连起来读。'],
  [/次数状语/,'它说明动作发生了几次，回答“多少次？”'],
  [/频率状语|频率副词/,'它告诉你一件事多久发生一次，或是否经常发生。'],
  [/程度状语|程度副词/,'它告诉你后面的动作或状态达到了什么程度。'],
  [/方向状语/,'把它和前面的移动动作连起来读，看动作朝哪里去。介词后面的名词说明方向或目的地。'],
  [/不定式.*宾语|宾语.*不定式/,'从前一个动词往后问“要做什么？”把 to 和后面的动作连起来读。'],
  [/主语补足语|主补/,'这部分描述主语的状态或身份。把它和主语放在一起读，看看主语最后怎么样了。'],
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
  if(/^主句$/.test(s))return 'main-clause'
  if(/引导词|关系代词|关系副词/.test(s))return 'blue'
  if(/主语补|宾语补/.test(s))return 'orange'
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
// Occasionally a provider stops immediately after the last note. Accept only
// missing closing delimiters, never complete a word, string or missing field.
function readJSON(output:string){
  const start=output.search(/[\[{]/)
  const end=Math.max(output.lastIndexOf('}'),output.lastIndexOf(']'))
  const json=output.slice(start,end+1)
  try{return JSON.parse(json)}catch{
    if(!/^(?:\s*|\s*\x60{3}\s*)$/.test(output.slice(end+1)))throw Error(invalid)
    const ends:string[]=[]
    let quoted=false
    for(let i=0;i<json.length;i++){
      const ch=json[i]
      if(quoted&&ch==='\\'){i++;continue}
      if(ch==='"')quoted=!quoted
      if(quoted)continue
      if(ch==='['||ch==='{')ends.push(ch==='['?']':'}')
      if((ch===']'||ch==='}')&&ends.pop()!==ch)throw Error(invalid)
    }
    if(quoted||!ends.length||ends.length>3)throw Error(invalid)
    return JSON.parse(json+ends.reverse().join(''))
  }
}
const keyOf=(s:string)=>chars(s).units.join('')
type Row={label:string,text:string,gloss:string}

function prepareRows(rows:unknown[],groups:unknown[]):Row[]{
  const flat=rows.map((row:any)=>{
    const [label,text,gloss]=(Array.isArray(row)?row:[row?.role??row?.label,row?.text,row?.gloss??row?.meaning??row?.translation]).map(asText)
    if(!label||(!text&&!/标点|省略/.test(label)))throw Error(invalid)
    return {label,text,gloss:gloss||''}
  }).filter(r=>keyOf(r.text)&&!(/^(?:\(that\)|（that）|\[that\])$/i.test(r.text)&&/引导|省略|连接/.test(r.label+r.gloss)))
  // Some answers put both the summary and its complete expansion into parts.
  // Promote the summary only when the expansion reproduces the entire span.
  return flat.filter((row,i)=>{
    if(!/从句|不定式|主句$/.test(row.label))return true
    const key=keyOf(row.text)
    let expansion=''
    for(let j=i+1;j<flat.length;j++){
      expansion+=keyOf(flat[j].text)
      if(!key.startsWith(expansion))break
      if(expansion===key&&j>i+1){
        groups.push([row.label,row.text,row.gloss])
        return false
      }
    }
    return true
  })
}

function original(parts:Part[],start:number,end:number){
  return parts.slice(start,end).map(p=>p.text+p.gap).join('').trimEnd()
}

const modifiers=new Map([
  ['always','总是'],['usually','通常'],['often','经常'],['sometimes','有时'],
  ['rarely','很少'],['seldom','很少'],['never','从不'],['almost','几乎'],['nearly','差不多']
])
const modifierRole=(word:string)=>/^(almost|nearly)$/.test(word)?'程度状语':'频率状语'
const controlVerb=/^(?:try|tries|tried|want|wants|wanted|plan|plans|planned|hope|hopes|hoped|decide|decides|decided|intend|intends|intended)$/i
const finite=(s:string)=>/谓语|系动词/.test(s)&&!/非谓语|从句$/.test(s)

// Apply a small set of local checks to the aligned text, never to the translation.
// In particular, an intervening adverb does not turn "try to do" into a purpose adjunct.
function refineParts(parts:Part[]){
  for(let i=0;i<parts.length;i++){
    const p=parts[i]
    const first=/^([A-Za-z]+)(\s+)(\S[\s\S]*)$/.exec(p.text)
    if(first&&/谓语|表语|系动词/.test(p.label)&&!/非谓|从句$/.test(p.label)){
      const word=first[1].toLowerCase(),meaning=modifiers.get(word)
      const conjunction=/^(and|or|but)$/.test(word)
      if(meaning||conjunction){
        parts.splice(i,0,{label:meaning?modifierRole(word):'并列连词',text:first[1],gap:first[2],
          gloss:meaning??(word==='or'?'或者':word==='but'?'但是':'并且')})
        p.text=first[3]
        p.gloss=meaning&&p.gloss.startsWith(meaning)?p.gloss.slice(meaning.length):p.gloss
        continue
      }
    }
    const word=keyOf(p.text)
    if(modifiers.has(word)&&!/主语|宾语/.test(p.label))p.label=modifierRole(word)
    if(/^(?:many|several|a few|multiple|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+times\b[,.!?]?$/i.test(p.text)&&/状语|副词/.test(p.label))p.label='次数状语'
    if(/^(?:从句|主句)?谓语[一二三四五六七八九\d①②③④⑤⑥⑦⑧⑨]+$/.test(p.label))p.label='并列谓语'
    if(/^引导词[\/（]/.test(p.label)&&/时间/.test(p.label))p.label='引导词'
    if(/^表语[\/（]状态/.test(p.label))p.label='表语'
    if(/^to\s+/i.test(p.text)&&/不定式|宾语|目的状语/.test(p.label)){
      let prev=i-1
      while(prev>=0&&/状语|副词/.test(parts[prev].label))prev--
      if(prev>=0&&finite(parts[prev].label)&&controlVerb.test(parts[prev].text))p.label='不定式作宾语'
    }
    // Only split literal motion. Keep idioms such as "ran into a friend" intact.
    const move=/^([a-z]+)(\s+)(into)$/i.exec(p.text)
    const dest=parts[i+1]
    if(move&&finite(p.label)&&/^(?:走|步|迈|跑|冲|爬|跳|奔|踏|驶|飞)进(?:入)?$/.test(p.gloss)
       &&dest&&p.gap&&/宾语/.test(dest.label)&&!/从句/.test(dest.label)){
      dest.text=move[3]+p.gap+dest.text
      dest.label='方向状语'
      if(dest.gloss)dest.gloss='进入'+dest.gloss
      p.text=move[1];p.gap=move[2]
      p.gloss=p.gloss.replace(/(.+)进(?:入)?$/,'$1')
    }
  }
}

// Outer spans are matched on complete word blocks. Never guess an offset by
// counting commas or words, since both repeated words and coordinated verbs occur.
function scopesFor(parts:Part[],raw:unknown,warnings:Set<string>){
  const keys=parts.map(p=>chars(p.text).units.join(''))
  const groups:Scope[]=[]
  const warn=()=>warnings.add('有一处结构范围无法与原文对齐，已保留内部词组。')
  for(const row of Array.isArray(raw)?raw:[]){
    const [label,quote,gloss]=(Array.isArray(row)?row:[row?.label??row?.role??row?.type,row?.text??row?.span,row?.gloss??row?.explanation]).map(asText)
    if(!label||!quote){warn();continue}
    const key=chars(quote).units.join('')
    let match:Scope|undefined
    for(let start=0;start<parts.length&&!match;start++){
      if(!key.startsWith(keys[start]))continue
      let text=''
      for(let end=start+1;end<=parts.length;end++){
        text+=keys[end-1]
        if(!key.startsWith(text))break
        if(text!==key)continue
        if(!groups.some(g=>g.start===start&&g.end===end))
          match={start,end,label,gloss:gloss||'',text:original(parts,start,end)}
        break
      }
    }
    if(!match){
      if(groups.some(g=>keyOf(g.text)===key))continue
      warn();continue
    }
    if(match.end-match.start===1){
      if(/从句/.test(label))warnings.add('一处从句没有展开完整，建议单独解析这一句。')
      continue
    }
    if(/从句/.test(label)&&!parts.slice(match.start,match.end).some(p=>finite(p.label)||/助动|情态动词|动词短语/.test(p.label))){
      warnings.add('有一处从句缺少可确认的谓语，已暂时隐藏该分组。')
      continue
    }
    groups.push(match)
  }
  // Enclose the adjoining main clause only at unambiguous sentence edges.
  // A relative clause embedded in a subject must not break up the main clause.
  const addMain=(start:number,end:number)=>{
    const span=parts.slice(start,end)
    if(!span.some(p=>/主语/.test(p.label))||!span.some(p=>finite(p.label)))return
    groups.push({start,end,label:'主句',text:original(parts,start,end),gloss:'先读这一段，抓住全句的主要意思。'})
  }
  if(!groups.some(g=>g.label==='主句')){
    const leading=groups.find(g=>g.start===0&&/状语从句/.test(g.label)&&/[,，]$/.test(parts[g.end-1].text))
    const trailing=groups.find(g=>g.end===parts.length&&g.start>0&&/非限制性定语从句/.test(g.label)&&/[,，]$/.test(parts[g.start-1].text))
    if(leading&&trailing&&leading.end<trailing.start)addMain(leading.end,trailing.start)
    else if(leading)addMain(leading.end,parts.length)
    else if(trailing)addMain(0,trailing.start)
  }
  return groups.sort((a,b)=>a.start-b.start||b.end-a.end)
}

function clauseRoles(parts:Part[],groups:Scope[],notes:string[][],warnings:Set<string>){
  const local=parts.map((_,i)=>groups.filter(g=>g.start<=i&&i<g.end).pop())
  const previousVerb=new Map<Scope|undefined,Part>()
  for(const [i,p] of parts.entries()){
    const group=local[i],next=parts[i+1]
    if(group){
      p.label=p.label.replace(/^(?:从句|主句)(?=主语|宾语|谓语|系动词|表语|状语|引导词)/,'')
      if(group.start===i&&/定语从句/.test(group.label)&&/^(who|which|that)$/i.test(p.text)){
        if(next&&finite(next.label))p.label='关系代词兼主语'
        else if(/作.{0,6}宾语/.test(p.gloss))p.label='关系代词兼宾语'
      }
    }
    if(/从句$/.test(p.label)&&!group){
      if(/^(?:every time|each time|when|if|as soon as|while|because|though|although|unless|that|which|who)$/i.test(p.text)){
        p.label='引导词'
        warnings.add('模型只标出了引导词，从句的完整范围尚未确认。')
      }else warnings.add('有一处从句未拆出内部成分。')
    }
    if(/主语/.test(p.label)&&!/补|形式/.test(p.label))previousVerb.delete(group)
    const earlier=previousVerb.get(group)
    // Cross-check an impossible conjunction against the model's own analysis.
    if(/并列连词/.test(p.label)&&/^[a-z]+ed$/i.test(p.text)){
      if(earlier&&notes.some(n=>n.some(t=>/并列的?谓语/.test(t)&&t.toLowerCase().includes(p.text.toLowerCase())))){
        p.label='并列谓语'
      }else{
        p.label='成分待确认'
        warnings.add('有一处词性和标注不一致，请结合上下文判断。')
      }
    }
    if(!finite(p.label))continue
    if(earlier&&/^(?:并列)?谓语(?:短语)?$/.test(earlier.label)&&/^(?:并列)?谓语(?:短语)?$/.test(p.label)&&
       (p.label==='并列谓语'||(i>0&&/^(and|or|but|nor|yet)$/i.test(parts[i-1].text)&&local[i-1]===group))){
      earlier.label=p.label='并列谓语'
    }
    previousVerb.set(group,p)
  }
}

function hierarchy(parts:Part[],raw:unknown,notes:string[][]){
  const warnings=new Set<string>()
  const groups:Scope[]=[],tree:Branch[]=[]
  const stack=[{end:parts.length,children:tree}]
  const sorted=scopesFor(parts,raw,warnings)
  const leaves=parts.map((part,id)=>({...part,id}))
  let next=0
  for(const [i,leaf] of leaves.entries()){
    while(stack.length>1&&stack[stack.length-1].end===i)stack.pop()
    while(sorted[next]?.start===i){
      const group=sorted[next++]
      const parent=stack[stack.length-1]
      if(group.end>parent.end||stack.length>6){
        warnings.add('部分结构范围互相冲突，只显示能够确认边界的层级。')
        continue
      }
      const children:Branch[]=[]
      parent.children.push({...group,id:parts.length+groups.length,children})
      stack.push({end:group.end,children})
      groups.push(group)
    }
    stack[stack.length-1].children.push(leaf)
  }
  // Rejected scopes must not influence the roles of words inside a visible clause.
  clauseRoles(parts,groups,notes,warnings)
  leaves.forEach((leaf,i)=>{leaf.label=parts[i].label})
  return {tree,groups,warnings:Array.from(warnings)}
}

export function parentsOf(sentence:Sentence,id:number){
  const block=sentence.groups[id-sentence.parts.length]
  const start=block?.start??id, end=block?.end??id+1
  return sentence.groups.flatMap((g,i)=>g!==block&&g.start<=start&&g.end>=end?[{label:g.label,id:sentence.parts.length+i}]:[])
}
export function parse(input:string,output:string):Sentence[]{
  const source=input.trim()
  const {pos,units}=chars(source)
  let list:any
  try {
    const resp=readJSON(output)
    list=(Array.isArray(resp)?resp:[resp]).flatMap(o=>o.sentences??(o.parts?[o]:[]))
  }catch{throw Error('这次回答没有按约定格式返回。请重新分析，或减少一次输入的句数。')}
  if(!Array.isArray(list)||!list.length)throw Error(invalid)
  const spans:{part:Part,start:number,end:number}[]=[]
  let offset=0
  const result=list.map((s:any)=>{
    const translation=asText(s?.translation)
    if(!Array.isArray(s?.parts)||!s.parts.length||!translation)throw Error(invalid)
    const parts:Part[]=[]
    const rawGroups=Array.isArray(s.groups??s.clauses)?[...(s.groups??s.clauses)]:[]
    const rows=prepareRows(s.parts,rawGroups)
    for(const {label,text,gloss} of rows){
      const check=chars(text).units
      // Never insert a conjunction or a suggested zero complementizer into the text.
      if(/^(and|or|but|that)$/i.test(text)&&/连词|引导|连接/.test(label)
         &&check.some((c,i)=>c!==units[offset+i]))continue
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
    return {parts,translation,core:asText(s.core),notes,rawGroups}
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
  return result.map(({parts,translation,core,notes,rawGroups})=>{
    const before=original(parts,0,parts.length)
    refineParts(parts)
    if(before!==original(parts,0,parts.length))throw Error(invalid)
    const structure=hierarchy(parts,rawGroups,notes)
    const main=structure.groups.find(g=>g.label==='主句')
    if(main&&structure.groups.some(g=>g!==main&&/非限制性定语从句|状语从句/.test(g.label)&&
        (g.end<=main.start||g.start>=main.end)&&keyOf(core).includes(keyOf(g.text)))){
      const text=main.text.replace(/[,，]$/,'')
      core=text[0].toUpperCase()+text.slice(1)+(/[.!?]$/.test(text)?'':'.')
    }
    return {parts,translation,core,notes,...structure}
  })
}

// Text copied from reading apps may lack spaces after a sentence. Insert
// separators only in the model request. Alignment always uses the pasted text.
const missingGap=/(?<=[a-z]{3}\.|[!?])(?=[A-Z][a-z]|I\b)/g
export function forModel(text:string){return text.trim().replace(missingGap,' ')}

export function batches(text:string):string[]{
  const t=text.trim()
  if(!t || !/[a-z]/i.test(t))throw Error('请先输入英文句子。')
  if(t.length>12000)throw Error('一次最多分析 12,000 个字符，请分段粘贴。')
  const segmenter = new (Intl as any).Segmenter('en',{granularity:'sentence'})
  const groups:string[]=[]
  let buffer='',count=0
  const segments=Array.from(segmenter.segment(t) as Iterable<{segment:string}>)
    .flatMap(item=>item.segment.split(missingGap))
  for(const segment of segments){
    if(segment.trim().length>1800)throw Error('其中一个句子超过 1,800 个字符，请分段后再试。')
    if(count>=2 || (buffer && (buffer+segment).length>560)){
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
  groups:[['定语从句','that you lent me last week','修饰 book，说明是你上周借给我的那本书。'],['宾语从句','why small habits matter.','作 understand 的宾语，说明我明白了什么。']],
  parts:[['主语','The book','那本书'],['关系代词兼宾语','that','指代书，作 lent 的直接宾语'],['主语','you','你'],['谓语','lent','借给'],['间接宾语','me','我'],['时间状语','last week','上周'],['谓语','helped','帮助了'],['宾语','me','我'],['宾语补足语','understand','理解'],['引导词','why','为什么，在从句中作原因状语'],['主语','small habits','小习惯'],['谓语','matter.','很重要']],
  core:'The book helped me understand why small habits matter.',
  translation:'你上周借给我的那本书让我明白了，为什么小习惯也很重要。',
  notes:[['The book … helped me understand …','先找“谁做了什么”。主语是那本书，helped 是 help 的过去式。help someone (to) do 表示“帮某人做某事”，这里省略了 to。'],
    ['that you lent me last week','哪本书？就是你上周借给我的那本。这个定语从句修饰 book。you 是主语，lent 是谓语，me 是间接宾语，that 指代书，作直接宾语。'],
    ['why small habits matter','理解了什么？这个从句整体作 understand 的宾语。why 表示“为什么”，small habits 是主语，matter 是动词，意思是“很重要”。这里用陈述语序。']]
}]}))

