'use strict';

import { supabase } from "./supabase-config.js";

/* =====================================
   DOM
===================================== */

const bookList = document.getElementById("bookList");
const welcomeScreen = document.getElementById("welcomeScreen");
const editorScreen = document.getElementById("editorScreen");

const bookTitle = document.getElementById("bookTitle");
const bookCategory = document.getElementById("bookCategory");

const pageTitle = document.getElementById("pageTitle");
const documentEditor = document.getElementById("documentEditor");
const pageList = document.getElementById("pageList");
const pageNumberLabel = document.getElementById("pageNumberLabel");

const saveButton = document.getElementById("saveButton");
const saveStatus = document.getElementById("saveStatus");
const publishButton = document.getElementById("publishButton");

const characterCount = document.getElementById("characterCount");

const bookModal = document.getElementById("bookModal");
const bookForm = document.getElementById("bookForm");
const modalMessage = document.getElementById("modalMessage");

const newBookTitle = document.getElementById("newBookTitle");
const newBookSubject = document.getElementById("newBookSubject");
const newBookGrade = document.getElementById("newBookGrade");
const newBookUnit = document.getElementById("newBookUnit");
const createBookButton = document.getElementById("createBookButton");

/* =====================================
   State
===================================== */

let currentUser = null;
let currentBook = null;
let currentPages = [];
let currentPageId = null;

let saveTimer = null;
let saveChain = Promise.resolve();
let isDirty = false;
let isSaving = false;

/* =====================================
   単元データ
===================================== */

const unitData = {
    "国語": {
        1: [
            "言葉の単位",
            "文の成分",
            "漢字の成り立ち",
            "説明文の読解",
            "文学的文章の読解",
            "古典入門",
            "文法の基礎",
            "詩・短歌・俳句"
        ],
        2: [
            "文法の復習",
            "敬語",
            "説明文の読解",
            "文学的文章の読解",
            "古典",
            "短歌・俳句",
            "漢字・語句"
        ],
        3: [
            "論説文の読解",
            "文学的文章の読解",
            "古典の読解",
            "文法の総復習",
            "漢字・語句",
            "作文・表現"
        ]
    },

    "数学": {
        1: [
            "正の数・負の数",
            "文字と式",
            "一次方程式",
            "比例と反比例",
            "平面図形",
            "空間図形",
            "データの活用"
        ],
        2: [
            "式の計算",
            "連立方程式",
            "一次関数",
            "平行と合同",
            "三角形と四角形",
            "確率",
            "データの比較"
        ],
        3: [
            "多項式",
            "平方根",
            "二次方程式",
            "関数 y=ax²",
            "相似な図形",
            "円の性質",
            "三平方の定理",
            "標本調査"
        ]
    },

    "英語": {
        1: [
            "be動詞",
            "一般動詞",
            "疑問詞",
            "複数形",
            "代名詞",
            "can",
            "現在進行形",
            "過去形"
        ],
        2: [
            "過去形の復習",
            "未来表現",
            "助動詞",
            "不定詞",
            "動名詞",
            "比較",
            "受け身",
            "接続詞"
        ],
        3: [
            "現在完了形",
            "現在完了進行形",
            "関係代名詞",
            "分詞",
            "間接疑問文",
            "仮定法",
            "長文読解"
        ]
    },

    "理科": {
        1: [
            "植物の分類",
            "植物のつくりとはたらき",
            "動物の分類",
            "身のまわりの物質",
            "水溶液",
            "光と音",
            "力と圧力",
            "火山と地震",
            "地層"
        ],
        2: [
            "化学変化",
            "原子・分子",
            "化学反応式",
            "生物のからだのつくり",
            "消化と吸収",
            "電流",
            "磁界",
            "気象",
            "天気の変化"
        ],
        3: [
            "運動とエネルギー",
            "力のはたらき",
            "仕事とエネルギー",
            "化学変化とイオン",
            "酸・アルカリ",
            "生命の連続性",
            "遺伝",
            "地球と宇宙",
            "天体の動き"
        ]
    },

    "社会": {
        1: [
            "世界の姿",
            "世界各地の人々の生活",
            "日本の姿",
            "世界の諸地域",
            "古代文明",
            "日本の古代",
            "中世の日本"
        ],
        2: [
            "日本の地域的特色",
            "日本の諸地域",
            "近世の日本",
            "近代の日本",
            "明治維新",
            "近代国家の成立"
        ],
        3: [
            "現代の日本と世界",
            "第二次世界大戦後の世界",
            "日本国憲法",
            "人権と民主主義",
            "国会・内閣・裁判所",
            "経済のしくみ",
            "国際社会",
            "地球社会の課題"
        ]
    }
};

/* =====================================
   初期化・管理者認証
===================================== */

async function initialize() {
    setSaveStatus("認証を確認しています...", "saving");

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session?.user) {
        alert("管理者ログインが必要です。");
        location.href = "admin.html";
        return;
    }

    const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_metaxer_admin");

    if (adminError || !isAdmin) {
        await supabase.auth.signOut();
        alert("管理者権限がありません。");
        location.href = "admin.html";
        return;
    }

    currentUser = data.session.user;

    await loadBooks();

    setSaveStatus("準備完了", "saved");
}

/* =====================================
   保存状態
===================================== */

function setSaveStatus(message, type = "") {
    saveStatus.textContent = message;
    saveStatus.className = `save-status ${type}`;
}

function markDirty() {
    isDirty = true;
    setSaveStatus("未保存の変更があります", "");

    clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {
        saveCurrentPage();
    }, 1200);
}

/* =====================================
   Book一覧
===================================== */

async function loadBooks() {
    bookList.textContent = "読み込み中...";

    const { data, error } = await supabase
        .from("learning_books")
        .select("*")
        .order("updated_at", { ascending: false });

    if (error) {
        bookList.textContent = "教材を読み込めませんでした。";
        console.error(error);
        return;
    }

    bookList.replaceChildren();

    if (!data || data.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "まだBookがありません。＋ボタンから作成できます。";
        bookList.appendChild(empty);
        return;
    }

    for (const book of data) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "book-item";

        if (currentBook?.id === book.id) {
            button.classList.add("active");
        }

        const title = document.createElement("span");
        title.className = "book-item-title";
        title.textContent = book.title;

        const meta = document.createElement("span");
        meta.className = "book-item-meta";
        meta.textContent =
            `${book.subject} / 中学${book.grade}年 / ${book.unit}`;

        const status = document.createElement("span");
        status.className = "book-item-status";

        if (book.is_published) {
            status.classList.add("published");
            status.textContent = "公開中";
        } else {
            status.textContent = "非公開";
        }

        button.append(title, meta, status);

        button.addEventListener("click", async () => {
            await openBook(book);
        });

        bookList.appendChild(button);
    }
}

/* =====================================
   Bookを開く
===================================== */

async function openBook(book) {
    if (currentBook?.id === book.id) return;

    if (currentBook && isDirty) {
        const saved = await saveCurrentPage();

        if (!saved) return;
    }

    currentBook = book;
    currentPages = [];
    currentPageId = null;

    bookTitle.value = book.title;

    bookCategory.textContent =
        `${book.subject}  /  中学${book.grade}年  /  ${book.unit}`;

    updatePublishButton();

    welcomeScreen.hidden = true;
    editorScreen.hidden = false;

    const { data, error } = await supabase
        .from("learning_book_pages")
        .select("*")
        .eq("book_id", book.id)
        .order("page_number", { ascending: true });

    if (error) {
        alert("ページを読み込めませんでした。");
        console.error(error);
        return;
    }

    currentPages = data || [];

    if (currentPages.length === 0) {
        const { data: newPage, error: pageError } =
            await supabase
                .from("learning_book_pages")
                .insert({
                    book_id: book.id,
                    page_number: 1,
                    title: "はじめに",
                    content_html: ""
                })
                .select()
                .single();

        if (pageError) {
            alert("最初のページを作成できませんでした。");
            console.error(pageError);
            return;
        }

        currentPages = [newPage];
    }

    currentPageId = currentPages[0].id;

    renderCurrentPage();
    renderPageList();
    await loadBooks();

    isDirty = false;
    setSaveStatus("保存済み", "saved");
}

/* =====================================
   現在のページを表示
===================================== */

function renderCurrentPage() {
    const page = currentPages.find(
        item => item.id === currentPageId
    );

    if (!page) return;

    pageTitle.value = page.title || "";
    savedRange = null;
    savedSelection = null;
    clearImageSelection();
    documentEditor.innerHTML = page.content_html || "";
    initializePageCanvas();

    pageNumberLabel.textContent =
        `PAGE ${String(page.page_number).padStart(2, "0")}`;

    updateCharacterCount();
    renderPageList();
}

/* =====================================
   ページ一覧
===================================== */

function renderPageList() {
    pageList.replaceChildren();

    for (const page of currentPages) {
        const item = document.createElement("div");
        item.className = "page-item";

        if (page.id === currentPageId) {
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
            if (page.id === currentPageId) return;

            if (isDirty) {
                const saved = await saveCurrentPage();
                if (!saved) return;
            }

            currentPageId = page.id;
            renderCurrentPage();

            isDirty = false;
            setSaveStatus("保存済み", "saved");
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
        pageList.appendChild(item);
    }
}

/* =====================================
   ページ追加
===================================== */

async function addPage() {
    if (!currentBook) return;

    if (isDirty) {
        const saved = await saveCurrentPage();
        if (!saved) return;
    }

    const nextNumber = currentPages.length + 1;

    const { data, error } = await supabase
        .from("learning_book_pages")
        .insert({
            book_id: currentBook.id,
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

    currentPages.push(data);
    currentPageId = data.id;

    renderCurrentPage();
    renderPageList();

    isDirty = false;
    setSaveStatus("新しいページを作成しました", "saved");
}

/* =====================================
   ページ削除
===================================== */

async function deletePage(page) {
    if (currentPages.length <= 1) {
        alert("Bookには最低1ページ必要です。");
        return;
    }

    if (!confirm(`「${page.title || "無題のページ"}」を削除しますか？`)) {
        return;
    }

    if (page.id === currentPageId && isDirty) {
        const saved = await saveCurrentPage();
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

    currentPages = currentPages.filter(
        item => item.id !== page.id
    );

    // ページ番号を振り直す
    const temporaryUpdates = currentPages.map((item, index) => ({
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

    for (let i = 0; i < currentPages.length; i++) {
        const newNumber = i + 1;

        const { error: numberError } = await supabase
            .from("learning_book_pages")
            .update({ page_number: newNumber })
            .eq("id", currentPages[i].id);

        if (numberError) {
            console.error(numberError);
        }

        currentPages[i].page_number = newNumber;
    }

    if (page.id === currentPageId) {
        currentPageId = currentPages[0].id;
    }

    renderCurrentPage();
    renderPageList();

    isDirty = false;
    setSaveStatus("ページを削除しました", "saved");
}

/* =====================================
   保存処理
===================================== */

async function saveCurrentPage() {
    if (!currentBook || !currentPageId) return true;

    clearTimeout(saveTimer);

    const task = saveChain.then(async () => {
        const page = currentPages.find(
            item => item.id === currentPageId
        );

        if (!page) return true;

        const targetPageId = currentPageId;
        const targetBookId = currentBook.id;

        const titleSnapshot = bookTitle.value.trim();
        const pageTitleSnapshot = pageTitle.value.trim();
        const contentSnapshot = documentEditor.innerHTML;

        if (!titleSnapshot) {
            setSaveStatus("Bookのタイトルを入力してください", "");
            return false;
        }

        isSaving = true;
        saveButton.disabled = true;
        setSaveStatus("保存しています...", "saving");

        try {
            const { error: bookError } = await supabase
                .from("learning_books")
                .update({
                    title: titleSnapshot,
                    updated_at: new Date().toISOString()
                })
                .eq("id", targetBookId);

            if (bookError) throw bookError;

            const { error: pageError } = await supabase
                .from("learning_book_pages")
                .update({
                    title: pageTitleSnapshot,
                    content_html: contentSnapshot,
                    updated_at: new Date().toISOString()
                })
                .eq("id", targetPageId);

            if (pageError) throw pageError;

            currentBook.title = titleSnapshot;

            const savedPage = currentPages.find(
                item => item.id === targetPageId
            );

            if (savedPage) {
                savedPage.title = pageTitleSnapshot;
                savedPage.content_html = contentSnapshot;
            }

            const stillSameContent =
                currentPageId === targetPageId &&
                bookTitle.value.trim() === titleSnapshot &&
                pageTitle.value.trim() === pageTitleSnapshot &&
                documentEditor.innerHTML === contentSnapshot;

            if (stillSameContent) {
                isDirty = false;
                setSaveStatus("保存済み", "saved");
            } else {
                isDirty = true;
                setSaveStatus("新しい変更があります", "");
            }

            return true;

        } catch (error) {
            console.error(error);
            setSaveStatus("保存に失敗しました", "");
            alert("保存に失敗しました。通信状態を確認してください。");
            return false;

        } finally {
            isSaving = false;
            saveButton.disabled = false;
        }
    });

    saveChain = task.catch(error => {
        console.error(error);
        return false;
    });

    return task;
}

/* =====================================
   Book作成モーダル
===================================== */

function openBookModal() {
    bookForm.reset();

    newBookUnit.replaceChildren();

    const option = document.createElement("option");
    option.value = "";
    option.textContent = "先に教科と学年を選択してください";
    newBookUnit.appendChild(option);

    newBookUnit.disabled = true;

    modalMessage.textContent = "";
    bookModal.hidden = false;
    newBookTitle.focus();
}

function closeBookModal() {
    bookModal.hidden = true;
}

function updateUnitOptions() {
    const subject = newBookSubject.value;
    const grade = Number(newBookGrade.value);

    newBookUnit.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "単元を選択してください";
    newBookUnit.appendChild(placeholder);

    if (!subject || !grade || !unitData[subject]?.[grade]) {
        newBookUnit.disabled = true;
        return;
    }

    for (const unit of unitData[subject][grade]) {
        const option = document.createElement("option");
        option.value = unit;
        option.textContent = unit;
        newBookUnit.appendChild(option);
    }

    newBookUnit.disabled = false;
}

async function createBook(event) {
    event.preventDefault();

    const title = newBookTitle.value.trim();
    const subject = newBookSubject.value;
    const grade = Number(newBookGrade.value);
    const unit = newBookUnit.value;

    if (!title || !subject || !grade || !unit) {
        modalMessage.textContent = "すべての項目を入力してください。";
        return;
    }

    createBookButton.disabled = true;
    createBookButton.textContent = "作成しています...";

    try {
        const { data: book, error } = await supabase
            .from("learning_books")
            .insert({
                title,
                subject,
                grade,
                unit,
                is_published: false,
                created_by: currentUser.id
            })
            .select()
            .single();

        if (error) throw error;

        const { data: firstPage, error: pageError } =
            await supabase
                .from("learning_book_pages")
                .insert({
                    book_id: book.id,
                    page_number: 1,
                    title: "はじめに",
                    content_html: ""
                })
                .select()
                .single();

        if (pageError) {
            await supabase
                .from("learning_books")
                .delete()
                .eq("id", book.id);

            throw pageError;
        }

        closeBookModal();

        currentBook = book;
        currentPages = [firstPage];
        currentPageId = firstPage.id;

        bookTitle.value = book.title;
        bookCategory.textContent =
            `${book.subject}  /  中学${book.grade}年  /  ${book.unit}`;

        welcomeScreen.hidden = true;
        editorScreen.hidden = false;

        updatePublishButton();
        renderCurrentPage();
        renderPageList();

        isDirty = false;
        setSaveStatus("新しいBookを作成しました", "saved");

        await loadBooks();

    } catch (error) {
        console.error(error);
        modalMessage.textContent =
            error.message || "Bookを作成できませんでした。";

    } finally {
        createBookButton.disabled = false;
        createBookButton.textContent = "Bookを作成する";
    }
}

/* =====================================
   公開状態
===================================== */

function updatePublishButton() {
    if (!currentBook) return;

    if (currentBook.is_published) {
        publishButton.textContent = "公開中";
        publishButton.classList.add("published");
    } else {
        publishButton.textContent = "非公開";
        publishButton.classList.remove("published");
    }
}

async function togglePublish() {
    if (!currentBook) return;

    if (isDirty) {
        const saved = await saveCurrentPage();
        if (!saved) return;
    }

    const nextState = !currentBook.is_published;

    const message = nextState
        ? "このBookを公開しますか？"
        : "このBookを非公開にしますか？";

    if (!confirm(message)) return;

    const { error } = await supabase
        .from("learning_books")
        .update({
            is_published: nextState,
            updated_at: new Date().toISOString()
        })
        .eq("id", currentBook.id);

    if (error) {
        alert("公開状態を変更できませんでした。");
        console.error(error);
        return;
    }

    currentBook.is_published = nextState;
    updatePublishButton();
    await loadBooks();
}

/* =====================================
   文字数
===================================== */

function updateCharacterCount() {
    const text = documentEditor.innerText || "";
    const count = text.replace(/\s/g, "").length;

    characterCount.textContent = `${count} 文字`;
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

    if (!documentEditor.contains(range.commonAncestorContainer)) {
        return null;
    }

    return range.cloneRange();
}

let savedRange = null;

document.querySelectorAll("[data-command]").forEach(button => {
    button.addEventListener("mousedown", event => {
        event.preventDefault();
        savedRange = saveSelection();
    });

    button.addEventListener("click", () => {
        documentEditor.focus();

        restoreSelection(savedRange);

        const command = button.dataset.command;

        document.execCommand(command, false, null);

        savedRange = saveSelection();

        updateCharacterCount();
        markDirty();
    });
});


/* =====================================
   フォント・文字サイズ
===================================== */

const fontFamilySelect = document.getElementById("fontFamilySelect");
const fontSizeSelect = document.getElementById("fontSizeSelect");

function applyEditorCommand(command, value = null) {
    documentEditor.focus();
    restoreSelection(savedRange);
    document.execCommand(command, false, value);
    savedRange = saveSelection();
    updateCharacterCount();
    markDirty();
}

[fontFamilySelect, fontSizeSelect].forEach(control => {
    control.addEventListener("mousedown", () => {
        savedRange = saveSelection();
    });
});

fontFamilySelect.addEventListener("change", () => {
    applyEditorCommand("fontName", fontFamilySelect.value);
});

fontSizeSelect.addEventListener("change", () => {
    applyEditorCommand("fontSize", fontSizeSelect.value);
});

/* =====================================
   文字色
===================================== */

const textColor = document.getElementById("textColor");

textColor.addEventListener("mousedown", () => {
    savedRange = saveSelection();
});

textColor.addEventListener("input", () => {
    documentEditor.focus();
    restoreSelection(savedRange);

    document.execCommand(
        "foreColor",
        false,
        textColor.value
    );

    savedRange = saveSelection();

    markDirty();
});

/* =====================================
   元に戻す・やり直す
===================================== */

document.getElementById("undoButton")
    .addEventListener("mousedown", event => event.preventDefault());

document.getElementById("undoButton")
    .addEventListener("click", () => {
        documentEditor.focus();
        document.execCommand("undo");
        markDirty();
        updateCharacterCount();
    });

document.getElementById("redoButton")
    .addEventListener("mousedown", event => event.preventDefault());

document.getElementById("redoButton")
    .addEventListener("click", () => {
        documentEditor.focus();
        document.execCommand("redo");
        markDirty();
        updateCharacterCount();
    });

/* =====================================
   入力イベント
===================================== */

documentEditor.addEventListener("input", () => {
    updateCharacterCount();
    markDirty();
});

pageTitle.addEventListener("input", markDirty);
bookTitle.addEventListener("input", markDirty);

/* =====================================
   Enterキー：1回につき1つの改行を挿入
===================================== */

documentEditor.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;

    event.preventDefault();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (!documentEditor.contains(range.commonAncestorContainer)) return;
    if (range.commonAncestorContainer === documentEditor) {
        const pageContent = getPageContent();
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
    savedRange = nextRange.cloneRange();
    updateCharacterCount();
    markDirty();
});

/* =====================================
   貼り付け
===================================== */

documentEditor.addEventListener("paste", event => {
    event.preventDefault();

    const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    const escapeHtml = value => value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;");
    const html = text.split("\n").map(escapeHtml).join("<br>");

    document.execCommand("insertHTML", false, html);
    updateCharacterCount();
    markDirty();
});

/* =====================================
   ボタンイベント
===================================== */

document.getElementById("newBookButton")
    .addEventListener("click", openBookModal);

document.getElementById("welcomeNewBookButton")
    .addEventListener("click", openBookModal);

document.getElementById("closeModalButton")
    .addEventListener("click", closeBookModal);

bookModal.addEventListener("click", event => {
    if (event.target === bookModal) {
        closeBookModal();
    }
});

newBookSubject.addEventListener("change", updateUnitOptions);
newBookGrade.addEventListener("change", updateUnitOptions);

bookForm.addEventListener("submit", createBook);

document.getElementById("addPageButton")
    .addEventListener("click", addPage);

saveButton.addEventListener("click", async () => {
    const saved = await saveCurrentPage();

    if (saved) {
        await loadBooks();
    }
});

publishButton.addEventListener("click", togglePublish);

/* =====================================
   ページを離れるときの警告
===================================== */

window.addEventListener("beforeunload", event => {
    if (!isDirty) return;

    event.preventDefault();
    event.returnValue = "";
});

/* =====================================
   レイアウト・画像編集機能
===================================== */

const insertImageButton = document.getElementById("insertImageButton");
const imageFileInput = document.getElementById("imageFileInput");
const pageWidthSelect = document.getElementById("pageWidthSelect");
const lineSpacingSelect = document.getElementById("lineSpacingSelect");
const alignmentGuides = document.getElementById("alignmentGuides");

let savedSelection = null;
let activeImage = null;
let selectedImages = new Set();
let imageDragState = null;
let guideElements = [];

function initializePageCanvas() {
    let pageContent = documentEditor.querySelector(":scope > .page-content-inner");

    if (!pageContent) {
        const legacyContent = documentEditor.innerHTML;
        pageContent = document.createElement("div");
        pageContent.className = "page-content-inner";
        pageContent.dataset.metaxerDocument = "1";
        pageContent.dataset.placeholder = "ここから教材を作成しましょう。文章を入力して、自由に改行できます。";
        pageContent.innerHTML = legacyContent;
        documentEditor.replaceChildren(pageContent);
    }

    const width = pageContent.dataset.pageWidth || "760";
    const spacing = pageContent.dataset.lineSpacing || "1.8";
    if (pageContent.dataset.paperSize) paperSizeSelect.value = pageContent.dataset.paperSize;
    if (pageContent.dataset.paperWidth && pageContent.dataset.paperHeight) {
        orientationSelect.value = Number(pageContent.dataset.paperWidth) > Number(pageContent.dataset.paperHeight) ? 'landscape' : 'portrait';
        if (pageContent.dataset.paperSize === 'custom') {
            customPageWidth.value = pageContent.dataset.paperWidth;
            customPageHeight.value = pageContent.dataset.paperHeight;
        }
    }

    pageWidthSelect.value = ["640", "760", "900", "100%"].includes(width)
        ? width : "760";
    lineSpacingSelect.value = ["1.4", "1.6", "1.8", "2", "2.2", "2.5"].includes(spacing)
        ? spacing : "1.8";

    applyPageLayout();
    if (pageContent.dataset.paperWidth) {
        pageContent.style.maxWidth = `${pageContent.dataset.paperWidth}px`;
        pageContent.style.minHeight = `${pageContent.dataset.paperHeight || 500}px`;
    }
    normalizeImageObjects();
    normalizeEditorObjects();
}

function getPageContent() {
    return documentEditor.querySelector(":scope > .page-content-inner");
}

function applyPageLayout() {
    const pageContent = getPageContent();
    if (!pageContent) return;

    const width = pageWidthSelect.value;
    const spacing = lineSpacingSelect.value;

    pageContent.dataset.pageWidth = width;
    pageContent.dataset.lineSpacing = spacing;
    pageContent.style.maxWidth = width === "100%" ? "100%" : `${width}px`;
    pageContent.style.lineHeight = spacing;
}

function rememberEditorSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (documentEditor.contains(range.commonAncestorContainer)) {
        savedSelection = range.cloneRange();
    }
}

function restoreEditorSelection() {
    documentEditor.focus();

    if (!savedSelection) return;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(savedSelection);
}

function normalizeImageObjects() {
    documentEditor.querySelectorAll("img").forEach(image => {
        if (image.closest(".editor-image-object")) return;

        const frame = document.createElement("span");
        frame.className = "editor-image-object";
        frame.contentEditable = "false";
        image.parentNode.insertBefore(frame, image);
        frame.appendChild(image);
        decorateImageFrame(frame);
    });

    documentEditor.querySelectorAll(".editor-image-object").forEach(decorateImageFrame);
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
    selectedImages.forEach(frame => frame.classList.remove("image-selected"));
    selectedImages.clear();
    activeImage = null;
}

function selectImage(frame, additive = false) {
    if (!additive) clearImageSelection();

    if (selectedImages.has(frame)) {
        if (additive) {
            selectedImages.delete(frame);
            frame.classList.remove("image-selected");
        }
    } else {
        selectedImages.add(frame);
        frame.classList.add("image-selected");
        activeImage = frame;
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
    alignmentGuides.appendChild(line);
    guideElements.push(line);
}

function clearGuides() {
    guideElements.forEach(element => element.remove());
    guideElements = [];
}

function getEditorCoordinates(frame) {
    const rect = frame.getBoundingClientRect();
    const editorRect = documentEditor.getBoundingClientRect();
    return {
        left: rect.left - editorRect.left + documentEditor.scrollLeft,
        top: rect.top - editorRect.top + documentEditor.scrollTop,
        right: rect.right - editorRect.left + documentEditor.scrollLeft,
        bottom: rect.bottom - editorRect.top + documentEditor.scrollTop,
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
    const editorWidth = documentEditor.clientWidth;
    const editorHeight = documentEditor.scrollHeight;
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

    documentEditor.querySelectorAll(".editor-image-object").forEach(other => {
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

    if (!range || !documentEditor.contains(range.commonAncestorContainer)) return;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    savedSelection = range.cloneRange();
}

async function insertUploadedImage(file) {
    if (!file || !currentBook || !currentPageId) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
        alert("PNG・JPEG・WebP・GIF形式の画像を選択してください。");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("画像は5MB以下にしてください。");
        return;
    }

    setSaveStatus("画像をアップロードしています...", "saving");

    try {
        const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${currentUser.id}/${currentBook.id}/${crypto.randomUUID()}.${extension || "png"}`;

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
        if (selection && selection.rangeCount && documentEditor.contains(selection.anchorNode)) {
            const content = getPageContent();
frame.style.position = "absolute";
frame.style.left = `${Math.max(20, content.clientWidth / 2 - 160)}px`;
frame.style.top = `${Math.max(20, documentEditor.scrollTop + 80)}px`;
content.appendChild(frame);
        } else {
            getPageContent().appendChild(frame);
        }

        selectImage(frame);
        markDirty();
        updateCharacterCount();
        setSaveStatus("画像を追加しました", "");
    } catch (error) {
        console.error(error);
        setSaveStatus("画像のアップロードに失敗しました", "");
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

insertImageButton.addEventListener("click", () => {
    rememberEditorSelection();
    imageFileInput.click();
});

imageFileInput.addEventListener("change", async () => {
    const file = imageFileInput.files?.[0];
    imageFileInput.value = "";
    if (file) await insertUploadedImage(file);
});

pageWidthSelect.addEventListener("change", () => {
    applyPageLayout();
    markDirty();
});

lineSpacingSelect.addEventListener("change", () => {
    applyPageLayout();
    markDirty();
});

documentEditor.addEventListener("mouseup", rememberEditorSelection);
documentEditor.addEventListener("keyup", rememberEditorSelection);
documentEditor.addEventListener("input", () => {
    normalizeImageObjects();
});

documentEditor.addEventListener("pointerdown", event => {
    const frame = event.target.closest(".editor-image-object");
    if (!frame || !documentEditor.contains(frame)) {
        if (!event.ctrlKey && !event.metaKey) clearImageSelection();
        return;
    }

    const handle = event.target.closest(".image-resize-handle");
    selectImage(frame, event.ctrlKey || event.metaKey);
    event.preventDefault();

    const rect = getEditorCoordinates(frame);
    imageDragState = {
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
    if (!imageDragState) return;

    const state = imageDragState;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;

    if (state.mode === "resize") {
        const nextWidth = Math.max(60, Math.min(documentEditor.clientWidth, state.startWidth + dx));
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
    if (!imageDragState) return;
    const movedFrame = imageDragState.frame;
    imageDragState = null;
    clearGuides();
    markDirty();
    movedFrame.classList.add("image-selected");
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        clearImageSelection();
        clearGuides();
    }
    if ((event.key === "Delete" || event.key === "Backspace") &&
        selectedImages.size > 0 &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        event.preventDefault();
        selectedImages.forEach(frame => frame.remove());
        clearImageSelection();
        markDirty();
        updateCharacterCount();
    }
});

function arrangeSelectedImages(alignment) {
    const frames = [...selectedImages].filter(frame => frame.isConnected);
    if (!frames.length) {
        alert("画像をクリックして選択してください。Ctrlキーを押しながら複数選択できます。");
        return;
    }

    frames.forEach(frame => {
        frame.style.position = "relative";
        const width = getEditorCoordinates(frame).width;
        if (alignment === "left") setImagePosition(frame, 0, getEditorCoordinates(frame).top);
        if (alignment === "center") {
            setImagePosition(frame, (documentEditor.clientWidth - width) / 2, getEditorCoordinates(frame).top);
        }
        if (alignment === "right") {
            setImagePosition(frame, documentEditor.clientWidth - width, getEditorCoordinates(frame).top);
        }
    });

    markDirty();
    clearGuides();
}

document.getElementById("alignLeftButton").addEventListener("click", () => arrangeSelectedImages("left"));
document.getElementById("alignCenterButton").addEventListener("click", () => arrangeSelectedImages("center"));
document.getElementById("alignRightButton").addEventListener("click", () => arrangeSelectedImages("right"));

document.getElementById("distributeImagesButton").addEventListener("click", () => {
    const frames = [...selectedImages].filter(frame => frame.isConnected)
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

    markDirty();
});

/* =====================================
   追加編集機能（書式・検索・挿入・レイアウト）
===================================== */

function editorRange() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && documentEditor.contains(sel.anchorNode)) return sel.getRangeAt(0).cloneRange();
    return savedSelection || null;
}

function restoreRangeForFeature() {
    const range = editorRange();
    if (!range) { documentEditor.focus(); return null; }
    documentEditor.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return range;
}

function runFeatureCommand(command, value = null) {
    restoreRangeForFeature();
    document.execCommand(command, false, value);
    rememberEditorSelection();
    updateCharacterCount();
    markDirty();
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
    markDirty();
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

let lastSearchIndex = 0;
document.getElementById('findNextButton').addEventListener('click', () => {
    const term = document.getElementById('findText').value;
    if (!term) return alert('検索する文字を入力してください。');
    const nodes = findTextNodes(getPageContent());
    const all = [];
    nodes.forEach(node => {
        let from = 0, at;
        while ((at = node.nodeValue.indexOf(term, from)) !== -1) {
            all.push({ node, at });
            from = at + term.length;
        }
    });
    if (!all.length) return alert('見つかりませんでした。');
    const hit = all[lastSearchIndex++ % all.length];
    const range = document.createRange();
    range.setStart(hit.node, hit.at);
    range.setEnd(hit.node, hit.at + term.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    savedRange = range.cloneRange();
    documentEditor.focus();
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
    markDirty();
    updateCharacterCount();
    rememberEditorSelection();
});

document.getElementById('replaceAllButton').addEventListener('click', () => {
    const term = document.getElementById('findText').value;
    const replacement = document.getElementById('replaceText').value;
    if (!term) return alert('検索する文字を入力してください。');
    let count = 0;
    findTextNodes(getPageContent()).forEach(node => {
        const before = node.nodeValue;
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        node.nodeValue = before.replace(new RegExp(escaped, 'g'), () => {
            count++;
            return replacement;
        });
    });
    markDirty();
    updateCharacterCount();
    alert(`${count}箇所を置換しました。`);
});

function doUndo() {
    documentEditor.focus();
    document.execCommand('undo');
    markDirty();
    updateCharacterCount();
}

function doRedo() {
    documentEditor.focus();
    document.execCommand('redo');
    markDirty();
    updateCharacterCount();
}

document.getElementById('editUndoButton').addEventListener('click', doUndo);
document.getElementById('editRedoButton').addEventListener('click', doRedo);

// カウント表示
const showCountsToggle = document.getElementById('showCountsToggle');
const wordCountDisplay = document.getElementById('wordCountDisplay');
showCountsToggle.addEventListener('change', () => {
    characterCount.hidden = !showCountsToggle.checked;
    wordCountDisplay.hidden = !showCountsToggle.checked;
});

function updateAdvancedCounts() {
    const raw = (documentEditor.innerText || '').trim();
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
    wordCountDisplay.textContent = `${chars} 文字 / ${words} 単語`;
}

const originalUpdateCharacterCount = updateCharacterCount;
updateCharacterCount = function () {
    originalUpdateCharacterCount();
    updateAdvancedCounts();
};

const showPageNumberToggle = document.getElementById('showPageNumberToggle');
const pageNumberDisplay = document.getElementById('pageNumberDisplay');
showPageNumberToggle.addEventListener('change', () => {
    pageNumberDisplay.hidden = !showPageNumberToggle.checked;
    pageNumberDisplay.textContent = showPageNumberToggle.checked
        ? `PAGE ${String(currentPages.find(p => p.id === currentPageId)?.page_number || 1).padStart(2, '0')}`
        : '';
    const old = getPageContent()?.querySelector('.editor-page-number');
    if (old) old.remove();
    if (showPageNumberToggle.checked) {
        const n = document.createElement('div');
        n.className = 'editor-page-number';
        n.contentEditable = 'false';
        n.textContent = pageNumberDisplay.textContent;
        getPageContent().append(n);
        markDirty();
    }
});

// 用紙サイズ
const paperSizes = { A4: [794, 1123], B5: [709, 1001], A5: [559, 794], Letter: [816, 1056] };
const paperSizeSelect = document.getElementById('paperSizeSelect');
const orientationSelect = document.getElementById('orientationSelect');
function applyPaperSize() {
    const content = getPageContent();
    if (!content) return;
    let [w, h] = paperSizes[paperSizeSelect.value] || [
        Number(document.getElementById('customPageWidth').value) || 760,
        Number(document.getElementById('customPageHeight').value) || 1075
    ];
    if (paperSizeSelect.value === 'custom') {
        w = Math.max(200, Math.min(3000, w));
        h = Math.max(200, Math.min(3000, h));
    }
    if (orientationSelect.value === 'landscape') [w, h] = [h, w];
    content.style.maxWidth = `${w}px`;
    content.style.minHeight = `${h}px`;
    content.dataset.paperSize = paperSizeSelect.value;
    content.dataset.paperWidth = w;
    content.dataset.paperHeight = h;
    markDirty();
}
document.getElementById('applyPageSizeButton').addEventListener('click', applyPaperSize);
paperSizeSelect.addEventListener('change', () => {
    if (paperSizeSelect.value === 'custom') {
        document.getElementById('customPageWidth').value = 760;
        document.getElementById('customPageHeight').value = 1075;
    }
});

// ふりがな
let furiganaArmed = false, furiganaTimer = null;
function addFurigana() {
    const range = editorRange();
    if (!range || range.collapsed || !documentEditor.contains(range.commonAncestorContainer)) {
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
    savedRange = after.cloneRange();
    markDirty();
}
document.getElementById('furiganaButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('furiganaButton').addEventListener('click', addFurigana);
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        if (!documentEditor.contains(document.activeElement) && document.activeElement !== documentEditor) return;
        e.preventDefault();
        furiganaArmed = true;
        clearTimeout(furiganaTimer);
        furiganaTimer = setTimeout(() => furiganaArmed = false, 5000);
    } else if (furiganaArmed && e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        furiganaArmed = false;
        clearTimeout(furiganaTimer);
        addFurigana();
    }
});

// 表の挿入
function insertAtSelection(node) {
    const range = restoreRangeForFeature();
    if (range) {
        range.deleteContents();
        range.insertNode(node);
        const spacer = document.createElement('p');
        spacer.append(document.createElement('br'));
        node.after(spacer);
    } else {
        getPageContent().append(node);
    }
    markDirty();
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
    const wr = wrapper.getBoundingClientRect(), pr = getPageContent().getBoundingClientRect();
    wrapper.style.left = `${wr.left - pr.left + getPageContent().scrollLeft}px`;
    wrapper.style.top = `${wr.top - pr.top + getPageContent().scrollTop}px`;
    decorateObject(wrapper);
    markDirty();
});

const tableOps = document.createElement('div');
tableOps.className = 'table-quick-actions';
tableOps.innerHTML = '<span>表の編集：</span><button type="button" data-table-op="row+">行＋</button><button type="button" data-table-op="row-">行－</button><button type="button" data-table-op="col+">列＋</button><button type="button" data-table-op="col-">列－</button><button type="button" data-table-op="merge">選択セル結合</button><button type="button" data-table-op="split">セル分割</button><button type="button" data-table-op="border">罫線切替</button>';
document.querySelector('.document-area').insertBefore(tableOps, document.querySelector('.document-footer'));
tableOps.addEventListener('click', e => {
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
    markDirty();
});
documentEditor.addEventListener('click', e => {
    const cell = e.target.closest('td,th');
    if (!cell) return;
    if (!e.shiftKey) documentEditor.querySelectorAll('.selected-cell').forEach(x => x.classList.remove('selected-cell'));
    cell.classList.toggle('selected-cell');
    tableOps.classList.add('visible');
});

/* =====================================
   移動・サイズ変更・回転可能なオブジェクト
   （図形・テキストボックス・表・数式）
===================================== */

let activeObject = null, objectGesture = null;

function normalizeEditorObjects() {
    documentEditor.querySelectorAll('.editor-object').forEach(el => {
        decorateObject(el);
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
    const content = getPageContent();
    el.style.left = `${Math.max(0, content.clientWidth / 2 - 70)}px`;
    el.style.top = `${Math.max(10, documentEditor.scrollTop + 80)}px`;
    content.append(el);
    decorateObject(el);
    selectObject(el);
    markDirty();
}

function selectObject(el) {
    document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
    activeObject = el;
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
    addObject(el);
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
    addObject(el);
    editable.focus();
});

document.getElementById('insertLinkButton').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('insertLinkButton').addEventListener('click', () => {
    const range = restoreRangeForFeature();
    if (!range || range.collapsed) return alert('リンクにする文字を選択してください。');
    const url = prompt('リンク先URLまたは #ページ内ID を入力してください。');
    if (!url) return;
    document.execCommand('createLink', false, url);
    markDirty();
});

document.getElementById('insertSymbolButton').addEventListener('click', () => {
    const symbol = prompt('挿入する記号を入力してください。例：数学 ∑ √ π ≠ ± × ÷、単位 ℃ ㎝ ㎡、環境依存文字 ㈱ ①', '√');
    if (!symbol) return;
    const text = document.createTextNode(symbol);
    insertAtSelection(text);
});

/* =====================================
   独自記法 → LaTeX 変換＆数式挿入
===================================== */

function parseMetaxerFormula(rawInput) {
    let input = String(rawInput || "")
        .trim()
        .replace(/＾/g, "^")
        .replace(/／/g, "/")
        .replace(/（/g, "(")
        .replace(/）/g, ")")
        .replace(/￥/g, "\\");

    if (!input) return "";

    let i = 0;

    function parseGroup(stopAtBackslash = false, stopAtParen = false) {
        let out = "";
        while (i < input.length) {
            const ch = input[i];

            if (stopAtBackslash && ch === "\\") {
                i++;
                break;
            }
            if (stopAtParen && ch === ")") {
                i++;
                break;
            }
            if (ch === "\\") {
                i++;
                continue;
            }
            if (ch === "√") {
                i++;
                const inner = parseGroup(true, false);
                out += `\\sqrt{${inner}}`;
                continue;
            }
            if (ch === "(") {
                i++;
                const inside = parseGroup(false, true);
                if (input[i] === "/") {
                    i++;
                    const denom = parseFractionOperand();
                    out += `\\frac{${inside}}{${denom}}`;
                } else {
                    out += `(${inside})`;
                }
                continue;
            }
            if (ch === "^") {
                i++;
                const exp = parsePowerOperand();
                out += `^{${exp}}`;
                continue;
            }
            if (ch === "/") {
                i++;
                const match = out.match(/([0-9A-Za-z]+(?:\^\{[^}]*\})?)$/);
                const denom = parseFractionOperand();
                if (match) {
                    const numer = match[1];
                    out = out.slice(0, out.length - numer.length) + `\\frac{${numer}}{${denom}}`;
                } else {
                    out += `\\frac{}{${denom}}`;
                }
                continue;
            }

            out += ch;
            i++;
        }
        return out;
    }

    function parsePowerOperand() {
        if (i >= input.length) return "";
        if (input[i] === "(") {
            i++;
            return parseGroup(false, true);
        }
        let exp = "";
        while (i < input.length && /[0-9A-Za-z+\-]/.test(input[i])) {
            if ((input[i] === "+" || input[i] === "-") && exp.length > 0) break;
            exp += input[i];
            i++;
        }
        return exp;
    }

    function parseFractionOperand() {
        if (i >= input.length) return "";
        if (input[i] === "(") {
            i++;
            return parseGroup(false, true);
        }
        let denom = "";
        while (i < input.length && /[0-9A-Za-z]/.test(input[i])) {
            denom += input[i];
            i++;
        }
        if (input[i] === "^") {
            i++;
            denom += `^{${parsePowerOperand()}}`;
        }
        return denom;
    }

    return parseGroup(false, false);
}

const insertFormulaButton = document.getElementById("insertFormulaButton");
if (insertFormulaButton) {
    insertFormulaButton.addEventListener("click", () => {
        const raw = prompt(
            "数式を入力してください。\n" +
            "例：3x^2\\+4xy\\+√2x+3\\+3/(4x+3y+2)\\-3dy\n" +
            "・累乗：^\n・分数：/（多項式は()で囲む）\n・ルート：√〜\\\n・各項の区切り：\\"
        );
        if (!raw || !raw.trim()) return;

        const latex = parseMetaxerFormula(raw);
        if (!latex) return;

        const el = document.createElement("div");
        el.className = "editor-object formula-object";
        el.contentEditable = "false";
        el.dataset.formulaRaw = raw.trim();
        el.dataset.formulaLatex = latex;
        el.dataset.formulaSize = "24";

        const renderBox = document.createElement("span");
        renderBox.className = "formula-render";
        renderBox.style.fontSize = "24px";

        if (window.katex && typeof window.katex.render === "function") {
            try {
                window.katex.render(latex, renderBox, {
                    throwOnError: false,
                    displayMode: false
                });
            } catch (error) {
                console.error(error);
                renderBox.textContent = latex;
            }
        } else {
            alert("数式ライブラリ（KaTeX）を読み込み中です。数秒後にもう一度お試しください。");
            renderBox.textContent = latex;
        }

        el.append(renderBox);
        addObject(el);
    });
}

documentEditor.addEventListener('pointerdown', e => {
    const obj = e.target.closest('.editor-object');
    if (!obj || !documentEditor.contains(obj)) {
        document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
        activeObject = null;
        return;
    }
    if (e.target.closest('.object-controls') && e.target.closest('.object-rotate-handle')) {
        selectObject(obj);
        objectGesture = {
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
        selectObject(obj);
        objectGesture = {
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
        selectObject(obj);
        objectGesture = {
            obj,
            mode: 'move',
            startX: e.clientX,
            startY: e.clientY,
            left: parseFloat(obj.style.left) || 0,
            top: parseFloat(obj.style.top) || 0
        };
        e.preventDefault();
    }
});

document.addEventListener('pointermove', e => {
    if (!objectGesture) return;
    const g = objectGesture;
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
    if (objectGesture) {
        objectGesture = null;
        markDirty();
    }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
        activeObject = null;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') &&
        activeObject &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) &&
        !activeObject.classList.contains('textbox')) {
        e.preventDefault();
        activeObject.remove();
        activeObject = null;
        markDirty();
    }
});

// 既存画像と追加オブジェクトの選択をページ切替時に整理
const previousRenderCurrentPage = renderCurrentPage;
renderCurrentPage = function () {
    previousRenderCurrentPage();
    activeObject = null;
    tableOps.classList.remove('visible');
    document.querySelectorAll('.editor-object.selected').forEach(x => x.classList.remove('selected'));
    const hasNumber = !!getPageContent()?.querySelector('.editor-page-number');
    showPageNumberToggle.checked = hasNumber;
    pageNumberDisplay.hidden = !hasNumber;
    pageNumberDisplay.textContent = hasNumber
        ? `PAGE ${String(currentPages.find(p => p.id === currentPageId)?.page_number || 1).padStart(2, '0')}`
        : '';
};
/* =====================================
   PAGE 01 を A4 固定 + フォントサイズ・行間の数値入力
===================================== */

function enforceCoverA4IfFirstPage() {
    const page = currentPages.find(p => p.id === currentPageId);
    const content = getPageContent();
    if (!page || !content) return;

    if (page.page_number === 1) {
        content.style.maxWidth = "794px";
        content.style.width = "794px";
        content.style.minHeight = "1123px";
        content.dataset.paperSize = "A4";
        content.dataset.paperWidth = "794";
        content.dataset.paperHeight = "1123";
        paperSizeSelect.value = "A4";
        orientationSelect.value = "portrait";
    } else {
        content.style.width = "100%";
    }
}

// ページ描画時に 1ページ目ならA4固定を適用
const prevRenderForA4 = renderCurrentPage;
renderCurrentPage = function () {
    prevRenderForA4();
    enforceCoverA4IfFirstPage();
};

// フォントサイズの数値入力（px）
const fontSizeInput = document.getElementById("fontSizeInput");
if (fontSizeInput) {
    fontSizeInput.addEventListener("mousedown", () => {
        savedRange = saveSelection();
    });
    fontSizeInput.addEventListener("change", () => {
        const px = Math.max(8, Math.min(120, Number(fontSizeInput.value) || 16));
        fontSizeInput.value = px;
        documentEditor.focus();
        restoreSelection(savedRange);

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
            savedRange = next.cloneRange();
        } else {
            documentEditor.style.fontSize = `${px}px`;
        }
        markDirty();
    });
}

// 行間の数値入力
const lineSpacingInput = document.getElementById("lineSpacingInput");
if (lineSpacingInput) {
    lineSpacingInput.addEventListener("input", () => {
        const val = Math.max(0.8, Math.min(4, Number(lineSpacingInput.value) || 1.8));
        const content = getPageContent();
        if (!content) return;
        content.dataset.lineSpacing = String(val);
        content.style.lineHeight = String(val);
        markDirty();
    });
}
/* =====================================
   図形の色変更（塗りつぶし・枠線）
===================================== */

const shapeFillColor = document.getElementById("shapeFillColor");
const shapeBorderColor = document.getElementById("shapeBorderColor");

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
    markDirty();
}

shapeFillColor?.addEventListener("input", () => applyShapeColor("fill", shapeFillColor.value));
shapeBorderColor?.addEventListener("input", () => applyShapeColor("border", shapeBorderColor.value));

/* =====================================
   複数選択・右クリック範囲選択・グループ化
===================================== */

let multiSelectedItems = new Set();
let marqueeState = null;

function getSelectedCanvasItems() {
    return [...multiSelectedItems].filter(el => el && el.isConnected);
}

function clearMultiSelection() {
    multiSelectedItems.forEach(el => {
        el.classList.remove("selected", "image-selected");
    });
    multiSelectedItems.clear();
}

function selectCanvasItemWithGroup(item, additive = false) {
    if (!additive) clearMultiSelection();

    const groupId = item.dataset.groupId;
    const targets = groupId
        ? [...getPageContent().querySelectorAll(`[data-group-id="${groupId}"]`)]
        : [item];

    targets.forEach(el => {
        multiSelectedItems.add(el);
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
    markDirty();
}

// グループ解除
function ungroupSelectedItems() {
    const items = getSelectedCanvasItems();
    if (!items.length) return;
    items.forEach(el => {
        delete el.dataset.groupId;
    });
    markDirty();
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
documentEditor.addEventListener("contextmenu", e => {
    if (marqueeState?.moved) {
        e.preventDefault();
    }
});

// 右クリック＋ドラッグで紫の選択ボックスを表示
documentEditor.addEventListener("pointerdown", e => {
    // 右ボタン(button === 2) かつ オブジェクトの上ではない場所
    if (e.button !== 2) return;
    if (e.target.closest(".editor-object, .editor-image-object")) return;

    const content = getPageContent();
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

    marqueeState = { box, startX, startY, moved: false };
});

document.addEventListener("pointermove", e => {
    if (!marqueeState) return;
    const content = getPageContent();
    if (!content) return;

    const contentRect = content.getBoundingClientRect();
    const curX = e.clientX - contentRect.left + content.scrollLeft;
    const curY = e.clientY - contentRect.top + content.scrollTop;

    const left = Math.min(marqueeState.startX, curX);
    const top = Math.min(marqueeState.startY, curY);
    const width = Math.abs(curX - marqueeState.startX);
    const height = Math.abs(curY - marqueeState.startY);

    if (width > 4 || height > 4) marqueeState.moved = true;

    marqueeState.box.style.left = `${left}px`;
    marqueeState.box.style.top = `${top}px`;
    marqueeState.box.style.width = `${width}px`;
    marqueeState.box.style.height = `${height}px`;
});

document.addEventListener("pointerup", () => {
    if (!marqueeState) return;

    const content = getPageContent();
    const boxRect = marqueeState.box.getBoundingClientRect();
    marqueeState.box.remove();
    const didMove = marqueeState.moved;
    marqueeState = null;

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
/* =====================================
   Start
===================================== */

initialize();