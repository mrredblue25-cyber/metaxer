'use strict';

const unitData = {
    "国語": {
        1: ["言葉の単位", "文の成分", "漢字の成り立ち", "説明文の読解", "文学的文章の読解", "古典入門", "文法の基礎", "詩・短歌・俳句"],
        2: ["文法の復習", "敬語", "説明文の読解", "文学的文章の読解", "古典", "短歌・俳句", "漢字・語句"],
        3: ["論説文の読解", "文学的文章の読解", "古典の読解", "文法の総復習", "漢字・語句", "作文・表現"]
    },
    "数学": {
        1: ["正の数・負の数", "文字と式", "一次方程式", "比例と反比例", "平面図形", "空間図形", "データの活用"],
        2: ["式の計算", "連立方程式", "一次関数", "平行と合同", "三角形と四角形", "確率", "データの比較"],
        3: ["多項式", "平方根", "二次方程式", "関数 y=ax²", "相似な図形", "円の性質", "三平方の定理", "標本調査"]
    },
    "英語": {
        1: ["be動詞", "一般動詞", "疑問詞", "複数形", "代名詞", "can", "現在進行形", "過去形"],
        2: ["過去形の復習", "未来表現", "助動詞", "不定詞", "動名詞", "比較", "受け身", "接続詞"],
        3: ["現在完了形", "現在完了進行形", "関係代名詞", "分詞", "間接疑問文", "仮定法", "長文読解"]
    },
    "理科": {
        1: ["植物の分類", "植物のつくりとはたらき", "動物の分類", "身のまわりの物質", "水溶液", "光と音", "力と圧力", "火山と地震", "地層"],
        2: ["化学変化", "原子・分子", "化学反応式", "生物のからだのつくり", "消化と吸収", "電流", "磁界", "気象", "天気の変化"],
        3: ["運動とエネルギー", "力のはたらき", "仕事とエネルギー", "化学変化とイオン", "酸・アルカリ", "生命の連続性", "遺伝", "地球と宇宙", "天体の動き"]
    },
    "社会": {
        1: ["世界の姿", "世界各地の人々の生活", "日本の姿", "世界の諸地域", "古代文明", "日本の古代", "中世の日本"],
        2: ["日本の地域的特色", "日本の諸地域", "近世の日本", "近代の日本", "明治維新", "近代国家の成立"],
        3: ["現代の日本と世界", "第二次世界大戦後の世界", "日本国憲法", "人権と民主主義", "国会・内閣・裁判所", "経済のしくみ", "国際社会", "地球社会の課題"]
    }
};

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
    const subjectInput = document.getElementById("subject");
    const gradeInput = document.getElementById("grade");
    const unitInput = document.getElementById("unit");
    const collectionTitleInput = document.getElementById("collectionTitle");

    let editingMode = false;

    function updateUnits(selected = "") {
        const units = unitData[subjectInput.value]?.[Number(gradeInput.value)] || [];
        unitInput.replaceChildren();

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "単元を選択してください";
        unitInput.appendChild(placeholder);

        units.forEach(unit => {
            const option = document.createElement("option");
            option.value = unit;
            option.textContent = unit;
            unitInput.appendChild(option);
        });

        if (units.includes(selected)) {
            unitInput.value = selected;
        }
    }

    subjectInput.addEventListener("change", () => updateUnits());
    gradeInput.addEventListener("change", () => updateUnits());

    updateUnits();

    function createQuestionCard(index, question = null) {
        const card = document.createElement("section");
        card.className = "question-card";
        card.dataset.index = index;

        card.innerHTML = `
            <div class="question-card-heading">
                <h3>問題 <span class="question-number">${index + 1}</span></h3>
            </div>

            <label>問題文</label>
            <textarea data-field="questionText" rows="5" required
                placeholder="問題文を入力してください"></textarea>

            <label>回答方式</label>
            <select data-field="answerType">
                <option value="text">記述式</option>
                <option value="choice">選択式</option>
            </select>

            <div class="question-options" hidden>
                <label>選択肢（1行につき1つ）</label>
                <textarea data-field="options" rows="5"
                    placeholder="選択肢A&#10;選択肢B&#10;選択肢C&#10;選択肢D"></textarea>
            </div>

            <label>正解</label>
            <input type="text" data-field="correctAnswer" required
                placeholder="正解を入力してください">

            <label class="checkbox-label">
                <input type="checkbox" data-field="acceptHiragana">
                ひらがなでの回答も正解にする
            </label>

            <label>解説</label>
            <textarea data-field="explanation" rows="4"
                placeholder="解説を入力してください"></textarea>

            <label>問題画像</label>
            <input type="file" data-field="questionImage"
                accept="image/png,image/jpeg,image/webp,image/gif">

            <p class="help">PNG・JPEG・WebP・GIF、最大5MB</p>
            <div class="current-image"></div>
        `;

        const get = name => card.querySelector(`[data-field="${name}"]`);

        get("questionText").value = question?.question_text || "";
        get("answerType").value = question?.answer_type || "text";
        get("options").value = Array.isArray(question?.options)
            ? question.options.join("\n")
            : "";
        get("correctAnswer").value = question?.correct_answer || "";
        get("acceptHiragana").checked = question?.accept_hiragana || false;
        get("explanation").value = question?.explanation || "";

        card.dataset.existingImage = question?.image_url || "";

        card.querySelector(".question-options").hidden =
            get("answerType").value !== "choice";

        if (question?.image_url) {
            const img = document.createElement("img");
            img.src = question.image_url;
            img.alt = "現在の問題画像";
            card.querySelector(".current-image").appendChild(img);
        }

        return card;
    }

    function generateQuestions() {
        if (editingMode) return;

        const count = Number(countInput.value);

        if (!Number.isInteger(count) || count < 1 || count > 50) {
            message.textContent = "問題数は1〜50の整数で指定してください。";
            return;
        }

        message.textContent = "";
        cardsArea.replaceChildren();

        for (let i = 0; i < count; i++) {
            cardsArea.appendChild(createQuestionCard(i));
        }

        saveButton.textContent = `${count}問まとめて保存`;
    }

    generateButton.addEventListener("click", generateQuestions);
    generateQuestions();

    cardsArea.addEventListener("change", event => {
        if (!event.target.matches('[data-field="answerType"]')) return;

        const card = event.target.closest(".question-card");
        card.querySelector(".question-options").hidden =
            event.target.value !== "choice";
    });

    document.getElementById("reloadButton")
        .addEventListener("click", loadQuestions);

    async function loadQuestions() {
        list.textContent = "読み込み中...";

        const { data, error } = await supabase
            .from("questions")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            list.textContent = "問題集の読み込みに失敗しました: " + error.message;
            return;
        }

        list.replaceChildren();

        if (!data?.length) {
            list.textContent = "まだ問題は登録されていません。";
            return;
        }

        const groups = new Map();

        data.forEach(q => {
            const key = q.collection_id || `old-${q.id}`;

            if (!groups.has(key)) {
                groups.set(key, {
                    title: q.collection_title || "旧形式の問題",
                    subject: q.subject,
                    grade: q.grade,
                    unit: q.unit,
                    questions: []
                });
            }

            groups.get(key).questions.push(q);
        });

        for (const [key, group] of groups) {
            const item = document.createElement("section");
            item.className = "question-collection-item";

            const heading = document.createElement("h3");
            heading.textContent = group.title;

            const meta = document.createElement("p");
            meta.className = "question-meta";
            meta.textContent =
                `${group.subject} / 中学${group.grade}年 / ${group.unit} / ${group.questions.length}問`;

            item.append(heading, meta);

            group.questions.forEach(q => {
                const row = document.createElement("div");
                row.className = "question-item";

                const title = document.createElement("p");
                title.textContent = q.question_text;

                const status = document.createElement("span");
                status.className = q.is_published ? "published" : "unpublished";
                status.textContent = q.is_published ? "公開中" : "非公開";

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
                row.append(title, status, actions);
                item.appendChild(row);
            });

            list.appendChild(item);
        }
    }

    function editQuestion(q) {
        editingMode = true;

        questionId.value = q.id;
        collectionTitleInput.value = q.collection_title || "";
        subjectInput.value = q.subject;
        gradeInput.value = String(q.grade);
        updateUnits(q.unit);

        document.getElementById("isPublished").checked = q.is_published;

        batchSettings.hidden = true;
        countInput.disabled = true;
        generateButton.disabled = true;

        cardsArea.replaceChildren();
        cardsArea.appendChild(createQuestionCard(0, q));

        editorTitle.textContent = "問題を編集";
        saveButton.textContent = "変更を保存";
        cancelButton.hidden = false;

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function uploadImage(file) {
        if (!file) return null;

        const allowedTypes = [
            "image/png", "image/jpeg", "image/webp", "image/gif"
        ];

        if (!allowedTypes.includes(file.type)) {
            throw new Error("対応していない画像形式です。");
        }

        if (file.size > 5 * 1024 * 1024) {
            throw new Error("画像は5MB以下にしてください。");
        }

        const extension = file.name.split(".").pop().toLowerCase();
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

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

    async function collectQuestion(card) {
        const get = name => card.querySelector(`[data-field="${name}"]`);

        const questionText = get("questionText").value.trim();
        const answerType = get("answerType").value;

        const options = answerType === "choice"
            ? get("options").value.split("\n")
                .map(value => value.trim())
                .filter(Boolean)
            : [];

        const correctAnswer = get("correctAnswer").value.trim();

        if (!questionText) throw new Error("問題文を入力してください。");
        if (!correctAnswer) throw new Error("正解を入力してください。");

        if (answerType === "choice" && options.length < 2) {
            throw new Error("選択肢を2つ以上入力してください。");
        }

        if (answerType === "choice" && !options.includes(correctAnswer)) {
            throw new Error("選択式の正解は選択肢の中から指定してください。");
        }

        const file = get("questionImage").files[0];
        let imageUrl = card.dataset.existingImage || null;

        if (file) imageUrl = await uploadImage(file);

        return {
            question_text: questionText,
            answer_type: answerType,
            options,
            correct_answer: correctAnswer,
            accept_hiragana: get("acceptHiragana").checked,
            explanation: get("explanation").value.trim(),
            image_url: imageUrl,
            is_published: document.getElementById("isPublished").checked
        };
    }

    form.addEventListener("submit", saveQuestions);

    async function saveQuestions(event) {
        event.preventDefault();
        message.textContent = "";

        const title = collectionTitleInput.value.trim();
        const unit = unitInput.value;

        if (!title) {
            message.textContent = "問題集の題名を入力してください。";
            return;
        }

        if (!unit) {
            message.textContent = "単元を選択してください。";
            return;
        }

        const cards = [...cardsArea.querySelectorAll(".question-card")];

        if (!cards.length) {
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

                payloads.push(await collectQuestion(cards[i]));
            }

            const common = {
                subject: subjectInput.value,
                grade: Number(gradeInput.value),
                unit,
                collection_title: title
            };

            if (editingMode) {
                const { error } = await supabase
                    .from("questions")
                    .update({
                        ...common,
                        ...payloads[0]
                    })
                    .eq("id", Number(questionId.value));

                if (error) throw error;

                message.textContent = "問題を更新しました。";

            } else {
                const collectionId = crypto.randomUUID();

                const rows = payloads.map(payload => ({
                    ...common,
                    ...payload,
                    collection_id: collectionId,
                    created_by: user.id
                }));

                const { error } = await supabase
                    .from("questions")
                    .insert(rows);

                if (error) throw error;

                message.textContent =
                    `${rows.length}問を「${title}」として保存しました。`;
            }

            await loadQuestions();
            resetForm();

        } catch (error) {
            message.textContent = error.message || "保存に失敗しました。";
        } finally {
            saveButton.disabled = false;
            generateButton.disabled = editingMode;
        }
    }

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

    cancelButton.addEventListener("click", resetForm);

    function resetForm() {
        form.reset();

        questionId.value = "";
        editingMode = false;

        batchSettings.hidden = false;
        countInput.disabled = false;
        generateButton.disabled = false;

        countInput.value = 1;

        updateUnits();

        cardsArea.replaceChildren();

        editorTitle.textContent = "新しい問題集を作成";
        saveButton.textContent = "問題集を保存";
        cancelButton.hidden = true;

        generateQuestions();
    }

    loadQuestions();
}