import { NextResponse } from "next/server";
import { getSql, initPg } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";
import {
  listRecurringBills,
  createRecurringBill,
  updateRecurringBill,
  payRecurringBill,
  deactivateRecurringBill,
} from "@/lib/recurringBillsDb";

export async function GET(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ ok: true, bills: [] });
    }
    const sql = getSql();
    await initPg(sql);
    const bills = await listRecurringBills(sql);
    return NextResponse.json({ ok: true, bills });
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
    const action = body.action || "create";
    const sql = getSql();
    await initPg(sql);

    if (action === "pay") {
      if (!body.id) {
        return NextResponse.json({ error: "Bill ID is required" }, { status: 400 });
      }
      const res = await payRecurringBill(sql, body.id, body, auth.username || "Admin");
      return NextResponse.json({ ok: true, ...res });
    }

    if (!body.title || !String(body.title).trim()) {
      return NextResponse.json({ error: "Bill title is required" }, { status: 400 });
    }

    if (action === "update") {
      if (!body.id) {
        return NextResponse.json({ error: "Bill ID is required" }, { status: 400 });
      }
      const updated = await updateRecurringBill(sql, body.id, body);
      return NextResponse.json({ ok: true, bill: updated });
    }

    const created = await createRecurringBill(sql, body, auth.username || "Admin");
    return NextResponse.json({ ok: true, bill: created });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System offline" }, { status: 503 });
    }
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Bill ID is required" }, { status: 400 });
    }
    const sql = getSql();
    await initPg(sql);
    await deactivateRecurringBill(sql, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
