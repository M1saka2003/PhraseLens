<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { tone, type Branch } from './analysis'

const props=defineProps<{node:Branch, picked:number}>()
const emit=defineEmits<{select:[id:number]}>()
const folded=ref(false)
function fold(){
  folded.value=!folded.value
  if(folded.value&&props.picked!==props.node.id)emit('select',props.node.id)
}
</script>

<template>
  <button v-if="!node.children" type="button" class="part"
    :class="[tone(node.label),{chosen:picked===node.id}]"
    :aria-pressed="picked===node.id"
    :title="node.gloss || node.label" @click="emit('select',node.id)">
    <small>{{node.label}}</small><span lang="en">{{node.text}}</span>
  </button>
  <div v-else class="clause" :class="[tone(node.label),{chosen:picked===node.id,folded}]"
    role="group" :aria-label="node.label">
    <div class="clause-bar">
      <button type="button" class="fold" :aria-expanded="!folded" :aria-label="(folded?'展开':'收起')+node.label" :title="folded?'展开内部成分':'收起内部成分'" @click="fold">
        <ChevronRight v-if="folded"/><ChevronDown v-else/>
      </button>
      <button type="button" class="scope-name" :aria-pressed="picked===node.id" :title="node.gloss||'查看整段解释'" @click="emit('select',node.id)">{{node.label}}</button>
    </div>
    <button v-if="folded" type="button" class="summary-text" lang="en" @click="emit('select',node.id)">{{node.text}}</button>
    <div v-else class="parts">
      <GrammarBranch v-for="child in node.children" :key="child.id" :node="child" :picked="picked" @select="emit('select',$event)"/>
    </div>
  </div>
</template>
