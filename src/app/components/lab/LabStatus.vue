<template>
  <div class="lab-overlay" id="lab-overlay">
    <!-- Current placement tool hint -->
    <div v-if="lab.currentTool" class="lab-tool-chip">
      <span>正在放置：{{ toolName }}</span>
      <span class="lab-chip-key">在画布上点击或拖动放置</span>
      <span class="lab-chip-key">Esc 取消</span>
    </div>

    <!-- Empty scene hint -->
    <div v-if="showEmptyHint" class="lab-empty-hint">
      <h2>光学实验室</h2>
      <p>从左侧元件库选择或拖入光学元件，开始探究光的传播规律；<br>也可以点击上方「实验」直接载入课堂探究场景。</p>
      <div class="lab-empty-steps">
        <span class="lab-empty-step">① 选元件</span>
        <span class="lab-empty-step">② 放画布</span>
        <span class="lab-empty-step">③ 调参数</span>
        <span class="lab-empty-step">④ 观察光路</span>
      </div>
    </div>

    <!-- Toast messages -->
    <div class="lab-toasts">
      <div v-if="lab.toast" class="lab-toast" :class="{ 'is-error': lab.toastKind === 'error', 'is-warning': lab.toastKind === 'warning' }">
        {{ lab.toast }}
      </div>
      <div v-else-if="firstError" class="lab-toast is-error">⚠ {{ firstError }}</div>
      <div v-else-if="firstWarning" class="lab-toast is-warning">! {{ firstWarning }}</div>
    </div>

    <!-- Mouse coordinates -->
    <div class="lab-mouse-coords">{{ mouseText }}</div>
  </div>
</template>

<script>
import { computed } from 'vue'
import { labState } from '../../lab/store.js'
import { getItemDisplayName } from '../../lab/library.js'
import { useStatus } from '../../composables/useStatus.js'
import { useSceneStore } from '../../store/scene.js'

export default {
  name: 'LabStatus',
  setup() {
    const lab = labState
    const status = useStatus()
    const sceneStore = useSceneStore()
    const objList = computed(() => sceneStore.state.objList)

    const toolName = computed(() => (lab.currentTool ? getItemDisplayName(lab.currentTool) : ''))
    const showEmptyHint = computed(() => (objList.value?.length ?? 0) === 0 && !lab.currentTool)

    const firstError = computed(() => (status.activeErrors.value || [])[0] || '')
    const firstWarning = computed(() => (status.activeWarnings.value || [])[0] || '')

    const mouseText = computed(() => {
      const pos = status.mousePosition.value || {}
      if (pos.x === undefined || pos.y === undefined) return '鼠标坐标：—'
      return `鼠标坐标：(${pos.x}, ${pos.y})`
    })

    return {
      lab,
      toolName,
      showEmptyHint,
      firstError,
      firstWarning,
      mouseText
    }
  }
}
</script>
