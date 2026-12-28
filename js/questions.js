'use strict'
export function initQuestions(supabase, user) {
    const form = document.getElementById("questionForm");
    const list = document.getElementById("questionList");
    const message = document.getElementById("questionMessage");

    const cardsArea = document.getElementById("questionCards");
    const countInput = document.getElementById("questionCount");
    const generateButton = document.getElementById("generateQuestionsButton");

    const questionId = document.getElementById("questionId");
    const saveButton = document.getElementById("saveButton");
    const cancelButton = document.getElementById("cancelEditButton");

    const batchSettings = document.getElementById("batchSettings");
    const editorTitle = document.getElementById("editorTitle");

    let editingMode = false;

    // =====================================
    // 問題入力欄を作成
    // =====================================

    function createQuestionCard(index, question = null) {
        const card = document.createElement("section");
        card.className = "question-card";
        card.dataset.index = index;

        const options = Array.isArray(question?.options)
            ? question.options.join("\n")
            : "";

        card.innerHTML = `
            <div class="question-card-heading">
                <h3>問題 <span class="question-number">${index + 1}</span></h3>
            </div>

            <label>問題文</label>
            <textarea
                data-field="questionText"
                rows="5"
                required
                placeholder="問題文を入力してください"
            ></textarea>

            <label>回答方式</label>
            <select data-field="answerType">
                <option value="text">記述式</option>
                <option value="choice">選択式</option>
            </select>

            <div class="question-options" hidden>
                <label>選択肢（1行につき1つ）</label>
                <textarea
                    data-field="options"
                    rows="5"
                    placeholder="選択肢A&#10;選択肢B&#10;選択肢C&#10;選択肢D"
                ></textarea>
            </div>

            <label>正解</label>
            <input
                type="text"
                data-field="correctAnswer"
                required
                placeholder="正解を入力してください"
            >

            <label class="checkbox-label">
                <input
                    type="checkbox"
                    data-field="acceptHiragana"
                >
                ひらがなでの回答も正解にする
            </label>

            <label>解説</label>
            <textarea
                data-field="explanation"
                rows="4"
                placeholder="解説を入力してください"
            ></textarea>

            <label>問題画像</label>
            <input
                type="file"
                data-field="questionImage"
                accept="image/png,image/jpeg,image/webp,image/gif"
            >

            <p class="help">PNG・JPEG・WebP・GIF、最大5MB</p>

            <div class="current-image"></div>
        `;

        card.querySelector('[data-field="questionText"]').value =
            question?.question_text || "";

        card.querySelector('[data-field="answerType"]').value =
            question?.answer_type || "text";

        card.querySelector('[data-field="options"]').value = options;

        card.querySelector('[data-field="correctAnswer"]').value =
            question?.correct_answer || "";

        card.querySelector('[data-field="acceptHiragana"]').checked =
            question?.accept_hiragana || false;

        card.querySelector('[data-field="explanation"]').value =
            question?.explanation || "";

        card.dataset.existingImage = question?.image_url || "";

        const optionsArea = card.querySelector(".question-options");

        optionsArea.hidden =
            card.querySelector('[data-field="answerType"]').value !== "choice";

        if (question?.image_url) {
            const img = document.createElement("img");
            img.src = question.image_url;
            img.alt = "現在の問題画像";
            card.querySelector(".current-image").appendChild(img);
        }

        return card;
    }

    // =====================================
    // 指定数の問題欄を生成
    // =====================================

    function generateQuestions() {
        if (editingMode) return;

        const count = Number(countInput.value);

        if (!Number.isInteger(count) || count < 1 || count > 50) {
            message.textContent =
                "問題数は1〜50の整数で指定してください。";
            return;
        }

        message.textContent = "";
        cardsArea.replaceChildren();

        for (let i = 0; i < count; i++) {
            cardsArea.appendChild(createQuestionCard(i));
        }

        saveButton.textContent =
            `${count}問まとめて保存`;
    }

    generateButton.addEventListener("click", generateQuestions);

    // 最初は1問分を表示
    generateQuestions();

    // =====================================
    // 回答方式の切り替え
    // =====================================

    cardsArea.addEventListener("change", (event) => {
        if (!event.target.matches('[data-field="answerType"]')) {
            return;
        }

        const card = event.target.closest(".question-card");
        const optionsArea = card.querySelector(".question-options");

        optionsArea.hidden = event.target.value !== "choice";
    });

    // =====================================
    // 問題一覧読み込み
    // =====================================

    document.getElementById("reloadButton")
        .addEventListener("click", loadQuestions);

    async function loadQuestions() {
        list.textContent = "読み込み中...";

        const { data, error } = await supabase
            .from("questions")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            list.textContent = "問題の読み込みに失敗しました。";
            return;
        }

        list.replaceChildren();

        if (!data || data.length === 0) {
            list.textContent = "まだ問題は登録されていません。";
            return;
        }

        for (const q of data) {
            const item = document.createElement("div");
            item.className = "question-item";

            const title = document.createElement("h3");
            title.textContent = q.question_text;

            const meta = document.createElement("div");
            meta.className = "question-meta";
            meta.textContent =
                `${q.subject} / 中学${q.grade}年 / ${q.unit}`;

            const type = document.createElement("div");
            type.className = "question-meta";
            type.textContent =
                q.answer_type === "choice" ? "選択式" : "記述式";

            const status = document.createElement("p");
            status.className = q.is_published
                ? "published"
                : "unpublished";

            status.textContent =
                q.is_published ? "公開中" : "非公開";

            const actions = document.createElement("div");
            actions.className = "question-actions";

            const editButton = document.createElement("button");
            editButton.className = "edit-button";
            editButton.textContent = "編集";
            editButton.addEventListener("click", () => editQuestion(q));

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button";
            deleteButton.textContent = "削除";
            deleteButton.addEventListener("click", () => deleteQuestion(q));

            actions.append(editButton, deleteButton);
            item.append(title, meta, type, status, actions);
            list.appendChild(item);
        }
    }

    // =====================================
    // 問題編集
    // =====================================

    function editQuestion(q) {
        editingMode = true;

        questionId.value = q.id;

        document.getElementById("subject").value = q.subject;
        document.getElementById("grade").value = String(q.grade);
        document.getElementById("unit").value = q.unit;

        document.getElementById("isPublished").checked =
            q.is_published;

        batchSettings.hidden = true;
        countInput.disabled = true;
        generateButton.disabled = true;

        cardsArea.replaceChildren();
        cardsArea.appendChild(createQuestionCard(0, q));

        editorTitle.textContent = "問題を編集";
        saveButton.textContent = "変更を保存";
        cancelButton.hidden = false;

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // =====================================
    // 画像アップロード
    // =====================================

    async function uploadImage(file) {
        if (!file) return null;

        const allowedTypes = [
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif"
        ];

        if (!allowedTypes.includes(file.type)) {
            throw new Error("対応していない画像形式です。");
        }

        if (file.size > 5 * 1024 * 1024) {
            throw new Error("画像は5MB以下にしてください。");
        }

        const extension = file.name.split(".").pop().toLowerCase();

        const path =
            `${user.id}/${crypto.randomUUID()}.${extension}`;

        const { error } = await supabase.storage
            .from("question-images")
            .upload(path, file, {
                contentType: file.type,
                upsert: false
            });

        if (error) throw error;

        const { data } = supabase.storage
            .from("question-images")
            .getPublicUrl(path);

        return data.publicUrl;
    }

    // =====================================
    // 問題データ作成・検証
    // =====================================

    async function collectQuestion(card) {
        const get = (name) =>
            card.querySelector(`[data-field="${name}"]`);

        const questionText = get("questionText").value.trim();
        const answerType = get("answerType").value;

        const options = answerType === "choice"
            ? get("options").value
                .split("\n")
                .map(value => value.trim())
                .filter(Boolean)
            : [];

        const correctAnswer =
            get("correctAnswer").value.trim();

        if (!questionText) {
            throw new Error("問題文を入力してください。");
        }

        if (!correctAnswer) {
            throw new Error("正解を入力してください。");
        }

        if (answerType === "choice" && options.length < 2) {
            throw new Error("選択肢を2つ以上入力してください。");
        }

        if (
            answerType === "choice" &&
            !options.includes(correctAnswer)
        ) {
            throw new Error(
                "選択式の正解は選択肢の中から指定してください。"
            );
        }

        const file = get("questionImage").files[0];

        let imageUrl = card.dataset.existingImage || null;

        if (file) {
            imageUrl = await uploadImage(file);
        }

        return {
            subject: document.getElementById("subject").value,
            grade: Number(document.getElementById("grade").value),
            unit: document.getElementById("unit").value.trim(),
            question_text: questionText,
            answer_type: answerType,
            options,
            correct_answer: correctAnswer,
            accept_hiragana: get("acceptHiragana").checked,
            explanation: get("explanation").value.trim(),
            image_url: imageUrl,
            is_published:
                document.getElementById("isPublished").checked
        };
    }

    // =====================================
    // 保存
    // =====================================

    form.addEventListener("submit", saveQuestions);

    async function saveQuestions(event) {
        event.preventDefault();

        message.textContent = "";

        const unit = document.getElementById("unit").value.trim();

        if (!unit) {
            message.textContent = "単元名を入力してください。";
            return;
        }

        const cards = [
            ...cardsArea.querySelectorAll(".question-card")
        ];

        if (cards.length === 0) {
            message.textContent = "問題欄を作成してください。";
            return;
        }

        saveButton.disabled = true;
        generateButton.disabled = true;

        try {
            const payloads = [];

            for (let i = 0; i < cards.length; i++) {
                message.textContent =
                    `${i + 1}/${cards.length}問目を確認しています...`;

                const payload = await collectQuestion(cards[i]);

                payloads.push(payload);
            }

            if (editingMode) {
                const { error } = await supabase
                    .from("questions")
                    .update(payloads[0])
                    .eq("id", Number(questionId.value));

                if (error) throw error;

                message.textContent = "問題を更新しました。";

            } else {
                const rows = payloads.map(payload => ({
                    ...payload,
                    created_by: user.id
                }));

                const { error } = await supabase
                    .from("questions")
                    .insert(rows);

                if (error) throw error;

                message.textContent =
                    `${rows.length}問の問題をまとめて保存しました。`;
            }

            await loadQuestions();
            resetForm();

        } catch (error) {
            message.textContent =
                error.message || "保存に失敗しました。";

        } finally {
            saveButton.disabled = false;

            if (!editingMode) {
                generateButton.disabled = false;
            }
        }
    }

    // =====================================
    // 削除
    // =====================================

    async function deleteQuestion(q) {
        if (!confirm("この問題を削除しますか？")) return;

        const { error } = await supabase
            .from("questions")
            .delete()
            .eq("id", q.id);

        if (error) {
            alert("削除に失敗しました: " + error.message);
            return;
        }

        await loadQuestions();
    }

    // =====================================
    // 編集キャンセル・初期化
    // =====================================

    cancelButton.addEventListener("click", resetForm);

    function resetForm() {
        form.reset();

        questionId.value = "";
        editingMode = false;

        batchSettings.hidden = false;
        countInput.disabled = false;
        generateButton.disabled = false;

        countInput.value = 1;

        cardsArea.replaceChildren();

        editorTitle.textContent = "新しい問題を作成";
        saveButton.textContent = "問題をまとめて保存";

        cancelButton.hidden = true;

        generateQuestions();
    }

    loadQuestions();
}