import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   文字数
===================================== */

function updateCharacterCount() {
    const text = dom.documentEditor.innerText || "";
    const count = text.replace(/\s/g, "").length;

    dom.characterCount.textContent = `${count} 文字`;
}

/* =====================================
   書式ツール
===================================== */

function restoreSelection(range) {
    if (!range) return;

    const selection = window.getSelection();

    selection.removeAllRanges();
    selection.addRange(range);
}

function saveSelection() {
    const selection = window.getSelection();

    if (!selection || selection.rangeCount === 0) return null;

    const range = selection.getRangeAt(0);

    if (!dom.documentEditor.contains(range.commonAncestorContainer)) {
        return null;
    }

    return range.cloneRange();
}

document.querySelectorAll("[data-command]").forEach(button => {
    button.addEventListener("mousedown", event => {
        event.preventDefault();
        state.savedRange = saveSelection();
    });

    button.addEventListener("click", () => {
        dom.documentEditor.focus();

        restoreSelection(state.savedRange);

        const command = button.dataset.command;

        document.execCommand(command, false, null);

        state.savedRange = saveSelection();

        globalThis.updateCharacterCount();
        SaveFunctions.markDirty();
    });
});


/* =====================================
   フォント・文字サイズ
===================================== */

function applyEditorCommand(command, value = null) {
    dom.documentEditor.focus();
    restoreSelection(state.savedRange);
    document.execCommand(command, false, value);
    state.savedRange = saveSelection();
    globalThis.updateCharacterCount();
    SaveFunctions.markDirty();
}

[dom.fontFamilySelect, dom.fontSizeSelect].forEach(control => {
    control.addEventListener("mousedown", () => {
        state.savedRange = saveSelection();
    });
});

dom.fontFamilySelect.addEventListener("change", () => {
    applyEditorCommand("fontName", dom.fontFamilySelect.value);
});

dom.fontSizeSelect.addEventListener("change", () => {
    applyEditorCommand("fontSize", dom.fontSizeSelect.value);
});

/* =====================================
   文字色
===================================== */

dom.textColor.addEventListener("mousedown", () => {
    state.savedRange = saveSelection();
});

dom.textColor.addEventListener("input", () => {
    dom.documentEditor.focus();
    restoreSelection(state.savedRange);

    document.execCommand(
        "foreColor",
        false,
        dom.textColor.value
    );

    state.savedRange = saveSelection();

    SaveFunctions.markDirty();
});

/* =====================================
   元に戻す・やり直す
===================================== */

document.getElementById("undoButton")
    .addEventListener("mousedown", event => event.preventDefault());

document.getElementById("undoButton")
    .addEventListener("click", () => {
        dom.documentEditor.focus();
        document.execCommand("undo");
        SaveFunctions.markDirty();
        globalThis.updateCharacterCount();
    });

document.getElementById("redoButton")
    .addEventListener("mousedown", event => event.preventDefault());

document.getElementById("redoButton")
    .addEventListener("click", () => {
        dom.documentEditor.focus();
        document.execCommand("redo");
        SaveFunctions.markDirty();
        globalThis.updateCharacterCount();
    });

/* =====================================
   入力イベント
===================================== */

dom.documentEditor.addEventListener("input", () => {
    globalThis.updateCharacterCount();
    SaveFunctions.markDirty();
});

dom.pageTitle.addEventListener("input", SaveFunctions.markDirty);
dom.bookTitle.addEventListener("input", SaveFunctions.markDirty);

/* =====================================
   Enterキー：1回につき1つの改行を挿入
===================================== */

dom.documentEditor.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;

    event.preventDefault();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (!dom.documentEditor.contains(range.commonAncestorContainer)) return;
    if (range.commonAncestorContainer === dom.documentEditor) {
        const pageContent = globalThis.getPageContent();
        range.selectNodeContents(pageContent);
        range.collapse(false);
    }

    range.deleteContents();
    const lineBreak = document.createElement("br");
    range.insertNode(lineBreak);
    const nextRange = document.createRange();
    nextRange.setStartAfter(lineBreak);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    state.savedRange = nextRange.cloneRange();
    globalThis.updateCharacterCount();
    SaveFunctions.markDirty();
});

/* =====================================
   貼り付け
===================================== */

dom.documentEditor.addEventListener("paste", event => {
    event.preventDefault();

    const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    const escapeHtml = value => value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;");
    const html = text.split("\n").map(escapeHtml).join("<br>");

    document.execCommand("insertHTML", false, html);
    globalThis.updateCharacterCount();
    SaveFunctions.markDirty();
});

/* =====================================
   ボタンイベント
===================================== */

document.getElementById("newBookButton")
    .addEventListener("click", globalThis.openBookModal);

document.getElementById("welcomeNewBookButton")
    .addEventListener("click", globalThis.openBookModal);

document.getElementById("closeModalButton")
    .addEventListener("click", globalThis.closeBookModal);

dom.bookModal.addEventListener("click", event => {
    if (event.target === dom.bookModal) {
        globalThis.closeBookModal();
    }
});

dom.newBookSubject.addEventListener("change", updateUnitOptions);
dom.newBookGrade.addEventListener("change", updateUnitOptions);

dom.bookForm.addEventListener("submit", createBook);

document.getElementById("addPageButton")
    .addEventListener("click", globalThis.addPage);

dom.saveButton.addEventListener("click", async () => {
    const saved = await SaveFunctions.saveCurrentPage();

    if (saved) {
        await loadBooks();
    }
});

dom.publishButton.addEventListener("click", globalThis.togglePublish);

/* =====================================
   ページを離れるときの警告
===================================== */

window.addEventListener("beforeunload", event => {
    if (!state.isDirty) return;

    event.preventDefault();
    event.returnValue = "";
});

globalThis.updateCharacterCount = updateCharacterCount;
