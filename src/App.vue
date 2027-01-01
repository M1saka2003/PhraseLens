<script setup lang="ts">
import { ref,computed,watch,onMounted,onBeforeUnmount,nextTick } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Settings2, Minus, Square, X, CircuitBoard, Cloud, Copy, ClipboardPaste, Sparkles,
  Check, ChevronLeft, ChevronRight, BookOpen, Brain, FileText, ListTree, LoaderCircle, Plus, RotateCw,
  Highlighter, ChevronDown, Languages, Unplug, Lightbulb } from '@lucide/vue'
import {batches,forModel,parse,sample,example,tone,guide,parentsOf,type Sentence} from './analysis'
import GrammarBranch from './GrammarBranch.vue'
import './style.css'

const local={base:'http://127.0.0.1:8088/v1',model:'qwen3.8-flash-next-iq3_xxs',key:'',thinking:false}
function restore(){
  try{
    const v=JSON.parse(localStorage.getItem('connection')||'{}')
    if(typeof v.base==='string'&&typeof v.model==='string')return {...local,base:v.base,model:v.model,thinking:v.thinking===true}
  }catch{}
  return {...local}
}
const config=ref(restore()),draft=ref({...config.value})
const custom=ref({base:'',model:'',key:'',thinking:false})
const isLocal=(s:string)=>{try{return ['127.0.0.1','localhost','[::1]'].includes(new URL(s).hostname)}catch{return false}}
const usesLocal=computed(()=>isLocal(config.value.base))
const supportsThinking=computed(()=>usesLocal.value||(/\.aliyuncs\.com\//i.test(config.value.base)&&/^qwen/i.test(config.value.model)))
const demo=ref(true),text=ref(sample),original=ref(sample),editing=ref(false)
const results=ref<Sentence[]>(example)
const index=ref(0),pick=ref(-1),busy=ref(false),progress=ref(''),elapsed=ref(0)
const failure=ref(''),notice=ref(''),mode=ref<'preset'|'manual'>('preset')
const sentence=computed(()=>results.value[index.value])
const selected=computed(()=>{
  const s=sentence.value,p=pick.value
  return s && p>=0 ? (p<s.parts.length?s.parts[p]:s.groups[p-s.parts.length]) : undefined
})
const parents=computed(()=>selected.value?parentsOf(sentence.value,pick.value):[])
const revision=ref(0)
const readingCue=computed(()=>guide(selected.value?.label??''))
const canRead=computed(()=>original.value===text.value && !!results.value.length)
const wordCount=computed(()=>text.value.trim().match(/[a-z0-9]+(?:[’'-][a-z0-9]+)*/gi)?.length||0)
const settingsDialog=ref<HTMLDialogElement>(), editor=ref<HTMLTextAreaElement>()
const main=ref<HTMLElement>(),details=ref<HTMLElement>(),marked=ref<HTMLElement>()
const ratio=ref(49),dragging=ref(false)
const testing=ref(false),probe=ref(''),valid=ref(false)
const desktop=isTauri()?getCurrentWindow():undefined
const maximized=ref(false)
let runId=0,tick=0,toastTimer=0,testId=0
let unlisten:(()=>void)|undefined
function save(){
  const {base,model,thinking}=config.value
  try{localStorage.setItem('connection',JSON.stringify({base,model,thinking}))}catch{notify('偏好仅在本次打开期间生效')}
}
function notify(m:string){notice.value=m;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>notice.value='',2550)}
function resetScroll(){if(details.value)details.value.scrollTop=0}
function jump(i:number,p=-1,move=true){
  if(i<0||i>=results.value.length)return
  index.value=i;pick.value=p
  nextTick(()=>{
    resetScroll()
    if(move&&marked.value){
      const row=marked.value.querySelector('[data-current=true]')
      if(i===0)marked.value.scrollTop=0
      else row?.scrollIntoView({block:'start',behavior:'smooth'})
    }
  })
}
function select(i:number,p:number){jump(i,index.value===i&&pick.value===p?-1:p,false)}
function edit(fresh=false){
  if(busy.value)return
  if(fresh){text.value='';original.value='';results.value=[];demo.value=false;jump(0)}
  editing.value=true;failure.value='';nextTick(()=>{editor.value?.focus();if(demo.value)editor.value?.select()})
}
function showExample(){
  if(busy.value)return
  text.value=original.value=sample;demo.value=true;failure.value=''
  results.value=example;revision.value++;editing.value=false;jump(0)
}
function inputChanged(){failure.value='';if(text.value!==sample)demo.value=false}
function pasteText(v:string){
  if(!v.trim()){notify('剪贴板里没有文字');return}
  edit(true);text.value=v;nextTick(()=>editor.value?.setSelectionRange(v.length,v.length))
}
async function paste(){
  try{pasteText(await navigator.clipboard.readText())}
  catch{edit();notify('请在原文框按 Ctrl + V 粘贴')}
}
function fromClipboard(e:ClipboardEvent){
  if(editing.value||busy.value||settingsDialog.value?.open)return
  const v=e.clipboardData?.getData('text/plain')
  if(v){e.preventDefault();pasteText(v)}
}
async function copy(v:string){
  try{await navigator.clipboard.writeText(v);notify('已复制')}catch{notify('复制失败，请选中文字后按 Ctrl + C')}
}
function toggleThinking(){config.value.thinking=!config.value.thinking;save()}
async function start(){
  if(busy.value || settingsDialog.value?.open)return
  if(!text.value.trim()){edit();return}
  let items:string[]
  try{items=batches(text.value)}catch(e){failure.value=(e as Error).message;return}
  const id=++runId
  const connection={...config.value}
  const input=text.value
  busy.value=true;elapsed.value=0;failure.value='';pick.value=-1
  const since=Date.now()
  tick=window.setInterval(()=>{elapsed.value=Math.floor((Date.now()-since)/1000)},500)
  const collected:Sentence[]=[]
  try{
    for(const [i,chunk] of items.entries()){
      progress.value=items.length>1?'正在分析第 '+(i+1)+' / '+items.length+' 组':'正在翻译并分析语法'
      const raw=await invoke<string>('analyze',{settings:connection,text:forModel(chunk)})
      if(id!==runId)return
      const rows=parse(chunk,raw)
      const endRow=rows[rows.length-1];const last=endRow.parts[endRow.parts.length-1]
      last.gap+=chunk.match(/\s*$/)?.[0]??''
      collected.push(...rows)
    }
    if(id!==runId)return
    original.value=input;results.value=collected;revision.value++;editing.value=false;demo.value=false;jump(0)
  }catch(err){
    if(id===runId)failure.value=err instanceof Error?err.message:String(err)
  }finally{
    if(id===runId){busy.value=false;clearInterval(tick)}
  }
}
async function stop(){
  ++runId;clearInterval(tick)
  try{await invoke('cancel')}finally{busy.value=false;notify('已取消，原文已保留')}
}
function openConfig(){
  if(busy.value)return
  draft.value={...config.value}
  mode.value=config.value.base===local.base && config.value.model===local.model?'preset':'manual'
  if(mode.value==='manual')custom.value={...draft.value}
  resetProbe();settingsDialog.value?.showModal()
}
function switchMode(next:'preset'|'manual'){
  if(mode.value===next)return
  if(mode.value==='manual')custom.value={...draft.value}
  draft.value={...(next==='preset'?local:custom.value),thinking:config.value.thinking}
  mode.value=next;resetProbe()
}
function resetProbe(){testId++;testing.value=false;probe.value='';valid.value=false}
function validate(){
  const m=draft.value
  try{const u=new URL(m.base)
    if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&isLocal(m.base)))throw Error()
  }catch{probe.value='请填 HTTPS 地址或本机的 HTTP 地址。';return false}
  if(!m.model.trim()){probe.value='请填写模型名称。';return false}
  return true
}
async function test(){
  resetProbe();if(!validate())return
  const id=testId;testing.value=true
  try{
    const reply=await invoke<string>('check',{settings:{...draft.value}})
    if(id===testId){probe.value=reply;valid.value=true}
  }catch(e){if(id===testId)probe.value=String(e)}
  finally{if(id===testId)testing.value=false}
}
function apply(){
  resetProbe();if(!validate())return
  config.value={...draft.value,model:draft.value.model.trim(),base:draft.value.base.trim(),key:draft.value.key.trim()}
  save();settingsDialog.value?.close();failure.value='';notify('模型设置已保存')
}
function resize(e:PointerEvent){
  if(!dragging.value||!main.value)return
  const r=main.value.getBoundingClientRect()
  ratio.value=Math.min(68,Math.max(32,(e.clientY-r.top)/r.height*100))
}
function hotkey(e:KeyboardEvent){
  if(settingsDialog.value?.open)return
  if(e.ctrlKey && e.key==='Enter'){e.preventDefault();start()}
  if(e.ctrlKey && e.key.toLowerCase()==='n'){e.preventDefault();edit(true)}
  if(e.key==='Escape'){if(busy.value)stop();else if(editing.value&&canRead.value)editing.value=false;else pick.value=-1}
}
watch(()=>[draft.value.base,draft.value.model,draft.value.key],resetProbe)
onMounted(async()=>{
  window.addEventListener('keydown',hotkey);window.addEventListener('paste',fromClipboard)
  if(desktop)unlisten=await desktop.onResized(async()=>{maximized.value=await desktop.isMaximized()})
})
onBeforeUnmount(()=>{clearInterval(tick);clearTimeout(toastTimer);unlisten?.();window.removeEventListener('keydown',hotkey);window.removeEventListener('paste',fromClipboard)})
</script>

<template>
<div class="shell" :class="{dragging}">
  <header data-tauri-drag-region>
    <div class="brand"><img src="/mark.svg" alt=""><strong>句析</strong><span>PhraseLens</span></div>
    <div class="handleArea" data-tauri-drag-region></div>
    <button class="model" title="模型与 API 设置" :disabled="busy" @click="openConfig">
      <CircuitBoard v-if="usesLocal"/><Cloud v-else/>
      <span>{{config.base===local.base&&config.model===local.model?'本地 · Qwen3.8':config.model}}</span><ChevronDown class="tiny"/>
    </button>
    <button class="ic settings" aria-label="设置" title="模型设置" :disabled="busy" @click="openConfig"><Settings2/></button>
    <div class="system"><button aria-label="最小化" @click="desktop?.minimize()"><Minus/></button><button aria-label="最大化或还原" @click="desktop?.toggleMaximize()"><Copy v-if="maximized"/><Square v-else/></button><button class="close" aria-label="关闭" @click="desktop?.close()"><X/></button></div>
  </header>
  <main ref="main" :style="{'--split':ratio+'%'}">
    <section class="panel upper">
      <div class="bar">
        <div class="tabs">
          <button :class="{active:editing}" :disabled="busy" @click="edit()"><FileText/>原文</button>
          <button :class="{active:!editing}" :disabled="!canRead||busy" @click="editing=false;resetScroll()"><Highlighter/>语法标注</button>
        </div>
        <span v-if="demo" class="sample">示例</span>
        <span v-if="!editing&&!busy" class="tip">点标题看整段，点色块看词组</span>
        <div class="grow"/>
        <button v-if="!demo&&!text.trim()" class="plain" :disabled="busy" @click="showExample">查看示例</button>
        <button class="plain" title="替换为剪贴板内容" :disabled="busy" @click="paste"><ClipboardPaste/>粘贴</button>
        <button class="ic" aria-label="复制原文" title="复制原文" :disabled="!text" @click="copy(text)"><Copy/></button>
      </div>
      <textarea v-if="editing" ref="editor" v-model="text" @input="inputChanged" :readonly="busy" placeholder="输入或粘贴英文句子、段落…" autocomplete="off" spellcheck="false" aria-label="英文原文"></textarea>
      <div v-else ref="marked" :key="revision" class="marked scroll">
        <div v-for="(row,i) in results" :key="i" class="row" :data-current="index===i">
          <button v-if="results.length>1" class="num" :class="{selected:index===i}" @click="jump(i)">{{i+1}}</button>
          <div class="parts">
            <GrammarBranch v-for="node in row.tree" :key="node.id" :node="node"
              :picked="index===i?pick:-1" @select="select(i,$event)" />
          </div>
        </div>
      </div>
      <div class="actions">
        <button v-if="supportsThinking" :disabled="busy" class="think" role="switch" :aria-checked="config.thinking" title="开启后通常需要更长时间" @click="toggleThinking"><Brain/>深度思考<span class="switch"/></button>
        <span class="words">{{wordCount}} 词</span>
        <div class="grow"/>
        <button v-if="!busy" class="outline" title="新建原文 Ctrl + N" @click="edit(true)"><Plus/>新建</button>
        <button v-if="!busy" :class="['primary',{disabled:!text.trim()}]" :disabled="!text.trim()" @click="start" title="Ctrl + Enter"><Sparkles/>{{!editing&&!demo?'重新解析':'翻译并解析'}}</button>
        <button v-else class="outline" @click="stop"><X/>取消分析</button>
      </div>
    </section>
    <div class="divider" aria-label="拖动调整上下区域高度" title="拖动调整上下高度，双击恢复" role="separator" tabindex="0" aria-orientation="horizontal" @dblclick="ratio=49" @pointerdown="dragging=true;($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)" @pointermove="resize" @pointerup="dragging=false" @lostpointercapture="dragging=false" @keydown.up.prevent="ratio=Math.max(32,ratio-3)" @keydown.down.prevent="ratio=Math.min(68,ratio+3)"><i></i></div>
    <section class="panel lower">
      <div class="bar detail-head">
        <h2><BookOpen/>译文与详解</h2>
        <div class="grow"/>
        <div class="pages" v-if="canRead&&results.length>1&&!busy&&!failure">
          <button class="ic" aria-label="上一句" :disabled="index===0" @click="jump(index-1)"><ChevronLeft/></button>
          <span>第 {{index+1}} / {{results.length}} 句</span>
          <button class="ic" aria-label="下一句" :disabled="index+1===results.length" @click="jump(index+1)"><ChevronRight/></button>
        </div>
        <button v-if="canRead&&!busy&&!failure" class="plain" @click="copy(results.map(r=>r.translation).join('\n'))"><Copy/>复制{{results.length>1?'全文译文':'译文'}}</button>
      </div>
      <div v-if="busy" class="message" role="status"><LoaderCircle class="spin"/><b>{{progress}} · {{elapsed}} 秒</b><p>{{usesLocal&&elapsed>8?'本地模型首次加载或从空闲恢复可能需要一分钟。':config.thinking?'正在检查句子结构和修饰关系…':'正在整理译文、主干和语法要点…'}}</p></div>
      <div v-else-if="failure" class="message error" role="alert"><Unplug/><b>暂时没能完成解析</b><p>{{failure}}</p><div><button class="outline" @click="openConfig"><Settings2/>模型设置</button><button class="outline" @click="start"><RotateCw/>重试</button><button v-if="canRead" class="plain" @click="failure=''">返回原结果</button></div></div>
      <div v-else-if="!canRead||!sentence" class="message"><Languages/><b>译文和语法讲解会显示在这里</b><p>输入英文后按 <kbd>Ctrl</kbd> + <kbd>Enter</kbd> 开始解析</p></div>
      <div v-else class="read scroll" ref="details">
        <div class="translation">{{sentence.translation}}</div>
        <div v-for="w in sentence.warnings" :key="w" class="scope-warning">{{w}}</div>
        <div v-if="selected" class="focus" :class="tone(selected.label)">
          <div v-if="parents.length" class="crumbs">
            <button v-for="parent in parents" :key="parent.id" @click="jump(index,parent.id,false)">{{parent.label}}<ChevronRight/></button>
            <span>{{selected.label}}</span>
          </div>
          <b v-if="!parents.length">{{selected.label}}</b><strong>{{selected.text}}</strong><span>{{selected.gloss||'见下方讲解'}}</span>
          <button class="ic" aria-label="收起词组释义" @click="pick=-1"><X/></button>
          <p v-if="readingCue" class="cue">{{readingCue}}</p>
        </div>
        <h3><ListTree/>句子主干</h3><p class="core" lang="en">{{sentence.core}}</p>
        <h3><Lightbulb/>语法详解</h3>
        <ol>
          <li v-for="([title,body],n) in sentence.notes" :key="n"><span>{{n+1}}</span><div><strong v-if="title">{{title}}</strong><p>{{body}}</p></div></li>
        </ol>
        <div v-if="!demo" class="disclaimer">由模型生成，语法标注可能有误。</div>
      </div>
    </section>
  </main>
  <dialog ref="settingsDialog" @click.self="settingsDialog?.close()" @close="resetProbe()">
    <form @submit.prevent="apply">
      <div class="modalTitle"><h2><Settings2/>模型设置</h2><button type="button" class="ic" aria-label="关闭设置" @click="settingsDialog?.close()"><X/></button></div>
      <div class="modes"><button type="button" :class="{active:mode==='preset'}" @click="switchMode('preset')">本地 Strata</button><button type="button" :class="{active:mode==='manual'}" @click="switchMode('manual')">自定义 API</button></div>
      <label>API 地址<input :readonly="mode==='preset'" v-model.trim="draft.base" spellcheck="false" placeholder="https://…/v1" autocomplete="off"></label>
      <label>模型名称<input :readonly="mode==='preset'" v-model.trim="draft.model" spellcheck="false" placeholder="填写服务商提供的模型 ID" autocomplete="off"></label>
      <label v-if="mode==='manual'">API Key<input v-model="draft.key" autocomplete="off" type="password" placeholder="仅本次运行使用，不写入磁盘"></label>
      <p v-if="mode==='preset'">使用这台电脑上的 Qwen3.8-Flash-Next。请先启动 Strata，空闲后首次解析需要等待模型加载。</p>
      <p v-else>支持 OpenAI 兼容的 Chat Completions 接口。原文将发送到所填地址，云端服务可能收费。密钥每次启动需重新填写。</p>
      <div v-if="probe" class="probe" :class="{good:valid}" role="status"><Check v-if="valid"/>{{probe}}</div>
      <div class="modalActions"><button class="outline" :disabled="testing" @click="test" type="button"><LoaderCircle class="spin" v-if="testing"/>测试连接</button><button class="primary" type="submit">保存设置</button></div>
    </form>
  </dialog>
  <div class="toast" role="status" v-if="notice">{{notice}}</div>
</div>
</template>

