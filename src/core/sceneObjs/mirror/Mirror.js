/*
 * Copyright 2024 The Ray Optics Simulation authors and contributors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import BaseFilter from '../BaseFilter.js';
import LineObjMixin from '../LineObjMixin.js';
import i18next from 'i18next';
import Simulator from '../../Simulator.js';
import geometry from '../../geometry.js';

/**
 * Mirror with shape of a line segment.
 * 
 * Tools -> Mirror -> Segment
 * @class
 * @extends BaseFilter
 * @memberof sceneObjs
 * @property {Point} p1 - The first endpoint.
 * @property {Point} p2 - The second endpoint.
 * @property {boolean} filter - Whether it is a dichroic mirror.
 * @property {boolean} invert - If true, the ray with wavelength outside the bandwidth is reflected. If false, the ray with wavelength inside the bandwidth is reflected.
 * @property {number} wavelength - The target wavelength if dichroic is enabled. The unit is nm.
 * @property {number} bandwidth - The bandwidth if dichroic is enabled. The unit is nm.
 */
class Mirror extends LineObjMixin(BaseFilter) {
  static type = 'Mirror';
  static isOptical = true;
  static mergesWithGlass = true;
  static serializableDefaults = {
    p1: null,
    p2: null,
    filter: false,
    invert: false,
    wavelength: Simulator.GREEN_WAVELENGTH,
    bandwidth: 10,
    showNormal: true,
    showBack: true
  };

  static getDescription(objData, scene, detailed = false) {
    return i18next.t('main:meta.parentheses', { main: i18next.t('main:tools.categories.mirror'), sub: i18next.t('main:tools.Mirror.title') });
  }

  static getPropertySchema(objData, scene) {
    return [
      ...super.getPropertySchema(objData, scene),
      { key: 'showNormal', type: 'boolean', label: '显示法线（虚线＋垂直符号）' },
      { key: 'showBack', type: 'boolean', label: '显示背面不透光层（斜线）' },
    ];
  }

  populateObjBar(objBar) {
    objBar.setTitle(i18next.t('main:meta.parentheses', { main: i18next.t('main:tools.categories.mirror'), sub: i18next.t('main:tools.Mirror.title') }));
    super.populateObjBar(objBar);
  }

  draw(canvasRenderer, isAboveLight, isHovered) {
    const ctx = canvasRenderer.ctx;
    const ls = canvasRenderer.lengthScale;

    if (this.p1.x == this.p2.x && this.p1.y == this.p2.y) {
      ctx.fillStyle = 'rgb(128,128,128)';
      ctx.fillRect(this.p1.x - 1.5 * ls, this.p1.y - 1.5 * ls, 3 * ls, 3 * ls);
      return;
    }

    const dx = this.p2.x - this.p1.x;
    const dy = this.p2.y - this.p1.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const par_x = dx / len;
    const par_y = dy / len;
    // Determine the opaque back side consistently for classroom diagrams:
    // vertical mirrors are backed on the right (reflecting face to the left,
    // facing typical light beams), horizontal mirrors are backed below
    // (reflecting face upwards). Ties for diagonal mirrors favour the
    // lower-right side. This is independent of the p1 -> p2 direction.
    const n1x = -par_y;
    const n1y = par_x;
    const useN1 = n1x * 0.35 + n1y >= 0;
    const back_x = useN1 ? n1x : -n1x;
    const back_y = useN1 ? n1y : -n1y;

    // Draw the mirror surface line.
    const colorArray = this.scene.simulator.wavelengthToColor(this.wavelength || Simulator.GREEN_WAVELENGTH, 1);
    const mirrorColor = this.scene.theme.mirror.color;
    ctx.strokeStyle = isHovered ? this.scene.highlightColorCss : canvasRenderer.rgbaToCssColor(this.scene.simulateColors && this.wavelength && this.filter ? colorArray : mirrorColor);
    ctx.lineWidth = this.scene.theme.mirror.width * ls;
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(this.p1.x, this.p1.y);
    ctx.lineTo(this.p2.x, this.p2.y);
    ctx.stroke();

    // Draw the opaque backing of the plane mirror: short diagonal hatch
    // strokes on the back side, so the reflective face and the non-reflecting
    // back are clearly distinguished.
    if (this.showBack !== false) {
      ctx.save();
      ctx.strokeStyle = canvasRenderer.rgbaToCssColor({
        r: mirrorColor.r,
        g: mirrorColor.g,
        b: mirrorColor.b,
        a: 0.68 * (mirrorColor.a ?? 1)
      });
      ctx.lineWidth = Math.max(1, this.scene.theme.mirror.width * 0.9) * ls;
      ctx.setLineDash([]);
      const hatchSpacing = 13 * ls;
      const hatchLength = 9 * ls;
      const hatchSlant = 4.5 * ls;
      ctx.beginPath();
      for (let t = hatchSpacing * 0.5; t < len; t += hatchSpacing) {
        const bx = this.p1.x + par_x * t;
        const by = this.p1.y + par_y * t;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + back_x * hatchLength + par_x * hatchSlant, by + back_y * hatchLength + par_y * hatchSlant);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw the normal line at each actual incidence point: dashed, perpendicular
    // to the mirror at the hit point, extending to the reflecting side, always
    // with a right-angle mark. The incidence points are recorded during ray
    // tracing (`onRayIncident`) for the current simulation pass, so the normal
    // follows the ray when the incidence point moves.
    if (this.showNormal !== false && isAboveLight) {
      const points = this._normalPoints;
      const traceId = this.scene?.simulator?.rayTraceId;
      if (this._normalTraceId !== undefined && this._normalTraceId === traceId && points && points.length) {
        const front_x = -back_x;
        const front_y = -back_y;
        const normalLength = points.length > 1
          ? Math.min(180, Math.max(80, len * 0.28))
          : Math.min(260, Math.max(90, len * 0.45));
        const normalColor = canvasRenderer.rgbaToCssColor({
          r: mirrorColor.r,
          g: mirrorColor.g,
          b: mirrorColor.b,
          a: 0.92
        });
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = normalColor;
        ctx.lineWidth = 1.2 * ls;
        for (const pt of points) {
          ctx.setLineDash([7 * ls, 6 * ls]);
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x + front_x * normalLength, pt.y + front_y * normalLength);
          ctx.stroke();

          // Perpendicular (right-angle) symbol at the incidence point.
          const markSize = 11 * ls;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(pt.x + par_x * markSize, pt.y + par_y * markSize);
          ctx.lineTo(pt.x + par_x * markSize + front_x * markSize, pt.y + par_y * markSize + front_y * markSize);
          ctx.lineTo(pt.x + front_x * markSize, pt.y + front_y * markSize);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  getPrimitives() {
    if (!this.p1 || !this.p2 || (this.p1.x === this.p2.x && this.p1.y === this.p2.y)) {
      return [];
    }

    return [this.createMirrorPrimitive({
      kind: 'lineSegment',
      params: {
        start: { x: this.p1.x, y: this.p1.y },
        end: { x: this.p2.x, y: this.p2.y }
      }
    })];
  }

  checkRayIntersects(ray) {
    if (this.checkRayIntersectFilter(ray)) {
      return this.checkRayIntersectsShape(ray);
    } else {
      return null;
    }
  }

  onRayIncident(ray, rayIndex, incidentPoint) {
    // Record the incidence point for the current ray-tracing pass so the
    // normal (dashed line + right-angle mark) is drawn where the light really
    // hits the mirror, and follows that point when it moves.
    const traceId = this.scene?.simulator?.rayTraceId;
    if (traceId !== undefined) {
      if (this._normalTraceId !== traceId || !Array.isArray(this._normalPoints)) {
        this._normalTraceId = traceId;
        this._normalPoints = [];
      }
      const pts = this._normalPoints;
      if (pts.length < 64) {
        let duplicate = false;
        for (const p of pts) {
          if (Math.abs(p.x - incidentPoint.x) < 1e-3 && Math.abs(p.y - incidentPoint.y) < 1e-3) {
            duplicate = true;
            break;
          }
        }
        if (!duplicate) {
          pts.push({ x: incidentPoint.x, y: incidentPoint.y });
        }
      }
    }

    var rx = ray.p1.x - incidentPoint.x;
    var ry = ray.p1.y - incidentPoint.y;
    var mx = this.p2.x - this.p1.x;
    var my = this.p2.y - this.p1.y;

    ray.p1 = incidentPoint;
    ray.p2 = geometry.point(incidentPoint.x + rx * (my * my - mx * mx) - 2 * ry * mx * my, incidentPoint.y + ry * (mx * mx - my * my) - 2 * rx * mx * my);
  }
};

export default Mirror;
