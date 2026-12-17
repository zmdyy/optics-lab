<template>
  <div v-if="visible" class="lab-crop-bar" role="dialog" aria-label="导出选区">
    <div class="lab-crop-bar-info">
      <strong>✂ 导出选区</strong>
      <span>拖动裁剪框的边或角调整范围</span>
    </div>
    <label class="lab-crop-bar-format">
      <span>格式</span>
      <select v-model="format" aria-label="导出格式" @change="onFormatChange">
        <option value="svg">SVG 矢量图（学案 / 课件）</option>
        <option value="png">PNG 位图</option>
      </select>
    </label>
    <button type="button" class="lab-btn lab-crop-export" @click="onExport">⬇ 导出</button>
    <button type="button" class="lab-btn lab-crop-cancel" @click="onCancel">取消</button>
  </div>
</template>

<script>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { app } from '../../services/app.js'
import { labState, showToast } from '../../lab/store.js'

function findCropBox() {
  const scene = app.scene
  if (!scene || !scene.objs) return null
  return scene.objs.find((o) => o && o.constructor && o.constructor.type === 'CropBox') || null
}

export default {
  name: 'LabCropBar',
  setup() {
    const format = ref('svg')
    const visible = computed(() => !!labState.cropping)

    const syncFromEditor = () => {
      const editor = app.editor
      const box = findCropBox()
      const active = !!(editor && editor.isInCropMode && box)
      labState.cropping = active
      if (active && box.format) {
        format.value = box.format === 'png' ? 'png' : 'svg'
      }
    }

    const onCropModeChanged = () => syncFromEditor()

    const onFormatChange = () => {
      const box = findCropBox()
      if (!box) return
      box.format = format.value
      app.simulator?.updateSimulation(true, true)
    }

    const onExport = () => {
      const editor = app.editor
      const box = findCropBox()
      if (!editor || !box) {
        labState.cropping = false
        return
      }
      box.format = format.value
      const kind = format.value
      editor.confirmCrop(box)
      labState.cropping = false
      showToast(
        kind === 'svg'
          ? '已导出 SVG 文件，请在浏览器“下载”中查看'
          : '已导出 PNG 图片，请在浏览器“下载”中查看',
        'info',
        3600
      )
    }

    const onCancel = () => {
      const editor = app.editor
      editor?.cancelCrop?.()
      labState.cropping = false
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && labState.cropping) {
        onCancel()
      }
    }

    onMounted(() => {
      document.addEventListener('cropModeChanged', onCropModeChanged)
      document.addEventListener('sceneChanged', onCropModeChanged)
      document.addEventListener('keydown', onKeyDown)
      syncFromEditor()
    })

    onUnmounted(() => {
      document.removeEventListener('cropModeChanged', onCropModeChanged)
      document.removeEventListener('sceneChanged', onCropModeChanged)
      document.removeEventListener('keydown', onKeyDown)
    })

    return {
      visible,
      format,
      onFormatChange,
      onExport,
      onCancel
    }
  }
}
</script>
