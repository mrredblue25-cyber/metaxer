'use strict';

import { supabase } from "./learning-editor/core/supabase-config.js";

const setsArea = document.getElementById("questionSets");
const practiceArea = document.getElementById("practiceArea");
const practiceTitle = document.getElementById("practiceCollectionTitle");
const progress = document.getElementById("practiceProgress");
const questionArea = document.getElementById("practiceQuestion");
const answerArea = document.getElementById("practiceAnswerArea");
const feedback = document.getElementById("practiceFeedback");
const checkButton = document.getElementById("checkAnswerButton");
const nextButton = document.getElementById("nextQuestionButton");

let currentQuestions = [];
let currentIndex = 0;
let currentSetTitle = "";
let selectedAnswer = "";
let answered = false;
let correctCount = 0;

window.loadMetaxerQuestions = loadMetaxerQuestions;

async function loadMetaxerQuestions(subject, grade, unit) {
    setsArea.hidden = false;
    practiceArea.hidden = true;
    setsArea.textContent = "問題集を読み込んでいます...";

    const { data, error } = await supabase
        .from("questions")
        .select("*")
        .eq("subject", subject)
        .eq("grade", grade)
        .eq("unit", unit)
        .eq("is_published", true)
        .order("created_at", { ascending: true });

    if (error) {
        setsArea.textContent = "問題集の読み込みに失敗しました。";
        console.error(error);
        return;
    }

    setsArea.replaceChildren();

    if (!data?.length) {
        setsArea.textContent =
            "この単元には、まだ公開されている問題集がありません。";
        return;
    }

    const groups = new Map();

    data.forEach(question => {
        const key = question.collection_id || `old-${question.id}`;

        if (!groups.has(key)) {
            groups.set(key, {
                title: question.collection_title || "問題集",
                questions: []
            });
        }

        groups.get(key).questions.push(question);
    });

    groups.forEach(group => {
        const card = document.createElement("article");
        card.className = "public-question-set";

        const label = document.createElement("span");
        label.className = "set-label";
        label.textContent = "QUESTION COLLECTION";

        const title = document.createElement("h2");
        title.textContent = group.title;

        const count = document.createElement("p");
        count.className = "set-count";
        count.textContent = `${group.questions.length} 問`;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "set-start-button";
        button.innerHTML = `
            <span>問題集を始める</span>
            <span aria-hidden="true">→</span>
        `;

        button.addEventListener("click", () => startPractice(group));

        card.append(label, title, count, button);
        setsArea.appendChild(card);
    });
}

function startPractice(group) {
    currentQuestions = group.questions;
    currentIndex = 0;
    currentSetTitle = group.title;
    correctCount = 0;

    setsArea.hidden = true;
    practiceArea.hidden = false;

    practiceTitle.textContent = currentSetTitle;

    showQuestion();
}

function showQuestion() {
    answered = false;
    selectedAnswer = "";

    const question = currentQuestions[currentIndex];

    progress.textContent =
        `${String(currentIndex + 1).padStart(2, "0")} / ${String(currentQuestions.length).padStart(2, "0")}`;

    questionArea.replaceChildren();
    answerArea.replaceChildren();
    feedback.replaceChildren();

    const questionNumber = document.createElement("div");
    questionNumber.className = "practice-question-number";
    questionNumber.textContent =
        `QUESTION ${String(currentIndex + 1).padStart(2, "0")}`;

    const questionText = document.createElement("div");
    questionText.className = "practice-question-text";
    questionText.textContent = question.question_text;

    questionArea.append(questionNumber, questionText);

    if (question.image_url) {
        const image = document.createElement("img");
        image.src = question.image_url;
        image.alt = "問題に関する画像";
        image.className = "practice-question-image";
        questionArea.appendChild(image);
    }

    if (question.answer_type === "choice") {
        createChoiceOptions(question);
    } else {
        createTextAnswer();
    }

    checkButton.hidden = false;
    checkButton.disabled = false;
    nextButton.hidden = true;
}

function createChoiceOptions(question) {
    const heading = document.createElement("p");
    heading.className = "answer-heading";
    heading.textContent = "選択肢を選んでください";

    answerArea.appendChild(heading);

    question.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "practice-choice";

        const number = document.createElement("span");
        number.className = "choice-number";
        number.textContent = String.fromCharCode(65 + index);

        const text = document.createElement("span");
        text.className = "choice-text";
        text.textContent = option;

        button.append(number, text);

        button.addEventListener("click", () => {
            if (answered) return;

            selectedAnswer = option;

            answerArea.querySelectorAll(".practice-choice")
                .forEach(item => item.classList.remove("selected"));

            button.classList.add("selected");
        });

        answerArea.appendChild(button);
    });
}

function createTextAnswer() {
    const heading = document.createElement("p");
    heading.className = "answer-heading";
    heading.textContent = "答えを入力してください";

    const input = document.createElement("textarea");
    input.id = "practiceAnswerInput";
    input.className = "practice-answer-input";
    input.rows = 2;
    input.placeholder = "ここに回答を入力";

    answerArea.append(heading, input);
}

checkButton.addEventListener("click", () => {
    if (answered) return;

    const question = currentQuestions[currentIndex];

    let answer = "";

    if (question.answer_type === "choice") {
        answer = selectedAnswer;
    } else {
        answer = document.getElementById("practiceAnswerInput")
            ?.value.trim() || "";
    }

    if (!answer) {
        feedback.textContent = "回答を入力または選択してください。";
        feedback.className = "practice-feedback feedback-warning";
        return;
    }

    const correct =
        normalize(answer) === normalize(question.correct_answer);

    answered = true;

    if (correct) correctCount++;

    showAnswerResult(question, correct);

    checkButton.hidden = true;
    nextButton.hidden = false;

    nextButton.textContent =
        currentIndex === currentQuestions.length - 1
            ? "結果を見る →"
            : "次の問題へ →";
});

function showAnswerResult(question, correct) {
    feedback.replaceChildren();

    feedback.className = correct
        ? "practice-feedback feedback-correct"
        : "practice-feedback feedback-incorrect";

    const heading = document.createElement("h3");
    heading.textContent = correct ? "正解です。" : "残念。不正解です。";

    const answer = document.createElement("p");
    answer.textContent = `正解：${question.correct_answer}`;

    feedback.append(heading, answer);

    if (question.explanation) {
        const explanation = document.createElement("p");
        explanation.className = "practice-explanation";
        explanation.textContent = question.explanation;
        feedback.appendChild(explanation);
    }

    if (question.answer_type === "choice") {
        answerArea.querySelectorAll(".practice-choice")
            .forEach(button => {
                button.disabled = true;

                const option = button.querySelector(".choice-text").textContent;

                if (option === question.correct_answer) {
                    button.classList.add("correct-choice");
                } else if (option === selectedAnswer && !correct) {
                    button.classList.add("wrong-choice");
                }
            });
    } else {
        document.getElementById("practiceAnswerInput").disabled = true;
    }
}

nextButton.addEventListener("click", () => {
    if (currentIndex >= currentQuestions.length - 1) {
        showCompletion();
        return;
    }

    currentIndex++;
    showQuestion();
});

function showCompletion() {
    questionArea.replaceChildren();
    answerArea.replaceChildren();
    feedback.replaceChildren();

    progress.textContent = "COMPLETED";

    const heading = document.createElement("h2");
    heading.className = "practice-completion-title";
    heading.textContent = "問題集終了！";

    const score = document.createElement("p");
    score.className = "practice-completion-score";
    score.textContent =
        `${currentQuestions.length}問中 ${correctCount}問正解`;

    const rate = document.createElement("p");
    rate.className = "practice-completion-rate";
    rate.textContent =
        `正答率 ${Math.round(correctCount / currentQuestions.length * 100)}%`;

    questionArea.append(heading, score, rate);

    checkButton.hidden = true;
    nextButton.hidden = true;

    const backButton = document.createElement("button");
    backButton.type = "button";
    backButton.className = "set-start-button";
    backButton.textContent = "問題集一覧に戻る";

    backButton.addEventListener("click", () => {
        practiceArea.hidden = true;
        setsArea.hidden = false;
    });

    answerArea.appendChild(backButton);
}

function normalize(value) {
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "");
}

document.getElementById("backToQuestionSets")
    .addEventListener("click", () => {
        practiceArea.hidden = true;
        setsArea.hidden = false;
    });