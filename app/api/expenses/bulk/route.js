import { NextResponse } from "next/server";
import { createExpensesBulk } from "@/lib/db";
import { getAuthUser, isStealthCloaked } from "@/lib/serverAuth";

export async function POST(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System currently offline for maintenance" }, { status: 503 });
    }
    const { items } = await req.json();
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "No valid expense items provided" }, { status: 400 });
    }
    const actor = await getAuthUser(req);
    const result = await createExpensesBulk(items, actor?.username || "Admin");
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
