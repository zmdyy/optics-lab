/*
 * Optical lab component library definition.
 * Categories, Chinese classroom-friendly descriptions, icons and the
 * default drop gesture used when an item is dragged onto the canvas.
 */
import i18next from 'i18next'

/**
 * Resolve the localized tool title from the existing locale files,
 * falling back to the supplied Chinese name.
 */
export function toolTitle(id, fallback = '') {
  const key = `main:tools.${id}.title`
  const translated = i18next.t(key)
  if (translated && translated !== key && !translated.startsWith('main:')) {
    return translated
  }
  return fallback || id
}

/**
 * Gesture describes how a dropped item is drawn on the canvas.
 * - drag: press at the drop point then drag to (dx, dy) before releasing
 * - clicks: series of click points relative to the drop point
 * - none: the item needs manual drawing after selecting the tool
 */
export const LIBRARY_CATEGORIES = [
  {
    id: 'source',
    title: '光源',
    icon: '☀',
    items: [
      {
        id: 'SingleRay',
        name: '激光束',
        desc: '一条有方向的细光束',
        keywords: '激光 光线 入射 ray laser',
        gesture: { kind: 'drag', dx: 150, dy: 0 }
      },
      {
        id: 'Beam',
        name: '平行光束',
        desc: '有宽度的平行光，可调发射角',
        keywords: '平行光 光束 太阳光 beam',
        gesture: { kind: 'drag', dx: 0, dy: 64 }
      },
      {
        id: 'PointSource',
        name: '点光源',
        desc: '向四周 360° 发光',
        keywords: '点光源 灯泡 发光 发散',
        gesture: { kind: 'click' }
      },
      {
        id: 'AngleSource',
        name: '扇形光源',
        desc: '向一定角度范围发光',
        keywords: '扇形 点光源 角度',
        gesture: { kind: 'drag', dx: 120, dy: 0 }
      }
    ]
  },
  {
    id: 'mirror',
    title: '面镜与分束',
    icon: '◫',
    items: [
      {
        id: 'Mirror',
        name: '平面镜',
        desc: '直线反射面，遵循反射定律',
        keywords: '平面镜 反射 镜子 mirror',
        gesture: { kind: 'drag', dx: 0, dy: 140 }
      },
      {
        id: 'IdealMirror',
        name: '理想球面镜',
        desc: '用焦距描述的凹面镜 / 凸面镜',
        keywords: '凹面镜 凸面镜 焦距 球面镜',
        gesture: { kind: 'drag', dx: 0, dy: 140 }
      },
      {
        id: 'ArcMirror',
        name: '弧形镜',
        desc: '由三点确定的圆弧反射面',
        keywords: '弧形 圆弧 凸面 凹面',
        gesture: { kind: 'clicks', points: [{ dx: -70, dy: 0 }, { dx: 70, dy: 0 }, { dx: 0, dy: -55 }] }
      },
      {
        id: 'ParabolicMirror',
        name: '抛物面镜',
        desc: '把平行光会聚到焦点',
        keywords: '抛物面 聚焦 太阳灶',
        gesture: { kind: 'clicks', points: [{ dx: -80, dy: -50 }, { dx: 80, dy: -50 }, { dx: 0, dy: 0 }] }
      },
      {
        id: 'BeamSplitter',
        name: '分束镜',
        desc: '按比例同时透射和反射',
        keywords: '分束 半透半反 透射 反射',
        gesture: { kind: 'drag', dx: 0, dy: 140 }
      }
    ]
  },
  {
    id: 'lens',
    title: '透镜与玻璃',
    icon: '◎',
    items: [
      {
        id: 'IdealLens',
        name: '理想透镜',
        desc: '薄透镜模型：正焦距会聚，负焦距发散',
        keywords: '凸透镜 凹透镜 会聚 发散 焦距 放大镜 照相机',
        gesture: { kind: 'drag', dx: 0, dy: 140 }
      },
      {
        id: 'SphericalLens',
        name: '球面透镜',
        desc: '由前后表面曲率定义的厚透镜',
        keywords: '凸透镜 凹透镜 球面 厚透镜',
        gesture: { kind: 'drag', dx: 0, dy: 130 }
      },
      {
        id: 'PlaneGlass',
        name: '平面玻璃 / 水面',
        desc: '两种介质的分界面，可设折射率',
        keywords: '折射 水面 玻璃砖 界面 全反射',
        gesture: { kind: 'drag', dx: 140, dy: 0 }
      },
      {
        id: 'CircleGlass',
        name: '圆形玻璃',
        desc: '圆形介质柱或水珠',
        keywords: '圆形 玻璃 水珠 折射',
        gesture: { kind: 'drag', dx: 46, dy: 0 }
      },
      {
        id: 'GlassSlab',
        name: '玻璃砖（矩形）',
        desc: '矩形玻璃砖，观察折射与侧移',
        keywords: '玻璃砖 矩形 平行玻璃砖 折射 侧移',
        glassShape: 'slab'
      },
      {
        id: 'GlassSemicircle',
        name: '半圆形玻璃砖',
        desc: '平面朝左、圆弧朝右，研究折射与全反射',
        keywords: '半圆 半圆形 玻璃砖 折射 全反射',
        glassShape: 'semicircle'
      },
      {
        id: 'GlassTriangle',
        name: '正三角形玻璃砖',
        desc: '正三角形截面，可做三棱镜色散',
        keywords: '正三角形 等边三角形 三棱镜 棱镜 色散 玻璃砖',
        glassShape: 'triangle'
      },
      {
        id: 'GlassRightTriangle',
        name: '等腰直角三角形玻璃砖',
        desc: '等腰直角三角形截面，研究折射与全反射',
        keywords: '等腰直角三角形 直角 三棱镜 玻璃砖 全反射',
        glassShape: 'rightTriangle'
      },
      {
        id: 'GlassTrapezoid',
        name: '梯形玻璃砖',
        desc: '等腰梯形截面玻璃砖',
        keywords: '梯形 玻璃砖 折射',
        glassShape: 'trapezoid'
      },
      {
        id: 'Glass',
        name: '玻璃元件（多边形）',
        desc: '依次点击顶点绘制三棱镜等形状',
        keywords: '三棱镜 棱镜 多边形 玻璃',
        gesture: { kind: 'none', hint: '请在画布上依次点击多边形的顶点，双击或点击起点完成绘制' }
      }
    ]
  },
  {
    id: 'block',
    title: '障碍物与光栅',
    icon: '▤',
    items: [
      {
        id: 'Blocker',
        name: '遮光板',
        desc: '不透光的线段，可做小孔成像',
        keywords: '遮光 挡板 不透光',
        gesture: { kind: 'drag', dx: 140, dy: 0 }
      },
      {
        id: 'CircleBlocker',
        name: '圆形遮光板',
        desc: '不透光的圆',
        keywords: '圆形 遮光 挡板',
        gesture: { kind: 'drag', dx: 42, dy: 0 }
      },
      {
        id: 'Aperture',
        name: '光阑（小孔）',
        desc: '中间带狭缝的遮光板',
        keywords: '光阑 小孔 狭缝 光栅',
        gesture: { kind: 'drag', dx: 150, dy: 0 }
      },
      {
        id: 'DiffractionGrating',
        name: '衍射光栅',
        desc: '多缝衍射与分光',
        keywords: '光栅 衍射 分光',
        gesture: { kind: 'drag', dx: 0, dy: 120 }
      }
    ]
  },
  {
    id: 'measure',
    title: '测量与标注',
    icon: '⌖',
    items: [
      {
        id: 'Protractor',
        name: '量角器',
        desc: '测量入射角、反射角与折射角',
        keywords: '量角器 角度 法线',
        gesture: { kind: 'drag', dx: 120, dy: 0 }
      },
      {
        id: 'Ruler',
        name: '刻度尺',
        desc: '测量长度与距离',
        keywords: '刻度尺 长度 距离',
        gesture: { kind: 'drag', dx: 140, dy: 0 }
      },
      {
        id: 'Detector',
        name: '光强探测器',
        desc: '测量光照强度与分布',
        keywords: '探测器 光强 照度 传感器',
        gesture: { kind: 'drag', dx: 0, dy: 110 }
      },
      {
        id: 'TextLabel',
        name: '文字标签',
        desc: '添加说明文字',
        keywords: '文字 标签 注释 标题',
        gesture: { kind: 'click' }
      },
      {
        id: 'LineArrow',
        name: '箭头 / 辅助线',
        desc: '光轴、法线或光路方向箭头',
        keywords: '箭头 辅助线 光轴 法线',
        gesture: { kind: 'drag', dx: 130, dy: 0 }
      }
    ]
  }
]

const ITEM_INDEX = new Map()
for (const category of LIBRARY_CATEGORIES) {
  for (const item of category.items) {
    ITEM_INDEX.set(item.id, { ...item, categoryTitle: category.title })
  }
}

const _glassPoint = (x, y, arc = false) => ({ x, y, arc })

/**
 * Build the vertex path of a built-in common glass shape, centred on (cx, cy).
 * All coordinates are in scene units; the returned paths are ready to be put
 * into a `Glass` scene object's `path` property.
 */
export function buildGlassShapePath(kind, cx, cy) {
  switch (kind) {
    case 'slab': {
      const w = 190
      const h = 86
      return [
        _glassPoint(cx - w / 2, cy - h / 2),
        _glassPoint(cx + w / 2, cy - h / 2),
        _glassPoint(cx + w / 2, cy + h / 2),
        _glassPoint(cx - w / 2, cy + h / 2)
      ]
    }
    case 'semicircle': {
      const r = 78
      // Flat diameter on the left (vertical), circular arc bulging right.
      return [_glassPoint(cx, cy - r), _glassPoint(cx + r, cy, true), _glassPoint(cx, cy + r)]
    }
    case 'triangle': {
      const a = 164
      const h = a * Math.sqrt(3) / 2
      const topY = cy - h * 2 / 3
      const baseY = cy + h / 3
      return [
        _glassPoint(cx, topY),
        _glassPoint(cx - a / 2, baseY),
        _glassPoint(cx + a / 2, baseY)
      ]
    }
    case 'rightTriangle': {
      const l = 136
      const ax = cx - l / 3
      const ay = cy + l / 3
      // Right angle at the lower-left corner; legs go right and up.
      return [
        _glassPoint(ax, ay),
        _glassPoint(ax + l, ay),
        _glassPoint(ax, ay - l)
      ]
    }
    case 'trapezoid': {
      const bw = 184
      const tw = 100
      const h = 92
      return [
        _glassPoint(cx - bw / 2, cy + h / 2),
        _glassPoint(cx + bw / 2, cy + h / 2),
        _glassPoint(cx + tw / 2, cy - h / 2),
        _glassPoint(cx - tw / 2, cy - h / 2)
      ]
    }
    default:
      return []
  }
}

export function getLibraryItem(id) {
  return ITEM_INDEX.get(id) || null
}

export function getItemDisplayName(id) {
  const item = ITEM_INDEX.get(id)
  return item ? item.name : toolTitle(id, id)
}
