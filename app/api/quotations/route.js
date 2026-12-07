import { NextResponse } from "next/server";
import { getSql, initPg } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";
import {
  listQuotations,
  getNextQuoteNoForDate,
  createQuotation,
} from "@/lib/quotationsDb";

export async function GET(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ ok: true, quotations: [], nextNo: "" });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sql = getSql();
    await initPg(sql);

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const nextNoDate = searchParams.get("nextNoDate") || "";

    const quotations = await listQuotations(sql, search);
    const nextNo = nextNoDate ? await getNextQuoteNoForDate(sql, nextNoDate) : "";

    return NextResponse.json({ ok: true, quotations, nextNo });
  } catch (err) {
    console.error("GET /api/quotations error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System offline for maintenance" }, { status: 503 });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (!body?.quote?.no || !body?.quote?.date) {
      return NextResponse.json(
        { error: "Quotation number and date are required" },
        { status: 400 }
      );
    }

    const sql = getSql();
    await initPg(sql);

    const quotation = await createQuotation(sql, body, auth.username || "Admin");
    return NextResponse.json({ ok: true, quotation });
  } catch (err) {
    console.error("POST /api/quotations error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
