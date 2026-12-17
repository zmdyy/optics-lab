/*
 * Shared state and actions for the classroom optical lab shell.
 */
import { reactive } from 'vue'
import { app } from '../services/app.js'
import { getLibraryItem, getItemDisplayName, buildGlassShapePath } from './library.js'
import { getPreset } from './presets.js'
import { sceneObjs } from '../../core/index.js'
import { setupInteraction, clearInteraction, setBowlRatio } from './interactions.js'

export const labState = reactive({
  currentTool: '',
  showLibrary: true,
  showProperties: true,
  toast: '',
  toastKind: 'info',
  lensCard: null,
  measureCard: null,
  cropping: false,
  bowlCard: null
})

let toastTimer = null

export function showToast(message, kind = 'info', duration = 2600) {
  labState.toast = message
  labState.toastKind = kind
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    labState.toast = ''
    toastTimer = null
  }, duration)
}

export function dismissToast() {
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = null
  labState.toast = ''
}

/**
 * While a placement tool is armed, clicking on the canvas should always
 * create a new element at that position (even on top of existing objects).
 * ray-optics normally lets a click hit the object underneath first, which
 * surprises beginners, so bypass hit-testing until the tool is released.
 */
let baseSelectionSearch = null
let placementOverrideInstalled = false

function installPlacementOverride() {
  const editor = app.editor
  if (!editor) return
  if (!placementOverrideInstalled) {
    baseSelectionSearch = editor.selectionSearch
    placementOverrideInstalled = true
  }
  editor.selectionSearch = () => [{ targetObjIndex: -1 }]
}

function restoreSelectionSearch() {
  const editor = app.editor
  if (!editor || !placementOverrideInstalled) return
  if (baseSelectionSearch) {
    editor.selectionSearch = baseSelectionSearch
  } else {
    delete editor.selectionSearch
  }
  placementOverrideInstalled = false
  baseSelectionSearch = null
}

/**
 * Select a placement tool. Passing an empty string returns to selection /
 * move mode.
 */
export function setTool(type) {
  const next = type || ''
  const item = next ? getLibraryItem(next) : null
  const isGlassShape = !!(item && item.glassShape)
  if (app.editor) {
    // Built-in glass shapes are placed by a single click (no native polygon
    // construction), so never pass their library id as an addingObjType.
    app.editor.addingObjType = isGlassShape ? '' : next
  }
  if (next && !isGlassShape) {
    installPlacementOverride()
  } else {
    restoreSelectionSearch()
  }
  if (isGlassShape) {
    installGlassShapePlacement()
  }
  labState.currentTool = next
  if (next) {
    app.hideWelcome?.()
    if (isGlassShape) {
      showToast(`「${item.name}」：在画布上单击即可放置，按 Esc 取消`, 'info', 3600)
      return
    }
    if (item?.gesture?.kind === 'none') {
      showToast(item.gesture.hint || '请在画布上绘制元件', 'info', 4200)
    }
  }
}

/* ------------------------------------------------------------------ */
/* Built-in glass shapes (one-click placement)                         */
/* ------------------------------------------------------------------ */

let glassShapePlacementInstalled = false

function onGlassShapeMouseDown(e) {
  const item = getLibraryItem(labState.currentTool)
  if (!item || !item.glassShape) return
  const canvas = getCanvas()
  if (!canvas || e.target !== canvas) return
  if (typeof e.button === 'number' && e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  createGlassShapeAt(item, e.clientX, e.clientY)
  setTool('')
}

function onGlassShapeTouchStart(e) {
  const item = getLibraryItem(labState.currentTool)
  if (!item || !item.glassShape) return
  const canvas = getCanvas()
  if (!canvas || e.target !== canvas) return
  const touch = e.changedTouches?.[0] || e.touches?.[0]
  if (!touch) return
  e.preventDefault()
  e.stopPropagation()
  createGlassShapeAt(item, touch.clientX, touch.clientY)
  setTool('')
}

function installGlassShapePlacement() {
  if (glassShapePlacementInstalled) return
  glassShapePlacementInstalled = true
  document.addEventListener('mousedown', onGlassShapeMouseDown, true)
  document.addEventListener('touchstart', onGlassShapeTouchStart, { capture: true, passive: false })
}

function createGlassShapeAt(item, clientX, clientY) {
  const scene = app.scene
  const editor = app.editor
  if (!scene || !editor || !item?.glassShape) return false
  const pos = clientToScene(clientX, clientY)
  if (!pos || !pos.inside) return false
  let cx = pos.x
  let cy = pos.y
  if (scene.snapToGrid && scene.gridSize) {
    cx = Math.round(cx / scene.gridSize) * scene.gridSize
    cy = Math.round(cy / scene.gridSize) * scene.gridSize
  }
  const path = buildGlassShapePath(item.glassShape, cx, cy)
  const GlassCtor = sceneObjs?.Glass
  if (!path.length || !GlassCtor) return false
  const obj = new GlassCtor(scene, { type: 'Glass', name: item.name, path })
  scene.pushObj(obj)
  const idx = scene.objs.length - 1
  editor.selectObj(idx)
  editor.onActionComplete(false, true)
  app.simulator?.updateSimulation(false, true)
  document.dispatchEvent(new Event('sceneObjsChanged'))
  showToast(`已添加「${item.name}」，可在右侧调整折射率等参数`)
  return true
}

/* ------------------------------------------------------------------ */
/* Ideal-lens quick card (opened by double-clicking a lens)            */
/* ------------------------------------------------------------------ */

export function openLensCard(index, clientX, clientY) {
  const scene = app.scene
  const obj = scene?.objs?.[index]
  if (!obj || obj.constructor?.type !== 'IdealLens') return
  const cardW = 276
  const cardH = 238
  const margin = 14
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 800
  const x = Math.max(12, Math.min(clientX + 18, vw - cardW - margin))
  const y = Math.max(12, Math.min(clientY + 18, vh - cardH - margin))
  labState.lensCard = {
    index,
    x,
    y,
    focalLength: obj.focalLength,
    showAxis: obj.showAxis !== false,
    showF: obj.showF !== false,
    show2F: !!obj.show2F
  }
}

export function closeLensCard() {
  labState.lensCard = null
}

export function syncLensCard() {
  const card = labState.lensCard
  if (!card) return
  const obj = app.scene?.objs?.[card.index]
  if (!obj || obj.constructor?.type !== 'IdealLens') {
    closeLensCard()
    return
  }
  card.focalLength = obj.focalLength
  card.showAxis = obj.showAxis !== false
  card.showF = obj.showF !== false
  card.show2F = !!obj.show2F
}

export function toggleLensCardOption(key) {
  const card = labState.lensCard
  if (!card) return
  const obj = app.scene?.objs?.[card.index]
  if (!obj) {
    closeLensCard()
    return
  }
  if (key !== 'showAxis' && key !== 'showF' && key !== 'show2F') return
  obj[key] = !obj[key]
  card[key] = obj[key]
  app.simulator?.updateSimulation(!obj.constructor.isOptical, true)
  app.editor?.onActionComplete()
  document.dispatchEvent(new Event('sceneObjsChanged'))
}

/* ------------------------------------------------------------------ */
/* Measure tools quick card (protractor / ruler)                       */
/* ------------------------------------------------------------------ */

function measureCardSnapshot(obj) {
  const type = obj.constructor?.type
  const snapshot = {
    showNumbers: obj.showNumbers !== false,
    showBackdrop: obj.showBackdrop !== false
  }
  if (type === 'Protractor') {
    const dx = obj.p2 && obj.p1 ? obj.p2.x - obj.p1.x : 0
    const dy = obj.p2 && obj.p1 ? obj.p2.y - obj.p1.y : 0
    snapshot.radius = Math.round(Math.hypot(dx, dy) * 10) / 10
    snapshot.centerX = Math.round((obj.p1?.x ?? 0) * 10) / 10
    snapshot.centerY = Math.round((obj.p1?.y ?? 0) * 10) / 10
    const deg = Math.atan2(dy, dx) * 180 / Math.PI
    snapshot.zeroAngle = Math.round(((deg % 360) + 360) % 360)
  } else if (type === 'Ruler') {
    const len = obj.p1 && obj.p2 ? Math.hypot(obj.p2.x - obj.p1.x, obj.p2.y - obj.p1.y) : 0
    snapshot.length = Math.round(len * 10) / 10
    snapshot.scaleInterval = obj.scaleInterval
  }
  return snapshot
}

export function openMeasureCard(index, clientX, clientY) {
  const scene = app.scene
  const obj = scene?.objs?.[index]
  const type = obj?.constructor?.type
  if (type !== 'Protractor' && type !== 'Ruler') return
  const cardW = 286
  const cardH = 300
  const margin = 14
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 800
  labState.measureCard = {
    index,
    type,
    x: Math.max(12, Math.min(clientX + 18, vw - cardW - margin)),
    y: Math.max(12, Math.min(clientY + 18, vh - cardH - margin)),
    ...measureCardSnapshot(obj)
  }
}

export function closeMeasureCard() {
  labState.measureCard = null
}

export function syncMeasureCard() {
  const card = labState.measureCard
  if (!card) return
  const obj = app.scene?.objs?.[card.index]
  if (!obj || obj.constructor?.type !== card.type) {
    closeMeasureCard()
    return
  }
  Object.assign(card, measureCardSnapshot(obj))
}

export function toggleMeasureCardOption(key) {
  const card = labState.measureCard
  if (!card) return
  if (key !== 'showNumbers' && key !== 'showBackdrop') return
  const obj = app.scene?.objs?.[card.index]
  if (!obj) {
    closeMeasureCard()
    return
  }
  obj[key] = !obj[key]
  card[key] = obj[key]
  app.simulator?.updateSimulation(true, true)
  app.editor?.onActionComplete()
  document.dispatchEvent(new Event('sceneObjsChanged'))
}

export function setMeasureCardRadius(value) {
  const card = labState.measureCard
  if (!card || card.type !== 'Protractor') return
  const obj = app.scene?.objs?.[card.index]
  if (!obj || obj.constructor?.type !== 'Protractor') return
  const radius = Math.max(30, Math.min(480, Number(value)))
  if (!Number.isFinite(radius)) return
  const dx = obj.p2.x - obj.p1.x
  const dy = obj.p2.y - obj.p1.y
  const len = Math.hypot(dx, dy)
  if (!(len > 1e-6)) {
    obj.p2.x = obj.p1.x + radius
    obj.p2.y = obj.p1.y
  } else {
    obj.p2.x = obj.p1.x + dx / len * radius
    obj.p2.y = obj.p1.y + dy / len * radius
  }
  card.radius = Math.round(radius * 10) / 10
  app.simulator?.updateSimulation(true, true)
}

export function setMeasureCardInterval(value) {
  const card = labState.measureCard
  if (!card || card.type !== 'Ruler') return
  const obj = app.scene?.objs?.[card.index]
  if (!obj || obj.constructor?.type !== 'Ruler') return
  const interval = Math.max(1, Math.min(50, Math.round(Number(value))))
  if (!Number.isFinite(interval)) return
  obj.scaleInterval = interval
  card.scaleInterval = interval
  app.simulator?.updateSimulation(true, true)
}

export function commitMeasureCardChange() {
  app.editor?.onActionComplete()
  document.dispatchEvent(new Event('sceneObjsChanged'))
}

/* ------------------------------------------------------------------ */
/* Export crop bar (SVG / PNG)                                         */
/* ------------------------------------------------------------------ */

/** Enter crop mode with the given export format and show the lab crop bar. */
export function startCropExport(format = 'svg') {
  const editor = app.editor
  if (!editor) return
  editor.enterCropMode(format)
  labState.cropping = true
  const label = format === 'svg' ? 'SVG 矢量图' : 'PNG 图片'
  showToast(`拖动蓝框调整导出范围，再点下方「导出」保存 ${label}`, 'info', 4200)
}

/* ------------------------------------------------------------------ */
/* Bowl-coin water slider                                              */
/* ------------------------------------------------------------------ */

let activeBowlPreset = null

function syncBowlCard(result) {
  if (!labState.bowlCard) return
  if (!result) return
  labState.bowlCard.ratio = result.ratio
  labState.bowlCard.visible = result.visible
  labState.bowlCard.blocked = result.blocked
}

/** Update the water level of the bowl-coin preset (0 = dry, 1 = full). */
export function setBowlWater(ratio) {
  const scene = app.scene
  if (!scene || !labState.bowlCard) return null
  const result = setBowlRatio(scene, ratio)
  syncBowlCard(result)
  app.simulator?.updateSimulation()
  return result
}

export function commitBowlWater() {
  app.editor?.onActionComplete()
  document.dispatchEvent(new Event('sceneObjsChanged'))
}

export function closeBowlCard() {
  labState.bowlCard = null
}

export function toggleLibrary() {
  labState.showLibrary = !labState.showLibrary
}

export function toggleProperties() {
  labState.showProperties = !labState.showProperties
}

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                      */
/* ------------------------------------------------------------------ */

function getCanvas() {
  return document.getElementById('canvasAboveLight')
}

/**
 * Convert a viewport (client) position into scene coordinates, taking the
 * current canvas offset, origin and scale into account.
 */
export function clientToScene(clientX, clientY) {
  const canvas = getCanvas()
  const scene = app.scene
  if (!canvas || !scene) return null
  const rect = canvas.getBoundingClientRect()
  return {
    x: (clientX - rect.left - scene.origin.x) / scene.scale,
    y: (clientY - rect.top - scene.origin.y) / scene.scale,
    inside: clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
  }
}

function makeMouseEvent(type, clientX, clientY, buttons = 1) {
  const ev = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX,
    clientY,
    button: 0,
    buttons
  })
  // Editor.js checks the legacy `which` property; make sure it is 1 for
  // synthetically dispatched primary-button events.
  try {
    Object.defineProperty(ev, 'which', { get: () => 1 })
  } catch (_) { /* ignore */ }
  return ev
}

/**
 * Place a library tool at a viewport position by replaying the same mouse
 * gesture a user would perform on the canvas. Used for drag & drop from the
 * component library.
 */
export function dropToolAt(type, clientX, clientY) {
  const canvas = getCanvas()
  const editor = app.editor
  if (!canvas || !editor || !type) return false
  const pos = clientToScene(clientX, clientY)
  if (!pos || !pos.inside) return false

  const item = getLibraryItem(type)
  const gesture = item?.gesture || { kind: 'drag', dx: 100, dy: 0 }

  if (item?.glassShape) {
    app.hideWelcome?.()
    const created = createGlassShapeAt(item, clientX, clientY)
    setTool('')
    if (!created) {
      showToast(`未能添加「${item.name}」，请将其拖放到画布舞台内`, 'warning')
    }
    return created
  }

  app.hideWelcome?.()
  editor.addingObjType = type
  labState.currentTool = type
  installPlacementOverride()

  const send = (name, x, y, buttons = 1) => {
    canvas.dispatchEvent(makeMouseEvent(name, x, y, buttons))
  }

  if (gesture.kind === 'none') {
    showToast(item.gesture.hint || '请在画布上绘制元件', 'info', 4200)
    return false
  }

  const beforeCount = app.scene?.objs?.length ?? 0

  // A drop should always create a new element at the drop point, even when
  // the pointer lands on an existing object; hit-testing is bypassed by the
  // placement override installed above.
  if (gesture.kind === 'click') {
    send('mousemove', clientX, clientY, 0)
    send('mousedown', clientX, clientY, 1)
    send('mouseup', clientX, clientY, 0)
  } else if (gesture.kind === 'clicks') {
    for (const point of gesture.points) {
      const x = clientX + point.dx
      const y = clientY + point.dy
      send('mousemove', x, y, 0)
      send('mousedown', x, y, 1)
      send('mouseup', x, y, 0)
    }
  } else {
    const dx = gesture.dx ?? 120
    const dy = gesture.dy ?? 0
    send('mousemove', clientX, clientY, 0)
    send('mousedown', clientX, clientY, 1)
    send('mousemove', clientX + dx, clientY + dy, 1)
    send('mouseup', clientX + dx, clientY + dy, 0)
  }

  const createdNew = (app.scene?.objs?.length ?? 0) > beforeCount
  // Fallback: make sure a drag-drop never leaves the editor half-way for
  // simple tools (polygon tools are finished by the user's later clicks).
  if (editor.isConstructing && gesture.kind !== 'none') {
    editor.isConstructing = false
  }

  // Drag & drop finishes as a single placement: return to selection mode.
  setTool('')
  if (createdNew) {
    showToast(`已添加「${getItemDisplayName(type)}」，可在右侧调整参数`)
  } else {
    showToast(`未能添加「${getItemDisplayName(type)}」，请改写绘制方式后再试`, 'warning')
  }

  // Keep the new object selected so its properties are immediately visible.
  const scene = app.scene
  if (scene && scene.objs.length > 0) {
    editor.selectObj(scene.objs.length - 1)
  }
  return createdNew
}

/* ------------------------------------------------------------------ */
/* Scene-level actions                                                 */
/* ------------------------------------------------------------------ */

/** Visible canvas stage rect (between the library and properties panels). */
function getStageRect() {
  const el = document.querySelector('.lab-stage')
  if (!el) return null
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  return rect
}

function stageCenter() {
  const rect = getStageRect()
  const scene = app.scene
  if (rect) {
    // The canvas is fixed to the viewport origin, so viewport coordinates
    // equal canvas coordinates.
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height }
  }
  return { x: scene.width / 2, y: scene.height / 2, width: scene.width, height: scene.height }
}

export function applyPreset(presetOrId) {
  const preset = typeof presetOrId === 'string' ? getPreset(presetOrId) : presetOrId
  const editor = app.editor
  const scene = app.scene
  if (!preset || !editor || !scene) return

  app.hideWelcome?.()
  scene.backgroundImage = null
  setTool('')
  editor.loadJSON(JSON.stringify({ ...preset.scene, width: 1000, height: 680, origin: { x: 500, y: 340 }, scale: 1 }))
  if (scene.error) {
    showToast(`载入实验失败：${scene.error}`, 'error')
    return
  }

  // Fit the preset's drawing into the visible stage (not under the panels).
  const stage = stageCenter()
  const fitScale = Math.min((stage.width - 48) / 980, (stage.height - 48) / 580)
  scene.scale = Math.max(0.35, Math.min(1.6, fitScale))
  scene.origin.x = stage.x
  scene.origin.y = stage.y

  const interaction = setupInteraction(preset, scene)
  editor.onActionComplete(false, true)
  app.simulator?.updateSimulation()
  editor.selectObj(-1)

  if (interaction && interaction.kind === 'bowl') {
    activeBowlPreset = preset.id
    labState.bowlCard = {
      presetId: preset.id,
      ratio: interaction.ratio,
      visible: interaction.visible,
      blocked: interaction.blocked,
      hint: interaction.hint || preset.hint || ''
    }
  } else {
    activeBowlPreset = null
    labState.bowlCard = null
  }

  document.dispatchEvent(new Event('sceneChanged'))
  if (preset.hint) {
    showToast(`${preset.title}：${preset.hint}`, 'info', 4600)
  } else {
    showToast(`已载入实验：${preset.title}`)
  }
}

export function newScene() {
  clearInteraction()
  activeBowlPreset = null
  labState.bowlCard = null
  labState.cropping = false
  app.reset?.()
  const scene = app.scene
  if (scene) {
    const stage = stageCenter()
    scene.origin.x = stage.x
    scene.origin.y = stage.y
    scene.scale = 1
  }
  app.simulator?.updateSimulation()
  document.dispatchEvent(new Event('sceneChanged'))
  setTool('')
  showToast('已新建空白实验')
}

export function resetView() {
  const scene = app.scene
  if (!scene) return
  const stage = stageCenter()
  scene.scale = 1 / scene.lengthScale
  scene.origin.x = stage.x
  scene.origin.y = stage.y
  app.simulator?.updateSimulation()
  document.dispatchEvent(new Event('sceneChanged'))
  app.editor?.onActionComplete()
}

export function zoomBy(factor) {
  const scene = app.scene
  if (!scene) return
  const current = scene.scale * scene.lengthScale
  const next = Math.max(0.25, Math.min(5, current * factor))
  const targetScale = next / scene.lengthScale
  const stage = stageCenter()
  // Editor.setScaleWithCenter expects the pivot in scene coordinates
  // (screen position divided by the current scale).
  app.editor?.setScaleWithCenter(targetScale, stage.x / scene.scale, stage.y / scene.scale)
  app.simulator?.updateSimulation()
  document.dispatchEvent(new Event('sceneChanged'))
  app.editor?.onActionComplete()
}

export function selectMoveTool() {
  setTool('')
}
