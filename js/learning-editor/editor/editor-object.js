import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   移動・サイズ変更・回転可能なオブジェクト
   （図形・テキストボックス・表・数式）
===================================== */

function normalizeEditorObjects() {
    dom.documentEditor.querySelectorAll('.editor-object').forEach(el => {
        globalThis.decorateObject(el);
        el.classList.remove('selected');
    });
}

function decorateObject(el) {
    el.classList.add('editor-object');
    el.dataset.object = '1';
    if (!el.querySelector('.object-controls')) {
        const controls = document.createElement('span');
        controls.className = 'object-controls';
        controls.contentEditable = 'false';
        const rot = document.createElement('span');
        rot.className = 'object-rotate-handle';
        rot.title = '回転';
        const size = document.createElement('span');
        size.className = 'object-resize-handle';
        size.title = 'サイズ変更';
        controls.append(rot, size);
        el.append(controls);
    }
}

function addObject(el) {
    const content = globalThis.getPageContent();
    el.style.left = `${Math.max(0, content.clientWidth / 2 - 70)}px`;
    el.style.top = `${Math.max(10, dom.documentEditor.scrollTop + 80)}px`;
    content.append(el);
    globalThis.decorateObject(el);
    globalThis.selectObject(el);
    SaveFunctions.markDirty();
}

function selectObject(el) {
    document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
    state.activeObject = el;
    el.classList.add('selected');
}

document.getElementById('insertShapeButton').addEventListener('click', () => {
    const choice = prompt('図形を選択：rect（四角）/ rounded（角丸）/ circle（円）/ ellipse（楕円）/ triangle（三角）/ line（線）/ arrow（矢印）/ star（星）', 'rect');
    if (!choice) return;
    const map = {
        rect: '', rounded: 'rounded', circle: 'circle', ellipse: 'ellipse',
        triangle: 'triangle', line: 'line', arrow: 'arrow', star: 'star',
        diamond: 'diamond', pentagon: 'pentagon', hexagon: 'hexagon', cloud: 'cloud', callout: 'callout'
    };
    if (!(choice in map)) return alert('対応する図形名を入力してください。');
    const el = document.createElement('div');
    el.className = 'shape ' + map[choice];
    el.contentEditable = 'false';
    el.style.width = choice === 'line' ? '180px' : '140px';
    el.style.height = choice === 'line' ? '3px' : '90px';
    if (choice === 'arrow') el.textContent = '➜';
    if (choice === 'star') {
        el.style.background = 'transparent';
        el.style.border = '0';
        el.style.fontSize = '88px';
        el.textContent = '★';
        el.style.color = '#ed762b';
    }
    if (choice === 'triangle') el.style.height = '95px';
    if (['diamond', 'pentagon', 'hexagon'].includes(choice)) el.classList.add(choice);
    if (choice === 'cloud') {
        el.textContent = '☁';
        el.style.background = 'transparent';
        el.style.border = '0';
        el.style.fontSize = '100px';
    }
    if (choice === 'callout') {
        el.textContent = '吹き出し';
        el.style.borderRadius = '18px';
        el.style.padding = '18px';
        el.style.background = '#fff4d6';
        el.style.border = '2px solid #bd8b32';
    }
    globalThis.addObject(el);
});

document.getElementById('insertTextBoxButton').addEventListener('click', () => {
    const el = document.createElement('div');
    el.className = 'textbox';
    el.contentEditable = 'false';
    const editable = document.createElement('div');
    editable.className = 'textbox-content';
    editable.contentEditable = 'true';
    editable.textContent = 'テキストを入力';
    el.append(editable);
    el.style.width = '240px';
    el.style.height = '100px';
    globalThis.addObject(el);
    editable.focus();
});

document.getElementById('insertLinkButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('insertLinkButton').addEventListener('click', () => {
    const range = restoreRangeForFeature();
    if (!range || range.collapsed) return alert('リンクにする文字を選択してください。');
    const url = prompt('リンク先URLまたは #ページ内ID を入力してください。');
    if (!url) return;
    document.execCommand('createLink', false, url);
    SaveFunctions.markDirty();
});

document.getElementById('insertSymbolButton').addEventListener('click', () => {
    const symbol = prompt('挿入する記号を入力してください。例：数学 ∑ √ π ≠ ± × ÷、単位 ℃ ㎝ ㎡、環境依存文字 ㈱ ①', '√');
    if (!symbol) return;
    const text = document.createTextNode(symbol);
    insertAtSelection(text);
});

    const obj = e.target.closest('.editor-object');
    if (!obj || !dom.documentEditor.contains(obj)) {
        document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
        state.activeObject = null;
        return;
    }
    if (e.target.closest('.object-controls') && e.target.closest('.object-rotate-handle')) {
        globalThis.selectObject(obj);
        state.objectGesture = {
            obj,
            mode: 'rotate',
            startX: e.clientX,
            startY: e.clientY,
            startRotation: Number(obj.dataset.rotation || 0)
        };
        e.preventDefault();
        return;
    }
    if (e.target.closest('.object-resize-handle')) {
        globalThis.selectObject(obj);
        state.objectGesture = {
            obj,
            mode: 'resize',
            startX: e.clientX,
            startY: e.clientY,
            width: obj.offsetWidth,
            height: obj.offsetHeight,
            startFontSize: Number(obj.dataset.formulaSize || 24)
        };
        e.preventDefault();
        return;
    }
    if (obj.classList.contains('table-object') && e.target.closest('td,th')) return;
    if (!obj.classList.contains('textbox') || !e.target.closest('.textbox-content')) {
        globalThis.selectObject(obj);
        state.objectGesture = {
            obj,
            mode: 'move',
            startX: e.clientX,
            startY: e.clientY,
            left: parseFloat(obj.style.left) || 0,
            top: parseFloat(obj.style.top) || 0
        };
        e.preventDefault();
    }
;

document.addEventListener('pointermove', e => {
    if (!state.objectGesture) return;
    const g = state.objectGesture;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (g.mode === 'move') {
        g.obj.style.left = `${g.left + dx}px`;
        g.obj.style.top = `${g.top + dy}px`;
    } else if (g.mode === 'resize') {
        if (g.obj.classList.contains('formula-object')) {
            const renderBox = g.obj.querySelector('.formula-render');
            const nextFontSize = Math.max(12, Math.min(96, (g.startFontSize || 24) + dx * 0.15));
            g.obj.dataset.formulaSize = String(Math.round(nextFontSize));
            if (renderBox) renderBox.style.fontSize = `${nextFontSize}px`;
        } else {
            g.obj.style.width = `${Math.max(40, g.width + dx)}px`;
            g.obj.style.height = `${Math.max(28, g.height + dy)}px`;
        }
    } else {
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        const rotation = g.startRotation + angle;
        g.obj.dataset.rotation = rotation;
        g.obj.style.transform = `rotate(${rotation}deg)`;
    }
});

document.addEventListener('pointerup', () => {
    if (state.objectGesture) {
        state.objectGesture = null;
        SaveFunctions.markDirty();
    }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
        state.activeObject = null;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') &&
        state.activeObject &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) &&
        !state.activeObject.classList.contains('textbox')) {
        e.preventDefault();
        state.activeObject.remove();
        state.activeObject = null;
        SaveFunctions.markDirty();
    }
});

// 既存画像と追加オブジェクトの選択をページ切替時に整理
const previousRenderCurrentPage = globalThis.renderCurrentPage;
globalThis.renderCurrentPage = function () {
    previousRenderCurrentPage();
    state.activeObject = null;
    globalThis.tableOps.classList.remove('visible');
    document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
    const hasNumber = !!globalThis.getPageContent()?.querySelector('.editor-page-number');
    dom.showPageNumberToggle.checked = hasNumber;
    dom.pageNumberDisplay.hidden = !hasNumber;
    dom.pageNumberDisplay.textContent = hasNumber
        ? `PAGE ${String(state.currentPages.find(p => p.id === state.currentPageId)?.page_number || 1).padStart(2, '0')}`
        : '';
};

globalThis.normalizeEditorObjects = normalizeEditorObjects;
globalThis.decorateObject = decorateObject;
globalThis.addObject = addObject;
globalThis.selectObject = selectObject;
