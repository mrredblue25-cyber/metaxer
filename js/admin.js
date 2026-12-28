'use strict'
import { supabase } from "./supabase-config.js";
import { initQuestions } from "./questions.js";

const loginSection = document.getElementById("loginSection");
const adminSection = document.getElementById("adminSection");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

const logoutButton = document.getElementById("logoutButton");

let initializedUserId = null;

async function showAdmin(user) {
    const { data: isAdmin, error } = await supabase
        .rpc("is_metaxer_admin");

    if (error || !isAdmin) {
        await supabase.auth.signOut();

        loginMessage.textContent =
            "このアカウントには管理者権限がありません。";

        loginSection.hidden = false;
        adminSection.hidden = true;
        return;
    }

    loginSection.hidden = true;
    adminSection.hidden = false;

    if (initializedUserId !== user.id) {
        initializedUserId = user.id;
        initQuestions(supabase, user);
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    loginMessage.textContent = "ログインしています...";

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        loginMessage.textContent =
            "ログインできませんでした。メールアドレスとパスワードを確認してください。";
        return;
    }

    await showAdmin(data.user);
});

logoutButton.addEventListener("click", async () => {
    await supabase.auth.signOut();
    initializedUserId = null;

    adminSection.hidden = true;
    loginSection.hidden = false;
    loginForm.reset();
    loginMessage.textContent = "ログアウトしました。";
});

async function initialize() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        loginMessage.textContent = "認証状態を確認できませんでした。";
        return;
    }

    if (data.session?.user) {
        await showAdmin(data.session.user);
    }
}

initialize();
