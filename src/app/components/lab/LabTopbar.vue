<template>
  <header class="lab-topbar" id="lab-topbar">
    <!-- Row 1: tools, experiment presets, view and zoom -->
    <div class="lab-row lab-row-primary">
      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-active': lab.currentTool === '' }"
        title="选择并移动画布上的元件"
        @click="onSelectMove"
      >🖱 选择</button>

      <button type="button" class="lab-btn" :disabled="!canUndo" title="撤销 (Ctrl+Z)" @click="onUndo">↶ 撤销</button>
      <button type="button" class="lab-btn" :disabled="!canRedo" title="重做 (Ctrl+Y)" @click="onRedo">↷ 重做</button>

      <span class="lab-sep"></span>

      <div class="lab-menu-wrap">
        <button
          type="button"
          class="lab-btn"
          :class="{ 'is-active': openMenu === 'preset' }"
          title="载入课堂实验预设"
          @click.stop="toggleMenu('preset', $event)"
        >📘 实验 <span class="lab-caret">▾</span></button>
        <div v-if="openMenu === 'preset'" class="lab-menu" :style="menuStyle('preset')">
          <template v-for="group in presetGroups" :key="group.id">
            <div class="lab-menu-title">{{ group.title }}</div>
            <button
              v-for="preset in group.items"
              :key="preset.id"
              type="button"
              class="lab-menu-item"
              @click="onApplyPreset(preset)"
            >
              <strong>{{ preset.title }}</strong>
              <small>{{ preset.description }}</small>
            </button>
            <div v-if="group.id !== presetGroups[presetGroups.length - 1].id" class="lab-menu-divider"></div>
          </template>
        </div>
      </div>

      <span class="lab-sep"></span>

      <div class="lab-seg" role="group" aria-label="视图模式">
        <button
          v-for="mode in viewModes"
          :key="mode.value"
          type="button"
          class="lab-btn"
          :class="{ 'is-active': sceneMode === mode.value }"
          :title="mode.title"
          @click="sceneMode = mode.value"
        >{{ mode.label }}</button>
      </div>

      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-active': showGrid }"
        title="显示 / 隐藏网格"
        @click="showGrid = !showGrid"
      >网格</button>
      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-active': snapToGrid }"
        title="拖动元件时吸附到网格"
        @click="snapToGrid = !snapToGrid"
      >吸附</button>

      <span class="lab-sep"></span>

      <button type="button" class="lab-btn" title="缩放恢复 100% 并让光轴居中" @click="onResetView">⊡ 居中</button>
      <div class="lab-zoom">
        <button type="button" class="lab-btn" title="缩小" @click="onZoom(1 / 1.2)">－</button>
        <span class="lab-zoom-value">{{ zoomPercent }}%</span>
        <button type="button" class="lab-btn" title="放大" @click="onZoom(1.2)">＋</button>
      </div>

      <span class="lab-sep"></span>
      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-active': isFullscreen }"
        :title="isFullscreen ? '退出全屏 (Esc)' : '进入全屏演示'"
        @click="onToggleFullscreen"
      >{{ isFullscreen ? '⛶ 退出全屏' : '⛶ 全屏' }}</button>

      <span class="lab-status-chip">{{ statusChip }}</span>
    </div>

    <!-- Row 2: file, appearance, panel toggles -->
    <div class="lab-row lab-row-secondary">
      <div class="lab-menu-wrap">
        <button
          type="button"
          class="lab-btn"
          :class="{ 'is-on': openMenu === 'file' }"
          @click.stop="toggleMenu('file', $event)"
        >📁 文件 <span class="lab-caret">▾</span></button>
        <div v-if="openMenu === 'file'" class="lab-menu" :style="menuStyle('file')">
          <button type="button" class="lab-menu-item" @click="runAndClose(onNew)">
            <strong>新建空白实验</strong><small>清空当前画布，开始一个新实验</small>
          </button>
          <button type="button" class="lab-menu-item" @click="runAndClose(onOpen)">
            <strong>打开实验文件…</strong><small>读取之前保存的 .json 实验场景</small>
          </button>
          <button type="button" class="lab-menu-item" data-bs-toggle="modal" data-bs-target="#saveModal" @click="closeMenu">
            <strong>保存实验…</strong><small>把当前场景保存为 .json 文件</small>
          </button>
          <div class="lab-menu-divider"></div>
          <button type="button" class="lab-menu-item" @click="runAndClose(onExportSvg)">
            <strong>导出 SVG 图片…</strong><small>框选区域导出矢量图，可用于学案</small>
          </button>
          <button type="button" class="lab-menu-item" @click="runAndClose(onImportShapes)">
            <strong>导入 SVG / DXF 图形…</strong><small>把外部图形作为光学元件</small>
          </button>
          <button type="button" class="lab-menu-item" @click="runAndClose(onGetLink)">
            <strong>复制分享链接</strong><small>把当前场景编码进网址</small>
          </button>
        </div>
      </div>

      <span class="lab-sep"></span>

      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-on': !isLightBackground }"
        title="深色画布，适合课堂投影"
        @click="setBackground(false)"
      >🌙 深色</button>
      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-on': isLightBackground }"
        title="浅色画布，适合打印学案"
        @click="setBackground(true)"
      >☀ 浅色</button>
      <button type="button" class="lab-btn" data-bs-toggle="modal" data-bs-target="#themeModal" title="自定义光线、背景等配色">🎨 配色</button>

      <span class="lab-sep"></span>

      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-on': lab.showLibrary }"
        title="显示 / 隐藏左侧元件库"
        @click="toggleLibrary"
      >◧ 元件库</button>
      <button
        type="button"
        class="lab-btn"
        :class="{ 'is-on': lab.showProperties }"
        title="显示 / 隐藏右侧属性面板"
        @click="toggleProperties"
      >▨ 属性面板</button>

      <button type="button" class="lab-btn is-danger" title="清空整个场景" @click="onClear">清空</button>

      <span class="lab-row-hint">提示：单击或拖入元件 → 选中后在右侧调参 → 上方“实验”切换探究场景</span>
    </div>
  </header>
</template>

<script>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { app } from '../../services/app.js'
import { useSceneStore } from '../../store/scene.js'
import { useThemeStore } from '../../store/theme.js'
import { PRESET_GROUPS } from '../../lab/presets.js'
import { getItemDisplayName } from '../../lab/library.js'
import {
  labState,
  setTool,
  applyPreset,
  newScene,
  startCropExport,
  resetView,
  zoomBy,
  toggleLibrary,
  toggleProperties,
  showToast
} from '../../lab/store.js'

export default {
  name: 'LabTopbar',
  setup() {
    const lab = labState
    const sceneStore = useSceneStore()
    const themeStore = useThemeStore()

    const sceneMode = sceneStore.mode
    const showGrid = sceneStore.showGrid
    const snapToGrid = sceneStore.snapToGrid
    const zoom = sceneStore.zoom
    const objList = computed(() => sceneStore.state.objList)

    const viewModes = [
      { value: 'rays', label: '实际光线', title: '只显示实际传播的光线' },
      { value: 'extended', label: '延长线', title: '显示光线的反向/正向延长线，便于找虚像' },
      { value: 'images', label: '成像', title: '直接显示实像、虚像与物体' },
      { value: 'observer', label: '观察者', title: '显示从指定观察位置能看到的光线' }
    ]

    const presetGroups = PRESET_GROUPS
    const openMenu = ref('')
    const canUndo = ref(false)
    const canRedo = ref(false)
    const isFullscreen = ref(false)

    const zoomPercent = computed(() => Math.round((Number(zoom?.value ?? 1) || 1) * 100))
    const isLightBackground = computed(() => themeStore.backgroundIsLight.value)
    const statusChip = computed(() => {
      const count = objList?.value?.length ?? 0
      const toolLabel = lab.currentTool ? `放置：${getItemDisplayName(lab.currentTool)}` : '选择模式'
      return `元件 ${count} · ${toolLabel}`
    })

    const refreshHistory = () => {
      const undoEl = document.getElementById('undo')
      const redoEl = document.getElementById('redo')
      canUndo.value = undoEl ? !undoEl.disabled : false
      canRedo.value = redoEl ? !redoEl.disabled : false
    }

    const menuPos = ref({ left: 8, top: 48 })

    const menuWidth = (name) => (name === 'preset' ? 320 : 280)

    const toggleMenu = (name, event) => {
      if (openMenu.value === name) {
        openMenu.value = ''
        return
      }
      const rect = event?.currentTarget?.getBoundingClientRect?.()
      const width = menuWidth(name)
      if (rect) {
        menuPos.value = {
          left: Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8)),
          top: rect.bottom + 6
        }
      }
      openMenu.value = name
    }

    const menuStyle = (name) => {
      const top = menuPos.value.top
      return {
        position: 'fixed',
        left: `${menuPos.value.left}px`,
        top: `${top}px`,
        width: `${menuWidth(name)}px`,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: `calc(100vh - ${top + 10}px)`
      }
    }

    const closeMenu = () => {
      openMenu.value = ''
    }
    const runAndClose = (fn) => {
      closeMenu()
      fn()
    }
    const onDocClick = () => closeMenu()
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu()
    }

    const onFullscreenChange = () => {
      isFullscreen.value = !!document.fullscreenElement
    }

    let historyTimer = null
    const scheduleRefreshHistory = () => {
      if (historyTimer) clearTimeout(historyTimer)
      historyTimer = setTimeout(refreshHistory, 30)
    }

    onMounted(() => {
      document.addEventListener('click', onDocClick)
      document.addEventListener('keydown', onKeyDown)
      document.addEventListener('fullscreenchange', onFullscreenChange)
      document.addEventListener('sceneObjsChanged', scheduleRefreshHistory)
      document.addEventListener('sceneChanged', scheduleRefreshHistory)
      refreshHistory()
    })
    onUnmounted(() => {
      document.removeEventListener('click', onDocClick)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      document.removeEventListener('sceneObjsChanged', scheduleRefreshHistory)
      document.removeEventListener('sceneChanged', scheduleRefreshHistory)
      if (historyTimer) clearTimeout(historyTimer)
    })

    const onSelectMove = () => setTool('')
    const onUndo = () => {
      app.editor?.undo()
      scheduleRefreshHistory()
    }
    const onRedo = () => {
      app.editor?.redo()
      scheduleRefreshHistory()
    }
    const onApplyPreset = (preset) => {
      closeMenu()
      applyPreset(preset)
      scheduleRefreshHistory()
    }
    const onResetView = () => resetView()
    const onZoom = (factor) => zoomBy(factor)
    const onToggleFullscreen = async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen()
        } else {
          await document.documentElement.requestFullscreen()
        }
      } catch (e) {
        showToast('当前环境不支持全屏显示', 'warning')
      }
    }
    const setBackground = (light) => {
      themeStore.setNestedProperty('background.color', light ? { r: 1, g: 1, b: 1 } : { r: 0, g: 0, b: 0 })
    }
    const onNew = () => {
      if (!window.confirm('确定要清空当前场景并新建空白实验吗？')) return
      newScene()
      scheduleRefreshHistory()
    }
    const onOpen = () => app.openFile?.()
    const onExportSvg = () => {
      startCropExport('svg')
    }
    const onImportShapes = () => app.startImportShapes?.()
    const onGetLink = () => app.getLink?.()
    const onClear = () => {
      if (!window.confirm('确定要清空整个场景吗？此操作可以撤销。')) return
      newScene()
      scheduleRefreshHistory()
    }

    return {
      lab,
      presetGroups,
      viewModes,
      openMenu,
      canUndo,
      canRedo,
      isFullscreen,
      sceneMode,
      showGrid,
      snapToGrid,
      zoomPercent,
      isLightBackground,
      statusChip,
      toggleMenu,
      menuStyle,
      closeMenu,
      runAndClose,
      onSelectMove,
      onUndo,
      onRedo,
      onApplyPreset,
      onResetView,
      onZoom,
      onToggleFullscreen,
      setBackground,
      toggleLibrary,
      toggleProperties,
      onNew,
      onOpen,
      onExportSvg,
      onImportShapes,
      onGetLink,
      onClear
    }
  }
}
</script>
