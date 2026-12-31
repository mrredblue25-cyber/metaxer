import { state } from "./state.js";
import { dom } from "./dom.js";
import { supabase } from "./supabase-config.js";

export async function initializeAuth(setSaveStatus, loadBooks) {
    setSaveStatus("認証を確認しています...", "saving");

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session?.user) {
        alert("管理者ログインが必要です。");
        location.href = "admin.html";
        return;
    }

    const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_metaxer_admin");

    if (adminError || !isAdmin) {
        await supabase.auth.signOut();
        alert("管理者権限がありません。");
        location.href = "admin.html";
        return;
    }

    state.currentUser = data.session.user;

    if (typeof loadBooks === "function") {
        await loadBooks();
    }

    setSaveStatus("準備完了", "saved");
}

