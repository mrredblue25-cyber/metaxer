'use strict';

import { supabase } from "./learning-editor/core/supabase-config.js";

let questions = [];
let currentQuestionIndex = 0;
let correctCount = 0;
let answered = false;

/* =====================================
   HTML要素
===================================== */

const content = document.getElementById("questionsContent");

/* =====================================
   問題取得
===================================== */

async function loadMetaxerQuestions(subject, grade, unit) {

    content.innerHTML = `
        <p class="question-loading">
            問題を読み込んでいます...
        </p>
    `;

    questions = [];
    currentQuestionIndex = 0;
    correctCount = 0;
    answered = false;

    const { data, error } = await supabase
        .from("questions")
        .select(`
            id,
            question_text,
            answer_type,
            options,
            correct_answer,
            accept_hiragana,
            explanation,
            image_url
        `)
        .eq("subject", subject)
        .eq("grade", grade)
        .eq("unit", unit)
        .eq("is_published", true)
        .order("id", { ascending: true });

    if (error) {

        console.error(error);

        content.innerHTML = `
            <div class="question-message error">
                <h2>問題を取得できませんでした。</h2>
                <p>時間をおいて、もう一度お試しください。</p>
            </div>
        `;

        return;
    }

    questions = data || [];

    if (questions.length === 0) {

        content.innerHTML = `
            <div class="question-message">
                <h2>問題はまだ公開されていません。</h2>
                <p>
                    この単元には、現在公開されている問題がありません。
                </p>
            </div>
        `;

        return;
    }

    showQuestion();

}

/* =====================================
   問題表示
===================================== */

function showQuestion() {

    answered = false;

    const question = questions[currentQuestionIndex];

    content.innerHTML = "";

    const progress = document.createElement("div");
    progress.className = "question-progress";

    progress.textContent =
        `QUESTION ${currentQuestionIndex + 1} / ${questions.length}`;

    const progressTrack = document.createElement("div");
    progressTrack.className = "question-progress-track";

    const progressBar = document.createElement("div");
    progressBar.className = "question-progress-bar";

    progressBar.style.width =
        `${((currentQuestionIndex + 1) / questions.length) * 100}%`;

    progressTrack.appendChild(progressBar);

    const card = document.createElement("div");
    card.className = "question-card";

    const questionNumber = document.createElement("p");
    questionNumber.className = "question-number";
    questionNumber.textContent =
        `問題 ${currentQuestionIndex + 1}`;

    const questionText = document.createElement("h2");
    questionText.className = "question-text";
    questionText.textContent = question.question_text;

    card.append(questionNumber, questionText);

    if (question.image_url) {

        const image = document.createElement("img");

        image.className = "question-image";
        image.src = question.image_url;
        image.alt = "問題画像";
        image.loading = "lazy";

        card.appendChild(image);

    }

    const answerArea = document.createElement("div");
    answerArea.className = "question-answer-area";

    if (question.answer_type === "choice") {

        createChoiceInputs(question, answerArea);

    } else {

        createTextInput(answerArea);

    }

    const submitButton = document.createElement("button");

    submitButton.className = "primary-button question-submit";
    submitButton.textContent = "回答する";

    submitButton.addEventListener("click", () => {
        checkAnswer(question, answerArea, submitButton);
    });

    const feedback = document.createElement("div");
    feedback.id = "questionFeedback";
    feedback.className = "question-feedback";

    card.append(
        answerArea,
        submitButton,
        feedback
    );

    content.append(
        progress,
        progressTrack,
        card
    );

}

/* =====================================
   記述式入力
===================================== */

function createTextInput(area) {

    const input = document.createElement("input");

    input.type = "text";
    input.id = "questionAnswer";
    input.className = "question-text-input";
    input.placeholder = "答えを入力してください。";
    input.autocomplete = "off";

    area.appendChild(input);

}

/* =====================================
   選択式入力
===================================== */

function createChoiceInputs(question, area) {

    const options = Array.isArray(question.options)
        ? question.options
        : [];

    if (options.length === 0) {

        const message = document.createElement("p");

        message.textContent =
            "この問題には選択肢が登録されていません。";

        area.appendChild(message);

        return;
    }

    options.forEach((option, index) => {

        const label = document.createElement("label");

        label.className = "question-choice";

        const input = document.createElement("input");

        input.type = "radio";
        input.name = "questionAnswer";
        input.value = String(option);

        const text = document.createElement("span");

        text.textContent =
            `${index + 1}. ${option}`;

        label.append(input, text);

        area.appendChild(label);

    });

}

/* =====================================
   回答取得
===================================== */

function getUserAnswer() {

    const question = questions[currentQuestionIndex];

    if (question.answer_type === "choice") {

        const selected =
            document.querySelector(
                'input[name="questionAnswer"]:checked'
            );

        return selected ? selected.value : null;

    }

    const input = document.getElementById("questionAnswer");

    return input ? input.value.trim() : null;

}

/* =====================================
   採点
===================================== */

function checkAnswer(question, area, submitButton) {

    if (answered) {
        return;
    }

    const userAnswer = getUserAnswer();

    if (!userAnswer) {

        alert("回答を入力または選択してください。");

        return;
    }

    const correctAnswer =
        String(question.correct_answer).trim();

    const normalizedUserAnswer =
        String(userAnswer).trim();

    const isCorrect =
        normalizedUserAnswer === correctAnswer;

    answered = true;

    if (isCorrect) {
        correctCount++;
    }

    submitButton.disabled = true;

    document.querySelectorAll(
        'input[name="questionAnswer"], #questionAnswer'
    ).forEach(input => {
        input.disabled = true;
    });

    const feedback =
        document.getElementById("questionFeedback");

    feedback.className = isCorrect
        ? "question-feedback correct"
        : "question-feedback incorrect";

    const resultTitle = document.createElement("h3");

    resultTitle.textContent = isCorrect
        ? "正解！"
        : "不正解";

    const correctText = document.createElement("p");

    correctText.textContent =
        `正解：${correctAnswer}`;

    feedback.append(
        resultTitle,
        correctText
    );

    if (question.explanation) {

        const explanation = document.createElement("p");

        explanation.className = "question-explanation";

        explanation.textContent =
            `解説：${question.explanation}`;

        feedback.appendChild(explanation);

    }

    const nextButton = document.createElement("button");

    nextButton.className = "primary-button question-next";

    nextButton.textContent =
        currentQuestionIndex + 1 < questions.length
            ? "次の問題へ →"
            : "結果を見る →";

    nextButton.addEventListener("click", nextQuestion);

    feedback.appendChild(nextButton);

}

/* =====================================
   次の問題
===================================== */

function nextQuestion() {

    currentQuestionIndex++;

    if (currentQuestionIndex < questions.length) {

        showQuestion();

    } else {

        showResult();

    }

}

/* =====================================
   結果表示
===================================== */

function showResult() {

    const percentage =
        Math.round((correctCount / questions.length) * 100);

    content.innerHTML = "";

    const result = document.createElement("div");

    result.className = "question-result";

    const heading = document.createElement("p");
    heading.className = "section-label";
    heading.textContent = "RESULT";

    const title = document.createElement("h2");
    title.textContent = "演習終了！";

    const score = document.createElement("p");
    score.className = "question-result-score";
    score.textContent =
        `${correctCount} / ${questions.length}`;

    const percentageText = document.createElement("p");
    percentageText.className = "question-result-percentage";
    percentageText.textContent =
        `正答率 ${percentage}%`;

    const retryButton = document.createElement("button");
    retryButton.className = "primary-button";
    retryButton.textContent = "もう一度挑戦する";

    retryButton.addEventListener("click", () => {

        currentQuestionIndex = 0;
        correctCount = 0;

        showQuestion();

    });

    const backButton = document.createElement("button");
    backButton.className = "back-button";
    backButton.textContent = "単元に戻る";

    backButton.addEventListener("click", () => {
        window.showStudyPage();
    });

    result.append(
        heading,
        title,
        score,
        percentageText,
        retryButton,
        backButton
    );

    content.appendChild(result);

}

/* =====================================
   外部公開
===================================== */

window.loadMetaxerQuestions = loadMetaxerQuestions;