'use strict';

import { supabase } from "./learning-editor/core/supabase-config.js";

const bookshelf = document.getElementById("learningBookshelf");
const viewer = document.getElementById("bookViewer");
const viewerTitle = document.getElementById("viewerBookTitle");
const viewerPageInfo = document.getElementById("viewerPageInfo");
const viewerSheet = document.getElementById("viewerPageSheet");
const viewerContent = document.getElementById("viewerPageContent");

const closeViewerButton = document.getElementById("closeBookViewer");
const prevPageButton = document.getElementById("prevPageButton");
const nextPageButton = document.getElementById("nextPageButton");

let currentPages = [];
let currentPageIndex = 0;
let isTurning = false;

window.loadMetaxerLearningBooks = loadMetaxerLearningBooks;

async function loadMetaxerLearningBooks(subject, grade, unit) {
    if (!bookshelf || !viewer) return;

    viewer.hidden = true;
    bookshelf.hidden = false;
    bookshelf.textContent = "教材を読み込んでいます...";

    // 公開中のBookを取得
    const { data: books, error } = await supabase
        .from("learning_books")
        .select("*")
        .eq("subject", subject)
        .eq("grade", grade)
        .eq("unit", unit)
        .eq("is_published", true)
        .order("updated_at", { ascending: false });

    if (error) {
        console.error(error);
        bookshelf.textContent = "教材の読み込みに失敗しました。";
        return;
    }

    bookshelf.replaceChildren();

    if (!books?.length) {
        bookshelf.innerHTML = `
            <div class="coming-soon">
                <span>01</span>
                <h2>教材を準備中です。</h2>
                <p>この単元には、まだ公開されている教材がありません。</p>
            </div>
        `;
        return;
    }

    // 表紙（1ページ目）を一括取得
    const bookIds = books.map(book => book.id);
    const { data: coverPages, error: coverError } = await supabase
        .from("learning_book_pages")
        .select("book_id, page_number, title, content_html")
        .in("book_id", bookIds)
        .eq("page_number", 1);

    if (coverError) {
        console.error(coverError);
    }

    const coverMap = new Map();
    (coverPages || []).forEach(page => {
        coverMap.set(page.book_id, page);
    });

    books.forEach(book => {
        const cover = coverMap.get(book.id);

        const card = document.createElement("button");
        card.type = "button";
        card.className = "book-cover-card";

        // A4縦 (794 x 1123) のサムネイル枠
        const frame = document.createElement("div");
        frame.className = "book-cover-frame";

        const inner = document.createElement("div");
        inner.className = "book-cover-scaled";
        inner.innerHTML = cover?.content_html || `
            <div class="book-cover-fallback">
                <span>METAXER</span>
                <strong>${escapeHtml(book.title)}</strong>
            </div>
        `;

        // 編集用の操作ハンドルなどは表示しない
        stripEditorControls(inner);

        frame.appendChild(inner);

        const caption = document.createElement("div");
        caption.className = "book-cover-caption";

        const title = document.createElement("strong");
        title.textContent = book.title;

        const meta = document.createElement("span");
        meta.textContent = "開いて読む →";

        caption.append(title, meta);
        card.append(frame, caption);

        card.addEventListener("click", () => openBookViewer(book));
        bookshelf.appendChild(card);
    });

    // 画面幅に合わせて表紙の縮小率を計算
    resizeCoverScales();
}

async function openBookViewer(book) {
    viewerTitle.textContent = book.title;
    viewerContent.textContent = "ページを読み込んでいます...";
    bookshelf.hidden = true;
    viewer.hidden = false;

    const { data: pages, error } = await supabase
        .from("learning_book_pages")
        .select("*")
        .eq("book_id", book.id)
        .order("page_number", { ascending: true });

    if (error || !pages?.length) {
        console.error(error);
        viewerContent.textContent = "ページを読み込めませんでした。";
        currentPages = [];
        updateViewerNav();
        return;
    }

    currentPages = pages;
    currentPageIndex = 0;
    renderViewerPage();
}

function renderViewerPage() {
    const page = currentPages[currentPageIndex];
    if (!page) return;

    viewerContent.innerHTML = page.content_html || "<p>このページにはまだ内容がありません。</p>";
    stripEditorControls(viewerContent);
    updateViewerNav();
}

function updateViewerNav() {
    const total = currentPages.length || 1;
    viewerPageInfo.textContent =
        `PAGE ${String(currentPageIndex + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

    prevPageButton.disabled = currentPageIndex <= 0;
    nextPageButton.disabled = currentPageIndex >= currentPages.length - 1;
}

function turnPage(direction) {
    if (isTurning) return;
    const nextIndex = currentPageIndex + direction;
    if (nextIndex < 0 || nextIndex >= currentPages.length) return;

    isTurning = true;
    const animClass = direction > 0 ? "turn-next-out" : "turn-prev-out";
    const inClass = direction > 0 ? "turn-next-in" : "turn-prev-in";

    viewerSheet.classList.add(animClass);

    setTimeout(() => {
        currentPageIndex = nextIndex;
        renderViewerPage();
        viewerSheet.classList.remove(animClass);
        viewerSheet.classList.add(inClass);

        setTimeout(() => {
            viewerSheet.classList.remove(inClass);
            isTurning = false;
        }, 260);
    }, 220);
}

function stripEditorControls(root) {
    root.querySelectorAll(".object-controls, .image-resize-handle").forEach(el => el.remove());
    root.querySelectorAll("[contenteditable]").forEach(el => el.setAttribute("contenteditable", "false"));
    root.querySelectorAll(".selected, .image-selected, .selected-cell").forEach(el => {
        el.classList.remove("selected", "image-selected", "selected-cell");
    });
}

function resizeCoverScales() {
    document.querySelectorAll(".book-cover-frame").forEach(frame => {
        const scaled = frame.querySelector(".book-cover-scaled");
        if (!scaled) return;
        const scale = frame.clientWidth / 794;
        scaled.style.transform = `scale(${scale})`;
    });
}

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

closeViewerButton?.addEventListener("click", () => {
    viewer.hidden = true;
    bookshelf.hidden = false;
    resizeCoverScales();
});

prevPageButton?.addEventListener("click", () => turnPage(-1));
nextPageButton?.addEventListener("click", () => turnPage(1));

window.addEventListener("resize", resizeCoverScales);

document.addEventListener("keydown", e => {
    if (!viewer || viewer.hidden) return;
    if (e.key === "ArrowRight") turnPage(1);
    if (e.key === "ArrowLeft") turnPage(-1);
    if (e.key === "Escape") {
        viewer.hidden = true;
        bookshelf.hidden = false;
    }
});