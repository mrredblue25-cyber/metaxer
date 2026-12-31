import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

function getSelectedCanvasItems() {
    return [...state.multiSelectedItems].filter(el => el && el.isConnected);
}

function clearMultiSelection() {
    state.multiSelectedItems.forEach(el => {
        el.classList.remove("selected", "image-selected");
    });
    state.multiSelectedItems.clear();
}

function selectCanvasItemWithGroup(item, additive = false) {
    if (!additive) clearMultiSelection();

    const groupId = item.dataset.groupId;
    const targets = groupId
        ? [...globalThis.getPageContent().querySelectorAll(`[data-group-id="${groupId}"]`)]
        : [item];

    targets.forEach(el => {
        state.multiSelectedItems.add(el);
        if (el.classList.contains("editor-image-object")) {
            el.classList.add("image-selected");
        } else {
            el.classList.add("selected");
        }
    });
}

// グループ化
function groupSelectedItems() {
    const items = getSelectedCanvasItems();
    if (items.length < 2) {
        alert("グループ化するには、右クリック＋ドラッグで2つ以上のアイテムを囲んでください。");
        return;
    }
    const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    items.forEach(el => {
        el.dataset.groupId = groupId;
    });
    SaveFunctions.markDirty();
}

// グループ解除
function ungroupSelectedItems() {
    const items = getSelectedCanvasItems();
    if (!items.length) return;
    items.forEach(el => {
        delete el.dataset.groupId;
    });
    SaveFunctions.markDirty();
}

document.getElementById("groupObjectsButton")?.addEventListener("click", groupSelectedItems);
document.getElementById("ungroupObjectsButton")?.addEventListener("click", ungroupSelectedItems);

// Ctrl+G でグループ化
document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        if (getSelectedCanvasItems().length >= 2) {
            e.preventDefault();
            groupSelectedItems();
        }
    }
});

// 右クリックメニューを抑止（キャンバス内のドラッグ選択用）
dom.documentEditor.addEventListener("contextmenu", e => {
    if (state.marqueeState?.moved) {
        e.preventDefault();
    }
});

// 右クリック＋ドラッグで紫の選択ボックスを表示
dom.documentEditor.addEventListener("pointerdown", e => {
    // 右ボタン(button === 2) かつ オブジェクトの上ではない場所
    if (e.button !== 2) return;
    if (e.target.closest(".editor-object, .editor-image-object")) return;

    const content = globalThis.getPageContent();
    if (!content) return;

    e.preventDefault();
    clearMultiSelection();

    const contentRect = content.getBoundingClientRect();
    const startX = e.clientX - contentRect.left + content.scrollLeft;
    const startY = e.clientY - contentRect.top + content.scrollTop;

    const box = document.createElement("div");
    box.className = "selection-marquee";
    box.style.left = `${startX}px`;
    box.style.top = `${startY}px`;
    box.style.width = "0px";
    box.style.height = "0px";
    content.appendChild(box);

    state.marqueeState = { box, startX, startY, moved: false };
});

document.addEventListener("pointermove", e => {
    if (!state.marqueeState) return;
    const content = globalThis.getPageContent();
    if (!content) return;

    const contentRect = content.getBoundingClientRect();
    const curX = e.clientX - contentRect.left + content.scrollLeft;
    const curY = e.clientY - contentRect.top + content.scrollTop;

    const left = Math.min(state.marqueeState.startX, curX);
    const top = Math.min(state.marqueeState.startY, curY);
    const width = Math.abs(curX - state.marqueeState.startX);
    const height = Math.abs(curY - state.marqueeState.startY);

    if (width > 4 || height > 4) state.marqueeState.moved = true;

    state.marqueeState.box.style.left = `${left}px`;
    state.marqueeState.box.style.top = `${top}px`;
    state.marqueeState.box.style.width = `${width}px`;
    state.marqueeState.box.style.height = `${height}px`;
});

document.addEventListener("pointerup", () => {
    if (!state.marqueeState) return;

    const content = globalThis.getPageContent();
    const boxRect = state.marqueeState.box.getBoundingClientRect();
    state.marqueeState.box.remove();
    const didMove = state.marqueeState.moved;
    state.marqueeState = null;

    if (!didMove || !content) return;

    // 囲んだ範囲と重なるアイテムをすべて選択
    const candidates = content.querySelectorAll(".editor-object, .editor-image-object");
    let count = 0;
    candidates.forEach(el => {
        const r = el.getBoundingClientRect();
        const intersects =
            r.left < boxRect.right &&
            r.right > boxRect.left &&
            r.top < boxRect.bottom &&
            r.bottom > boxRect.top;
        if (intersects) {
            selectCanvasItemWithGroup(el, true);
            count++;
        }
    });

    if (count >= 2) {
        groupSelectedItems();
    }
});


