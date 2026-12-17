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

import BaseSceneObj from '../BaseSceneObj.js';
import LineObjMixin from '../LineObjMixin.js';
import i18next from 'i18next';

function brightenColor(color, minBrightness) {
  const c = color || { r: 0.85, g: 0.93, b: 1, a: 1 };
  const maxC = Math.max(c.r, c.g, c.b, 1e-6);
  if (maxC >= minBrightness) {
    return { r: c.r, g: c.g, b: c.b, a: c.a ?? 1 };
  }
  const k = Math.min(1 / maxC, minBrightness / maxC);
  return {
    r: Math.min(1, c.r * k),
    g: Math.min(1, c.g * k),
    b: Math.min(1, c.b * k),
    a: c.a ?? 1
  };
}

/**
 * The ruler tool
 * 
 * Tools -> Other -> Ruler
 * @class
 * @extends BaseSceneObj
 * @memberof sceneObjs
 * @property {Point} p1 - The first endpoint of the line segment.
 * @property {Point} p2 - The second endpoint of the line segment.
 * @property {number} scaleInterval - The scale interval of the ruler.
 * @property {boolean} showNumbers - Whether to print the scale numbers.
 * @property {boolean} showBackdrop - Whether to draw a translucent backing strip under the scale.
 */
class Ruler extends LineObjMixin(BaseSceneObj) {
  static type = 'Ruler';
  static serializableDefaults = {
    p1: null,
    p2: null,
    scaleInterval: 10,
    showNumbers: true,
    showBackdrop: true
  };

  static getDescription(objData, scene, detailed = false) {
    return i18next.t('main:tools.Ruler.title');
  }

  static getPropertySchema(objData, scene) {
    return [
      { key: 'p1', type: 'point', label: i18next.t('simulator:sceneObjs.Ruler.zeroPoint') },
      { key: 'p2', type: 'point', label: i18next.t('simulator:sceneObjs.LineObjMixin.endpoint2') },
      { key: 'scaleInterval', type: 'number', label: i18next.t('simulator:sceneObjs.Ruler.scaleInterval') },
    ];
  }

  populateObjBar(objBar) {
    objBar.setTitle(i18next.t('main:tools.Ruler.title'));
    objBar.createNumber(i18next.t('simulator:sceneObjs.Ruler.scaleInterval'), 0, 10, 1, this.scaleInterval, function (obj, value) {
      obj.scaleInterval = value;
    }, i18next.t('simulator:sceneObjs.common.lengthUnitInfo'), true);
  }

  draw(canvasRenderer, isAboveLight, isHovered) {
    if (isAboveLight) return;

    const ctx = canvasRenderer.ctx;
    const ls = canvasRenderer.lengthScale;

    if (this.p1.x == this.p2.x && this.p1.y == this.p2.y) {
      ctx.fillStyle = 'rgb(128,128,128)';
      ctx.fillRect(this.p1.x - 1.5 * ls, this.p1.y - 1.5 * ls, 3 * ls, 3 * ls);
      return;
    }
    
    if (this.scene.theme.background.color.r == 0 && this.scene.theme.background.color.g == 0 && this.scene.theme.background.color.b == 0) {
      ctx.globalCompositeOperation = 'lighter';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }
    var len = Math.sqrt((this.p2.x - this.p1.x) * (this.p2.x - this.p1.x) + (this.p2.y - this.p1.y) * (this.p2.y - this.p1.y));
    var par_x = (this.p2.x - this.p1.x) / len;
    var par_y = (this.p2.y - this.p1.y) / len;
    var per_x = par_y;
    var per_y = -par_x;
    var ang = Math.atan2(this.p2.y - this.p1.y, this.p2.x - this.p1.x);

    var scale_step = this.scaleInterval;
    if (!(scale_step > 0)) scale_step = 10;
    var scale_step_mid = scale_step * 5;
    var scale_step_long = scale_step * 10;
    var scale_len = 13 * ls;
    var scale_len_mid = 20 * ls;
    var scale_len_long = 26 * ls;

    const showNumbers = this.showNumbers !== false;
    const showBackdrop = this.showBackdrop !== false;

    const tickColor = brightenColor(this.scene.theme.ruler.color, 0.92);
    const textColor = brightenColor(this.scene.theme.rulerText.color, 0.96);

    ctx.strokeStyle = isHovered ? this.scene.highlightColorCss : canvasRenderer.rgbaToCssColor(tickColor);
    const baseFontSize = Math.max(this.scene.theme.rulerText.size || 14, 15);
    ctx.font = 'bold ' + (baseFontSize * ls) + 'px ' + this.scene.theme.rulerText.font;
    ctx.fillStyle = canvasRenderer.rgbaToCssColor(textColor);
    var scale_direction = 1;
    var text_ang;
    if (ang > Math.PI * (-0.25) && ang <= Math.PI * 0.25) {
      //↘~↗
      scale_direction = -1;
      scale_len_long = 26 * ls;
      text_ang = ang;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
    } else if (ang > Math.PI * (-0.75) && ang <= Math.PI * (-0.25)) {
      //↗~↖
      scale_direction = 1;
      scale_len_long = 20 * ls;
      text_ang = ang - Math.PI * (-0.5);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
    } else if (ang > Math.PI * 0.75 || ang <= Math.PI * (-0.75)) {
      //↖~↙
      scale_direction = 1;
      scale_len_long = 26 * ls;
      text_ang = ang - Math.PI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
    } else {
      //↙~↘
      scale_direction = -1;
      scale_len_long = 20 * ls;
      text_ang = ang - Math.PI * 0.5;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
    }

    // Translucent backing strip under the ticks/numbers so the ruler stays
    // readable when rays or optical elements pass underneath it.
    if (showBackdrop) {
      const bandOffset = scale_direction * 13 * ls;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(6, 12, 22, 0.62)';
      ctx.lineWidth = 54 * ls;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(this.p1.x + per_x * bandOffset, this.p1.y + per_y * bandOffset);
      ctx.lineTo(this.p2.x + per_x * bandOffset, this.p2.y + per_y * bandOffset);
      ctx.stroke();
      ctx.restore();
      // Restore the drawing state used for the ticks themselves.
      ctx.strokeStyle = isHovered ? this.scene.highlightColorCss : canvasRenderer.rgbaToCssColor(tickColor);
    }

    ctx.lineWidth = Math.max(this.scene.theme.ruler.width || 1, 1.5) * ls;

    ctx.beginPath();
    ctx.moveTo(this.p1.x, this.p1.y);
    ctx.lineTo(this.p2.x, this.p2.y);
    var x, y;
    for (var i = 0; i <= len; i += scale_step) {
      ctx.moveTo(this.p1.x + i * par_x, this.p1.y + i * par_y);
      if (i % scale_step_long == 0) {
        x = this.p1.x + i * par_x + scale_direction * scale_len_long * per_x;
        y = this.p1.y + i * par_y + scale_direction * scale_len_long * per_y;
        ctx.lineTo(x, y);
        if (canvasRenderer.isSVG) ctx.stroke();
        if (showNumbers) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(text_ang);
          ctx.fillText(i, 0, 0);
          ctx.restore();
        }
      } else if (i % scale_step_mid == 0) {
        ctx.lineTo(this.p1.x + i * par_x + scale_direction * scale_len_mid * per_x, this.p1.y + i * par_y + scale_direction * scale_len_mid * per_y);
      } else {
        ctx.lineTo(this.p1.x + i * par_x + scale_direction * scale_len * per_x, this.p1.y + i * par_y + scale_direction * scale_len * per_y);
      }
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
  }

  scale(scale, center) {
    super.scale(scale, center);
    return false; // It is unclear what properties should be scaled.
  }

  getDefaultCenter() {
    return this.p1;
  }
};

export default Ruler;
