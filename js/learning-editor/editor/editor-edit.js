import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   追加編集機能（書式・検索・挿入・レイアウト）
===================================== */

function editorRange() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && dom.documentEditor.contains(sel.anchorNode)) return sel.getRangeAt(0).cloneRange();
    return state.savedSelection || null;
}

function restoreRangeForFeature() {
    const range = editorRange();
    if (!range) { dom.documentEditor.focus(); return null; }
    dom.documentEditor.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return range;
}

function runFeatureCommand(command, value = null) {
    restoreRangeForFeature();
    document.execCommand(command, false, value);
    rememberEditorSelection();
    globalThis.updateCharacterCount();
    SaveFunctions.markDirty();
}

document.querySelectorAll('[data-align]').forEach(button => button.addEventListener('mousedown', e => e.preventDefault()));
document.querySelectorAll('[data-align]').forEach(button => button.addEventListener('click', () => runFeatureCommand('justify' + button.dataset.align[0].toUpperCase() + button.dataset.align.slice(1))));
document.getElementById('highlightButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('highlightButton').addEventListener('click', () => {
    restoreRangeForFeature();
    const color = prompt('蛍光ペンの色を入力してください（例：#ffff00）', '#ffff00');
    if (!color) return;
    if (document.queryCommandSupported?.('hiliteColor')) document.execCommand('hiliteColor', false, color);
    else document.execCommand('backColor', false, color);
    rememberEditorSelection();
    SaveFunctions.markDirty();
});
document.getElementById('bulletListButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('bulletListButton').addEventListener('click', () => runFeatureCommand('insertUnorderedList'));
document.getElementById('numberListButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('numberListButton').addEventListener('click', () => runFeatureCommand('insertOrderedList'));
document.getElementById('indentButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('indentButton').addEventListener('click', () => runFeatureCommand('indent'));
document.getElementById('outdentButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('outdentButton').addEventListener('click', () => runFeatureCommand('outdent'));

// 検索・置換
function findTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            return node.nodeValue && node.nodeValue.length && !node.parentElement.closest('script,style,rt')
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_REJECT;
        }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
}

document.getElementById('findNextButton').addEventListener('click', () => {
    const term = document.getElementById('findText').value;
    if (!term) return alert('検索する文字を入力してください。');
    const nodes = findTextNodes(globalThis.getPageContent());
    const all = [];
    nodes.forEach(node => {
        let from = 0, at;
        while ((at = node.nodeValue.indexOf(term, from)) !== -1) {
            all.push({ node, at });
            from = at + term.length;
        }
    });
    if (!all.length) return alert('見つかりませんでした。');
    const hit = all[state.lastSearchIndex++ % all.length];
    const range = document.createRange();
    range.setStart(hit.node, hit.at);
    range.setEnd(hit.node, hit.at + term.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    state.savedRange = range.cloneRange();
    dom.documentEditor.focus();
});

document.getElementById('replaceOneButton').addEventListener('click', () => {
    const term = document.getElementById('findText').value;
    const replacement = document.getElementById('replaceText').value;
    if (!term) return alert('検索する文字を入力してください。');
    const range = editorRange();
    if (range && range.toString() === term) {
        range.deleteContents();
        range.insertNode(document.createTextNode(replacement));
    } else {
        document.getElementById('findNextButton').click();
        const r = editorRange();
        if (r && r.toString() === term) {
            r.deleteContents();
            r.insertNode(document.createTextNode(replacement));
        } else return;
    }
    SaveFunctions.markDirty();
    globalThis.updateCharacterCount();
    rememberEditorSelection();
});

document.getElementById('replaceAllButton').addEventListener('click', () => {
    const term = document.getElementById('findText').value;
    const replacement = document.getElementById('replaceText').value;
    if (!term) return alert('検索する文字を入力してください。');
    let count = 0;
    findTextNodes(globalThis.getPageContent()).forEach(node => {
        const before = node.nodeValue;
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        node.nodeValue = before.replace(new RegExp(escaped, 'g'), () => {
            count++;
            return replacement;
        });
    });
    SaveFunctions.markDirty();
    globalThis.updateCharacterCount();
    alert(`${count}箇所を置換しました。`);
});

function doUndo() {
    dom.documentEditor.focus();
    document.execCommand('undo');
    SaveFunctions.markDirty();
    globalThis.updateCharacterCount();
}

function doRedo() {
    dom.documentEditor.focus();
    document.execCommand('redo');
    SaveFunctions.markDirty();
    globalThis.updateCharacterCount();
}

document.getElementById('editUndoButton').addEventListener('click', doUndo);
document.getElementById('editRedoButton').addEventListener('click', doRedo);


