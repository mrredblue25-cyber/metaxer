import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { supabase } from "../core/supabase-config.js";
import { SaveFunctions } from "../save/save.js";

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
   Book一覧
===================================== */

async function loadBooks() {
    dom.bookList.textContent = "読み込み中...";

    const { data, error } = await supabase
        .from("learning_books")
        .select("*")
        .order("updated_at", { ascending: false });

    if (error) {
        dom.bookList.textContent = "教材を読み込めませんでした。";
        console.error(error);
        return;
    }

    dom.bookList.replaceChildren();

    if (!data || data.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "まだBookがありません。＋ボタンから作成できます。";
        dom.bookList.appendChild(empty);
        return;
    }

    for (const book of data) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "book-item";

        if (state.currentBook?.id === book.id) {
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

        dom.bookList.appendChild(button);
    }
}

/* =====================================
   Bookを開く
===================================== */

async function openBook(book) {
    if (state.currentBook?.id === book.id) return;

    if (state.currentBook && state.isDirty) {
        const saved = await SaveFunctions.saveCurrentPage();

        if (!saved) return;
    }

    state.currentBook = book;
    state.currentPages = [];
    state.currentPageId = null;

    dom.bookTitle.value = book.title;

    dom.bookCategory.textContent =
        `${book.subject}  /  中学${book.grade}年  /  ${book.unit}`;

    updatePublishButton();

    dom.welcomeScreen.hidden = true;
    dom.editorScreen.hidden = false;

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

    state.currentPages = data || [];

    if (state.currentPages.length === 0) {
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

        state.currentPages = [newPage];
    }

    state.currentPageId = state.currentPages[0].id;

    globalThis.renderCurrentPage();
    globalThis.renderPageList();
    await loadBooks();

    state.isDirty = false;
    SaveFunctions.setSaveStatus("保存済み", "saved");
}

/* =====================================
   Book作成モーダル
===================================== */

function openBookModal() {
    dom.bookForm.reset();

    dom.newBookUnit.replaceChildren();

    const option = document.createElement("option");
    option.value = "";
    option.textContent = "先に教科と学年を選択してください";
    dom.newBookUnit.appendChild(option);

    dom.newBookUnit.disabled = true;

    dom.modalMessage.textContent = "";
    dom.bookModal.hidden = false;
    dom.newBookTitle.focus();
}

function closeBookModal() {
    dom.bookModal.hidden = true;
}

function updateUnitOptions() {
    const subject = dom.newBookSubject.value;
    const grade = Number(dom.newBookGrade.value);

    dom.newBookUnit.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "単元を選択してください";
    dom.newBookUnit.appendChild(placeholder);

    if (!subject || !grade || !unitData[subject]?.[grade]) {
        dom.newBookUnit.disabled = true;
        return;
    }

    for (const unit of unitData[subject][grade]) {
        const option = document.createElement("option");
        option.value = unit;
        option.textContent = unit;
        dom.newBookUnit.appendChild(option);
    }

    dom.newBookUnit.disabled = false;
}

async function createBook(event) {
    event.preventDefault();

    const title = dom.newBookTitle.value.trim();
    const subject = dom.newBookSubject.value;
    const grade = Number(dom.newBookGrade.value);
    const unit = dom.newBookUnit.value;

    if (!title || !subject || !grade || !unit) {
        dom.modalMessage.textContent = "すべての項目を入力してください。";
        return;
    }

    dom.createBookButton.disabled = true;
    dom.createBookButton.textContent = "作成しています...";

    try {
        const { data: book, error } = await supabase
            .from("learning_books")
            .insert({
                title,
                subject,
                grade,
                unit,
                is_published: false,
                created_by: state.currentUser.id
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

        globalThis.closeBookModal();

        state.currentBook = book;
        state.currentPages = [firstPage];
        state.currentPageId = firstPage.id;

        dom.bookTitle.value = book.title;
        dom.bookCategory.textContent =
            `${book.subject}  /  中学${book.grade}年  /  ${book.unit}`;

        dom.welcomeScreen.hidden = true;
        dom.editorScreen.hidden = false;

        updatePublishButton();
        globalThis.renderCurrentPage();
        globalThis.renderPageList();

        state.isDirty = false;
        SaveFunctions.setSaveStatus("新しいBookを作成しました", "saved");

        await loadBooks();

    } catch (error) {
        console.error(error);
        dom.modalMessage.textContent =
            error.message || "Bookを作成できませんでした。";

    } finally {
        dom.createBookButton.disabled = false;
        dom.createBookButton.textContent = "Bookを作成する";
    }
}

/* =====================================
   公開状態
===================================== */

function updatePublishButton() {
    if (!state.currentBook) return;

    if (state.currentBook.is_published) {
        dom.publishButton.textContent = "公開中";
        dom.publishButton.classList.add("published");
    } else {
        dom.publishButton.textContent = "非公開";
        dom.publishButton.classList.remove("published");
    }
}

async function togglePublish() {
    if (!state.currentBook) return;

    if (state.isDirty) {
        const saved = await SaveFunctions.saveCurrentPage();
        if (!saved) return;
    }

    const nextState = !state.currentBook.is_published;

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
        .eq("id", state.currentBook.id);

    if (error) {
        alert("公開状態を変更できませんでした。");
        console.error(error);
        return;
    }

    state.currentBook.is_published = nextState;
    updatePublishButton();
    await loadBooks();
}

globalThis.loadBooks = loadBooks;
globalThis.openBook = openBook;
globalThis.openBookModal = openBookModal;
globalThis.closeBookModal = closeBookModal;
globalThis.updateUnitOptions = updateUnitOptions;
globalThis.createBook = createBook;
globalThis.updatePublishButton = updatePublishButton;
globalThis.togglePublish = togglePublish;
