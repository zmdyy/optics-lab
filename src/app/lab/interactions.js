/*
 * Interactive helpers for classroom experiment presets.
 *
 *  - lens presets: dragging the "物体" arrow moves the emitting point of the
 *    linked rays and recomputes the image arrow with the thin-lens formula.
 *    An optional second point S₂ sits on the object arrow (fixed fraction from
 *    base to tip) and moves with the object; it emits three special rays in
 *    cyan whose image marker follows with the same formula.
 *  - mirror presets: dragging the "物体" arrow moves the emitting point S,
 *    the rays and the mirror-symmetric image (and its backward extensions).
 *  - bowl-coin preset: raising / lowering the water surface updates the water
 *    glass polygon and the refracted ray between the coin and the eye.
 */
import { app } from '../services/app.js'
import Mouse from '../../core/Mouse.js'
import {
  BOWL_COIN,
  BOWL_EYE,
  bowlWaterPath,
  solveBowlRay
} from './bowlModel.js'

let activeLens = null
let activeMirror = null
let activeBowl = null
let activePreset = null
let dragHookInstalled = false

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y })
const mul = (a, s) => ({ x: a.x * s, y: a.y * s })
const dot = (a, b) => a.x * b.x + a.y * b.y
const len = (a) => Math.hypot(a.x, a.y)
const norm = (a) => {
  const l = len(a)
  return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 }
}

function ensureDragHook() {
  const editor = app.editor
  if (!editor) return
  if (!dragHookInstalled) {
    dragHookInstalled = true
    editor.onObjDrag = (obj, index, dragContext) => handleLabObjectDrag(obj, index, dragContext)
  }
  if (!editor.__labDragSelectionPriority) {
    // The rays of an interactive experiment start exactly at the tip of the
    // draggable object arrow. Without a tie-breaker, clicking that point
    // would grab a ray endpoint instead of the object arrow, so give the
    // draggable object arrow priority while an interaction is active.
    editor.__labDragSelectionPriority = true
    const baseSelectionSearch = editor.selectionSearch.bind(editor)
    editor.selectionSearch = function (mousePos_nogrid, ...args) {
      // A scene reload (undo/redo, refresh scene) recreates the objects, so
      // rebind before checking whether the pointer is over the draggable arrow.
      ensureFreshBindings()
      const binding = activeLens || activeMirror
      if (binding && binding.object && !this.isInCropMode && !this.addingObjType && this.scene?.objs) {
        const { object } = binding
        const index = this.scene.objs.indexOf(object)
        if (index >= 0) {
          const mouse = new Mouse(mousePos_nogrid, this.scene, this.lastDeviceIsTouch)
          const ctx = object.checkMouseOver(mouse)
          if (ctx) {
            const rest = baseSelectionSearch(mousePos_nogrid, ...args)
              .filter((r) => r.targetObjIndex !== index)
            return [{ dragContext: ctx, targetObjIndex: index }, ...rest]
          }
        }
      }
      return baseSelectionSearch(mousePos_nogrid, ...args)
    }
  }
}

export function clearInteraction() {
  activeLens = null
  activeMirror = null
  activeBowl = null
  activePreset = null
}

// Undo/redo, "refresh scene" or any other editor.loadJSON() call recreates all
// scene objects, so the object references held by the interaction state become
// stale. Detect that and rebind the active preset to the new objects so the
// linked rays/image keep following the dragged object.
function ensureFreshBindings() {
  const scene = app.scene
  if (!scene || !Array.isArray(scene.objs)) return
  let stale = false
  if (activeMirror) {
    stale = !scene.objs.includes(activeMirror.object) || !scene.objs.includes(activeMirror.image)
  } else if (activeLens) {
    stale = !scene.objs.includes(activeLens.object) || !scene.objs.includes(activeLens.lens)
  } else if (activeBowl) {
    stale = !scene.objs.includes(activeBowl.ray) || !scene.objs.includes(activeBowl.water)
  }
  if (!stale) return
  const preset = activePreset
  if (!preset) return
  clearInteraction()
  setupInteraction(preset, scene)
}

function findByName(scene, name) {
  if (!scene || !scene.objs || !name) return null
  return scene.objs.find((o) => o && o.name === name) || null
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

/* ------------------------------------------------------------------ */
/* Lens imaging interaction                                            */
/* ------------------------------------------------------------------ */

function lensFrame(lens) {
  const C = {
    x: (lens.p1.x + lens.p2.x) / 2,
    y: (lens.p1.y + lens.p2.y) / 2
  }
  const L = norm(sub(lens.p2, lens.p1)) // along the lens plane
  const A = { x: -L.y, y: L.x } // perpendicular to the lens
  return { C, L, A }
}

function objectSideSign(object, frame) {
  const { C, A } = frame
  const mid = {
    x: (object.p1.x + object.p2.x) / 2,
    y: (object.p1.y + object.p2.y) / 2
  }
  return dot(sub(mid, C), A) >= 0 ? 1 : -1
}

function imagePointOf(P, frame, e, f) {
  const { C, L } = frame
  const u = Math.max(1e-3, dot(sub(P, C), e))
  const h = dot(sub(P, C), L)
  const inv = 1 / f - 1 / u
  if (Math.abs(inv) < 1e-9) return null
  const v = 1 / inv
  const m = -v / u
  return add(C, add(mul(e, -v), mul(L, h * m)))
}

// Standard object names used by the optional second point on the object arrow
// (S₂ sits on the object arrow, moves with the object, and emits three special rays).
const SECOND_POINT_NAMES = {
  parallel: 'S2平行光线',
  center: 'S2过光心',
  focal: 'S2过焦点',
  dot: '第二发光点的像',
  label: '像2标签',
  srcLabel: 'S2标签'
}

function setupLensSecond(state) {
  const scene = app.scene
  const rays = {
    parallel: findByName(scene, SECOND_POINT_NAMES.parallel),
    center: findByName(scene, SECOND_POINT_NAMES.center),
    focal: findByName(scene, SECOND_POINT_NAMES.focal)
  }
  const anyRay = rays.parallel || rays.center || rays.focal
  if (!anyRay || !state.object) return null
  const dotObj = findByName(scene, SECOND_POINT_NAMES.dot)
  const labelObj = findByName(scene, SECOND_POINT_NAMES.label)
  const srcLabel = findByName(scene, SECOND_POINT_NAMES.srcLabel)
  // Where S₂ sits on the object arrow: 0 = base p1, 1 = tip p2.
  const { object } = state
  const seg = sub(object.p2, object.p1)
  const segLen2 = dot(seg, seg) || 1
  const t = clamp(dot(sub(anyRay.p1, object.p1), seg) / segLen2, 0.1, 0.9)
  return {
    rays,
    dot: dotObj,
    label: labelObj,
    srcLabel,
    t,
    labelOff: dotObj && labelObj ? sub(labelObj, dotObj) : null,
    srcOff: srcLabel ? sub(srcLabel, anyRay.p1) : null
  }
}

function updateLensSecond(state) {
  const { lens, object, second } = state
  if (!second || !lens || !object || !lens.p1 || !lens.p2) return false
  const f = lens.focalLength
  if (!(f > 0)) return false
  const frame = lensFrame(lens)
  const { C, L, A } = frame
  const e = mul(A, objectSideSign(object, frame))

  // S₂ is a point on the object arrow (fixed fraction t from base to tip), so
  // it moves and resizes together with the object.
  const S = add(object.p1, mul(sub(object.p2, object.p1), second.t))
  const uS = Math.max(1e-3, dot(sub(S, C), e))
  const hS = dot(sub(S, C), L)
  const { parallel, center, focal } = second.rays
  const onLens = (h) => add(C, mul(L, h))
  if (parallel) {
    // Special ray 1: parallel to the principal axis, hits the lens at the same height
    parallel.p1 = { x: S.x, y: S.y }
    parallel.p2 = onLens(hS)
  }
  if (center) {
    // Special ray 2: passes through the optical centre
    center.p1 = { x: S.x, y: S.y }
    center.p2 = { x: C.x, y: C.y }
  }
  if (focal) {
    // Special ray 3: through the focal point (for u < f its backward extension
    // passes through F). The direction is given by where line S₂F crosses the lens plane.
    focal.p1 = { x: S.x, y: S.y }
    const denom = f - uS
    const hF = Math.abs(denom) < 0.5 ? hS : (hS * f) / denom
    focal.p2 = onLens(hF)
  }
  if (second.srcLabel && second.srcOff) {
    second.srcLabel.x = S.x + second.srcOff.x
    second.srcLabel.y = S.y + second.srcOff.y
  }
  const img = imagePointOf(S, frame, e, f)
  if (img && second.dot) {
    second.dot.x = img.x
    second.dot.y = img.y
    if (second.label && second.labelOff) {
      second.label.x = img.x + second.labelOff.x
      second.label.y = img.y + second.labelOff.y
    }
  }
  return true
}

function updateLensFromObject(scene, state) {
  const { lens, object, image, rays, cfg } = state
  if (!lens || !object || !image || !lens.p1 || !lens.p2) return false
  const f = lens.focalLength
  if (!(f > 0)) return false
  const frame = lensFrame(lens)
  const { C, L, A } = frame
  const e = mul(A, objectSideSign(object, frame))

  const uMin = (cfg.uMinFactor ?? 0.4) * f
  const uMax = (cfg.uMaxFactor ?? 4.2) * f
  const hMin = cfg.hMin ?? -150
  const hMax = cfg.hMax ?? 150

  // The tip (p2) defines the object distance, so dragging the tip along the
  // axis slides the whole object with the pointer and keeps the base on axis.
  const u2 = dot(sub(object.p2, C), e)
  const uBase = clamp(u2, uMin, uMax)
  const h1 = clamp(dot(sub(object.p1, C), L), hMin, hMax)
  const h2 = clamp(dot(sub(object.p2, C), L), hMin, hMax)

  // Keep the object arrow perpendicular to the optical axis (vertical), so
  // dragging the tip along the axis slides the whole object while dragging
  // it vertically changes its height.
  object.p1 = add(C, add(mul(e, uBase), mul(L, h1)))
  object.p2 = add(C, add(mul(e, uBase), mul(L, h2)))

  const img1 = imagePointOf(object.p1, frame, e, f)
  const img2 = imagePointOf(object.p2, frame, e, f)
  if (img1 && img2) {
    image.p1 = img1
    image.p2 = img2
  }

  const S = object.p2
  const hTip = h2

  const rayParallel = rays.parallel
  if (rayParallel) {
    rayParallel.p1 = { x: S.x, y: S.y }
    rayParallel.p2 = add(C, mul(L, hTip))
  }
  const rayCenter = rays.center
  if (rayCenter) {
    rayCenter.p1 = { x: S.x, y: S.y }
    rayCenter.p2 = { x: C.x, y: C.y }
  }
  const rayFocal = rays.focal
  if (rayFocal) {
    rayFocal.p1 = { x: S.x, y: S.y }
    rayFocal.p2 = add(C, mul(e, f))
  }
  // The second point S₂ sits on the object arrow, so keep it (and its special
  // rays / image) in sync whenever the object is dragged.
  if (state.second) updateLensSecond(state)
  return true
}

function setupLensInteraction(preset, scene) {
  const cfg = preset.interaction
  const lenses = scene.objs.filter((o) => o && o.constructor.type === 'IdealLens')
  const lens = lenses[0] || null
  const object = findByName(scene, cfg.object || '物体')
  const image = findByName(scene, cfg.image || '像')
  if (!lens || !object || !image) return null
  const rays = {}
  const rayNames = cfg.rays || {}
  for (const role of ['parallel', 'center', 'focal']) {
    rays[role] = findByName(scene, rayNames[role])
  }
  activeLens = { lens, object, image, rays, cfg, second: null }
  ensureDragHook()
  updateLensFromObject(scene, activeLens)
  activeLens.second = setupLensSecond(activeLens)
  if (activeLens.second) updateLensSecond(activeLens)
  return { kind: 'lens', hint: preset.hint || '' }
}

/* ------------------------------------------------------------------ */
/* Plane mirror interaction                                            */
/* ------------------------------------------------------------------ */

function reflectAcrossMirror(P, base, n) {
  const d = dot(sub(P, base), n)
  return { x: P.x - 2 * d * n.x, y: P.y - 2 * d * n.y }
}

const MIRROR_LABEL_ANCHOR = {
  'object-base': (st) => st.object.p1,
  'object-tip': (st) => st.object.p2,
  'image-base': (st) => st.image.p1,
  'image-tip': (st) => st.image.p2
}

function setupMirrorInteraction(preset, scene) {
  const cfg = preset.interaction
  const mirror = scene.objs.find((o) => o && o.constructor.type === 'Mirror')
  const object = findByName(scene, cfg.object || '物体')
  const image = findByName(scene, cfg.image || '像')
  if (!mirror || !object || !image) return null
  const rays = (cfg.rays || []).map((n) => findByName(scene, n)).filter(Boolean)
  const extensions = (cfg.extensions || []).map((n) => findByName(scene, n)).filter(Boolean)
  // Mirror line normal, oriented toward the object side
  const dir = norm(sub(mirror.p2, mirror.p1))
  let n = { x: -dir.y, y: dir.x }
  if (dot(sub(object.p2, mirror.p1), n) < 0) n = mul(n, -1)
  const state = {
    preset,
    mirror,
    object,
    image,
    rays,
    extensions,
    labels: [],
    base: { x: mirror.p1.x, y: mirror.p1.y },
    n,
    lastP1: null,
    lastP2: null,
    // Dashed backward extensions reach a bit beyond the virtual image.
    extRatio: 1.533
  }
  state.labels = (cfg.labels || [])
    .map((l) => {
      const obj = findByName(scene, l.name)
      const anchorKey = l.anchor || 'object-base'
      const anchorObj = MIRROR_LABEL_ANCHOR[anchorKey]
      if (!obj || !anchorObj) return null
      const a = anchorObj(state)
      return { obj, anchorKey, off: { x: obj.x - a.x, y: obj.y - a.y } }
    })
    .filter(Boolean)
  activeMirror = state
  ensureDragHook()
  updateMirrorFromObject(state)
  return { kind: 'mirror', hint: preset.hint || '' }
}

function updateMirrorFromObject(state, dragContext) {
  const { object, image, rays, extensions, labels, base, n } = state
  if (!object || !image) return false
  // Dragging either endpoint of the object arrow translates the whole arrow,
  // so the candle/arrow keeps its upright shape while following the pointer.
  // The base editor resets the non-dragged endpoint to its drag-start position
  // on every move, so we always translate from dragContext.originalObj.
  const minDistance = 14
  const orig = dragContext && dragContext.originalObj
  if (orig && orig.p1 && orig.p2 && dragContext.part !== undefined) {
    const part = dragContext.part
    let delta = null
    if (part === 2) delta = sub(object.p2, orig.p2)
    else if (part === 1) delta = sub(object.p1, orig.p1)
    else if (part === 0) delta = sub(object.p1, orig.p1)
    if (delta) {
      const candidates = [add(orig.p1, delta), add(orig.p2, delta)]
      let need = 0
      for (const P of candidates) {
        const d = dot(sub(P, base), n)
        if (d < minDistance) need = Math.max(need, minDistance - d)
      }
      const fixed = add(delta, mul(n, need))
      object.p1 = add(orig.p1, fixed)
      object.p2 = add(orig.p2, fixed)
    }
  }
  // Keep the object slightly in front of the mirror surface
  for (const key of ['p1', 'p2']) {
    const P = object[key]
    const d = dot(sub(P, base), n)
    if (d < minDistance) {
      object[key] = add(P, mul(n, minDistance - d))
    }
  }
  image.p1 = reflectAcrossMirror(object.p1, base, n)
  image.p2 = reflectAcrossMirror(object.p2, base, n)
  const S = object.p2
  const SImage = image.p2
  for (const ray of rays) {
    ray.p1 = { x: S.x, y: S.y }
  }
  if (extensions.length) {
    extensions.forEach((ext, i) => {
      const hit = rays[i] ? rays[i].p2 : null
      if (!hit) return
      ext.p1 = { x: hit.x, y: hit.y }
      ext.p2 = add(hit, mul(sub(SImage, hit), state.extRatio))
    })
  }
  for (const l of labels) {
    const a = MIRROR_LABEL_ANCHOR[l.anchorKey](state)
    l.obj.x = a.x + l.off.x
    l.obj.y = a.y + l.off.y
  }
  return true
}

/* ------------------------------------------------------------------ */
/* Bowl-coin water control                                             */
/* ------------------------------------------------------------------ */

function setupBowlInteraction(scene) {
  const water = findByName(scene, '水')
  const ray = findByName(scene, '硬币光线')
  const waterLabel = findByName(scene, '水标签')
  if (!water || !ray) return null
  activeBowl = { water, ray, waterLabel }
  return activeBowl
}

export function setBowlRatio(scene, ratio) {
  if (!scene) return null
  if (activeBowl) ensureFreshBindings()
  if (!activeBowl) setupBowlInteraction(scene)
  if (!activeBowl) return null
  const r = clamp(Number(ratio) || 0, 0, 1)
  const sol = solveBowlRay(r)
  const { water, ray, waterLabel } = activeBowl

  water.path = bowlWaterPath(sol.yw)
  ray.p1 = { x: BOWL_COIN.x, y: BOWL_COIN.y }
  if (sol.P) {
    // The ray always starts from the coin to the refraction point on the
    // water surface. When the water is too low it is stopped by the bowl
    // wall (Blocker objects along the bowl wall), so students can still see
    // where the light goes and why the coin is hidden.
    ray.p2 = { x: sol.P.x, y: sol.P.y }
  } else {
    // Dry bowl (or invalid level): light travels straight toward the eye and
    // is blocked by the bowl wall.
    ray.p2 = { x: BOWL_EYE.x, y: BOWL_EYE.y }
  }
  ray.brightness = 1
  if (waterLabel && waterLabel.constructor.type === 'TextLabel') {
    waterLabel.text = r <= 0.02 ? '空碗（没有水）' : '水（n = 1.33）'
  }
  return {
    ratio: r,
    visible: !!sol.visible,
    blocked: sol.blocked || null,
    waterY: sol.yw
  }
}

/* ------------------------------------------------------------------ */
/* Entry points                                                        */
/* ------------------------------------------------------------------ */

export function handleLabObjectDrag(obj, index, dragContext) {
  if (!obj) return false
  ensureFreshBindings()
  if (activeLens) {
    if (obj === activeLens.object) {
      return updateLensFromObject(app.scene, activeLens)
    }
  }
  if (activeMirror && obj === activeMirror.object) {
    return updateMirrorFromObject(activeMirror, dragContext)
  }
  return false
}

export function setupInteraction(preset, scene) {
  clearInteraction()
  if (!preset || !preset.interaction || !scene) return null
  activePreset = preset
  const type = preset.interaction.type
  if (type === 'lens') {
    return setupLensInteraction(preset, scene)
  }
  if (type === 'mirror') {
    return setupMirrorInteraction(preset, scene)
  }
  if (type === 'bowl') {
    const state = setupBowlInteraction(scene)
    if (!state) return null
    const ratio = preset.interaction.ratio ?? 0.8
    const result = setBowlRatio(scene, ratio)
    return {
      kind: 'bowl',
      ratio,
      visible: !!result?.visible,
      blocked: result?.blocked || null,
      hint: preset.hint || ''
    }
  }
  return null
}
