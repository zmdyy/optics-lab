<!--
  Copyright 2025 The Ray Optics Simulation authors and contributors

  Licensed under the Apache License, Version 2.0 (the "License");
  you may not use this file except in compliance with the License.
  You may obtain a copy of the License at

      http://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software
  distributed under the License is distributed on an "AS IS" BASIS,
  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  See the License for the specific language governing permissions and
  limitations under the License.
-->

<template>
  <!-- Full-viewport canvas layers stay underneath the new lab shell. -->
  <CanvasContainer />

  <div
    class="lab-shell"
    :class="{
      'lib-hidden': !lab.showLibrary,
      'props-hidden': !lab.showProperties,
      'is-dropping': isDraggingOver
    }"
  >
    <LabLibrary v-if="lab.showLibrary" />

    <div class="lab-center">
      <LabTopbar />
      <div ref="stageEl" class="lab-stage">
        <LabStatus />
      </div>
    </div>

    <LabProperties v-if="lab.showProperties" />

    <LabLensCard />
    <LabMeasureCard />
    <LabBowlCard />
    <LabCropBar />
  </div>

  <!-- Legacy chrome stays mounted for app.js DOM/API compatibility, but hidden. -->
  <div class="legacy-ui" aria-hidden="true">
    <WelcomeMessage />
    <Sidebar />
    <StatusArea />
    <Toolbar />
    <ObjBar />
    <SimulatorControls />
    <Footer />
  </div>

  <!-- Modals remain visible; they render their own backdrop/content. -->
  <ModuleModal />
  <SaveModal />
  <ImportShapesModal />
  <ColorModeModal />
  <ThemeModal />
  <LanguageModal />
  <SimulationEngineModal />

  <input type="file" id="openfile" style="display:none">
  <input type="file" id="importShapesFile" accept=".svg,.dxf,image/svg+xml" style="display:none">
</template>

<script>
/**
 * @module App
 * @description The Vue component for the entire web application.
 */
import { onMounted, onUnmounted, ref } from 'vue';
import CanvasContainer from './CanvasContainer.vue';
import WelcomeMessage from './WelcomeMessage.vue';
import Sidebar from './Sidebar.vue';
import StatusArea from './StatusArea.vue';
import Toolbar from './toolbar/Toolbar.vue';
import ObjBar from './ObjBar.vue';
import SimulatorControls from './SimulatorControls.vue';
import Footer from './Footer.vue';
import ModuleModal from './ModuleModal.vue';
import SaveModal from './SaveModal.vue';
import ImportShapesModal from './ImportShapesModal.vue';
import ColorModeModal from './ColorModeModal.vue';
import ThemeModal from './ThemeModal.vue';
import LanguageModal from './LanguageModal.vue';
import SimulationEngineModal from './SimulationEngineModal.vue';
import LabLibrary from './lab/LabLibrary.vue';
import LabTopbar from './lab/LabTopbar.vue';
import LabProperties from './lab/LabProperties.vue';
import LabStatus from './lab/LabStatus.vue';
import LabLensCard from './lab/LabLensCard.vue';
import LabMeasureCard from './lab/LabMeasureCard.vue';
import LabBowlCard from './lab/LabBowlCard.vue';
import LabCropBar from './lab/LabCropBar.vue';
import { labState, dropToolAt, setTool, showToast } from '../lab/store.js';
import { getItemDisplayName } from '../lab/library.js';
import { app } from '../services/app.js';
import '../lab/lab.css';


export default {
  components: {
    CanvasContainer,
    WelcomeMessage,
    Sidebar,
    StatusArea,
    Toolbar,
    ObjBar,
    SimulatorControls,
    Footer,
    ModuleModal,
    SaveModal,
    ImportShapesModal,
    ColorModeModal,
    ThemeModal,
    LanguageModal,
    SimulationEngineModal,
    LabLibrary,
    LabTopbar,
    LabProperties,
    LabStatus,
    LabLensCard,
    LabMeasureCard,
    LabBowlCard,
    LabCropBar
  },
  setup() {
    const lab = labState;
    const stageEl = ref(null);
    const isDraggingOver = ref(false);

    const isToolDrag = (event) => {
      const types = event.dataTransfer && event.dataTransfer.types;
      if (!types) return false;
      return Array.from(types).includes('application/x-ray-tool');
    };

    const isInsideStage = (clientX, clientY) => {
      const el = stageEl.value;
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return clientX >= rect.left && clientX <= rect.right &&
        clientY >= rect.top && clientY <= rect.bottom;
    };

    const onDragOver = (event) => {
      if (!isToolDrag(event)) return;
      if (!isInsideStage(event.clientX, event.clientY)) {
        isDraggingOver.value = false;
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      isDraggingOver.value = true;
    };

    const onDrop = (event) => {
      isDraggingOver.value = false;
      if (!isToolDrag(event)) return;
      if (!isInsideStage(event.clientX, event.clientY)) return;
      event.preventDefault();
      const type = event.dataTransfer.getData('application/x-ray-tool') ||
        event.dataTransfer.getData('text/plain');
      if (type) dropToolAt(type, event.clientX, event.clientY);
    };

    const onDragEnd = () => {
      isDraggingOver.value = false;
    };

    // After a placement gesture finishes (mouse released / polygon closed),
    // return to selection mode so the new element can be edited right away.
    const onWindowMouseUp = () => {
      const placedType = lab.currentTool;
      if (!placedType) return;
      setTimeout(() => {
        const editor = app.editor;
        if (!editor || lab.currentTool !== placedType) return;
        if (editor.isConstructing) return;
        const idx = editor.selectedObjIndex;
        const obj = idx >= 0 && app.scene?.objs ? app.scene.objs[idx] : null;
        if (!obj || obj.constructor?.type !== placedType) return;
        setTool('');
        showToast(`已添加「${getItemDisplayName(placedType)}」，可在右侧调整参数`);
      }, 0);
    };

    onMounted(() => {
      window.addEventListener('dragover', onDragOver);
      window.addEventListener('drop', onDrop);
      window.addEventListener('dragend', onDragEnd);
      window.addEventListener('mouseup', onWindowMouseUp);
    });

    onUnmounted(() => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragend', onDragEnd);
      window.removeEventListener('mouseup', onWindowMouseUp);
    });

    return {
      lab,
      stageEl,
      isDraggingOver
    };
  }
}
</script>

<style>
.popover-image {
  float:left;
  margin-right: 10px;
  margin-bottom: 4px;
  max-width: 245px;
}

.popover {
  padding-bottom:10px;
}

.popover-body {
  padding-bottom:0px;
  max-height: 80vh;
  overflow-y: auto;
  overflow-x: hidden;
}

.popover-body ul {
  padding-left: 10px;
}

/* Beta marker: Bootstrap popover content is sanitized and strips inline `style` from <sup>. */
.popover-body .beta-label-sup {
  color: rgba(0, 0, 0, 0.4);
}

.obj-bar .beta-label-sup {
  color: rgba(255, 255, 255, 0.67);
}

.property-list-items .beta-label-sup {
  color: rgba(255, 255, 255, 0.5);
}

#main-flex-wrapper {
  position: fixed;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* modifications to Bootstrap style */

/* Underline links on hover / keyboard focus only; colors stay Bootstrap defaults. */
a {
  text-decoration: none;
  text-underline-offset: 2px;
}

a:hover,
a:focus-visible {
  text-decoration: underline;
}

a.btn-link {
  text-decoration: none;
}

a.btn-link:hover,
a.btn-link:focus-visible {
  text-decoration: underline;
}

.btn-group {
  padding-left: 0px;
  padding-right: 0px;
}

.btn-group>.dropdown:not(:last-child)>.btn {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.btn-group>.dropdown:nth-child(n+3)>.btn, .btn-group>:not(.btn-check)+.dropdown>.btn {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.dropdown-menu>li>.btn {
  border-radius: 0;
}

.dropdown-menu>li>div>ul>li>.btn {
  border-radius: 0;
}

.mobile-dropdown>ul {
  list-style-type: none;
  padding-left: 0;
}

.mobile-dropdown>ul>li>.btn {
  border-radius: 0;
}

.mobile-dropdown>ul>li>div>ul>li>.btn {
  border-radius: 0;
}

.modal-backdrop {
  background-color: rgba(0, 0, 0, 0.3);
  z-index: 1040;
}

/* Make selected tool dropdown look like a selected radio button */

.btn.selected {
  background-color: #0a58ca;
  color: white;
}

.btn.selected {
  background-color: #0a58ca;
  color: white;
}


.title {
  font-size: 10pt;
  color: rgba(0, 0, 0, 0.5);
}

/* Opaque fill = rgba(45, 51, 57, 0.8) composited over black (matches sidebar on dark canvas). */
#help-dropdown {
  width: 300px;
  background-color: rgb(36, 41, 46);
  color: rgba(255, 255, 255, 0.82);
  max-height: 80vh;
  overflow: hidden;
  padding: 0;
}

#help-dropdown b {
  color: rgba(255, 255, 255, 0.92);
}

#help-dropdown .help-dropdown-inner {
  display: flex;
  flex-direction: column;
  max-height: 80vh;
  padding-right: 0px;
}

#help-dropdown .help-popup-body-wrapper {
  flex: 1;
  min-height: 0;
}

#help-dropdown .help-popup-body {
  overflow-y: auto;
  height: 100%;
  padding: 0.5rem 0;
  padding-right: 0.5rem;
}

#help-dropdown .help-popup-footer {
  flex-shrink: 0;
  padding: 0 0 0.5rem;
}

#help-dropdown a {
  color: #8ec5ff;
}

#help-dropdown a:hover {
  color: #b8d9ff;
}

#welcome_instruction a:hover {
  color: #3685f9 !important;
}

::-webkit-scrollbar {
  background: none;
  width: 12px;
  height: 12px;
}
::-webkit-scrollbar-thumb {
   border: solid 0 rgba(0, 0, 0, 0);
   border-right-width: 4px;
   border-left-width: 4px;
   -webkit-border-radius: 6px 2px;
   -webkit-box-shadow:
   inset 0 0 0 0px rgba(112, 112, 112, 0.35),
   inset 0 0 0 4px rgba(112, 112, 112, 0.35);
}
::-webkit-scrollbar-track-piece {
   margin: 4px 0;
}
::-webkit-scrollbar-thumb:hover {
    border-right-width: 3px;
    border-left-width: 3px;
   -webkit-box-shadow:
     inset 0 0 0 0px rgba(128,128,128,0.9),
     inset 0 0 0 4px rgba(128,128,128,0.9);
}
::-webkit-scrollbar-corner {
   background: transparent;
}
.ace_scrollbar-h{
  margin: 0 2px
}

/* Custom syntax highlighting for math.js template expressions */
.ace_support.ace_function {
  color: #d4ffa9 !important;
}

/* Fix bracket highlighting visibility for GitHub Dark theme */
.ace-github-dark .ace_marker-layer .ace_bracket {
  border: 1px solid rgba(255, 255, 255, 0.5) !important;
  border-radius: 0 !important;
  background: none !important;
}

.ace-github-dark .ace_marker-layer .ace_bracket-start {
  border: 1px solid rgba(255, 255, 255, 0.5) !important;
  border-radius: 0 !important;
  background: none !important;
}

/* Fix variable name highlighting visibility for GitHub Dark theme */
.ace-github-dark .ace_marker-layer .ace_selected-word {
  border: none !important;
  border-radius: 0 !important;
  background: rgba(255, 255, 255, 0.2) !important;
}
</style>
