<template>
  <aside class="lab-properties" id="lab-properties">
    <div class="lab-panel-head">
      <div>
        <h3 class="lab-panel-title">属性面板</h3>
        <div class="lab-panel-sub">{{ selected ? '修改选中元件的参数与位置' : '选中画布上的元件后可在此修改参数' }}</div>
      </div>
      <button type="button" class="lab-icon-btn" title="收起属性面板" aria-label="收起属性面板" @click="toggleProperties">×</button>
    </div>

    <div class="lab-props-body">
      <!-- Selected element -->
      <section class="lab-group">
        <h4 class="lab-group-title">
          <span>选中元件</span>
          <span v-if="selected" class="lab-group-count">#{{ selectedIndex + 1 }}</span>
        </h4>

        <template v-if="selected">
          <div class="lab-selected-head">
            <span class="lab-type-badge">{{ selectedDisplayTitle }}</span>
            <span class="lab-type-id">{{ typeId }}</span>
          </div>
          <p v-if="description" class="lab-desc">{{ description }}</p>

          <div class="lab-field">
            <label for="lab-obj-name">元件名称（可选）</label>
            <input
              id="lab-obj-name"
              type="text"
              maxlength="80"
              placeholder="例如：凸透镜 A"
              :value="objName"
              @change="onNameChange"
            >
          </div>

          <div class="lab-actions">
            <button type="button" class="lab-action-btn" title="逆时针旋转 90°" @click="onRotate(-1)">↺ 旋转 90°</button>
            <button type="button" class="lab-action-btn" title="顺时针旋转 90°" @click="onRotate(1)">↻ 旋转 90°</button>
            <button type="button" class="lab-action-btn" title="复制选中的元件" @click="onDuplicate">⧉ 复制</button>
            <button type="button" class="lab-action-btn is-danger" title="删除选中的元件" @click="onDelete">🗑 删除</button>
          </div>

          <div v-if="rotationAvailable" class="lab-range-row lab-rotate-row">
            <div>
              <span>{{ rotationTitle }}</span>
              <b>{{ rotationLabel }}</b>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              step="1"
              :value="rotationValue"
              aria-label="旋转角度"
              title="拖动滑块可任意角度旋转所选元件"
              @input="onRotationInput"
              @change="onRotationCommit"
            >
          </div>

          <div v-if="objToggles.length" class="lab-obj-toggles">
            <div v-for="item in objToggles" :key="item.key" class="lab-toggle-row">
              <span>{{ item.label }}</span>
              <button
                type="button"
                class="lab-switch"
                :class="{ 'is-on': item.value }"
                :aria-label="item.label"
                @click="onToggleObjOption(item.key)"
              ></button>
            </div>
          </div>

          <PropertyList
            :schema="schema"
            :obj-data="objData"
            :is-template="false"
            base-path=""
            :serializable-defaults="serializableDefaults"
            :default-show-all="true"
            @update:obj-data="onObjDataUpdate"
          />
        </template>

        <p v-else class="lab-group-empty">
          还没有选中元件。<br>
          在画布上单击一个光学元件，这里会显示它的全部可调参数；也可以调整它的名称、朝向或将其删除。
        </p>
      </section>

      <!-- Scene display settings -->
      <section class="lab-group">
        <h4 class="lab-group-title"><span>显示与模拟</span></h4>

        <div class="lab-toggle-row">
          <span>显示网格</span>
          <button type="button" class="lab-switch" :class="{ 'is-on': showGrid }" aria-label="显示网格" @click="showGrid = !showGrid"></button>
        </div>
        <div class="lab-toggle-row">
          <span>吸附到网格</span>
          <button type="button" class="lab-switch" :class="{ 'is-on': snapToGrid }" aria-label="吸附到网格" @click="snapToGrid = !snapToGrid"></button>
        </div>
        <div class="lab-toggle-row">
          <span>显示光线方向箭头</span>
          <button type="button" class="lab-switch" :class="{ 'is-on': showRayArrows }" aria-label="显示光线方向箭头" @click="showRayArrows = !showRayArrows"></button>
        </div>
        <div class="lab-toggle-row">
          <span>彩色模拟（色散 / 颜色混合）</span>
          <button type="button" class="lab-switch" :class="{ 'is-on': simulateColors }" aria-label="彩色模拟" @click="simulateColors = !simulateColors"></button>
        </div>

        <div class="lab-range-row">
          <div><span>光线密度</span><b>{{ densityLabel }}</b></div>
          <input type="range" min="0.02" max="0.6" step="0.01" :value="density" aria-label="光线密度" @input="onDensityInput">
        </div>

        <div class="lab-field" style="margin-bottom: 0;">
          <label for="lab-view-mode">视图模式</label>
          <select id="lab-view-mode" v-model="sceneMode">
            <option value="rays">实际光线</option>
            <option value="extended">延长线（找虚像）</option>
            <option value="images">成像（实像 / 虚像）</option>
            <option value="observer">观察者视角</option>
          </select>
        </div>
      </section>

      <!-- Scene stats -->
      <section class="lab-group">
        <h4 class="lab-group-title"><span>实验信息</span></h4>
        <div class="lab-kv"><span>元件总数</span><b>{{ stats.total }}</b></div>
        <div class="lab-kv"><span>光源数量</span><b>{{ stats.sources }}</b></div>
        <div class="lab-kv"><span>当前工具</span><b>{{ currentToolLabel }}</b></div>
        <div class="lab-kv"><span>画布缩放</span><b>{{ zoomText }}</b></div>
      </section>

      <!-- Warnings / errors -->
      <section class="lab-group">
        <h4 class="lab-group-title"><span>提示与警告</span></h4>
        <template v-if="errors.length || warnings.length">
          <ul v-if="errors.length" class="lab-issue-list">
            <li v-for="(item, index) in errors" :key="'err-' + index">{{ item }}</li>
          </ul>
          <ul v-if="warnings.length" class="lab-issue-list is-warning">
            <li v-for="(item, index) in warnings" :key="'warn-' + index">{{ item }}</li>
          </ul>
        </template>
        <p v-else class="lab-issue-empty">✓ 场景运行正常，没有错误或警告。</p>
      </section>
    </div>
  </aside>
</template>

<script>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import PropertyList from '../sidebar/PropertyList.vue'
import { app } from '../../services/app'
import { sceneObjs } from '../../../core/index.js'
import { useSceneStore } from '../../store/scene.js'
import { useStatus } from '../../composables/useStatus.js'
import { getItemDisplayName } from '../../lab/library.js'
import { labState, toggleProperties } from '../../lab/store.js'

const EXTRA_TYPE_NAMES = {
  Handle: '控制柄',
  CropBox: '裁剪框',
  ModuleObj: '模块实例',
  IdealLens: '理想透镜',
  PointSource: '点光源',
  SingleRay: '激光束',
  AngleSource: '扇形光源',
  IdealMirror: '理想球面镜',
  TextLabel: '文字标签',
  LineArrow: '箭头 / 辅助线'
}

const SOURCE_TYPES = new Set(['SingleRay', 'Beam', 'PointSource', 'AngleSource', 'ModuleObj'])

// Display-only switches rendered natively in the lab panel (instead of the
// generic true/false dropdown of PropertyList).
const OBJECT_TOGGLE_KEYS = new Set(['showNormal', 'showBack', 'showAxis', 'showF', 'show2F', 'showNumbers', 'showBackdrop'])

function objectTogglesFor(instance) {
  const type = instance?.constructor?.type
  if (type === 'Mirror') {
    return [
      { key: 'showNormal', label: '显示法线（虚线＋垂直符号）', value: instance.showNormal !== false },
      { key: 'showBack', label: '显示背面不透光层（斜线）', value: instance.showBack !== false }
    ]
  }
  if (type === 'IdealLens') {
    return [
      { key: 'showAxis', label: '显示主光轴（虚线）', value: instance.showAxis !== false },
      { key: 'showF', label: '显示一倍焦距 F', value: instance.showF !== false },
      { key: 'show2F', label: '显示二倍焦距 2F', value: !!instance.show2F }
    ]
  }
  if (type === 'Protractor' || type === 'Ruler') {
    return [
      { key: 'showNumbers', label: '显示刻度数字', value: instance.showNumbers !== false },
      { key: 'showBackdrop', label: '显示深色底衬（更清晰）', value: instance.showBackdrop !== false }
    ]
  }
  return []
}

/** Orientation (degrees, p1 -> p2) for objects defined by a non-degenerate line segment. */
function angleOfInstance(instance) {
  if (!instance || !instance.p1 || !instance.p2) return null
  const { p1, p2 } = instance
  if (![p1.x, p1.y, p2.x, p2.y].every((v) => Number.isFinite(v))) return null
  if (p1.x === p2.x && p1.y === p2.y) return null
  let deg = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI
  if (deg <= -180) deg += 360
  return deg
}

function normalizeSliderAngle(deg) {
  let value = ((deg + 180) % 360 + 360) % 360 - 180
  if (value <= -180) value += 360
  return value
}

/** Polygon-style objects (e.g. Glass) have no natural orientation; rotation is tracked relatively. */
function hasPolygonPath(instance) {
  return !!(instance && Array.isArray(instance.path) && instance.path.length >= 3)
}

export default {
  name: 'LabProperties',
  components: { PropertyList },
  setup() {
    const sceneStore = useSceneStore()
    const status = useStatus()
    const sceneMode = sceneStore.mode
    const showGrid = sceneStore.showGrid
    const snapToGrid = sceneStore.snapToGrid
    const showRayArrows = sceneStore.showRayArrows
    const simulateColors = sceneStore.simulateColors
    const zoom = sceneStore.zoom
    const objList = computed(() => sceneStore.state.objList)
    const rayModeDensity = sceneStore.rayModeDensity
    const imageModeDensity = sceneStore.imageModeDensity

    const selectedIndex = ref(-1)
    const selected = ref(null)
    const schema = ref([])
    const objData = ref({})
    const serializableDefaults = ref({})
    const objName = ref('')
    const rotationValue = ref(0)
    const rotationAvailable = ref(false)
    const objToggles = ref([])
    let rotationTrack = { instance: null, mode: null }

    const syncRotationFromInstance = (instance) => {
      const deg = angleOfInstance(instance)
      const polygon = hasPolygonPath(instance)
      if (!instance || (deg === null && !polygon)) {
        rotationTrack = { instance: null, mode: null }
        rotationAvailable.value = false
        rotationValue.value = 0
        return
      }
      if (deg !== null) {
        rotationTrack = { instance, mode: 'line' }
        rotationAvailable.value = true
        rotationValue.value = Math.round(deg)
        return
      }
      // Polygon path: keep the relative slider position while the same object
      // is still selected (e.g. re-render triggered by commit), reset otherwise.
      const keep = rotationTrack.instance === instance && rotationTrack.mode === 'path'
      rotationTrack = { instance, mode: 'path' }
      rotationAvailable.value = true
      rotationValue.value = keep ? rotationValue.value : 0
    }

    const refreshSelection = () => {
      const editor = app.editor
      const scene = app.scene
      const idx = editor ? editor.selectedObjIndex : -1
      selectedIndex.value = idx
      const instance = idx >= 0 && scene && scene.objs ? scene.objs[idx] : null
      selected.value = instance || null
      if (!instance) {
        schema.value = []
        objData.value = {}
        serializableDefaults.value = {}
        objName.value = ''
        syncRotationFromInstance(null)
        objToggles.value = []
        return
      }
      const Ctor = instance.constructor
      const fullSchema = Ctor && typeof Ctor.getPropertySchema === 'function'
        ? (Ctor.getPropertySchema(instance, scene) || [])
        : []
      schema.value = fullSchema.filter((descriptor) => !OBJECT_TOGGLE_KEYS.has(descriptor.key))
      serializableDefaults.value = { name: '', ...(Ctor?.serializableDefaults || {}) }
      objData.value = typeof instance.serialize === 'function' ? instance.serialize() : {}
      objName.value = instance.name || ''
      syncRotationFromInstance(instance)
      objToggles.value = objectTogglesFor(instance)
    }

    const onToggleObjOption = (key) => {
      const instance = selected.value
      if (!instance) return
      instance[key] = !instance[key]
      const row = objToggles.value.find((item) => item.key === key)
      if (row) row.value = !!instance[key]
      app.simulator?.updateSimulation(!instance.constructor.isOptical, true)
      app.editor?.onActionComplete()
      document.dispatchEvent(new Event('sceneObjsChanged'))
    }

    const onSelectionEvent = () => refreshSelection()
    const onSceneEvent = () => {
      nextTick(() => refreshSelection())
    }
    let historyTick = null
    const scheduleRefresh = () => {
      if (historyTick) clearTimeout(historyTick)
      historyTick = setTimeout(refreshSelection, 0)
    }

    onMounted(() => {
      refreshSelection()
      document.addEventListener('sceneObjSelectionChanged', onSelectionEvent)
      document.addEventListener('sceneObjsChanged', onSceneEvent)
      document.addEventListener('sceneChanged', onSceneEvent)
    })
    onUnmounted(() => {
      document.removeEventListener('sceneObjSelectionChanged', onSelectionEvent)
      document.removeEventListener('sceneObjsChanged', onSceneEvent)
      document.removeEventListener('sceneChanged', onSceneEvent)
      if (historyTick) clearTimeout(historyTick)
    })

    const typeId = computed(() => selected.value?.constructor?.type || '')
    const typeTitle = computed(() => {
      const id = typeId.value
      if (!id) return ''
      return EXTRA_TYPE_NAMES[id] || getItemDisplayName(id) || id
    })
    const selectedDisplayTitle = computed(() => {
      const instance = selected.value
      const nm = instance && typeof instance.name === 'string' ? instance.name.trim() : ''
      return nm || typeTitle.value
    })
    const description = computed(() => {
      const instance = selected.value
      const scene = app.scene
      if (!instance || !scene) return ''
      const Ctor = instance.constructor
      if (!Ctor || typeof Ctor.getDescription !== 'function') return ''
      try {
        const text = Ctor.getDescription(instance, scene, false)
        return typeof text === 'string' ? text : ''
      } catch (_) {
        return ''
      }
    })

    const onObjDataUpdate = (raw) => {
      if (!raw || !raw.type || !app.scene || !sceneObjs[raw.type]) return
      const idx = selectedIndex.value
      if (idx < 0 || !app.scene.objs[idx]) return
      const newObj = new sceneObjs[raw.type](app.scene, raw)
      app.scene.objs[idx] = newObj
      selected.value = newObj
      objData.value = typeof newObj.serialize === 'function' ? newObj.serialize() : raw
      syncRotationFromInstance(newObj)
      objToggles.value = objectTogglesFor(newObj)
      document.dispatchEvent(new Event('sceneObjsChanged'))
      app.simulator?.updateSimulation(!sceneObjs[raw.type]?.isOptical, true)
      app.editor?.onActionComplete()
    }

    const onNameChange = (event) => {
      const instance = selected.value
      if (!instance) return
      instance.name = event.target.value.trim()
      app.editor?.onActionComplete()
      document.dispatchEvent(new Event('sceneObjsChanged'))
    }

    const onRotate = (direction) => {
      const instance = selected.value
      const idx = selectedIndex.value
      if (!instance || idx < 0) return
      instance.rotate(direction * Math.PI / 2)
      app.simulator?.updateSimulation(!instance.constructor.isOptical, true)
      app.editor?.selectObj(idx)
      app.editor?.onActionComplete()
      scheduleRefresh()
    }

    const onRotationInput = (event) => {
      const instance = selected.value
      const idx = selectedIndex.value
      if (!instance || idx < 0) return
      const desired = Number(event.target.value)
      if (!Number.isFinite(desired)) return
      const mode = rotationTrack.mode
      if (!mode) return
      // Rotate by the shortest angular delta from the current orientation.
      const current = mode === 'line' ? angleOfInstance(instance) : rotationValue.value
      if (current === null) return
      let delta = normalizeSliderAngle(desired - current)
      rotationValue.value = Math.round(desired)
      if (Math.abs(delta) < 1e-6) return
      const ok = typeof instance.rotate === 'function' ? instance.rotate(delta * Math.PI / 180) : false
      if (!ok) return
      objData.value = typeof instance.serialize === 'function' ? instance.serialize() : objData.value
      app.simulator?.updateSimulation(!instance.constructor.isOptical, true)
    }

    const onRotationCommit = () => {
      const instance = selected.value
      if (!instance) return
      if (rotationTrack.mode === 'line') {
        const deg = angleOfInstance(instance)
        if (deg !== null) rotationValue.value = Math.round(deg)
      }
      app.editor?.onActionComplete()
      document.dispatchEvent(new Event('sceneObjsChanged'))
    }

    const rotationLabel = computed(() => `${Math.round(rotationValue.value)}°`)
    const rotationTitle = computed(() => (
      typeId.value === 'SingleRay' ? '旋转角度（绕入射点）' : '旋转角度（绕中心）'
    ))

    const onDuplicate = () => {
      app.cloneSelectedObj?.()
      scheduleRefresh()
    }

    const onDelete = () => {
      app.deleteSelectedObj?.()
      scheduleRefresh()
    }

    const isRayDensityMode = computed(() => sceneMode.value === 'rays' || sceneMode.value === 'extended')
    const density = computed(() => {
      const value = isRayDensityMode.value ? rayModeDensity.value : imageModeDensity.value
      return Number.isFinite(Number(value)) ? Number(value) : 0.1
    })
    const densityLabel = computed(() => density.value.toFixed(2))
    const onDensityInput = (event) => {
      const value = Number(event.target.value)
      if (!Number.isFinite(value)) return
      if (isRayDensityMode.value) {
        rayModeDensity.value = value
      } else {
        imageModeDensity.value = value
      }
    }

    const errors = computed(() => status.activeErrors.value || [])
    const warnings = computed(() => status.activeWarnings.value || [])

    const stats = computed(() => {
      const list = objList.value || []
      const sources = list.filter((entry) => SOURCE_TYPES.has(entry.type)).length
      return { total: list.length, sources }
    })

    const currentToolLabel = computed(() => {
      if (!labState.currentTool) return '选择 / 移动'
      return `放置：${getItemDisplayName(labState.currentTool)}`
    })
    const zoomText = computed(() => `${Math.round((Number(zoom?.value ?? 1) || 1) * 100)}%`)

    return {
      selectedIndex,
      selected,
      schema,
      objData,
      serializableDefaults,
      objName,
      typeId,
      typeTitle,
      selectedDisplayTitle,
      description,
      sceneMode,
      showGrid,
      snapToGrid,
      showRayArrows,
      simulateColors,
      density,
      densityLabel,
      onDensityInput,
      errors,
      warnings,
      stats,
      currentToolLabel,
      zoomText,
      onObjDataUpdate,
      onNameChange,
      onRotate,
      rotationAvailable,
      rotationValue,
      rotationLabel,
      rotationTitle,
      onRotationInput,
      onRotationCommit,
      objToggles,
      onToggleObjOption,
      onDuplicate,
      onDelete,
      toggleProperties
    }
  }
}
</script>
