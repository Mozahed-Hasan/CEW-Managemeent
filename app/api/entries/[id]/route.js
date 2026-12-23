import { NextResponse } from "next/server";
import { deleteEntry, updateEntry } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";

export async function PUT(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System currently offline for maintenance" }, { status: 503 });
    }
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Entry ID is required" }, { status: 400 });
    }
    const b = await req.json();
    const amount = Number(b.amount);
    if (!(amount > 0)) {
      return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 });
    }
    await updateEntry(id, b);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System currently offline for maintenance" }, { status: 503 });
    }
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Entry ID is required" }, { status: 400 });
    }
    const actor = await getAuthUser(req);
    const { searchParams } = new URL(req.url);
    const permanent = searchParams.get("permanent") === "true";
    await deleteEntry(id, permanent, actor?.username || "Admin");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
