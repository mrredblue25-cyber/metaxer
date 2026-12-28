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

    // 直前の保存処理が終わってから実行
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

            // 保存中に新しい変更がなければ保存済みにする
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
            // ページ作成に失敗した場合は空のBookも削除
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
   contenteditable標準の段落生成に依存しない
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
    const caretNode = document.createTextNode("");
    range.insertNode(lineBreak);
    lineBreak.after(caretNode);

    const nextRange = document.createRange();
    nextRange.setStart(caretNode, 0);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);

    savedRange = nextRange.cloneRange();
    updateCharacterCount();
    markDirty();
});

/* =====================================
   貼り付け
   外部HTMLをそのまま取り込まない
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

    pageWidthSelect.value = ["640", "760", "900", "100%"].includes(width)
        ? width : "760";
    lineSpacingSelect.value = ["1.4", "1.6", "1.8", "2", "2.2", "2.5"].includes(spacing)
        ? spacing : "1.8";

    applyPageLayout();
    normalizeImageObjects();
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
            const range = selection.getRangeAt(0);
            range.deleteContents();
            range.insertNode(frame);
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
   Start
===================================== */

initialize();