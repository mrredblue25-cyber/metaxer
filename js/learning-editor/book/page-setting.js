import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { supabase } from "../core/supabase-config.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   現在のページを表示
===================================== */

function renderCurrentPage() {
    const page = state.currentPages.find(
        item => item.id === state.currentPageId
    );

    if (!page) return;

    dom.pageTitle.value = page.title || "";
    state.savedRange = null;
    state.savedSelection = null;
    globalThis.clearImageSelection();
    dom.documentEditor.innerHTML = page.content_html || "";
    globalThis.initializePageCanvas();

    dom.pageNumberLabel.textContent =
        `PAGE ${String(page.page_number).padStart(2, "0")}`;

    globalThis.updateCharacterCount();
    globalThis.renderPageList();
}

/* =====================================
   ページ一覧
===================================== */

function renderPageList() {
    dom.pageList.replaceChildren();

    for (const page of state.currentPages) {
        const item = document.createElement("div");
        item.className = "page-item";

        if (page.id === state.currentPageId) {
            item.classList.add("active");
        }

        const selectButton = document.createElement("button");
        selectButton.type = "button";
        selectButton.className = "page-item-select";

        const number = document.createElement("span");
        number.className = "page-item-number";
        number.textContent =
            `PAGE ${String(page.page_number).padStart(2, "0")}`;

        const title = document.createElement("span");
        title.className = "page-item-title";
        title.textContent = page.title || "無題のページ";

        selectButton.append(number, title);

        selectButton.addEventListener("click", async () => {
            if (page.id === state.currentPageId) return;

            if (state.isDirty) {
                const saved = await SaveFunctions.saveCurrentPage();
                if (!saved) return;
            }

            state.currentPageId = page.id;
            globalThis.renderCurrentPage();

            state.isDirty = false;
            SaveFunctions.setSaveStatus("保存済み", "saved");
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "page-item-delete";
        deleteButton.textContent = "削除";
        deleteButton.title = "このページを削除";

        deleteButton.addEventListener("click", async (event) => {
            event.stopPropagation();
            await deletePage(page);
        });

        item.append(selectButton, deleteButton);
        dom.pageList.appendChild(item);
    }
}

/* =====================================
   ページ追加
===================================== */

async function addPage() {
    if (!state.currentBook) return;

    if (state.isDirty) {
        const saved = await SaveFunctions.saveCurrentPage();
        if (!saved) return;
    }

    const nextNumber = state.currentPages.length + 1;

    const { data, error } = await supabase
        .from("learning_book_pages")
        .insert({
            book_id: state.currentBook.id,
            page_number: nextNumber,
            title: `ページ ${nextNumber}`,
            content_html: ""
        })
        .select()
        .single();

    if (error) {
        alert("ページを追加できませんでした。");
        console.error(error);
        return;
    }

    state.currentPages.push(data);
    state.currentPageId = data.id;

    globalThis.renderCurrentPage();
    globalThis.renderPageList();

    state.isDirty = false;
    SaveFunctions.setSaveStatus("新しいページを作成しました", "saved");
}

/* =====================================
   ページ削除
===================================== */

async function deletePage(page) {
    if (state.currentPages.length <= 1) {
        alert("Bookには最低1ページ必要です。");
        return;
    }

    if (!confirm(`「${page.title || "無題のページ"}」を削除しますか？`)) {
        return;
    }

    if (page.id === state.currentPageId && state.isDirty) {
        const saved = await SaveFunctions.saveCurrentPage();
        if (!saved) return;
    }

    const { error } = await supabase
        .from("learning_book_pages")
        .delete()
        .eq("id", page.id);

    if (error) {
        alert("ページを削除できませんでした。");
        console.error(error);
        return;
    }

    state.currentPages = state.currentPages.filter(
        item => item.id !== page.id
    );

    // ページ番号を振り直す
    const temporaryUpdates = state.currentPages.map((item, index) => ({
        id: item.id,
        page_number: 100000 + index
    }));

    for (const item of temporaryUpdates) {
        const { error: temporaryError } = await supabase
            .from("learning_book_pages")
            .update({ page_number: item.page_number })
            .eq("id", item.id);

        if (temporaryError) {
            console.error(temporaryError);
        }
    }

    for (let i = 0; i < state.currentPages.length; i++) {
        const newNumber = i + 1;

        const { error: numberError } = await supabase
            .from("learning_book_pages")
            .update({ page_number: newNumber })
            .eq("id", state.currentPages[i].id);

        if (numberError) {
            console.error(numberError);
        }

        state.currentPages[i].page_number = newNumber;
    }

    if (page.id === state.currentPageId) {
        state.currentPageId = state.currentPages[0].id;
    }

    globalThis.renderCurrentPage();
    globalThis.renderPageList();

    state.isDirty = false;
    SaveFunctions.setSaveStatus("ページを削除しました", "saved");
}

globalThis.renderCurrentPage = renderCurrentPage;
globalThis.renderPageList = renderPageList;
globalThis.addPage = addPage;
globalThis.deletePage = deletePage;
