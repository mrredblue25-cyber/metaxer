import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

const paperSizes = { A4: [794, 1123], B5: [709, 1001], A5: [559, 794], Letter: [816, 1056] };

function applyPaperSize() {
    const content = globalThis.getPageContent();
    if (!content) return;
    let [w, h] = paperSizes[dom.paperSizeSelect.value] || [
        Number(document.getElementById('customPageWidth').value) || 760,
        Number(document.getElementById('customPageHeight').value) || 1075
    ];
    if (dom.paperSizeSelect.value === 'custom') {
        w = Math.max(200, Math.min(3000, w));
        h = Math.max(200, Math.min(3000, h));
    }
    if (dom.orientationSelect.value === 'landscape') [w, h] = [h, w];
    content.style.maxWidth = `${w}px`;
    content.style.minHeight = `${h}px`;
    content.dataset.paperSize = dom.paperSizeSelect.value;
    content.dataset.paperWidth = w;
    content.dataset.paperHeight = h;
    SaveFunctions.markDirty();
}
document.getElementById('applyPageSizeButton').addEventListener('click', applyPaperSize);
dom.paperSizeSelect.addEventListener('change', () => {
    if (dom.paperSizeSelect.value === 'custom') {
        document.getElementById('customPageWidth').value = 760;
        document.getElementById('customPageHeight').value = 1075;
    }
});

// ふりがな

function addFurigana() {
    const range = editorRange();
    if (!range || range.collapsed || !dom.documentEditor.contains(range.commonAncestorContainer)) {
        return alert('ふりがなを付ける文字を選択してください。');
    }
    const base = range.toString();
    const reading = prompt(`「${base}」のふりがなを入力してください。`);
    if (!reading) return;
    const ruby = document.createElement('ruby');
    ruby.append(document.createTextNode(base));
    const rt = document.createElement('rt');
    rt.textContent = reading;
    ruby.append(rt);
    range.deleteContents();
    range.insertNode(ruby);
    const sel = window.getSelection();
    sel.removeAllRanges();
    const after = document.createRange();
    after.setStartAfter(ruby);
    after.collapse(true);
    sel.addRange(after);
    state.savedRange = after.cloneRange();
    SaveFunctions.markDirty();
}
document.getElementById('furiganaButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('furiganaButton').addEventListener('click', addFurigana);
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        if (!dom.documentEditor.contains(document.activeElement) && document.activeElement !== dom.documentEditor) return;
        e.preventDefault();
        state.furiganaArmed = true;
        clearTimeout(state.furiganaTimer);
        state.furiganaTimer = setTimeout(() => state.furiganaArmed = false, 5000);
    } else if (state.furiganaArmed && e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        state.furiganaArmed = false;
        clearTimeout(state.furiganaTimer);
        addFurigana();
    }
});

/* 表の挿入
   PAGE 01 を A4 固定 + フォントサイズ・行間の数値入力
===================================== */

function enforceCoverA4IfFirstPage() {
    const page = state.currentPages.find(p => p.id === state.currentPageId);
    const content = globalThis.getPageContent();
    if (!page || !content) return;

    if (page.page_number === 1) {
        content.style.maxWidth = "794px";
        content.style.width = "794px";
        content.style.minHeight = "1123px";
        content.dataset.paperSize = "A4";
        content.dataset.paperWidth = "794";
        content.dataset.paperHeight = "1123";
        dom.paperSizeSelect.value = "A4";
        dom.orientationSelect.value = "portrait";
    } else {
        content.style.width = "100%";
    }
}

// ページ描画時に 1ページ目ならA4固定を適用
const prevRenderForA4 = globalThis.renderCurrentPage;
globalThis.renderCurrentPage = function () {
    prevRenderForA4();
    enforceCoverA4IfFirstPage();
};

// フォントサイズの数値入力（px）

if (dom.fontSizeInput) {
    dom.fontSizeInput.addEventListener("mousedown", () => {
        state.savedRange = saveSelection();
    });
    dom.fontSizeInput.addEventListener("change", () => {
        const px = Math.max(8, Math.min(120, Number(dom.fontSizeInput.value) || 16));
        dom.fontSizeInput.value = px;
        dom.documentEditor.focus();
        restoreSelection(state.savedRange);

        const sel = window.getSelection();
        if (sel && sel.rangeCount && !sel.isCollapsed) {
            const range = sel.getRangeAt(0);
            const span = document.createElement("span");
            span.style.fontSize = `${px}px`;
            span.appendChild(range.extractContents());
            range.insertNode(span);
            sel.removeAllRanges();
            const next = document.createRange();
            next.selectNodeContents(span);
            sel.addRange(next);
            state.savedRange = next.cloneRange();
        } else {
            dom.documentEditor.style.fontSize = `${px}px`;
        }
        SaveFunctions.markDirty();
    });
}

// 行間の数値入力

if (dom.lineSpacingInput) {
    dom.lineSpacingInput.addEventListener("input", () => {
        const val = Math.max(0.8, Math.min(4, Number(dom.lineSpacingInput.value) || 1.8));
        const content = globalThis.getPageContent();
        if (!content) return;
        content.dataset.lineSpacing = String(val);
        content.style.lineHeight = String(val);
        SaveFunctions.markDirty();
    });
}
/* =====================================
   図形の色変更（塗りつぶし・枠線）
===================================== */

function applyShapeColor(type, color) {
    const targets = getSelectedCanvasItems();
    if (!targets.length) return;

    targets.forEach(el => {
        if (!el.classList.contains("shape")) return;
        if (type === "fill") {
            if (el.classList.contains("star") || el.classList.contains("cloud") || el.classList.contains("arrow")) {
                el.style.color = color;
            } else {
                el.style.backgroundColor = color;
            }
        } else if (type === "border") {
            el.style.borderColor = color;
        }
    });
    SaveFunctions.markDirty();
}

dom.shapeFillColor?.addEventListener("input", () => applyShapeColor("fill", dom.shapeFillColor.value));
dom.shapeBorderColor?.addEventListener("input", () => applyShapeColor("border", dom.shapeBorderColor.value));

/* =====================================
   複数選択・右クリック範囲選択・グループ化
===================================== */


