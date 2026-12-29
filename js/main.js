'use strict';

/* =====================================
   Metaxer メインプログラム
===================================== */

let currentSubject = "";
let currentGrade = 1;
let currentUnit = "";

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
        document.getElementById(id).classList.add("hidden");
    });

}

function showPage(id) {

    hideAllPages();

    document.getElementById(id).classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}

function showHome() {
    showPage("homePage");
}

function showGradePage() {

    document.getElementById("gradeSubjectName").textContent =
        currentSubject;

    showPage("gradePage");

}

function showUnitPage() {
    showPage("unitPage");
}

function showStudyPage() {
    showPage("studyPage");
}

/* =====================================
   教科選択
===================================== */

function selectSubject(subject) {

    currentSubject = subject;

    document.getElementById("gradeSubjectName").textContent =
        subject;

    showPage("gradePage");

}

/* =====================================
   学年選択
===================================== */

function selectGrade(grade) {

    currentGrade = grade;

    const units =
        unitData[currentSubject]?.[currentGrade] || [];

    document.getElementById("unitPageTitle").textContent =
        `${currentSubject} ・ 中学${currentGrade}年`;

    const unitList = document.getElementById("unitList");

    unitList.innerHTML = "";

    if (units.length === 0) {

        unitList.textContent =
            "現在、単元は登録されていません。";

        showPage("unitPage");

        return;
    }

    units.forEach((unit, index) => {

        const button = document.createElement("button");

        button.className = "unit-card";

        const number = document.createElement("span");
        number.className = "unit-number";
        number.textContent =
            String(index + 1).padStart(2, "0");

        const name = document.createElement("span");
        name.className = "unit-name";
        name.textContent = unit;

        const arrow = document.createElement("span");
        arrow.className = "unit-arrow";
        arrow.textContent = "→";

        button.append(number, name, arrow);

        button.addEventListener("click", () => {
            selectUnit(unit);
        });

        unitList.appendChild(button);

    });

    showPage("unitPage");

}

/* =====================================
   単元選択
===================================== */

function selectUnit(unit) {

    currentUnit = unit;

    document.getElementById("studyPageTitle").textContent =
        unit;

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
            currentGrade,
            currentUnit
        );
    }
}
/* =====================================
   解く
===================================== */

function openQuestions() {

    document.getElementById("questionsTitle").textContent =
        currentUnit;

    showPage("questionsPage");

    if (typeof window.loadMetaxerQuestions === "function") {
        window.loadMetaxerQuestions(
            currentSubject,
            currentGrade,
            currentUnit
        );
    }

}

/* =====================================
   クイック検索
===================================== */

function quickSearch() {

    const subject =
        document.getElementById("quickSubject").value;

    const grade =
        document.getElementById("quickGrade").value;

    if (!subject) {
        alert("教科を選択してください。");
        return;
    }

    if (!grade) {
        alert("学年を選択してください。");
        return;
    }

    currentSubject = subject;

    selectGrade(Number(grade));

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

    showPage("homePage");

});