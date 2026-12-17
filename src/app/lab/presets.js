/*
 * Classroom experiment presets for the optical lab.
 * Coordinates are in scene units and centred on the optical axis (0, 0);
 * applyPreset() in store.js fits them into the current canvas viewport.
 */

import {
  BOWL_COIN,
  BOWL_DEFAULT_RATIO,
  BOWL_EYE,
  bowlWaterPath,
  solveBowlRay
} from './bowlModel.js'

const P = (x, y) => ({ x, y })
const rgba = (r, g, b, a = 1) => ({ r: r / 255, g: g / 255, b: b / 255, a })
const lineStyle = (color, width = 2, dash = null) => ({
  color,
  width,
  ...(dash ? { dash } : {})
})
const label = (x, y, text, opts = {}) => ({
  type: 'TextLabel',
  ...(opts.name ? { name: opts.name } : {}),
  x,
  y,
  text,
  fontSize: opts.fontSize ?? 18,
  ...(opts.alignment ? { alignment: opts.alignment } : {}),
  ...(opts.font ? { font: opts.font } : {}),
  ...(opts.fontStyle ? { fontStyle: opts.fontStyle } : {}),
  ...(opts.color ? { fillStyle: { color: opts.color } } : {})
})
const ray = (x1, y1, x2, y2, opts = {}) => ({
  type: 'SingleRay',
  ...(opts.name ? { name: opts.name } : {}),
  p1: P(x1, y1),
  p2: P(x2, y2),
  ...(opts.wavelength ? { wavelength: opts.wavelength } : {}),
  ...(opts.brightness != null ? { brightness: opts.brightness } : {})
})
const V = (x, y) => ({ x, y, arc: false })
const beam = (x, yTop, yBottom, opts = {}) => ({
  type: 'Beam',
  ...(opts.name ? { name: opts.name } : {}),
  p1: P(x, yTop),
  p2: P(x, yBottom),
  ...(opts.wavelength ? { wavelength: opts.wavelength } : {}),
  ...(opts.brightness != null ? { brightness: opts.brightness } : {})
})
const arrow = (x1, y1, x2, y2, opts = {}) => ({
  type: 'LineArrow',
  ...(opts.name ? { name: opts.name } : {}),
  p1: P(x1, y1),
  p2: P(x2, y2),
  ...(opts.arrow ? { arrow: true } : {}),
  ...(opts.backArrow ? { backArrow: true } : {}),
  ...(opts.color || opts.style ? { lineStyle: opts.style || lineStyle(opts.color, opts.width ?? 2, opts.dash ?? null) } : {})
})
const drawing = (strokes, opts = {}) => ({
  type: 'Drawing',
  strokes,
  ...(opts.style || opts.color ? { lineStyle: opts.style || lineStyle(opts.color, opts.width ?? 2, opts.dash ?? null) } : {})
})
const textColor = rgba(214, 228, 242, 1)
const whiteColor = rgba(255, 255, 255, 1)
// 物体与像统一线宽，保证像只是物体的等大（或按成像规律缩放）副本，形状、粗细一致
const softColor = rgba(160, 184, 206, 1)
const blueColor = rgba(110, 180, 240, 1)
const goldColor = rgba(255, 200, 90, 1)
const pinkColor = rgba(255, 130, 225, 1)
const greenColor = rgba(130, 220, 150, 1)
// 实像专用亮青蓝：与黄色光线、暖色物体/光屏明显区分（虚像仍用粉色虚线）
const imageColor = rgba(64, 224, 255, 1)
// 第二发光点（光线由 sourceColors 调色板自动分配为青色）
const cyanColor = rgba(89, 224, 255, 1)

const dot2 = (a, b) => a.x * b.x + a.y * b.y
const unit2 = (x, y) => {
  const l = Math.hypot(x, y) || 1
  return { x: x / l, y: y / l }
}

/**
 * 生成「物体上的第二点 S₂」的一套对象：
 *  - S₂ 位于物体箭头上（按 t 从底端 p1 到顶端 p2 取比例位置），随物体一起移动
 *  - 从 S₂ 发出三条特殊光线：平行于主光轴、过光心、过焦点（u < f 时其反向延长线过焦点）
 *  - 三条光线经凸透镜后会聚（或反向延长线会聚）于 S₂ 的像点，像点用 ● 标出
 * 光线颜色由 sourceColors 按发射点位置自动分配为青色，与主光路（黄色）区分开。
 * 透镜坐标系：C 为光心，e 指向物方（与主物体同侧，u > 0），L 为沿透镜平面方向。
 */
function secondPointObjs(lens, object, { t = 0.5, dotText = 'S₂′（像）', textSide = 'right' } = {}) {
  const f = lens.focalLength
  const C = { x: (lens.p1.x + lens.p2.x) / 2, y: (lens.p1.y + lens.p2.y) / 2 }
  const L = unit2(lens.p2.x - lens.p1.x, lens.p2.y - lens.p1.y)
  const A = { x: -L.y, y: L.x }
  const side = dot2({ x: object.p2.x - C.x, y: object.p2.y - C.y }, A) >= 0 ? 1 : -1
  const e = { x: A.x * side, y: A.y * side }
  // S₂ sits on the object arrow, a fraction t from the base (p1) to the tip (p2)
  const S = {
    x: object.p1.x + (object.p2.x - object.p1.x) * t,
    y: object.p1.y + (object.p2.y - object.p1.y) * t
  }
  const uS = dot2({ x: S.x - C.x, y: S.y - C.y }, e)
  const hS = dot2({ x: S.x - C.x, y: S.y - C.y }, L)
  const inv = 1 / f - 1 / uS
  const v = Math.abs(inv) > 1e-9 ? 1 / inv : 1e6
  const m = -v / uS
  const I = { x: C.x - e.x * v + L.x * hS * m, y: C.y - e.y * v + L.y * hS * m }
  const onLens = (h) => ({ x: C.x + L.x * h, y: C.y + L.y * h })
  // 过焦点光线与透镜平面的交点：入射方向由 S₂ 指向该点
  const denom = f - uS
  const hF = Math.abs(denom) < 0.5 ? hS : (hS * f) / denom
  const Ppar = onLens(hS)
  const Pcen = { x: C.x, y: C.y }
  const Pfoc = onLens(hF)
  const textLabel = textSide === 'left'
    ? label(I.x - 12, I.y + 8, dotText, { fontSize: 15, alignment: 'right', color: cyanColor, name: '像2标签' })
    : label(I.x + 12, I.y + 8, dotText, { fontSize: 15, color: cyanColor, name: '像2标签' })
  const vertical = Math.abs(object.p2.y - object.p1.y) >= Math.abs(object.p2.x - object.p1.x)
  const sLabel = vertical
    ? label(S.x - 16, S.y + 18, 'S₂', { fontSize: 17, alignment: 'center', color: cyanColor, name: 'S2标签' })
    : label(S.x + 16, S.y + 20, 'S₂', { fontSize: 17, alignment: 'center', color: cyanColor, name: 'S2标签' })
  return [
    ray(S.x, S.y, Ppar.x, Ppar.y, { name: 'S2平行光线' }),
    ray(S.x, S.y, Pcen.x, Pcen.y, { name: 'S2过光心' }),
    ray(S.x, S.y, Pfoc.x, Pfoc.y, { name: 'S2过焦点' }),
    sLabel,
    label(I.x, I.y + 6, '●', { fontSize: 17, alignment: 'center', color: cyanColor, name: '第二发光点的像' }),
    textLabel
  ]
}

/** Geometry optical presets (reflection, refraction, dispersion). */
const GEOMETRY_PRESETS = [
  {
    id: 'reflection',
    title: '光的反射定律',
    description: '平面镜、入射光线、反射光线与法线',
    scene: {
      version: 5,
      mode: 'rays',
      showRayArrows: true,
      objs: [
        { type: 'Mirror', p1: P(-300, 130), p2: P(300, 130) },
        ray(-230, -160, 0, 130),
        ray(-230, -60, 80, 130),
        label(-452, -282, '光的反射定律', { fontSize: 22 }),
        label(-372, -196, '入射光线'),
        label(196, -206, '反射光线'),
        label(14, -150, '法线'),
        label(212, 168, '平面镜')
      ]
    }
  },
  {
    id: 'plane-mirror',
    title: '平面镜成像',
    description: '等大、等距的虚像，物像关于镜面对称',
    hint: '直接拖动「物体」箭头（上下左右），光源、反射光线和虚像会一起跟着移动',
    interaction: {
      type: 'mirror',
      object: '物体',
      image: '像',
      rays: ['光线1', '光线2'],
      labels: [
        { name: '物标签', anchor: 'object-base' },
        { name: '像标签', anchor: 'image-base' },
        { name: '像虚标签', anchor: 'image-base' }
      ]
    },
    scene: {
      version: 5,
      mode: 'extended',
      showRayArrows: true,
      objs: [
        { type: 'Mirror', p1: P(100, -170), p2: P(100, 170) },
        arrow(-180, 70, -180, -80, { arrow: true, color: whiteColor, width: 3, name: '物体' }),
        ray(-180, -80, 100, -20, { name: '光线1' }),
        ray(-180, -80, 100, 50, { name: '光线2' }),
        // 虚像用虚线箭头表示（与实像、物体区分）
        arrow(380, 70, 380, -80, { arrow: true, color: pinkColor, dash: [9, 7], width: 3, name: '像' }),
        label(-452, -282, '平面镜成像', { fontSize: 22 }),
        label(-180, 108, '物', { name: '物标签' }),
        label(380, 108, '像', { color: pinkColor, name: '像标签' }),
        label(284, 108, '（虚像）', { fontSize: 14, color: pinkColor, name: '像虚标签' }),
        label(100, -196, '平面镜')
      ]
    }
  },
  {
    id: 'refraction',
    title: '光的折射',
    description: '光从空气斜射入水中，折射角小于入射角',
    scene: {
      version: 5,
      mode: 'rays',
      showRayArrows: true,
      objs: [
        { type: 'PlaneGlass', p1: P(-330, 80), p2: P(330, 80), refIndex: 1.33, cauchyB: 0, partialReflect: false },
        // 法线：过入射点 (0, 80) 的虚线，并在入射点处加直角（垂直）符号
        arrow(0, -190, 0, 245, { color: rgba(100, 215, 235, 0.95), width: 1.8, dash: [9, 7] }),
        drawing([[17, 80, 17, 63, 0, 63]], { color: rgba(100, 215, 235, 0.95), width: 1.6 }),
        ray(-235, -155, 0, 80, { name: '入射光线' }),
        label(-452, -282, '光的折射', { fontSize: 22 }),
        label(-330, -150, '空气'),
        label(-330, 140, '水（n = 1.33）'),
        label(14, -178, '法线'),
        label(-420, -108, '入射光线'),
        label(52, 158, '折射光线')
      ]
    }
  },
  {
    id: 'prism-dispersion',
    title: '三棱镜色散',
    description: '白光通过三棱镜分解为红、橙、黄、绿、蓝、靛、紫七色光',
    scene: {
      version: 5,
      mode: 'rays',
      simulateColors: true,
      objs: (() => {
        // A horizontal white beam is built from co-located spectral samples
        // spanning 420-620 nm (violet, indigo, blue, green, yellow, orange,
        // red). The extra pure-red and pure-blue samples balance the RGB
        // channels so the overlapping rays sum to white before entering the
        // prism. The equilateral prism is rotated by 10 degrees so the beam
        // enters at a favourable angle: every wavelength leaves through the
        // right face without total internal reflection and the violet end is
        // deflected about 11 degrees more than the red end, giving a clearly
        // separated rainbow fan (red on top, violet at the bottom).
        const wavelengths = Array.from({ length: 12 }, (_, i) => Math.round(420 + i * 200 / 11))
        const samples = [
          ...wavelengths.map((wavelength) => ({ wavelength, brightness: 1.0 })),
          { wavelength: 620, brightness: 0.95 },
          { wavelength: 620, brightness: 0.95 },
          { wavelength: 460, brightness: 0.55 }
        ]
        // Dense parallel rows (2 units apart, spanning 40 units vertically)
        // make the incident white beam a continuous band with no visible
        // gaps between rows; every row is itself a balanced white composite,
        // so the band looks white before the prism and splits into a broad,
        // continuous rainbow fan after it.
        const rows = []
        for (let y = -20; y <= 20.001; y += 2) rows.push(y)
        const whiteRays = []
        for (const y of rows) {
          for (const { wavelength, brightness } of samples) {
            whiteRays.push({
              type: 'SingleRay',
              p1: P(-350, y),
              p2: P(650, y),
              wavelength,
              brightness
            })
          }
        }
        return [
          {
            type: 'Glass',
            // Equilateral triangle rotated 10 degrees clockwise about the origin.
            path: [V(26, -148), V(-167, 82), V(129, 134)],
            refIndex: 1.52,
            cauchyB: 0.02,
            // 关闭部分反射，避免 300+ 条光线在棱镜内产生多余的多次反射分支
            partialReflect: false
          },
          ...whiteRays,
          label(-452, -282, '光的色散', { fontSize: 22 }),
          label(-452, -40, '白光（复色光）', { fontSize: 16 }),
          label(118, -150, '三棱镜'),
          label(-452, 252, '七色光按偏折程度由小到大排列：红、橙、黄、绿、蓝、靛、紫', { fontSize: 15, color: softColor })
        ]
      })()
    }
  }
]

/** Lens application presets (convex / concave lens imaging rules). */
const LENS_INTERACTION_HINT = '可拖动「物体」箭头（上下左右）；物体上的青色点 S₂ 会跟着物体一起移动，它的三条特殊光线和像也实时跟着变化'
const LENS_PRESETS = [
  {
    id: 'convex-camera',
    title: '凸透镜成像（u > 2f）',
    description: '倒立、缩小的实像——照相机原理',
    hint: LENS_INTERACTION_HINT,
    interaction: {
      type: 'lens',
      object: '物体',
      image: '像',
      rays: { parallel: '平行光线', center: '过光心', focal: '过焦点' },
      uMinFactor: 0.4,
      uMaxFactor: 4.2,
      hMin: -150,
      hMax: 150
    },
    scene: (() => {
      const lens = { type: 'IdealLens', name: '凸透镜', p1: P(0, -130), p2: P(0, 130), focalLength: 100, showF: true, show2F: true }
      return {
        version: 5,
        mode: 'rays',
        showRayArrows: true,
        objs: [
          lens,
          arrow(-300, 0, -300, -80, { arrow: true, color: whiteColor, width: 3, name: '物体' }),
          ray(-300, -80, 0, -80, { name: '平行光线' }),
          ray(-300, -80, 0, 0, { name: '过光心' }),
          ray(-300, -80, -100, 0, { name: '过焦点' }),
          // 倒立、缩小的实像：u = 300, f = 100 -> v = 150, 像高 40
          arrow(150, 0, 150, 40, { arrow: true, color: imageColor, width: 3, name: '像' }),
          ...secondPointObjs(lens, { p1: P(-300, 0), p2: P(-300, -80) }),
          label(-452, -282, '凸透镜成像（u > 2f）：照相机', { fontSize: 22 }),
          label(-300, 34, '物', { alignment: 'center' }),
          label(176, 68, '像', { alignment: 'center', color: imageColor })
        ]
      }
    })()
  },
  {
    id: 'convex-projector',
    title: '凸透镜成像（f < u < 2f）',
    description: '倒立、放大的实像——投影仪原理',
    hint: LENS_INTERACTION_HINT,
    interaction: {
      type: 'lens',
      object: '物体',
      image: '像',
      rays: { parallel: '平行光线', center: '过光心', focal: '过焦点' },
      uMinFactor: 0.4,
      uMaxFactor: 4.2,
      hMin: -150,
      hMax: 150
    },
    scene: (() => {
      const lens = { type: 'IdealLens', name: '凸透镜', p1: P(0, -190), p2: P(0, 190), focalLength: 100, showF: true, show2F: true }
      return {
        version: 5,
        mode: 'rays',
        showRayArrows: true,
        objs: [
          lens,
          arrow(-150, 0, -150, -80, { arrow: true, color: whiteColor, width: 3, name: '物体' }),
          ray(-150, -80, 0, -80, { name: '平行光线' }),
          ray(-150, -80, 0, 0, { name: '过光心' }),
          ray(-150, -80, -100, 0, { name: '过焦点' }),
          // 倒立、放大的实像：u = 150, f = 100 -> v = 300, 像高 160
          arrow(300, 0, 300, 160, { arrow: true, color: imageColor, width: 3, name: '像' }),
          ...secondPointObjs(lens, { p1: P(-150, 0), p2: P(-150, -80) }, { textSide: 'left' }),
          label(-452, -282, '凸透镜成像（f < u < 2f）：投影仪', { fontSize: 22 }),
          label(-150, 34, '物', { alignment: 'center' }),
          label(334, 176, '像', { alignment: 'center', color: imageColor })
        ]
      }
    })()
  },
  {
    id: 'convex-magnifier',
    title: '凸透镜成像（u < f）',
    description: '正立、放大的虚像——放大镜原理',
    hint: LENS_INTERACTION_HINT,
    interaction: {
      type: 'lens',
      object: '物体',
      image: '像',
      rays: { parallel: '平行光线', center: '过光心' },
      uMinFactor: 0.25,
      uMaxFactor: 0.9,
      hMin: -150,
      hMax: 150
    },
    scene: (() => {
      const lens = { type: 'IdealLens', name: '凸透镜', p1: P(0, -170), p2: P(0, 170), focalLength: 100, showF: true, show2F: true }
      return {
        version: 5,
        mode: 'extended',
        showRayArrows: true,
        objs: [
          lens,
          arrow(-60, 0, -60, -70, { arrow: true, color: whiteColor, width: 3, name: '物体' }),
          ray(-60, -70, 0, -70, { name: '平行光线' }),
          ray(-60, -70, 0, 0, { name: '过光心' }),
          // 正立、放大的虚像：u = 60, f = 100 -> v = -150, 像高 175；虚像用虚线
          arrow(-150, 0, -150, -175, { arrow: true, color: pinkColor, dash: [9, 7], width: 3, name: '像' }),
          ...secondPointObjs(lens, { p1: P(-60, 0), p2: P(-60, -70) }),
          label(-452, -282, '凸透镜成像（u < f）：放大镜', { fontSize: 22 }),
          label(-60, 34, '物', { alignment: 'center' }),
          label(-150, -200, '像（虚像）', { alignment: 'center', color: pinkColor })
        ]
      }
    })()
  },
  {
    id: 'concave-lens',
    title: '凹透镜对光的作用',
    description: '平行光经凹透镜后发散，反向延长线过虚焦点',
    scene: {
      version: 5,
      mode: 'extended',
      showRayArrows: true,
      objs: [
        { type: 'IdealLens', name: '凹透镜', p1: P(0, -140), p2: P(0, 140), focalLength: -100, showF: true, show2F: true },
        beam(-360, -45, 45, { name: '平行光束' }),
        label(-452, -282, '凹透镜对光的作用', { fontSize: 22 })
      ]
    }
  }
]

/* ------------------------------------------------------------------ */
/* Textbook cases (人教版八年级物理 光现象 / 透镜及其应用 插图)          */
/* ------------------------------------------------------------------ */

// --- 图4.4-1 碗中硬币重现 ---------------------------------------------
// The water surface is controlled by a slider (see interactions.js). At the
// default fill level the coin ray refracts at the water surface and reaches
// the eye; with too little water the ray is blocked by the bowl rim.
const initialBowl = solveBowlRay(BOWL_DEFAULT_RATIO)
const initialBowlP = initialBowl.P || { x: -80, y: initialBowl.yw }
const initialBowlY = initialBowl.yw
// 碗壁（内表面折线）：用 Blocker 沿碗壁吸收光线，
// 这样水位低时能看到"硬币的光在水面折射后被碗壁挡住"的完整光路，而不是整条光线消失。
const BOWL_WALL = [[-250, 50], [-242, 112], [-206, 168], [-146, 210], [-66, 234], [14, 240], [96, 234], [176, 210], [228, 168], [246, 112], [256, 50]]
const bowlWallBlockers = BOWL_WALL.slice(1).map((pt, i) => ({
  type: 'Blocker',
  p1: P(BOWL_WALL[i][0], BOWL_WALL[i][1]),
  p2: P(pt[0], pt[1])
}))
const BOWL_COIN_PRESET = {
  id: 'tb-bowl-coin',
  title: '碗中硬币重现（图4.4-1）',
  description: '光的折射：加水后硬币的光在水面折射进入眼睛',
  hint: '拖动「加水」滑块：水面逐渐升高，观察硬币的光如何折射（水位低时折射光被碗壁挡住）',
  interaction: { type: 'bowl', ratio: BOWL_DEFAULT_RATIO },
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      drawing(
        [
          [-322, 50, -250, 50],
          [256, 50, 326, 50],
          [-250, 50, -242, 112, -206, 168, -146, 210, -66, 234, 14, 240, 96, 234, 176, 210, 228, 168, 246, 112, 256, 50]
        ],
        { color: rgba(150, 190, 220, 0.95), width: 3.5 }
      ),
      ...bowlWallBlockers,
      {
        type: 'Glass',
        name: '水',
        path: bowlWaterPath(initialBowlY),
        refIndex: 1.33,
        cauchyB: 0,
        partialReflect: false
      },
      {
        type: 'SingleRay',
        name: '硬币光线',
        p1: P(BOWL_COIN.x, BOWL_COIN.y),
        p2: P(initialBowlP.x, initialBowlP.y),
        brightness: 1
      },
      // 眼睛看向硬币的直线视线（被碗沿挡住）
      arrow(BOWL_EYE.x, BOWL_EYE.y, BOWL_COIN.x, BOWL_COIN.y, { color: rgba(255, 130, 130, 0.5), width: 1.6, dash: [7, 7] }),
      label(BOWL_COIN.x, BOWL_COIN.y + 8, '●', { fontSize: 24, alignment: 'center', color: goldColor }),
      label(BOWL_COIN.x + 26, BOWL_COIN.y + 12, '硬币', { fontSize: 15, color: goldColor }),
      label(-420, 8, '👁 眼睛', { fontSize: 23 }),
      label(322, 24, '空气', { fontSize: 16, color: softColor }),
      label(268, 168, '水（n = 1.33）', { fontSize: 16, color: blueColor, name: '水标签' }),
      label(-466, -264, '碗中硬币重现（图4.4-1）', { fontSize: 20 }),
      label(-462, 276, '空碗时视线被碗沿挡住；拖动滑块加水，水面升高后，硬币的光在水面折射进入眼睛，又能看见硬币了。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.4-4 池水变“浅” ----------------------------------------------
// Object O (-40, 170) in water; two rays leave O at larger incidence angles
// 22° and 28°, hit the surface at (28.68, 0) and (50.39, 0) and refract into
// the air at 29.9° and 38.6°. Their backward extensions (dashed) converge at
// the shallower virtual image O' (-26.81, 96.58).
const SHALLOW_WATER = {
  id: 'tb-shallow-water',
  title: '池水变“浅”（图4.4-4）',
  description: '水中物体射出的光在水面折射，看到的是变浅的虚像',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      { type: 'PlaneGlass', p1: P(-470, 0), p2: P(470, 0), refIndex: 1.33, cauchyB: 0, partialReflect: false },
      drawing([[-390, -24, -390, 236, 400, 236]], { color: rgba(96, 170, 230, 0.9), width: 3 }),
      ray(-40, 170, 28.68, 0, { name: '光线1' }),
      ray(-40, 170, 50.39, 0, { name: '光线2' }),
      // 两条折射光线的反向延长线（虚线）相交于像点 O′
      arrow(28.68, 0, -26.81, 96.58, { color: rgba(255, 140, 235, 0.85), width: 1.8, dash: [8, 6] }),
      arrow(50.39, 0, -26.81, 96.58, { color: rgba(255, 140, 235, 0.85), width: 1.8, dash: [8, 6] }),
      label(-40, 180, '●', { fontSize: 22, alignment: 'center', color: goldColor }),
      label(-118, 213, '物体 O（实际位置）', { fontSize: 15, color: goldColor }),
      label(-26.81, 105, '○', { fontSize: 24, alignment: 'center', color: pinkColor }),
      label(-206, 88, 'O′（看到的像，变浅了）', { fontSize: 15, color: pinkColor }),
      label(88, -74, '👁', { fontSize: 26, alignment: 'center' }),
      label(62, -114, '眼睛', { fontSize: 15, color: softColor }),
      label(214, -44, '空气', { fontSize: 15, color: softColor }),
      label(-378, 224, '水（n = 1.33）', { fontSize: 16, color: blueColor }),
      label(-466, -264, '池水变“浅”（图4.4-4）', { fontSize: 20 }),
      label(-460, 276, '光从水中斜射入空气时发生折射，折射角大于入射角；两条折射光线的反向延长线相交于变浅的虚像 O′。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.3-12 潜望镜 --------------------------------------------------
const PERISCOPE = {
  id: 'tb-periscope',
  title: '潜望镜（图4.3-12）',
  description: '两块 45° 平面镜使光线转折两次，水平射入、水平射出',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      drawing(
        [[-205, -190, 50, -190, 50, 90, 205, 90, 205, 190, -50, 190, -50, -90, -205, -90, -205, -190]],
        { color: rgba(120, 160, 195, 0.9), width: 3 }
      ),
      drawing([[-48, -188, 48, -92]], { color: rgba(150, 205, 250, 0.95), width: 5 }),
      drawing([[-48, 92, 48, 188]], { color: rgba(150, 205, 250, 0.95), width: 5 }),
      { type: 'Mirror', p1: P(-48, -188), p2: P(48, -92), showBack: false, showNormal: false },
      { type: 'Mirror', p1: P(-48, 92), p2: P(48, 188), showBack: false, showNormal: false },
      ray(-330, -140, 0, -140),
      label(-468, -262, '潜望镜（图4.3-12）', { fontSize: 20 }),
      label(-330, -112, '水平射入', { fontSize: 15, color: softColor }),
      label(-196, -220, '平面镜（45°）', { fontSize: 15, color: blueColor }),
      label(214, 178, '水平射出', { fontSize: 15, color: softColor }),
      label(352, 108, '👁', { fontSize: 28, alignment: 'center' }),
      label(312, 206, '观察者', { fontSize: 15, color: softColor }),
      label(-462, 276, '光线经过两块互相平行、各成 45° 的平面镜反射，方向转过 180°：水平射入 → 竖直向下 → 水平射出。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.3-7 汽车前灯的反光装置 ----------------------------------------
const HEADLIGHT = {
  id: 'tb-headlight',
  title: '汽车前灯的反光装置（图4.3-7）',
  description: '焦点处发出的光经抛物面凹面镜反射后平行射出',
  hint: '金色圆圈标出了焦点 F 的位置。直接拖动灯泡（点光源）离开或靠近焦点 F，观察反射光是否还平行',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      { type: 'ParabolicMirror', p1: P(-150 + (130 * 130) / (4 * 100), -130), p2: P(-150 + (130 * 130) / (4 * 100), 130), p3: P(-150, 0) },
      // 焦点处的点光源（扇形朝向抛物面，避免向右的多余光线干扰观察）
      {
        type: 'AngleSource',
        name: '灯泡（点光源）',
        p1: P(-50, 0),
        p2: P(-150, 0),
        brightness: 0.9,
        emisAngle: 128,
        symmetric: true
      },
      // 焦点标记：金色圆圈 + 中心小圆点，明确点出焦点位置 F(-50, 0)
      label(-50, 9, '○', { fontSize: 30, alignment: 'center', color: goldColor }),
      label(-50, 4, '●', { fontSize: 10, alignment: 'center', color: goldColor }),
      label(-128, -44, 'F（焦点）', { fontSize: 15, color: goldColor }),
      label(-44, 72, '灯泡（可拖动）', { fontSize: 15, color: softColor }),
      label(-466, -262, '汽车前灯的反光装置（图4.3-7）', { fontSize: 20 }),
      label(-462, -196, '凹面镜（抛物面）', { fontSize: 16, color: blueColor }),
      label(150, -146, '平行光射出', { fontSize: 16, color: softColor }),
      label(-462, 276, '光源放在抛物面镜的焦点 F 处，发出的光经镜面反射后成为平行光射向远方。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.3-3 平面镜中的像是虚像 ----------------------------------------
// Candle tip S (-150, -40) in front of a vertical mirror at x = 0.
// The three reflected rays diverge as if they came from S' (150, -40);
// dashed backward extensions converge at S'. Dragging the candle arrow moves
// S, the rays, the backward extensions and the virtual image together.
const mirrorHits = [-130, -95, -60]
const PLANE_MIRROR_VIRTUAL = {
  id: 'tb-plane-mirror-virtual',
  title: '平面镜成虚像（图4.3-3）',
  description: '蜡烛 S 发出光经平面镜反射，反向延长线交于虚像点 S′',
  hint: '直接拖动蜡烛（物体），光源 S、反射光线和虚像 S′ 会一起跟着移动',
  interaction: {
    type: 'mirror',
    object: '物体',
    image: '像',
    rays: ['光线1', '光线2', '光线3'],
    extensions: ['反向延长线1', '反向延长线2', '反向延长线3'],
    labels: [
      { name: '物标签', anchor: 'object-base' },
      { name: 'S标签', anchor: 'object-tip' },
      { name: '像标签', anchor: 'image-base' },
      { name: 'S像标签', anchor: 'image-tip' }
    ]
  },
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      drawing([[0, -218, 0, 218]], { color: rgba(150, 205, 250, 0.95), width: 5 }),
      { type: 'Mirror', p1: P(0, -215), p2: P(0, 215), showBack: false, showNormal: false },
      ...mirrorHits.map((y, i) => ray(-150, -40, 0, y, { name: '光线' + (i + 1) })),
      ...mirrorHits.map((y, i) => arrow(0, y, 230, y - (y + 40) * (230 / 150), {
        color: rgba(255, 150, 240, 0.72),
        width: 1.6,
        dash: [7, 6],
        name: '反向延长线' + (i + 1)
      })),
      arrow(-150, 140, -150, -40, { arrow: true, color: rgba(255, 190, 120, 0.95), width: 3.5, name: '物体' }),
      // 虚像用虚线箭头表示
      arrow(150, 140, 150, -40, { arrow: true, color: rgba(255, 150, 235, 0.9), dash: [9, 7], width: 3.5, name: '像' }),
      label(150, 162, '像（虚像）', { fontSize: 15, alignment: 'center', color: pinkColor, name: '像标签' }),
      label(-150, 162, '物（蜡烛）', { fontSize: 15, alignment: 'center', color: goldColor, name: '物标签' }),
      label(-170, -52, 'S', { fontSize: 18, alignment: 'right', color: goldColor, name: 'S标签' }),
      label(170, -52, "S′", { fontSize: 18, color: pinkColor, name: 'S像标签' }),
      label(14, -188, '平面镜', { fontSize: 15, color: blueColor }),
      label(-442, -44, '👁 观察者', { fontSize: 22 }),
      label(-466, -262, '平面镜中的像是虚像（图4.3-3）', { fontSize: 20 }),
      label(-462, 276, '反射光线的反向延长线（虚线）相交于 S′，人眼逆着反射光看去，觉得光是从镜后的 S′ 发出的，所以是虚像。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.2-8 自行车尾灯（角反射器） ----------------------------------
// Two mirrors meeting at 90°: (90,0) apex, arms toward upper-left/lower-left.
// Vertical rays at y=-70 and y=-34 bounce twice and leave antiparallel.
const TAIL_LIGHT = {
  id: 'tb-tail-light',
  title: '自行车尾灯（图4.2-8 乙）',
  description: '两块互相垂直的平面镜使光线反向平行返回（角反射器）',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      drawing([[-30, -120, 90, 0, -30, 120]], { color: rgba(140, 200, 250, 0.95), width: 5 }),
      drawing([[77.3, -12.7, 64.6, 0, 77.3, 12.7]], { color: rgba(140, 200, 250, 0.95), width: 2 }),
      { type: 'Mirror', p1: P(-30, -120), p2: P(90, 0), showBack: false, showNormal: false },
      { type: 'Mirror', p1: P(-30, 120), p2: P(90, 0), showBack: false, showNormal: false },
      ray(-330, -70, 20, -70),
      ray(-330, -34, 56, -34),
      label(-466, -262, '自行车尾灯（角反射器，图4.2-8 乙）', { fontSize: 20 }),
      label(-360, -96, '入射光', { fontSize: 15, color: softColor }),
      label(-380, 112, '反射光（反向平行返回）', { fontSize: 15, color: softColor }),
      label(116, 142, '两块平面镜互成 90°', { fontSize: 15, color: blueColor }),
      label(-460, 276, '光线在两个互相垂直的镜面上各反射一次后，沿与入射光相反的方向返回，所以能照亮后方的车灯。', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图4.2-7 镜面反射与漫反射 ------------------------------------------
// Gentle, irregular micro-undulations: enough slope variation to scatter the
// reflected rays, without the sharp saw-tooth look of a very rough surface.
const roughPts = [0, -1.6, 0.8, -2.0, 1.2, -0.8, 2.2, -1.4, 0.9, -1.8, 1.1, -1.2, 1.9, -0.7, 0].map((dy, i) => ({
  x: 110 + i * 24,
  y: 40 + dy
}))
const roughSegments = roughPts.slice(1).map((pt, i) => ({
  type: 'Mirror',
  p1: P(roughPts[i].x, roughPts[i].y),
  p2: P(pt.x, pt.y),
  showBack: false,
  showNormal: false
}))
const REFLECTION_TYPES = {
  id: 'tb-reflection-types',
  title: '镜面反射与漫反射（图4.2-7）',
  description: '光滑表面使反射光平行；粗糙表面使反射光射向各个方向',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      // 甲：镜面反射
      { type: 'Mirror', p1: P(-452, 40), p2: P(-130, 40), showBack: false },
      ray(-382, -180, -255, 40, { name: '入射光线1' }),
      ray(-332, -180, -205, 40, { name: '入射光线2' }),
      ray(-282, -180, -155, 40, { name: '入射光线3' }),
      // 乙：漫反射（粗糙表面用许多取向不同的小镜面模拟）
      drawing([roughPts.map((pt) => [pt.x, pt.y]).flat()], { color: rgba(140, 200, 250, 0.95), width: 4.5 }),
      ...roughSegments,
      ray(46, -160, 161, 38),
      ray(148, -160, 263, 41),
      ray(250, -160, 365, 39),
      label(-466, -262, '镜面反射与漫反射（图4.2-7）', { fontSize: 20 }),
      label(-452, 140, '甲　镜面反射：反射光仍互相平行', { fontSize: 17, color: textColor }),
      label(96, 140, '乙　漫反射：反射光射向各个方向', { fontSize: 17, color: textColor }),
      label(-452, 172, '光滑表面（平面镜）', { fontSize: 14, color: softColor }),
      label(96, 172, '粗糙表面（凹凸不平）', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图5.1-2 凸透镜和凹透镜 --------------------------------------------
const lensShape = (cx, cy, r1, r2, d) => ({
  type: 'SphericalLens',
  defBy: 'DR1R2',
  p1: P(cx, cy - 75),
  p2: P(cx, cy + 75),
  params: { d, r1, r2 },
  refIndex: 1.5,
  cauchyB: 0.004,
  partialReflect: true
})
const LENS_TYPES = {
  id: 'tb-lens-types',
  title: '凸透镜和凹透镜（图5.1-2）',
  description: '凸透镜中间厚、边缘薄；凹透镜中间薄、边缘厚',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      lensShape(-290, -120, 170, -170, 38),
      lensShape(0, -120, 170, 1e9, 20),
      lensShape(290, -120, -300, -140, 22),
      lensShape(-290, 95, -190, 190, 8),
      lensShape(0, 95, 1e9, 190, 8),
      lensShape(290, 95, 300, 130, 12),
      label(-390, -16, '双凸透镜', { fontSize: 15, alignment: 'center', color: textColor }),
      label(0, -16, '平凸透镜', { fontSize: 15, alignment: 'center', color: textColor }),
      label(290, -16, '凸凹透镜（新月形）', { fontSize: 15, alignment: 'center', color: textColor }),
      label(-390, 198, '双凹透镜', { fontSize: 15, alignment: 'center', color: textColor }),
      label(0, 198, '平凹透镜', { fontSize: 15, alignment: 'center', color: textColor }),
      label(290, 198, '凹凸透镜（新月形）', { fontSize: 15, alignment: 'center', color: textColor }),
      label(-460, -112, '甲', { fontSize: 26, color: blueColor }),
      label(-460, -82, '凸透镜', { fontSize: 15, color: blueColor }),
      label(-460, 104, '乙', { fontSize: 26, color: blueColor }),
      label(-460, 132, '凹透镜', { fontSize: 15, color: blueColor }),
      label(-466, -264, '凸透镜和凹透镜（图5.1-2）', { fontSize: 20 }),
      label(-460, 268, '甲：中间厚、边缘薄，对光有会聚作用　　乙：中间薄、边缘厚，对光有发散作用', { fontSize: 14, color: softColor })
    ]
  }
}

// --- 图5.2-8 凸透镜成虚像（放大镜） ------------------------------------
const LENS_VIRTUAL = {
  id: 'tb-lens-virtual',
  title: '凸透镜成虚像（图5.2-8）',
  description: 'u < f：正立、放大的虚像——放大镜',
  hint: LENS_INTERACTION_HINT,
  interaction: {
    type: 'lens',
    object: '物体',
    image: '像',
    rays: { parallel: '平行光线', center: '过光心' },
    uMinFactor: 0.25,
    uMaxFactor: 0.9,
    hMin: -150,
    hMax: 150
  },
  scene: (() => {
    const lens = { type: 'IdealLens', name: '凸透镜', p1: P(0, -125), p2: P(0, 125), focalLength: 90, showF: true, show2F: true }
    return {
      version: 5,
      mode: 'extended',
      showRayArrows: true,
      objs: [
        lens,
        arrow(-60, 0, -60, -55, { arrow: true, color: rgba(255, 190, 120, 0.95), width: 3.5, name: '物体' }),
        ray(-60, -55, 0, -55, { name: '平行光线' }),
        ray(-60, -55, 0, 0, { name: '过光心' }),
        // 虚像用虚线箭头表示
        arrow(-180, 0, -180, -165, { arrow: true, color: pinkColor, dash: [9, 7], width: 3.5, name: '像' }),
        ...secondPointObjs(lens, { p1: P(-60, 0), p2: P(-60, -55) }),
        label(-60, 24, '物', { fontSize: 15, alignment: 'center', color: goldColor }),
        label(-180, -186, '虚像（正立、放大）', { fontSize: 16, alignment: 'center', color: pinkColor }),
        label(268, 156, '👁 眼睛', { fontSize: 24 }),
        label(-466, -262, '凸透镜成虚像（图5.2-8）', { fontSize: 20 }),
        label(-462, 276, '物体位于一倍焦距以内（u < f）时，折射光线的反向延长线相交，成的是正立、放大的虚像。', { fontSize: 14, color: softColor })
      ]
    }
  })()
}

// --- 图5.2-7 凸透镜成实像（光屏上） ------------------------------------
// f = 90, u = 220, v = 152.3, magnification 0.692; A' lands at (152.3, 62.3).
const LENS_REAL = {
  id: 'tb-lens-real',
  title: '凸透镜成实像（图5.2-7）',
  description: 'A 点发出的光经凸透镜后会聚于光屏上的 A′，成倒立实像',
  hint: LENS_INTERACTION_HINT,
  interaction: {
    type: 'lens',
    object: '物体',
    image: '像',
    rays: { parallel: '平行光线', center: '过光心', focal: '过焦点' },
    uMinFactor: 0.4,
    uMaxFactor: 4.2,
    hMin: -150,
    hMax: 150
  },
  scene: (() => {
    const lens = { type: 'IdealLens', name: '凸透镜', p1: P(0, -110), p2: P(0, 110), focalLength: 90, showF: true, show2F: true }
    return {
      version: 5,
      mode: 'rays',
      showRayArrows: true,
      objs: [
        lens,
        { type: 'Blocker', p1: P(152.3, -80), p2: P(152.3, 120) },
        drawing([[152.3, -80, 152.3, 120]], { color: rgba(235, 220, 175, 0.95), width: 6 }),
        arrow(-220, 0, -220, -90, { arrow: true, color: rgba(255, 190, 120, 0.95), width: 3.5, name: '物体' }),
        ray(-220, -90, 0, -90, { name: '平行光线' }),
        ray(-220, -90, 0, 0, { name: '过光心' }),
        ray(-220, -90, -90, 0, { name: '过焦点' }),
        // 实像用亮青蓝加粗，稍微移到光屏前一点，避免与米色光屏重叠而看不清
        arrow(142.3, 0, 142.3, 62.3, { arrow: true, color: imageColor, width: 3.5, name: '像' }),
        ...secondPointObjs(lens, { p1: P(-220, 0), p2: P(-220, -90) }, { dotText: 'S₂′', textSide: 'left' }),
        label(-220, -106, 'A', { fontSize: 18, alignment: 'center', color: goldColor }),
        label(-250, 24, '物', { fontSize: 15, alignment: 'center', color: goldColor }),
        label(152.3, 84, 'A′', { fontSize: 18, alignment: 'center', color: imageColor }),
        label(186, -52, '光屏', { fontSize: 16, color: softColor }),
        label(-466, -262, '凸透镜成实像（图5.2-7）', { fontSize: 20 }),
        label(-462, 276, '平行于主光轴的光经透镜后过焦点；过光心的光方向不变；过焦点的光经透镜后平行于主光轴——三光线交于 A′，在光屏上成倒立、缩小的实像。', { fontSize: 13, color: softColor })
      ]
    }
  })()
}

// --- 图5.2-4 投影仪成像 ------------------------------------------------
// Horizontal lens at y = 110 (f = 90), film at y = 240 (u = 130) -> image on
// ceiling at y = -182.5, magnification 2.25, inverted.
const PROJECTOR = {
  id: 'tb-projector',
  title: '投影仪成像（图5.2-4）',
  description: '投影片经凸透镜在天花板上成倒立、放大的实像',
  hint: LENS_INTERACTION_HINT,
  interaction: {
    type: 'lens',
    object: '物体',
    image: '像',
    rays: { parallel: '平行光线', center: '过光心', focal: '过焦点' },
    uMinFactor: 0.4,
    uMaxFactor: 4.2,
    hMin: -150,
    hMax: 150
  },
  scene: (() => {
    const lens = { type: 'IdealLens', name: '凸透镜', p1: P(-115, 110), p2: P(115, 110), focalLength: 90, showF: true, show2F: true }
    return {
      version: 5,
      mode: 'rays',
      showRayArrows: true,
      objs: [
        lens,
        drawing([[-86, 148, -86, 268, 86, 268, 86, 148]], { color: rgba(140, 160, 180, 0.8), width: 2 }),
        { type: 'Blocker', p1: P(-215, -182.5), p2: P(250, -182.5) },
        drawing([[-215, -182.5, 250, -182.5]], { color: rgba(232, 214, 160, 0.95), width: 6 }),
        arrow(12, 240, -18, 240, { arrow: true, color: rgba(255, 190, 120, 0.95), width: 3.5, name: '物体' }),
        ray(-18, 240, -18, 110, { name: '平行光线' }),
        ray(-18, 240, 0, 110, { name: '过光心' }),
        ray(-18, 240, 0, 200, { name: '过焦点' }),
        // 实像用亮青蓝加粗，并移到天花板下方一点，避免被米色天花板线淹没
        arrow(-27, -170.5, 40.5, -170.5, { arrow: true, color: imageColor, width: 3.5, name: '像' }),
        ...secondPointObjs(lens, { p1: P(12, 240), p2: P(-18, 240) }, { t: 0.75 }),
        label(-222, 252, '投影片（物）', { fontSize: 15, alignment: 'right', color: goldColor }),
        label(132, 104, '镜头（凸透镜）', { fontSize: 15, color: blueColor }),
        label(52, -148, '像（倒立、放大）', { fontSize: 16, color: imageColor }),
        label(262, -190, '天花板（光屏）', { fontSize: 15, color: softColor }),
        label(-468, -262, '投影仪成像（图5.2-4）', { fontSize: 20 })
      ]
    }
  })()
}

// --- 图甲 照相机（暗箱成像） -------------------------------------------
// Objective f = 90 at x = 140; tree at x = 420 (u = 280) -> image at
// x = 7.37 (v = 132.63), magnification 0.474, inverted.
const CAMERA = {
  id: 'tb-camera',
  title: '照相机原理·暗箱成像（图甲）',
  description: '物体在二倍焦距以外，在暗箱后壁成倒立、缩小的实像',
  hint: LENS_INTERACTION_HINT,
  interaction: {
    type: 'lens',
    object: '物体',
    image: '像',
    rays: { parallel: '平行光线', center: '过光心', focal: '过焦点' },
    uMinFactor: 0.4,
    uMaxFactor: 4.2,
    hMin: -150,
    hMax: 150
  },
  scene: (() => {
    const lens = { type: 'IdealLens', name: '凸透镜', p1: P(140, -100), p2: P(140, 100), focalLength: 90, showF: true, show2F: true }
    return {
      version: 5,
      mode: 'rays',
      showRayArrows: true,
      objs: [
        lens,
        { type: 'Blocker', p1: P(7.37, -103), p2: P(7.37, 103) },
        drawing(
          [
            [7.37, -105, 140, -105],
            [7.37, 105, 140, 105],
            [7.37, -105, 7.37, 105]
          ],
          { color: rgba(140, 170, 200, 0.9), width: 3 }
        ),
        drawing([[7.37, -98, 7.37, 98]], { color: rgba(235, 220, 175, 0.95), width: 6 }),
        arrow(420, 95, 420, -55, { arrow: true, color: rgba(255, 190, 120, 0.95), width: 3.5, name: '物体' }),
        ray(420, -55, 140, -55, { name: '平行光线' }),
        ray(420, -55, 140, 0, { name: '过光心' }),
        ray(420, -55, 230, 0, { name: '过焦点' }),
        // 实像用亮青蓝加粗，并略微前移到暗箱后壁前方，避免与米色后壁重叠
        arrow(17.37, -45, 17.37, 26.05, { arrow: true, color: imageColor, width: 3.5, name: '像' }),
        ...secondPointObjs(lens, { p1: P(420, 95), p2: P(420, -55) }),
        label(420, 130, '物体（树）', { fontSize: 16, alignment: 'center', color: goldColor }),
        label(116, -142, '镜头（凸透镜）', { fontSize: 15, color: blueColor }),
        label(44, 78, '像（倒立、缩小）', { fontSize: 16, color: imageColor }),
        label(-466, -262, '照相机原理·暗箱成像（图甲）', { fontSize: 20 }),
        label(-462, 272, '物体在二倍焦距以外（u > 2f），经凸透镜在暗箱后壁成倒立、缩小的实像。', { fontSize: 14, color: softColor })
      ]
    }
  })()
}

// --- 图5.5-2 天文望远镜 ------------------------------------------------
// Objective at x = -105 (f = 160, aperture ±90), eyepiece at x = 105
// (f = 50, aperture ±50). Parallel rays (slope -0.12) from a distant object
// converge at (55, -19.2) then leave the eyepiece parallel (slope +0.384).
// The two lenses have different focal lengths, so their focal points are
// colour-coded (cyan F₁ for the objective, orange F₂ for the eyepiece) and
// labelled with their focal length values.
const TELESCOPE = {
  id: 'tb-telescope',
  title: '天文望远镜（图5.5-2）',
  description: '物镜成实像于焦点附近，目镜相当于放大镜，增大视角',
  hint: '组合透镜：物镜 f₁ = 160（青色焦点 F₁），目镜 f₂ = 50（橙色焦点 F₂）',
  scene: {
    version: 5,
    mode: 'rays',
    showRayArrows: true,
    objs: [
      drawing([[-140, -100, 10, -100, 10, 100, -140, 100, -140, -100]], { color: rgba(140, 165, 190, 0.8), width: 2.5 }),
      drawing([[10, -60, 130, -60, 130, 60, 10, 60, 10, -60]], { color: rgba(140, 165, 190, 0.8), width: 2.5 }),
      {
        type: 'IdealLens',
        name: '物镜',
        p1: P(-105, -90),
        p2: P(-105, 90),
        focalLength: 160,
        showF: true,
        show2F: false,
        focalColor: rgba(70, 205, 255, 1),
        focalTag: '₁'
      },
      {
        type: 'IdealLens',
        name: '目镜',
        p1: P(105, -50),
        p2: P(105, 50),
        focalLength: 50,
        showF: true,
        show2F: false,
        focalColor: rgba(255, 165, 80, 1),
        focalTag: '₂'
      },
      ray(-430, -21, -105, -60),
      ray(-430, 39, -105, 0),
      ray(-430, 99, -105, 60),
      label(-240, -146, '物镜（凸透镜，f₁ = 160）', { fontSize: 16, color: rgba(70, 205, 255, 1) }),
      label(16, -138, '目镜（凸透镜，f₂ = 50）', { fontSize: 15, color: rgba(255, 165, 80, 1) }),
      label(-452, 144, '来自远处物体的平行光', { fontSize: 15, color: softColor }),
      label(376, 188, '👁 眼睛', { fontSize: 24 }),
      label(-466, -262, '天文望远镜（图5.5-2）', { fontSize: 20 }),
      label(-462, 276, '物镜使远处物体成倒立、缩小的实像（位于目镜焦点以内），目镜起放大镜作用，最终看到放大的虚像。', { fontSize: 14, color: softColor })
    ]
  }
}

const TEXTBOOK_PRESETS = [
  BOWL_COIN_PRESET,
  SHALLOW_WATER,
  PERISCOPE,
  HEADLIGHT,
  PLANE_MIRROR_VIRTUAL,
  TAIL_LIGHT,
  REFLECTION_TYPES,
  LENS_TYPES,
  LENS_VIRTUAL,
  LENS_REAL,
  PROJECTOR,
  CAMERA,
  TELESCOPE
]

export const PRESET_GROUPS = [
  { id: 'geometry', title: '几何光学基础', items: GEOMETRY_PRESETS },
  { id: 'lens', title: '透镜及其应用', items: LENS_PRESETS },
  { id: 'textbook', title: '教材案例（人教版插图）', items: TEXTBOOK_PRESETS }
]

export const ALL_PRESETS = PRESET_GROUPS.flatMap((group) =>
  group.items.map((preset) => ({ ...preset, groupTitle: group.title }))
)

export function getPreset(id) {
  return ALL_PRESETS.find((preset) => preset.id === id) || null
}
