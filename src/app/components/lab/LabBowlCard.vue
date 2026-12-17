<template>
  <div v-if="card" class="lab-lens-card lab-bowl-card" role="dialog" aria-label="碗中硬币加水控制">
    <div class="lab-lens-card-head">
      <div class="lab-lens-card-title">
        <span class="lab-lens-card-icon">💧</span>
        <div>
          <strong>碗中硬币 · 加水</strong>
          <span class="lab-lens-card-sub">{{ statusText }}</span>
        </div>
      </div>
      <button type="button" class="lab-icon-btn" title="关闭加水控制（重开该实验可再次显示）" aria-label="关闭加水控制" @click="onClose">×</button>
    </div>

    <div class="lab-measure-slider lab-bowl-slider">
      <div><span>水量</span><b>{{ percent }}%</b></div>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        :value="percent"
        aria-label="加水量"
        @input="onInput"
        @change="onCommit"
      >
      <div class="lab-bowl-scale"><span>没水</span><span>半碗</span><span>满碗</span></div>
    </div>

    <p class="lab-lens-card-tip">{{ card.hint || '拖动滑块慢慢加水，观察硬币的光能否折射进入眼睛。' }}</p>
  </div>
</template>

<script>
import { computed } from 'vue'
import {
  labState,
  setBowlWater,
  commitBowlWater,
  closeBowlCard
} from '../../lab/store.js'

export default {
  name: 'LabBowlCard',
  setup() {
    const card = computed(() => labState.bowlCard)
    const percent = computed(() => {
      const r = Number(card.value?.ratio) || 0
      return Math.round(Math.max(0, Math.min(1, r)) * 100)
    })
    const statusText = computed(() => {
      const c = card.value
      if (!c) return ''
      if (c.visible) return '硬币的光经水面折射进入眼睛 —— 能看见硬币'
      if ((c.ratio ?? 0) <= 0.02) return '碗里没有水，光被碗壁挡住 —— 看不见硬币'
      if (c.blocked === 'rim') return '水位还低，光折射后射到碗壁上 —— 还看不见硬币'
      if (c.blocked === 'wall') return '水面太窄，光被碗壁挡住 —— 还看不见硬币'
      if (c.blocked === 'eye') return '水面太高，眼睛位置不合适'
      return '暂时看不到硬币'
    })

    const onInput = (e) => {
      setBowlWater(Number(e.target.value) / 100)
    }
    const onCommit = () => {
      commitBowlWater()
    }

    return {
      card,
      percent,
      statusText,
      onInput,
      onCommit,
      onClose: closeBowlCard
    }
  }
}
</script>
