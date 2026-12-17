<template>
  <div
    v-if="card"
    ref="cardEl"
    class="lab-lens-card lab-measure-card"
    role="dialog"
    :aria-label="title + '信息'"
    :style="{ left: card.x + 'px', top: card.y + 'px' }"
  >
    <div class="lab-lens-card-head">
      <div class="lab-lens-card-title">
        <span class="lab-lens-card-icon">{{ icon }}</span>
        <div>
          <strong>{{ title }}</strong>
          <span class="lab-lens-card-sub">{{ subtitle }}</span>
        </div>
      </div>
      <button type="button" class="lab-icon-btn" title="关闭卡片" aria-label="关闭卡片" @click="closeMeasureCard">×</button>
    </div>

    <div class="lab-lens-card-body">
      <div v-if="card.type === 'Protractor'" class="lab-measure-grid">
        <span>圆心位置</span><b>({{ card.centerX }}, {{ card.centerY }})</b>
        <span>半径 R</span><b>{{ card.radius }}</b>
        <span>0° 刻度方向</span><b>{{ card.zeroAngle }}°</b>
      </div>
      <div v-else class="lab-measure-grid">
        <span>刻度尺长度</span><b>{{ card.length }}</b>
        <span>刻度间隔</span><b>{{ card.scaleInterval }}</b>
      </div>

      <div v-if="card.type === 'Protractor'" class="lab-measure-slider">
        <div><span>量角器半径</span><b>{{ card.radius }}</b></div>
        <input
          type="range"
          min="30"
          max="320"
          step="5"
          :value="card.radius"
          aria-label="量角器半径"
          @input="onRadiusInput"
          @change="commitMeasureCardChange"
        >
      </div>
      <div v-else class="lab-measure-slider">
        <div><span>刻度间隔</span><b>{{ card.scaleInterval }}</b></div>
        <input
          type="range"
          min="1"
          max="50"
          step="1"
          :value="card.scaleInterval"
          aria-label="刻度尺刻度间隔"
          @input="onIntervalInput"
          @change="commitMeasureCardChange"
        >
      </div>

      <div class="lab-toggle-row">
        <span>显示刻度数字</span>
        <button
          type="button"
          class="lab-switch"
          :class="{ 'is-on': card.showNumbers }"
          aria-label="显示刻度数字"
          @click="onToggle('showNumbers')"
        ></button>
      </div>
      <div class="lab-toggle-row">
        <span>深色底衬（更清晰）</span>
        <button
          type="button"
          class="lab-switch"
          :class="{ 'is-on': card.showBackdrop }"
          aria-label="深色底衬"
          @click="onToggle('showBackdrop')"
        ></button>
      </div>
    </div>

    <p class="lab-lens-card-tip">{{ tip }}</p>
  </div>
</template>

<script>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { app } from '../../services/app.js'
import {
  labState,
  openMeasureCard,
  closeMeasureCard,
  syncMeasureCard,
  toggleMeasureCardOption,
  setMeasureCardRadius,
  setMeasureCardInterval,
  commitMeasureCardChange
} from '../../lab/store.js'

export default {
  name: 'LabMeasureCard',
  setup() {
    const cardEl = ref(null)
    const card = computed(() => labState.measureCard)

    const title = computed(() => (card.value?.type === 'Ruler' ? '刻度尺' : '量角器'))
    const icon = computed(() => (card.value?.type === 'Ruler' ? '▭' : '∡'))
    const subtitle = computed(() => (card.value?.type === 'Ruler' ? '单击选中 · 双击打开信息卡' : '单击选中 · 双击打开信息卡'))
    const tip = computed(() =>
      card.value?.type === 'Ruler'
        ? '刻度数字与深色底衬可随时开关；拖动端点或在卡片里调整刻度间隔。'
        : '默认加亮了刻度数字与刻度线，并垫上半透明深色底衬，叠在光线上也看得清。'
    )

    const onToggle = (key) => toggleMeasureCardOption(key)
    const onRadiusInput = (event) => setMeasureCardRadius(event.target.value)
    const onIntervalInput = (event) => setMeasureCardInterval(event.target.value)

    const onDblClick = (e) => {
      if (labState.currentTool) return
      const canvas = e.target
      if (!canvas || canvas.id !== 'canvasAboveLight') return
      const scene = app.scene
      const editor = app.editor
      if (!scene || !editor) return
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left - scene.origin.x) / scene.scale
      const y = (e.clientY - rect.top - scene.origin.y) / scene.scale
      let res = null
      try {
        res = editor.selectionSearch({ x, y })
      } catch (_) {
        return
      }
      const idx = res && res[0] ? res[0].targetObjIndex : -1
      if (idx < 0) return
      const obj = scene.objs?.[idx]
      const type = obj?.constructor?.type
      if (type !== 'Protractor' && type !== 'Ruler') return
      e.preventDefault()
      e.stopPropagation()
      editor.selectObj(idx)
      openMeasureCard(idx, e.clientX, e.clientY)
    }

    const onDocMouseDown = (e) => {
      if (!card.value) return
      const el = cardEl.value
      if (el && el.contains(e.target)) return
      closeMeasureCard()
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && card.value) {
        closeMeasureCard()
      }
    }

    const onSceneChanged = () => {
      closeMeasureCard()
    }

    const onSceneObjsChanged = () => {
      if (card.value) syncMeasureCard()
    }

    onMounted(() => {
      document.addEventListener('dblclick', onDblClick, true)
      document.addEventListener('mousedown', onDocMouseDown, true)
      document.addEventListener('keydown', onKeyDown)
      document.addEventListener('sceneChanged', onSceneChanged)
      document.addEventListener('sceneObjsChanged', onSceneObjsChanged)
    })

    onUnmounted(() => {
      document.removeEventListener('dblclick', onDblClick, true)
      document.removeEventListener('mousedown', onDocMouseDown, true)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('sceneChanged', onSceneChanged)
      document.removeEventListener('sceneObjsChanged', onSceneObjsChanged)
    })

    return {
      cardEl,
      card,
      title,
      icon,
      subtitle,
      tip,
      onToggle,
      onRadiusInput,
      onIntervalInput,
      commitMeasureCardChange,
      closeMeasureCard
    }
  }
}
</script>
