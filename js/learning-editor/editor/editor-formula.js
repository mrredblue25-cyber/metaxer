import { state } from "../core/state.js";
import { dom } from "../core/dom.js";
import { SaveFunctions } from "../save/save.js";

/* =====================================
   独自記法 → LaTeX 変換＆数式挿入
===================================== */

function parseMetaxerFormula(rawInput) {
    let input = String(rawInput || "")
        .trim()
        .replace(/＾/g, "^")
        .replace(/／/g, "/")
        .replace(/（/g, "(")
        .replace(/）/g, ")")
        .replace(/￥/g, "\\");

    if (!input) return "";

    let i = 0;

    function parseGroup(stopAtBackslash = false, stopAtParen = false) {
        let out = "";
        while (i < input.length) {
            const ch = input[i];

            if (stopAtBackslash && ch === "\\") {
                i++;
                break;
            }
            if (stopAtParen && ch === ")") {
                i++;
                break;
            }
            if (ch === "\\") {
                i++;
                continue;
            }
            if (ch === "√") {
                i++;
                const inner = parseGroup(true, false);
                out += `\\sqrt{${inner}}`;
                continue;
            }
            if (ch === "(") {
                i++;
                const inside = parseGroup(false, true);
                if (input[i] === "/") {
                    i++;
                    const denom = parseFractionOperand();
                    out += `\\frac{${inside}}{${denom}}`;
                } else {
                    out += `(${inside})`;
                }
                continue;
            }
            if (ch === "^") {
                i++;
                const exp = parsePowerOperand();
                out += `^{${exp}}`;
                continue;
            }
            if (ch === "/") {
                i++;
                const match = out.match(/([0-9A-Za-z]+(?:\^\{[^}]*\})?)$/);
                const denom = parseFractionOperand();
                if (match) {
                    const numer = match[1];
                    out = out.slice(0, out.length - numer.length) + `\\frac{${numer}}{${denom}}`;
                } else {
                    out += `\\frac{}{${denom}}`;
                }
                continue;
            }

            out += ch;
            i++;
        }
        return out;
    }

    function parsePowerOperand() {
        if (i >= input.length) return "";
        if (input[i] === "(") {
            i++;
            return parseGroup(false, true);
        }
        let exp = "";
        while (i < input.length && /[0-9A-Za-z+\-]/.test(input[i])) {
            if ((input[i] === "+" || input[i] === "-") && exp.length > 0) break;
            exp += input[i];
            i++;
        }
        return exp;
    }

    function parseFractionOperand() {
        if (i >= input.length) return "";
        if (input[i] === "(") {
            i++;
            return parseGroup(false, true);
        }
        let denom = "";
        while (i < input.length && /[0-9A-Za-z]/.test(input[i])) {
            denom += input[i];
            i++;
        }
        if (input[i] === "^") {
            i++;
            denom += `^{${parsePowerOperand()}}`;
        }
        return denom;
    }

    return parseGroup(false, false);
}

if (dom.insertFormulaButton) {
    dom.insertFormulaButton.addEventListener("click", () => {
        const raw = prompt(
            "数式を入力してください。\n" +
            "例：3x^2\\+4xy\\+√2x+3\\+3/(4x+3y+2)\\-3dy\n" +
            "・累乗：^\n・分数：/（多項式は()で囲む）\n・ルート：√〜\\\n・各項の区切り：\\"
        );
        if (!raw || !raw.trim()) return;

        const latex = parseMetaxerFormula(raw);
        if (!latex) return;

        const el = document.createElement("div");
        el.className = "editor-object formula-object";
        el.contentEditable = "false";
        el.dataset.formulaRaw = raw.trim();
        el.dataset.formulaLatex = latex;
        el.dataset.formulaSize = "24";

        const renderBox = document.createElement("span");
        renderBox.className = "formula-render";
        renderBox.style.fontSize = "24px";

        if (window.katex && typeof window.katex.render === "function") {
            try {
                window.katex.render(latex, renderBox, {
                    throwOnError: false,
                    displayMode: false
                });
            } catch (error) {
                console.error(error);
                renderBox.textContent = latex;
            }
        } else {
            alert("数式ライブラリ（KaTeX）を読み込み中です。数秒後にもう一度お試しください。");
            renderBox.textContent = latex;
        }

        el.append(renderBox);
        globalThis.addObject(el);
    });
}

dom.documentEditor.addEventListener('pointerdown', e => {});
