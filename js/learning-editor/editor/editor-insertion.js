import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { supabase } from "../core/supabase-config.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   レイアウト・画像編集機能
===================================== */

function initializePageCanvas() {
    let pageContent = dom.documentEditor.querySelector(":scope > .page-content-inner");

    if (!pageContent) {
        const legacyContent = dom.documentEditor.innerHTML;
        pageContent = document.createElement("div");
        pageContent.className = "page-content-inner";
        pageContent.dataset.metaxerDocument = "1";
        pageContent.dataset.placeholder = "ここから教材を作成しましょう。文章を入力して、自由に改行できます。";
        pageContent.innerHTML = legacyContent;
        dom.documentEditor.replaceChildren(pageContent);
    }

    const width = pageContent.dataset.pageWidth || "760";
    const spacing = pageContent.dataset.lineSpacing || "1.8";
    if (pageContent.dataset.paperSize) dom.paperSizeSelect.value = pageContent.dataset.paperSize;
    if (pageContent.dataset.paperWidth && pageContent.dataset.paperHeight) {
        dom.orientationSelect.value = Number(pageContent.dataset.paperWidth) > Number(pageContent.dataset.paperHeight) ? 'landscape' : 'portrait';
        if (pageContent.dataset.paperSize === 'custom') {
            customPageWidth.value = pageContent.dataset.paperWidth;
            customPageHeight.value = pageContent.dataset.paperHeight;
        }
    }

    dom.pageWidthSelect.value = ["640", "760", "900", "100%"].includes(width)
        ? width : "760";
    dom.lineSpacingSelect.value = ["1.4", "1.6", "1.8", "2", "2.2", "2.5"].includes(spacing)
        ? spacing : "1.8";

    applyPageLayout();
    if (pageContent.dataset.paperWidth) {
        pageContent.style.maxWidth = `${pageContent.dataset.paperWidth}px`;
        pageContent.style.minHeight = `${pageContent.dataset.paperHeight || 500}px`;
    }
    normalizeImageObjects();
    globalThis.normalizeEditorObjects();
}

function getPageContent() {
    return dom.documentEditor.querySelector(":scope > .page-content-inner");
}

function applyPageLayout() {
    const pageContent = globalThis.getPageContent();
    if (!pageContent) return;

    const width = dom.pageWidthSelect.value;
    const spacing = dom.lineSpacingSelect.value;

    pageContent.dataset.pageWidth = width;
    pageContent.dataset.lineSpacing = spacing;
    pageContent.style.maxWidth = width === "100%" ? "100%" : `${width}px`;
    pageContent.style.lineHeight = spacing;
}

function rememberEditorSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (dom.documentEditor.contains(range.commonAncestorContainer)) {
        state.savedSelection = range.cloneRange();
    }
}

function restoreEditorSelection() {
    dom.documentEditor.focus();

    if (!state.savedSelection) return;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(state.savedSelection);
}

function normalizeImageObjects() {
    dom.documentEditor.querySelectorAll("img").forEach(image => {
        if (image.closest(".editor-image-object")) return;

        const frame = document.createElement("span");
        frame.className = "editor-image-object";
        frame.contentEditable = "false";
        image.parentNode.insertBefore(frame, image);
        frame.appendChild(image);
        decorateImageFrame(frame);
    });

    dom.documentEditor.querySelectorAll(".editor-image-object").forEach(decorateImageFrame);
}

function decorateImageFrame(frame) {
    frame.contentEditable = "false";
    frame.classList.add("editor-image-object");

    const image = frame.querySelector("img");
    if (!image) return;

    image.draggable = false;
    image.alt = image.alt || "教材画像";

    if (!frame.querySelector(".image-resize-handle")) {
        const handle = document.createElement("span");
        handle.className = "image-resize-handle";
        handle.setAttribute("aria-label", "画像サイズ変更");
        frame.appendChild(handle);
    }
}

function clearImageSelection() {
    state.selectedImages.forEach(frame => frame.classList.remove("image-selected"));
    state.selectedImages.clear();
    state.activeImage = null;
}

function selectImage(frame, additive = false) {
    if (!additive) globalThis.clearImageSelection();

    if (state.selectedImages.has(frame)) {
        if (additive) {
            state.selectedImages.delete(frame);
            frame.classList.remove("image-selected");
        }
    } else {
        state.selectedImages.add(frame);
        frame.classList.add("image-selected");
        state.activeImage = frame;
    }
}

function showGuide(axis, position, length, label = "") {
    const line = document.createElement("div");
    line.className = `alignment-guide ${axis}`;
    if (axis === "vertical") {
        line.style.left = `${position}px`;
        line.style.height = `${length}px`;
    } else {
        line.style.top = `${position}px`;
        line.style.width = `${length}px`;
    }
    if (label) line.dataset.label = label;
    dom.alignmentGuides.appendChild(line);
    state.guideElements.push(line);
}

function clearGuides() {
    state.guideElements.forEach(element => element.remove());
    state.guideElements = [];
}

function getEditorCoordinates(frame) {
    const rect = frame.getBoundingClientRect();
    const editorRect = dom.documentEditor.getBoundingClientRect();
    return {
        left: rect.left - editorRect.left + dom.documentEditor.scrollLeft,
        top: rect.top - editorRect.top + dom.documentEditor.scrollTop,
        right: rect.right - editorRect.left + dom.documentEditor.scrollLeft,
        bottom: rect.bottom - editorRect.top + dom.documentEditor.scrollTop,
        width: rect.width,
        height: rect.height
    };
}

function setImagePosition(frame, desiredLeft, desiredTop) {
    const current = getEditorCoordinates(frame);
    const currentLeftOffset = Number.parseFloat(frame.style.left) || 0;
    const currentTopOffset = Number.parseFloat(frame.style.top) || 0;
    const baseLeft = current.left - currentLeftOffset;
    const baseTop = current.top - currentTopOffset;
    frame.style.position = "relative";
    frame.style.left = `${desiredLeft - baseLeft}px`;
    frame.style.top = `${desiredTop - baseTop}px`;
}

function snapImagePosition(frame, proposedLeft, proposedTop) {
    const editorWidth = dom.documentEditor.clientWidth;
    const editorHeight = dom.documentEditor.scrollHeight;
    const current = getEditorCoordinates(frame);
    const width = current.width;
    const height = current.height;
    const snapDistance = 8;
    let left = proposedLeft;
    let top = proposedTop;
    clearGuides();

    const verticalTargets = [
        { value: 0, label: "左端" },
        { value: (editorWidth - width) / 2, label: "中央" },
        { value: editorWidth - width, label: "右端" }
    ];
    const horizontalTargets = [
        { value: 0, label: "上端" },
        { value: (editorHeight - height) / 2, label: "中央" },
        { value: editorHeight - height, label: "下端" }
    ];

    dom.documentEditor.querySelectorAll(".editor-image-object").forEach(other => {
        if (other === frame) return;
        const rect = getEditorCoordinates(other);
        verticalTargets.push(
            { value: rect.left, label: "画像左端" },
            { value: rect.right - width, label: "画像右端" },
            { value: rect.right, label: "画像の右側" },
            { value: rect.left - width, label: "画像の左側" },
            { value: rect.left + (rect.width - width) / 2, label: "画像中央" }
        );
        horizontalTargets.push(
            { value: rect.top, label: "画像上端" },
            { value: rect.bottom - height, label: "画像下端" },
            { value: rect.bottom, label: "画像の下側" },
            { value: rect.top - height, label: "画像の上側" },
            { value: rect.top + (rect.height - height) / 2, label: "画像中央" }
        );
    });

    let bestX = null;
    for (const target of verticalTargets) {
        const distance = Math.abs(left - target.value);
        if (distance <= snapDistance && (!bestX || distance < bestX.distance)) {
            bestX = { ...target, distance };
        }
    }

    let bestY = null;
    for (const target of horizontalTargets) {
        const distance = Math.abs(top - target.value);
        if (distance <= snapDistance && (!bestY || distance < bestY.distance)) {
            bestY = { ...target, distance };
        }
    }

    if (bestX) {
        left = bestX.value;
        showGuide("vertical", bestX.value, editorHeight, bestX.label);
    }
    if (bestY) {
        top = bestY.value;
        showGuide("horizontal", bestY.value, editorWidth, bestY.label);
    }

    return { left, top };
}

function placeCaretAtPoint(x, y) {
    let range = null;

    if (document.caretRangeFromPoint) {
        range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
        const position = document.caretPositionFromPoint(x, y);
        if (position) {
            range = document.createRange();
            range.setStart(position.offsetNode, position.offset);
            range.collapse(true);
        }
    }

    if (!range || !dom.documentEditor.contains(range.commonAncestorContainer)) return;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    state.savedSelection = range.cloneRange();
}

async function insertUploadedImage(file) {
    if (!file || !state.currentBook || !state.currentPageId) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
        alert("PNG・JPEG・WebP・GIF形式の画像を選択してください。");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("画像は5MB以下にしてください。");
        return;
    }

    SaveFunctions.setSaveStatus("画像をアップロードしています...", "saving");

    try {
        const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${state.currentUser.id}/${state.currentBook.id}/${crypto.randomUUID()}.${extension || "png"}`;

        const { error: uploadError } = await supabase.storage
            .from("question-images")
            .upload(path, file, {
                cacheControl: "3600",
                upsert: false,
                contentType: file.type
            });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
            .from("question-images")
            .getPublicUrl(path);

        restoreEditorSelection();

        const frame = document.createElement("span");
        frame.className = "editor-image-object";
        frame.contentEditable = "false";
        frame.dataset.imagePath = path;

        const image = document.createElement("img");
        image.src = publicData.publicUrl;
        image.alt = file.name.replace(/\.[^.]+$/, "") || "教材画像";
        image.style.width = "320px";
        image.style.maxWidth = "100%";

        frame.appendChild(image);
        decorateImageFrame(frame);

        const selection = window.getSelection();
        if (selection && selection.rangeCount && dom.documentEditor.contains(selection.anchorNode)) {
            const content = globalThis.getPageContent();
frame.style.position = "absolute";
frame.style.left = `${Math.max(20, content.clientWidth / 2 - 160)}px`;
frame.style.top = `${Math.max(20, dom.documentEditor.scrollTop + 80)}px`;
content.appendChild(frame);
        } else {
            globalThis.getPageContent().appendChild(frame);
        }

        selectImage(frame);
        SaveFunctions.markDirty();
        globalThis.updateCharacterCount();
        SaveFunctions.setSaveStatus("画像を追加しました", "");
    } catch (error) {
        console.error(error);
        SaveFunctions.setSaveStatus("画像のアップロードに失敗しました", "");
        alert("画像をアップロードできませんでした。Storageの権限と通信状態を確認してください。");
    }
}

// リボンのタブ切り替え
const ribbonTabs = [...document.querySelectorAll(".ribbon-tab")];
const ribbonPanels = [...document.querySelectorAll(".ribbon-panel")];

ribbonTabs.forEach(tab => {
    tab.addEventListener("click", () => {
        ribbonTabs.forEach(item => {
            const active = item === tab;
            item.classList.toggle("active", active);
            item.setAttribute("aria-selected", String(active));
        });
        ribbonPanels.forEach(panel => {
            const active = panel.id === tab.dataset.panel;
            panel.classList.toggle("active", active);
            panel.hidden = !active;
        });
    });
});

dom.insertImageButton.addEventListener("click", () => {
    rememberEditorSelection();
    dom.imageFileInput.click();
});

dom.imageFileInput.addEventListener("change", async () => {
    const file = dom.imageFileInput.files?.[0];
    dom.imageFileInput.value = "";
    if (file) await insertUploadedImage(file);
});

dom.pageWidthSelect.addEventListener("change", () => {
    applyPageLayout();
    SaveFunctions.markDirty();
});

dom.lineSpacingSelect.addEventListener("change", () => {
    applyPageLayout();
    SaveFunctions.markDirty();
});

dom.documentEditor.addEventListener("mouseup", rememberEditorSelection);
dom.documentEditor.addEventListener("keyup", rememberEditorSelection);
dom.documentEditor.addEventListener("input", () => {
    normalizeImageObjects();
});

dom.documentEditor.addEventListener("pointerdown", event => {
    const frame = event.target.closest(".editor-image-object");
    if (!frame || !dom.documentEditor.contains(frame)) {
        if (!event.ctrlKey && !event.metaKey) globalThis.clearImageSelection();
        return;
    }

    const handle = event.target.closest(".image-resize-handle");
    selectImage(frame, event.ctrlKey || event.metaKey);
    event.preventDefault();

    const rect = getEditorCoordinates(frame);
    state.imageDragState = {
        frame,
        mode: handle ? "resize" : "move",
        startX: event.clientX,
        startY: event.clientY,
        startLeft: rect.left,
        startTop: rect.top,
        startWidth: rect.width,
        startHeight: rect.height
    };

    frame.setPointerCapture?.(event.pointerId);
});

document.addEventListener("pointermove", event => {
    if (!state.imageDragState) return;

    const state = state.imageDragState;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;

    if (state.mode === "resize") {
        const nextWidth = Math.max(60, Math.min(dom.documentEditor.clientWidth, state.startWidth + dx));
        state.frame.querySelector("img").style.width = `${nextWidth}px`;
        state.frame.querySelector("img").style.height = "auto";
    } else {
        const proposed = snapImagePosition(
            state.frame,
            state.startLeft + dx,
            state.startTop + dy
        );
        setImagePosition(state.frame, proposed.left, proposed.top);
    }
});

document.addEventListener("pointerup", () => {
    if (!state.imageDragState) return;
    const movedFrame = state.imageDragState.frame;
    state.imageDragState = null;
    clearGuides();
    SaveFunctions.markDirty();
    movedFrame.classList.add("image-selected");
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        globalThis.clearImageSelection();
        clearGuides();
    }
    if ((event.key === "Delete" || event.key === "Backspace") &&
        state.selectedImages.size > 0 &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        event.preventDefault();
        state.selectedImages.forEach(frame => frame.remove());
        globalThis.clearImageSelection();
        SaveFunctions.markDirty();
        globalThis.updateCharacterCount();
    }
});

function arrangeSelectedImages(alignment) {
    const frames = [...state.selectedImages].filter(frame => frame.isConnected);
    if (!frames.length) {
        alert("画像をクリックして選択してください。Ctrlキーを押しながら複数選択できます。");
        return;
    }

    frames.forEach(frame => {
        frame.style.position = "relative";
        const width = getEditorCoordinates(frame).width;
        if (alignment === "left") setImagePosition(frame, 0, getEditorCoordinates(frame).top);
        if (alignment === "center") {
            setImagePosition(frame, (dom.documentEditor.clientWidth - width) / 2, getEditorCoordinates(frame).top);
        }
        if (alignment === "right") {
            setImagePosition(frame, dom.documentEditor.clientWidth - width, getEditorCoordinates(frame).top);
        }
    });

    SaveFunctions.markDirty();
    clearGuides();
}

document.getElementById("alignLeftButton").addEventListener("click", () => arrangeSelectedImages("left"));
document.getElementById("alignCenterButton").addEventListener("click", () => arrangeSelectedImages("center"));
document.getElementById("alignRightButton").addEventListener("click", () => arrangeSelectedImages("right"));

document.getElementById("distributeImagesButton").addEventListener("click", () => {
    const frames = [...state.selectedImages].filter(frame => frame.isConnected)
        .sort((a, b) => getEditorCoordinates(a).left - getEditorCoordinates(b).left);

    if (frames.length < 3) {
        alert("等間隔配置には画像を3つ以上選択してください。Ctrlキーを押しながら選択できます。");
        return;
    }

    const first = getEditorCoordinates(frames[0]);
    const last = getEditorCoordinates(frames[frames.length - 1]);
    const totalWidth = frames.reduce((sum, frame) => sum + getEditorCoordinates(frame).width, 0);
    const gap = (last.right - first.left - totalWidth) / (frames.length - 1);
    let cursor = first.left;

    frames.forEach(frame => {
        const rect = getEditorCoordinates(frame);
        setImagePosition(frame, cursor, rect.top);
        cursor += rect.width + gap;
    });

    SaveFunctions.markDirty();
});

function insertAtSelection(node) {
    const range = restoreRangeForFeature();
    if (range) {
        range.deleteContents();
        range.insertNode(node);
        const spacer = document.createElement('p');
        spacer.append(document.createElement('br'));
        node.after(spacer);
    } else {
        globalThis.getPageContent().append(node);
    }
    SaveFunctions.markDirty();
}

document.getElementById('insertTableButton').addEventListener('click', () => {
    const rows = Math.max(1, Math.min(30, Number(prompt('行数（1〜30）', '3')) || 0));
    const cols = Math.max(1, Math.min(20, Number(prompt('列数（1〜20）', '3')) || 0));
    if (!rows || !cols) return;
    const table = document.createElement('table');
    table.setAttribute('border', '1');
    const body = document.createElement('tbody');
    for (let r = 0; r < rows; r++) {
        const tr = document.createElement('tr');
        for (let col = 0; col < cols; col++) {
            const td = document.createElement('td');
            td.contentEditable = 'true';
            td.innerHTML = '<br>';
            tr.append(td);
        }
        body.append(tr);
    }
    table.append(body);
    const wrapper = document.createElement('div');
    wrapper.className = 'table-object';
    wrapper.contentEditable = 'false';
    wrapper.style.width = `${Math.max(220, cols * 90)}px`;
    wrapper.style.minHeight = `${Math.max(70, rows * 38)}px`;
    wrapper.append(table);
    insertAtSelection(wrapper);
    const wr = wrapper.getBoundingClientRect(), pr = globalThis.getPageContent().getBoundingClientRect();
    wrapper.style.left = `${wr.left - pr.left + globalThis.getPageContent().scrollLeft}px`;
    wrapper.style.top = `${wr.top - pr.top + globalThis.getPageContent().scrollTop}px`;
    globalThis.decorateObject(wrapper);
    SaveFunctions.markDirty();
});

const tableOps = document.createElement('div');
globalThis.tableOps.className = 'table-quick-actions';
globalThis.tableOps.innerHTML = '<span>表の編集：</span><button type="button" data-table-op="row+">行＋</button><button type="button" data-table-op="row-">行－</button><button type="button" data-table-op="col+">列＋</button><button type="button" data-table-op="col-">列－</button><button type="button" data-table-op="merge">選択セル結合</button><button type="button" data-table-op="split">セル分割</button><button type="button" data-table-op="border">罫線切替</button>';
document.querySelector('.document-area').insertBefore(globalThis.tableOps, document.querySelector('.document-footer'));
globalThis.tableOps.addEventListener('click', e => {
    const op = e.target.dataset.tableOp;
    if (!op) return;
    const sel = window.getSelection();
    const cell = sel?.anchorNode?.nodeType === 1 ? sel.anchorNode.closest('td,th') : sel?.anchorNode?.parentElement?.closest('td,th');
    if (!cell) return alert('操作する表のセル内にカーソルを置いてください。');
    const tr = cell.parentElement, table = cell.closest('table');
    if (op === 'row+') {
        const row = table.insertRow(tr.rowIndex);
        for (let i = 0; i < table.rows[0].cells.length; i++) {
            const td = row.insertCell();
            td.contentEditable = 'true';
            td.innerHTML = '<br>';
        }
    }
    if (op === 'row-') { if (table.rows.length > 1) table.deleteRow(tr.rowIndex); }
    if (op === 'col+') {
        for (const row of table.rows) {
            const td = row.insertCell(cell.cellIndex);
            td.contentEditable = 'true';
            td.innerHTML = '<br>';
        }
    }
    if (op === 'col-') { if (tr.cells.length > 1) for (const row of table.rows) row.deleteCell(cell.cellIndex); }
    if (op === 'merge') {
        const selected = [...table.querySelectorAll('td.selected-cell,th.selected-cell')];
        if (selected.length < 2) return alert('結合するセルを複数選択してください（Shift+クリック）。');
        if (selected.some(x => x.parentElement !== selected[0].parentElement)) return alert('結合できるのは同じ行のセルです。');
        selected.sort((a, b) => a.cellIndex - b.cellIndex);
        if (selected.some((x, i) => i && x.cellIndex !== selected[i - 1].cellIndex + 1)) return alert('隣り合ったセルを選択してください。');
        const first = selected[0];
        first.colSpan = selected.reduce((n, x) => n + x.colSpan, 0);
        selected.slice(1).forEach(x => x.remove());
    }
    if (op === 'split') {
        if (cell.colSpan > 1) {
            const n = cell.colSpan;
            cell.colSpan = 1;
            for (let i = 1; i < n; i++) {
                const td = tr.insertCell(cell.cellIndex + i);
                td.contentEditable = 'true';
                td.innerHTML = '<br>';
            }
        }
        if (cell.rowSpan > 1) {
            const n = cell.rowSpan;
            cell.rowSpan = 1;
            for (let i = 1; i < n; i++) {
                const target = table.rows[Math.min(table.rows.length - 1, tr.rowIndex + i)];
                const td = target.insertCell(cell.cellIndex);
                td.contentEditable = 'true';
                td.innerHTML = '<br>';
            }
        }
    }
    if (op === 'border') {
        const style = cell.style.borderStyle === 'none' ? 'solid' : 'none';
        table.querySelectorAll('td,th').forEach(x => {
            x.style.borderStyle = style;
            x.style.borderWidth = '1px';
        });
    }
    SaveFunctions.markDirty();
});
dom.documentEditor.addEventListener('click', e => {
    const cell = e.target.closest('td,th');
    if (!cell) return;
    if (!e.shiftKey) dom.documentEditor.querySelectorAll('.selected-cell').forEach(x => x.classList.remove('selected-cell'));
    cell.classList.toggle('selected-cell');
    globalThis.tableOps.classList.add('visible');
});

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

globalThis.initializePageCanvas = initializePageCanvas;
globalThis.getPageContent = getPageContent;
globalThis.clearImageSelection = clearImageSelection;
globalThis.tableOps = tableOps;
