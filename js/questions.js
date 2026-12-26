
export function initQuestions(supabase, user) {
    const form = document.getElementById("questionForm");
    const list = document.getElementById("questionList");
    const message = document.getElementById("questionMessage");

    const answerType = document.getElementById("answerType");
    const optionsArea = document.getElementById("optionsArea");

    const questionId = document.getElementById("questionId");
    const questionImage = document.getElementById("questionImage");
    const currentImage = document.getElementById("currentImage");

    const saveButton = document.getElementById("saveButton");
    const cancelButton = document.getElementById("cancelEditButton");

    let existingImageUrl = null;

    answerType.addEventListener("change", () => {
        optionsArea.hidden = answerType.value !== "choice";
    });

    document.getElementById("reloadButton")
        .addEventListener("click", loadQuestions);

    cancelButton.addEventListener("click", resetForm);

    form.addEventListener("submit", saveQuestion);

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

            const status = document.createElement("p");
            status.className = q.is_published
                ? "published"
                : "unpublished";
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
            item.append(title, meta, status, actions);
            list.appendChild(item);
        }
    }

    function editQuestion(q) {
        questionId.value = q.id;

        document.getElementById("subject").value = q.subject;
        document.getElementById("grade").value = String(q.grade);
        document.getElementById("unit").value = q.unit;
        document.getElementById("questionText").value = q.question_text;
        document.getElementById("answerType").value = q.answer_type;

        document.getElementById("options").value =
            Array.isArray(q.options) ? q.options.join("\n") : "";

        document.getElementById("correctAnswer").value =
            q.correct_answer;

        document.getElementById("acceptHiragana").checked =
            q.accept_hiragana;

        document.getElementById("explanation").value =
            q.explanation || "";

        document.getElementById("isPublished").checked =
            q.is_published;

        existingImageUrl = q.image_url;

        optionsArea.hidden = q.answer_type !== "choice";

        currentImage.replaceChildren();

        if (q.image_url) {
            const img = document.createElement("img");
            img.src = q.image_url;
            img.alt = "現在の問題画像";
            currentImage.appendChild(img);
        }

        document.getElementById("editorTitle").textContent =
            "問題を編集";

        saveButton.textContent = "変更を保存";
        cancelButton.hidden = false;

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function saveQuestion(event) {
        event.preventDefault();

        message.textContent = "";
        saveButton.disabled = true;

        try {
            const type = answerType.value;

            const options = type === "choice"
                ? document.getElementById("options").value
                    .split("\n")
                    .map(v => v.trim())
                    .filter(Boolean)
                : [];

            const correctAnswer =
                document.getElementById("correctAnswer").value.trim();

            if (type === "choice" && options.length < 2) {
                throw new Error("選択肢を2つ以上入力してください。");
            }

            if (type === "choice" && !options.includes(correctAnswer)) {
                throw new Error("正解は選択肢の中から指定してください。");
            }

            const file = questionImage.files[0];

            let imageUrl = existingImageUrl;

            if (file) {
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

                const { error: uploadError } = await supabase.storage
                    .from("question-images")
                    .upload(path, file, {
                        contentType: file.type,
                        upsert: false
                    });

                if (uploadError) throw uploadError;

                const { data: publicData } = supabase.storage
                    .from("question-images")
                    .getPublicUrl(path);

                imageUrl = publicData.publicUrl;
            }

            const payload = {
                subject: document.getElementById("subject").value,
                grade: Number(document.getElementById("grade").value),
                unit: document.getElementById("unit").value.trim(),
                question_text:
                    document.getElementById("questionText").value.trim(),
                answer_type: type,
                options,
                correct_answer: correctAnswer,
                accept_hiragana:
                    document.getElementById("acceptHiragana").checked,
                explanation:
                    document.getElementById("explanation").value.trim(),
                image_url: imageUrl,
                is_published:
                    document.getElementById("isPublished").checked
            };

            if (questionId.value) {
                const { error } = await supabase
                    .from("questions")
                    .update(payload)
                    .eq("id", Number(questionId.value));

                if (error) throw error;

                message.textContent = "問題を更新しました。";
            } else {
                const { error } = await supabase
                    .from("questions")
                    .insert({
                        ...payload,
                        created_by: user.id
                    });

                if (error) throw error;

                message.textContent = "問題を作成しました。";
            }

            resetForm();
            await loadQuestions();

        } catch (error) {
            message.textContent =
                error.message || "保存に失敗しました。";
        } finally {
            saveButton.disabled = false;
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

    function resetForm() {
        form.reset();

        questionId.value = "";
        existingImageUrl = null;

        optionsArea.hidden = true;
        currentImage.replaceChildren();

        document.getElementById("editorTitle").textContent =
            "新しい問題を作成";

        saveButton.textContent = "問題を保存";
        cancelButton.hidden = true;
    }

    loadQuestions();
}
