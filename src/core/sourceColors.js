/*
 * Default colors assigned to light sources so that rays emitted by different
 * light sources can be told apart in the default (non-spectral) color mode.
 *
 * Sources that share the same emission position (for example several single
 * rays starting from one object point) share one color. Different source
 * positions get different colors from the palette below.
 */

export const SOURCE_COLOR_PALETTE = [
  { r: 1, g: 1, b: 0.5 },       // 黄（单一光源时保持经典的黄色光线）
  { r: 0.35, g: 0.88, b: 1 },   // 青
  { r: 1, g: 0.56, b: 0.22 },   // 橙
  { r: 1, g: 0.45, b: 0.88 },   // 粉紫
  { r: 0.45, g: 1, b: 0.58 },   // 绿
  { r: 0.68, g: 0.55, b: 1 },   // 蓝紫
  { r: 1, g: 0.45, b: 0.45 },   // 红
  { r: 0.45, g: 0.65, b: 1 },   // 蓝
];

const LIGHT_SOURCE_TYPES = new Set(['SingleRay', 'Beam', 'PointSource', 'AngleSource']);

export function isLightSource(obj) {
  return !!obj && LIGHT_SOURCE_TYPES.has(obj.constructor?.type);
}

function sourcePosition(obj) {
  const type = obj.constructor?.type;
  if (type === 'SingleRay' || type === 'AngleSource') {
    return obj.p1 ? { x: obj.p1.x, y: obj.p1.y } : null;
  }
  if (type === 'Beam') {
    if (!obj.p1 || !obj.p2) return null;
    return { x: (obj.p1.x + obj.p2.x) / 2, y: (obj.p1.y + obj.p2.y) / 2 };
  }
  if (type === 'PointSource') {
    return { x: obj.x, y: obj.y };
  }
  return null;
}

function sourceKey(obj) {
  const pos = sourcePosition(obj);
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
  return `${Math.round(pos.x * 10)},${Math.round(pos.y * 10)}`;
}

/**
 * Build a Map from light source object to its default ray color for a scene.
 * Keys are assigned in scene object order and grouped by emission position.
 */
export function buildSourceColorMap(scene) {
  const map = new Map();
  const keyToColor = new Map();
  let nextIndex = 0;
  for (const obj of scene?.objs || []) {
    if (!isLightSource(obj)) continue;
    const key = sourceKey(obj);
    let color = key != null ? keyToColor.get(key) : null;
    if (!color) {
      color = SOURCE_COLOR_PALETTE[nextIndex % SOURCE_COLOR_PALETTE.length];
      nextIndex += 1;
      if (key != null) keyToColor.set(key, color);
    }
    map.set(obj, color);
  }
  return map;
}

/**
 * Default color of a single light source (convenience for draw methods).
 */
export function getSourceColor(scene, obj) {
  if (!obj) return SOURCE_COLOR_PALETTE[0];
  const map = buildSourceColorMap(scene);
  return map.get(obj) || SOURCE_COLOR_PALETTE[0];
}
