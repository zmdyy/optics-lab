<template>
  <aside class="lab-library" id="lab-library">
    <div class="lab-library-head">
      <div class="lab-library-title">
        <span class="lab-logo">◉</span>
        <span>光学实验室</span>
      </div>
      <div class="lab-library-subtitle">初中物理 · 几何光学探究</div>
    </div>

    <div class="lab-search">
      <input
        v-model="query"
        type="search"
        placeholder="搜索元件，如：透镜、反射"
        aria-label="搜索元件"
      >
      <button v-if="query" type="button" class="lab-search-clear" aria-label="清空搜索" @click="query = ''">×</button>
    </div>

    <div class="lab-library-body">
      <div v-for="category in filteredCategories" :key="category.id" class="lab-category">
        <div class="lab-category-title">
          <span>{{ category.icon }}</span><span>{{ category.title }}</span>
        </div>
        <div
          v-for="item in category.items"
          :key="item.id"
          class="lab-item"
          :class="{ 'is-active': lab.currentTool === item.id }"
          draggable="true"
          :title="`${item.desc}（单击后在画布放置，或直接拖到画布）`"
          @click="onPick(item)"
          @dragstart="onDragStart($event, item)"
        >
          <div class="lab-item-thumb">
            <img v-if="thumbFor(item.id)" :src="thumbFor(item.id)" :alt="item.name" draggable="false">
            <span v-else>{{ item.glyph || '◇' }}</span>
          </div>
          <div class="lab-item-text">
            <span class="lab-item-name">{{ item.name }}</span>
            <span class="lab-item-desc">{{ item.desc }}</span>
          </div>
        </div>
      </div>

      <div v-if="filteredCategories.length === 0" class="lab-no-result">
        没有找到匹配的元件<br>试试“透镜”“平面镜”“光源”等关键词
      </div>
    </div>

    <div class="lab-library-foot">
      <div class="lab-lib-hint">
        <b>怎么用</b><br>
        ① 单击元件，再在画布上点击或拖动放置<br>
        ② 也可直接把元件拖到画布上<br>
        ③ 选中元件后在右侧修改参数<br>
        ④ <b>Esc</b> 取消放置，<b>Delete</b> 删除选中
      </div>
    </div>
  </aside>
</template>

<script>
import { computed, ref } from 'vue'
import { LIBRARY_CATEGORIES } from '../../lab/library.js'
import { labState, setTool } from '../../lab/store.js'

const THUMBS = {
  SingleRay: require('../../../img/SingleRay.svg'),
  Beam: require('../../../img/Beam.svg'),
  PointSource: require('../../../img/PointSource.svg'),
  AngleSource: require('../../../img/AngleSource.svg'),
  Mirror: require('../../../img/Mirror.svg'),
  IdealMirror: require('../../../img/IdealMirror.svg'),
  ArcMirror: require('../../../img/ArcMirror.svg'),
  ParabolicMirror: require('../../../img/ParabolicMirror.svg'),
  BeamSplitter: require('../../../img/BeamSplitter.svg'),
  IdealLens: require('../../../img/IdealLens.svg'),
  SphericalLens: require('../../../img/SphericalLens.svg'),
  PlaneGlass: require('../../../img/PlaneGlass.svg'),
  CircleGlass: require('../../../img/CircleGlass.svg'),
  Glass: require('../../../img/Glass.svg'),
  Blocker: require('../../../img/Blocker.svg'),
  CircleBlocker: require('../../../img/CircleBlocker.svg'),
  Aperture: require('../../../img/Aperture.svg'),
  DiffractionGrating: require('../../../img/DiffractionGrating.svg'),
  Protractor: require('../../../img/Protractor.svg'),
  Ruler: require('../../../img/Ruler.svg'),
  Detector: require('../../../img/Detector.svg')
}

const GLYPHS = {
  TextLabel: 'A',
  LineArrow: '↗',
  GlassSlab: '▭',
  GlassSemicircle: '◗',
  GlassTriangle: '△',
  GlassRightTriangle: '◺',
  GlassTrapezoid: '▰'
}

export default {
  name: 'LabLibrary',
  setup() {
    const lab = labState
    const query = ref('')

    const normalizedCategories = LIBRARY_CATEGORIES.map((category) => ({
      ...category,
      items: category.items.map((item) => ({ ...item, glyph: GLYPHS[item.id] || item.glyph || '' }))
    }))

    const filteredCategories = computed(() => {
      const q = query.value.trim().toLowerCase()
      if (!q) return normalizedCategories
      return normalizedCategories
        .map((category) => ({
          ...category,
          items: category.items.filter((item) => {
            const haystack = `${item.name} ${item.desc} ${item.keywords || ''} ${item.id}`.toLowerCase()
            return haystack.includes(q)
          })
        }))
        .filter((category) => category.items.length > 0)
    })

    const thumbFor = (id) => THUMBS[id] || null

    const onPick = (item) => {
      // Clicking the active tool again cancels placement.
      if (lab.currentTool === item.id) {
        setTool('')
      } else {
        setTool(item.id)
      }
    }

    const onDragStart = (event, item) => {
      if (!event.dataTransfer) return
      event.dataTransfer.effectAllowed = 'copy'
      event.dataTransfer.setData('application/x-ray-tool', item.id)
      event.dataTransfer.setData('text/plain', item.id)
      setTool(item.id)
    }

    return {
      lab,
      query,
      filteredCategories,
      thumbFor,
      onPick,
      onDragStart
    }
  }
}
</script>
