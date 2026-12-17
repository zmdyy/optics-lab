<template>
  <div
    v-if="card"
    ref="cardEl"
    class="lab-lens-card"
    role="dialog"
    aria-label="理想透镜显示选项"
    :style="{ left: card.x + 'px', top: card.y + 'px' }"
  >
    <div class="lab-lens-card-head">
      <div class="lab-lens-card-title">
        <span class="lab-lens-card-icon">◎</span>
        <div>
          <strong>理想透镜</strong>
          <span class="lab-lens-card-sub">焦距 f = {{ focalText }} · 双击透镜打开</span>
        </div>
      </div>
      <button type="button" class="lab-icon-btn" title="关闭卡片" aria-label="关闭卡片" @click="closeLensCard">×</button>
    </div>

    <div class="lab-lens-card-body">
      <div class="lab-toggle-row">
        <span>显示主光轴（虚线）</span>
        <button
          type="button"
          class="lab-switch"
          :class="{ 'is-on': card.showAxis }"
          aria-label="显示主光轴"
          @click="onToggle('showAxis')"
        ></button>
      </div>
      <div class="lab-toggle-row">
        <span>显示一倍焦距 F</span>
        <button
          type="button"
          class="lab-switch"
          :class="{ 'is-on': card.showF }"
          aria-label="显示一倍焦距 F"
          @click="onToggle('showF')"
        ></button>
      </div>
      <div class="lab-toggle-row">
        <span>显示二倍焦距 2F</span>
        <button
          type="button"
          class="lab-switch"
          :class="{ 'is-on': card.show2F }"
          aria-label="显示二倍焦距 2F"
          @click="onToggle('show2F')"
        ></button>
      </div>
    </div>

    <p class="lab-lens-card-tip">
      默认只显示焦点 F；开启 2F 后会在两侧标出二倍焦距位置（空心圆点＋2F）。
    </p>
  </div>
</template>

<script>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { app } from '../../services/app.js'
import {
  labState,
  openLensCard,
  closeLensCard,
  syncLensCard,
  toggleLensCardOption
} from '../../lab/store.js'

export default {
  name: 'LabLensCard',
  setup() {
    const cardEl = ref(null)
    const card = computed(() => labState.lensCard)
    const focalText = computed(() => {
      const value = Number(card.value?.focalLength)
      if (!Number.isFinite(value)) return '—'
      return Math.abs(value - Math.round(value)) < 0.05 ? String(Math.round(value)) : value.toFixed(1)
    })

    const onToggle = (key) => {
      toggleLensCardOption(key)
    }

    // Double-click on an ideal lens opens the quick card. Using a capture
    // listener lets us take over the event before the legacy editor double
    // click handler shows its own help popover.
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
      if (!obj || obj.constructor?.type !== 'IdealLens') return
      e.preventDefault()
      e.stopPropagation()
      editor.selectObj(idx)
      openLensCard(idx, e.clientX, e.clientY)
    }

    const onDocMouseDown = (e) => {
      if (!card.value) return
      const el = cardEl.value
      if (el && el.contains(e.target)) return
      closeLensCard()
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && card.value) {
        closeLensCard()
      }
    }

    const onSceneChanged = () => {
      closeLensCard()
    }

    const onSceneObjsChanged = () => {
      if (card.value) syncLensCard()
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
      focalText,
      onToggle,
      closeLensCard
    }
  }
}
</script>
