import { NextResponse } from "next/server";
import { getSql, initPg } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";
import { updateQuotation, softDeleteQuotation } from "@/lib/quotationsDb";

export async function PUT(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System offline for maintenance" }, { status: 503 });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = Number(params?.id);
    if (!id) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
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

    const quotation = await updateQuotation(sql, id, body);
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, quotation });
  } catch (err) {
    console.error("PUT /api/quotations/[id] error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System offline for maintenance" }, { status: 503 });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = Number(params?.id);
    if (!id) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const sql = getSql();
    await initPg(sql);

    const deleted = await softDeleteQuotation(sql, id);
    if (!deleted) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/quotations/[id] error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
