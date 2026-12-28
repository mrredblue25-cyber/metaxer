'use strict';

import { supabase } from "./supabase-config.js";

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
let answered = false;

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
        setsArea.textContent = "この単元には、まだ公開されている問題集がありません。";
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

        const title = document.createElement("h2");
        title.textContent = group.title;

        const count = document.createElement("p");
        count.textContent = `${group.questions.length}問`;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "primary-button";
        button.textContent = "この問題集を解く";

        button.addEventListener("click", () => {
            startPractice(group);
        });

        card.append(title, count, button);
        setsArea.appendChild(card);
    });
}

function startPractice(group) {
    currentQuestions = group.questions;
    currentIndex = 0;
    currentSetTitle = group.title;

    setsArea.hidden = true;
    practiceArea.hidden = false;

    practiceTitle.textContent = currentSetTitle;

    showQuestion();
}

function showQuestion() {
    answered = false;

    const question = currentQuestions[currentIndex];

    progress.textContent =
        `${currentIndex + 1} / ${currentQuestions.length} 問`;

    questionArea.replaceChildren();
    answerArea.replaceChildren();
    feedback.textContent = "";

    const text = document.createElement("h3");
    text.textContent = question.question_text;
    questionArea.appendChild(text);

    if (question.image_url) {
        const image = document.createElement("img");
        image.src = question.image_url;
        image.alt = "問題画像";
        image.className = "practice-question-image";
        questionArea.appendChild(image);
    }

    if (question.answer_type === "choice") {
        question.options.forEach(option => {
            const label = document.createElement("label");
            label.className = "practice-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "practiceAnswer";
            radio.value = option;

            label.append(radio, document.createTextNode(option));
            answerArea.appendChild(label);
        });
    } else {
        const input = document.createElement("input");
        input.type = "text";
        input.id = "practiceAnswerInput";
        input.placeholder = "答えを入力してください";
        input.className = "practice-answer-input";

        answerArea.appendChild(input);
    }

    checkButton.hidden = false;
    checkButton.disabled = false;

    nextButton.hidden = true;
    nextButton.textContent =
        currentIndex === currentQuestions.length - 1
            ? "問題集を終了する"
            : "次の問題へ";
}

checkButton.addEventListener("click", () => {
    if (answered) return;

    const question = currentQuestions[currentIndex];
    let answer = "";

    if (question.answer_type === "choice") {
        const selected = answerArea.querySelector(
            'input[name="practiceAnswer"]:checked'
        );

        if (!selected) {
            feedback.textContent = "選択肢を選んでください。";
            return;
        }

        answer = selected.value;
    } else {
        answer = document.getElementById("practiceAnswerInput")
            .value.trim();

        if (!answer) {
            feedback.textContent = "答えを入力してください。";
            return;
        }
    }

    const correct = normalize(answer) === normalize(question.correct_answer);

    answered = true;

    feedback.replaceChildren();

    const result = document.createElement("h3");
    result.textContent = correct ? "正解！" : "不正解";
    result.className = correct ? "answer-correct" : "answer-incorrect";

    const correctAnswer = document.createElement("p");
    correctAnswer.textContent = `正解：${question.correct_answer}`;

    feedback.append(result, correctAnswer);

    if (question.explanation) {
        const explanation = document.createElement("p");
        explanation.textContent = `解説：${question.explanation}`;
        feedback.appendChild(explanation);
    }

    checkButton.hidden = true;
    nextButton.hidden = false;
});

function normalize(value) {
    let result = String(value).trim().toLowerCase();

    result = result.replace(/\s+/g, "");

    return result;
}

nextButton.addEventListener("click", () => {
    if (currentIndex >= currentQuestions.length - 1) {
        practiceArea.hidden = true;
        setsArea.hidden = false;
        return;
    }

    currentIndex++;
    showQuestion();
});

document.getElementById("backToQuestionSets")
    .addEventListener("click", () => {
        practiceArea.hidden = true;
        setsArea.hidden = false;
    });