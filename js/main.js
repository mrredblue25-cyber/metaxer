'use strict';

import { curriculumData } from "./units.js";

/* =====================================
   Metaxer メインプログラム
===================================== */

let currentLevel = "junior"; // "junior" | "high"
let currentSubject = "";
let currentGrade = 1; // 中学は 1〜3、高校は科目名（例: "数学Ⅰ"）
let currentUnit = "";

/* =====================================
   画面切り替え
===================================== */

function hideAllPages() {
    const pages = [
        "homePage",
        "gradePage",
        "unitPage",
        "studyPage",
        "learningPage",
        "questionsPage"
    ];

    pages.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });
}

function showPage(id) {
    hideAllPages();

    const target = document.getElementById(id);
    if (target) target.classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

function showHome() {
    showPage("homePage");
}

function showGradePage() {
    document.getElementById("gradeSubjectName").textContent = currentSubject;
    showPage("gradePage");
}

function showUnitPage() {
    showPage("unitPage");
}

function showStudyPage() {
    showPage("studyPage");
}

/* =====================================
   クイック検索（学年・科目プルダウン）
===================================== */

function updateQuickGradeOptions() {
    const quickGrade = document.getElementById("quickGrade");
    const quickSubject = document.getElementById("quickSubject")?.value;
    if (!quickGrade) return;

    quickGrade.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = currentLevel === "junior" ? "学年を選択" : "科目を選択";
    quickGrade.appendChild(placeholder);

    if (currentLevel === "junior") {
        curriculumData.junior.grades.forEach(g => {
            const opt = document.createElement("option");
            opt.value = String(g.value);
            opt.textContent = g.label;
            quickGrade.appendChild(opt);
        });
    } else if (quickSubject) {
        const courses = Object.keys(curriculumData.high.subjects[quickSubject] || {});
        courses.forEach(course => {
            const opt = document.createElement("option");
            opt.value = course;
            opt.textContent = course;
            quickGrade.appendChild(opt);
        });
    }
}

/* =====================================
   学校区分・教科・学年（科目）選択
===================================== */

function switchSchoolLevel(level) {
    currentLevel = level;
    document.querySelectorAll(".level-tab").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.level === level);
    });
    updateQuickGradeOptions();
}

function selectSubject(subject) {
    currentSubject = subject;
    document.getElementById("gradeSubjectName").textContent = subject;

    const gradeGrid = document.getElementById("gradeGrid");
    gradeGrid.replaceChildren();

    const levelData = curriculumData[currentLevel];

    if (currentLevel === "junior") {
        levelData.grades.forEach((g, idx) => {
            const btn = document.createElement("button");
            btn.className = "grade-card";
            btn.innerHTML = `
                <span>${String(idx + 1).padStart(2, "0")}</span>
                <strong>${g.label}</strong>
                <small>${g.en}</small>
                <b>→</b>
            `;
            btn.addEventListener("click", () => selectGrade(g.value, g.label));
            gradeGrid.appendChild(btn);
        });
    } else {
        const courses = Object.keys(levelData.subjects[subject] || {});
        courses.forEach((courseName, idx) => {
            const btn = document.createElement("button");
            btn.className = "grade-card";
            btn.innerHTML = `
                <span>${String(idx + 1).padStart(2, "0")}</span>
                <strong>${courseName}</strong>
                <small>HIGH SCHOOL</small>
                <b>→</b>
            `;
            btn.addEventListener("click", () => selectGrade(courseName, courseName));
            gradeGrid.appendChild(btn);
        });
    }

    showPage("gradePage");
}

function selectGrade(gradeKey, displayLabel) {
    currentGrade = gradeKey;
    const units = curriculumData[currentLevel]?.subjects?.[currentSubject]?.[gradeKey] || [];
    const label = displayLabel || (currentLevel === "junior" ? `中学${gradeKey}年` : gradeKey);

    document.getElementById("unitPageTitle").textContent = `${currentSubject} ・ ${label}`;
    const unitList = document.getElementById("unitList");
    unitList.replaceChildren();

    if (!units.length) {
        unitList.textContent = "現在、単元は登録されていません。";
        showPage("unitPage");
        return;
    }

    units.forEach((unit, index) => {
        const button = document.createElement("button");
        button.className = "unit-card";
        button.innerHTML = `
            <span class="unit-number">${String(index + 1).padStart(2, "0")}</span>
            <span class="unit-name">${unit}</span>
            <span class="unit-arrow">→</span>
        `;
        button.addEventListener("click", () => selectUnit(unit));
        unitList.appendChild(button);
    });

    showPage("unitPage");
}

/* =====================================
   単元選択
===================================== */

function selectUnit(unit) {
    currentUnit = unit;
    document.getElementById("studyPageTitle").textContent = unit;
    showPage("studyPage");
}

/* =====================================
   学ぶ
===================================== */

function openLearning() {
    document.getElementById("learningTitle").textContent = currentUnit;
    showPage("learningPage");

    if (typeof window.loadMetaxerLearningBooks === "function") {
        window.loadMetaxerLearningBooks(
            currentSubject,
            String(currentGrade),
            currentUnit,
            currentLevel
        );
    }
}

/* =====================================
   解く
===================================== */

function openQuestions() {
    document.getElementById("questionsTitle").textContent = currentUnit;
    showPage("questionsPage");

    if (typeof window.loadMetaxerQuestions === "function") {
        window.loadMetaxerQuestions(
            currentSubject,
            String(currentGrade),
            currentUnit,
            currentLevel
        );
    }
}

/* =====================================
   クイック検索
===================================== */

function quickSearch() {
    const subject = document.getElementById("quickSubject").value;
    const grade = document.getElementById("quickGrade").value;

    if (!subject) {
        alert("教科を選択してください。");
        return;
    }
    if (!grade) {
        alert(currentLevel === "junior" ? "学年を選択してください。" : "科目を選択してください。");
        return;
    }

    currentSubject = subject;
    const gradeKey = currentLevel === "junior" ? Number(grade) : grade;
    selectGrade(gradeKey);
}

/* =====================================
   その他
===================================== */

function scrollToSubjects() {
    document.getElementById("subjects").scrollIntoView({
        behavior: "smooth"
    });
}

function adminLogin() {
    window.location.href = "admin.html";
}

/* =====================================
   HTMLから呼び出す関数を公開
===================================== */

window.showHome = showHome;
window.showGradePage = showGradePage;
window.showUnitPage = showUnitPage;
window.showStudyPage = showStudyPage;

window.switchSchoolLevel = switchSchoolLevel;
window.selectSubject = selectSubject;
window.selectGrade = selectGrade;

window.openLearning = openLearning;
window.openQuestions = openQuestions;

window.quickSearch = quickSearch;
window.scrollToSubjects = scrollToSubjects;
window.adminLogin = adminLogin;

/* =====================================
   初期化
===================================== */

document.addEventListener("DOMContentLoaded", () => {
    const quickSubject = document.getElementById("quickSubject");
    if (quickSubject) {
        quickSubject.addEventListener("change", updateQuickGradeOptions);
    }
    updateQuickGradeOptions();
    showPage("homePage");
});