import { NextResponse } from "next/server";
import { getSql, initPg, getSystemSetting, setSystemSetting } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";

const SETTING_KEY = "expense_custom_categories";

export async function GET(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ categories: [] });
    }
    const sql = getSql();
    await initPg(sql);
    const list = await getSystemSetting(SETTING_KEY, []);
    return NextResponse.json({ categories: Array.isArray(list) ? list : [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System offline" }, { status: 503 });
    }
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const sql = getSql();
    await initPg(sql);
    const existing = await getSystemSetting(SETTING_KEY, []);
    const list = Array.isArray(existing) ? [...existing] : [];
    const exists = list.some((c) => c.toLowerCase() === name.toLowerCase());
    if (!exists) {
      list.push(name);
      await setSystemSetting(SETTING_KEY, list, auth.username || "Admin");
    }

    return NextResponse.json({ ok: true, categories: list });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
