import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

dom.showCountsToggle.addEventListener('change', () => {
    dom.characterCount.hidden = !dom.showCountsToggle.checked;
    dom.wordCountDisplay.hidden = !dom.showCountsToggle.checked;
});

function updateAdvancedCounts() {
    const raw = (dom.documentEditor.innerText || '').trim();
    const chars = raw.replace(/\s/g, '').length;
    let words = 0;
    if (raw) {
        if (window.Intl?.Segmenter) {
            const seg = new Intl.Segmenter('ja', { granularity: 'word' });
            words = [...seg.segment(raw)].filter(x => x.isWordLike).length;
        } else {
            words = (raw.match(/[A-Za-z0-9]+|[一-龯ぁ-んァ-ヶー]/g) || []).length;
        }
    }
    dom.wordCountDisplay.textContent = `${chars} 文字 / ${words} 単語`;
}

const originalUpdateCharacterCount = globalThis.updateCharacterCount;
globalThis.updateCharacterCount = function () {
    originalUpdateCharacterCount();
    updateAdvancedCounts();
};

dom.showPageNumberToggle.addEventListener('change', () => {
    dom.pageNumberDisplay.hidden = !dom.showPageNumberToggle.checked;
    dom.pageNumberDisplay.textContent = dom.showPageNumberToggle.checked
        ? `PAGE ${String(state.currentPages.find(p => p.id === state.currentPageId)?.page_number || 1).padStart(2, '0')}`
        : '';
    const old = globalThis.getPageContent()?.querySelector('.editor-page-number');
    if (old) old.remove();
    if (dom.showPageNumberToggle.checked) {
        const n = document.createElement('div');
        n.className = 'editor-page-number';
        n.contentEditable = 'false';
        n.textContent = dom.pageNumberDisplay.textContent;
        globalThis.getPageContent().append(n);
        SaveFunctions.markDirty();
    }
});

// 用紙サイズ


