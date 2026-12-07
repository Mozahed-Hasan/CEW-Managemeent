import { NextResponse } from "next/server";
import {
  deleteCustomerBill,
  permanentDeleteCustomerBill,
  getCustomerBillById,
  cancelCustomerBill,
  restoreCancelledCustomerBill,
  recordBillAuditLog,
} from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";

export async function PATCH(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System currently offline for maintenance" }, { status: 503 });
    }
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Missing ID" }, { status: 400 });
    }
    const actor = await getAuthUser(req);
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "cancel";
    const before = await getCustomerBillById(id);
    if (!before) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    if (action === "restore") {
      const updated = await restoreCancelledCustomerBill(id);
      await recordBillAuditLog({
        bill_id: Number(id),
        customer_id: before.customer_id,
        action: "restore_cancelled",
        actor_username: actor.username || "Admin",
        actor_role: actor.role || "admin",
        before_data: before,
        after_data: updated,
      });
      return NextResponse.json({ ok: true, bill: updated });
    }

    const updated = await cancelCustomerBill(id, {
      reason: body.reason || "",
      refundMode: body.refundMode || "refunded",
      actor: actor.username || "Admin",
    });

    await recordBillAuditLog({
      bill_id: Number(id),
      customer_id: before.customer_id,
      action: "cancel",
      actor_username: actor.username || "Admin",
      actor_role: actor.role || "admin",
      before_data: before,
      after_data: updated,
    });

    return NextResponse.json({ ok: true, bill: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ error: "System currently offline for maintenance" }, { status: 503 });
    }
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Missing ID" }, { status: 400 });
    }
    const { searchParams } = new URL(req.url);
    const permanent = searchParams.get("permanent") === "true";
    const actor = await getAuthUser(req);
    if (permanent && (!actor || actor.role !== "admin")) {
      return NextResponse.json({ error: "Only administrators can permanently delete records" }, { status: 403 });
    }
    if (permanent) {
      await permanentDeleteCustomerBill(id);
    } else {
      await deleteCustomerBill(id, false, actor?.username || "Admin");
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
