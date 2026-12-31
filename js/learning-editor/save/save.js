import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { supabase } from "../core/supabase-config.js";

export const SaveFunctions = {
    setSaveStatus(message, type = "") {
        dom.saveStatus.textContent = message;
        dom.saveStatus.className = `save-status ${type}`;
    },

    markDirty() {
        state.isDirty = true;
        this.setSaveStatus("未保存の変更があります", "");
        clearTimeout(state.saveTimer);
        state.saveTimer = setTimeout(() => this.saveCurrentPage(), 1200);
    },

    async saveCurrentPage() {
        if (!state.currentBook || !state.currentPageId) return true;
        clearTimeout(state.saveTimer);
        const task = state.saveChain.then(async () => {
            const page = state.currentPages.find(item => item.id === state.currentPageId);
            if (!page) return true;
            const targetPageId = state.currentPageId;
            const targetBookId = state.currentBook.id;
            const titleSnapshot = dom.bookTitle.value.trim();
            const pageTitleSnapshot = dom.pageTitle.value.trim();
            const contentSnapshot = dom.documentEditor.innerHTML;
            if (!titleSnapshot) {
                this.setSaveStatus("Bookのタイトルを入力してください", "");
                return false;
            }
            state.isSaving = true;
            dom.saveButton.disabled = true;
            this.setSaveStatus("保存しています...", "saving");
            try {
                const { error: bookError } = await supabase
                    .from("learning_books")
                    .update({ title: titleSnapshot, updated_at: new Date().toISOString() })
                    .eq("id", targetBookId);
                if (bookError) throw bookError;
                const { error: pageError } = await supabase
                    .from("learning_book_pages")
                    .update({ title: pageTitleSnapshot, content_html: contentSnapshot, updated_at: new Date().toISOString() })
                    .eq("id", targetPageId);
                if (pageError) throw pageError;
                state.currentBook.title = titleSnapshot;
                const savedPage = state.currentPages.find(item => item.id === targetPageId);
                if (savedPage) {
                    savedPage.title = pageTitleSnapshot;
                    savedPage.content_html = contentSnapshot;
                }
                const stillSameContent =
                    state.currentPageId === targetPageId &&
                    dom.bookTitle.value.trim() === titleSnapshot &&
                    dom.pageTitle.value.trim() === pageTitleSnapshot &&
                    dom.documentEditor.innerHTML === contentSnapshot;
                if (stillSameContent) {
                    state.isDirty = false;
                    this.setSaveStatus("保存済み", "saved");
                } else {
                    state.isDirty = true;
                    this.setSaveStatus("新しい変更があります", "");
                }
                return true;
            } catch (error) {
                console.error(error);
                this.setSaveStatus("保存に失敗しました", "");
                alert("保存に失敗しました。通信状態を確認してください。");
                return false;
            } finally {
                state.isSaving = false;
                dom.saveButton.disabled = false;
            }
        });
        state.saveChain = task.catch(error => {
            console.error(error);
            return false;
        });
        return task;
    }
};
globalThis.SaveFunctions = SaveFunctions;
