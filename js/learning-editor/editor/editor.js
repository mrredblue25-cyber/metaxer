import { initializeAuth } from "../core/auth.js";
import { SaveFunctions } from "../save/save.js";
import "./editor-home.js";
import "./editor-insertion.js";
import "./editor-formula.js";
import "./editor-edit.js";
import "./editor-tools.js";
import "./editor-layout.js";
import "./editor-object.js";
import "./editor-group.js";
import "../book/book-setting.js";
import "../book/page-setting.js";

export async function initializeEditor() {
    await initializeAuth(
        SaveFunctions.setSaveStatus.bind(SaveFunctions),
        globalThis.loadBooks
    );
}
