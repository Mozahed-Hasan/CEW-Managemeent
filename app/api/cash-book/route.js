import { NextResponse } from "next/server";
import { getSql, initPg, getSystemSetting, setSystemSetting } from "@/lib/db";
import { isStealthCloaked, getAuthUser } from "@/lib/serverAuth";

export async function GET(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ inflow: [], outflow: [], dueBills: [], totals: {} });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sql = getSql();
    await initPg(sql);

    // 1. Fetch all non-deleted Customer Bills chronologically so we can compute exact
    // per-customer running balances and accurately split payment into Sale / Due / Advance.
    const billsRows = await sql`
      SELECT id,
             to_char(bill_date, 'YYYY-MM-DD') AS date,
             bill_no,
             customer_name,
             customer_mobile,
             customer_address,
             customer_id,
             items,
             labour_charge::float AS labour_charge,
             transport_cost::float AS transport_cost,
             discount::float AS discount,
             total_bill::float AS total_bill,
             client_payment::float AS payment,
             due_advance::float AS due_advance,
             note,
             COALESCE(created_by, 'Admin') AS entry_by,
             to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
             COALESCE(is_opening_balance, false) AS is_opening_balance,
             COALESCE(status, 'active') AS status,
             COALESCE(cancel_refund_mode, 'refunded') AS cancel_refund_mode
      FROM customer_bills
      WHERE COALESCE(is_deleted, false) = false
      ORDER BY bill_date ASC, id ASC
    `;

    // 2. Fetch all Cash Outflows: Expenses with Cash payment method (or blank/non-bank)
    const expenseRows = await sql`
      SELECT id,
             to_char(expense_date, 'YYYY-MM-DD') AS date,
             title,
             category,
             amount::float AS amount,
             COALESCE(payment_method, 'Cash') AS payment_method,
             paid_to,
             phone,
             from_bank,
             to_bank,
             linked_client,
             linked_entry_id,
             account_id,
             note,
             COALESCE(created_by, 'Admin') AS entry_by,
             to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
      FROM expenses
      WHERE COALESCE(is_deleted, false) = false
        AND (
          payment_method IS NULL
          OR payment_method = ''
          OR LOWER(payment_method) = 'cash'
          OR (LOWER(payment_method) NOT LIKE '%bank%' AND LOWER(COALESCE(from_bank, '')) NOT LIKE '%bank%')
        )
      ORDER BY expense_date DESC, id DESC
    `;

    // 3. Fetch any direct Cash payments to Dealers/Suppliers from entries table
    // (excluding any that are already linked to an expense to prevent double counting)
    const supplierPaymentRows = await sql`
      SELECT id,
             to_char(entry_date, 'YYYY-MM-DD') AS date,
             client_name,
             type,
             bill_no,
             amount::float AS amount,
             from_bank,
             to_bank,
             note,
             COALESCE(created_by, 'Admin') AS entry_by,
             to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
      FROM entries
      WHERE COALESCE(is_deleted, false) = false
        AND type = 'payment'
        AND (from_bank IS NULL OR from_bank = '' OR LOWER(from_bank) = 'cash')
        AND linked_expense_id IS NULL
      ORDER BY entry_date DESC, id DESC
    `;

    // Process & accurately classify cash inflows using per-customer running balance
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    const getCustKey = (b) => {
      if (b.customer_id && b.customer_id.trim()) return `ID:${b.customer_id.trim()}`;
      if (b.customer_mobile && b.customer_mobile.trim()) {
        const clean = b.customer_mobile.replace(/[^0-9]/g, "");
        if (clean.length >= 6) return `MOB:${clean}`;
      }
      return `BILL:${b.id}`;
    };

    const customerBillsMap = new Map();
    billsRows.forEach((b) => {
      const key = getCustKey(b);
      if (!customerBillsMap.has(key)) customerBillsMap.set(key, []);
      customerBillsMap.get(key).push(b);
    });

    const inflow = [];
    const dueBills = [];

    customerBillsMap.forEach((cList) => {
      const sorted = [...cList].sort((a, b) => {
        if (a.date && b.date && a.date !== b.date) {
          return a.date.localeCompare(b.date);
        }
        const idA = Number(a.id) || 0;
        const idB = Number(b.id) || 0;
        if (idA !== idB) return idA - idB;
        return (a.created_at || "").localeCompare(b.created_at || "");
      });

      let running = 0;
      sorted.forEach((b) => {
        const prev = running;
        const isCancelled = b.status === "cancelled";
        const totalBill = isCancelled ? 0 : round2(b.total_bill);
        const payment = isCancelled
          ? (b.cancel_refund_mode === "keep_advance" ? round2(b.payment) : 0)
          : round2(b.payment);

        const discountVal = isCancelled ? 0 : round2(b.discount);
        const itemsArr = Array.isArray(b.items) ? b.items : [];
        const itemsSum = itemsArr.reduce((s, it) => s + (parseFloat(it?.subtotal) || 0), 0);
        const grossBill = round2(itemsSum + Number(b.labour_charge || 0) + Number(b.transport_cost || 0));
        const settlementDiscount = (!isCancelled && !b.is_opening_balance && discountVal > 0 && totalBill === 0)
          ? Math.max(0, round2(discountVal - grossBill))
          : 0;

        let net = isCancelled
          ? -payment
          : b.is_opening_balance
            ? round2(Number(b.due_advance) || (totalBill - payment))
            : round2(totalBill - settlementDiscount - payment);
        if (Math.abs(net) < 0.005) net = 0;

        running = round2(running + net);
        if (Math.abs(running) < 0.005) running = 0;

        let dueThisBill = 0;
        if (!isCancelled && !b.is_opening_balance && totalBill - payment - settlementDiscount >= 0.005) {
          const shortfall = round2(totalBill - payment - settlementDiscount);
          if (prev <= -0.005) {
            const availableAdvance = Math.abs(prev);
            dueThisBill = availableAdvance >= shortfall ? 0 : round2(shortfall - availableAdvance);
          } else {
            dueThisBill = shortfall;
          }
        }
        if (dueThisBill >= 0.005) {
          dueBills.push({
            id: b.id,
            date: b.date,
            billNo: b.bill_no || "—",
            party: b.customer_name || "Unknown Customer",
            phone: b.customer_mobile || "",
            totalBill,
            paid: payment,
            dueAmount: dueThisBill,
            runningBalance: running,
            note: b.note || "",
            entryBy: b.entry_by,
          });
        }

        if (!(payment > 0 && (!isCancelled || b.cancel_refund_mode === "keep_advance"))) {
          return;
        }

        let saleAmount = 0;
        let dueAmount = 0;
        let advanceAmount = 0;

        if (isCancelled && b.cancel_refund_mode === "keep_advance") {
          saleAmount = 0;
          dueAmount = 0;
          advanceAmount = payment;
        } else if (b.is_opening_balance) {
          if (totalBill > 0) {
            saleAmount = round2(Math.min(payment, totalBill));
            const excess = round2(Math.max(0, payment - saleAmount));
            dueAmount = prev >= 0.005 ? round2(Math.min(prev, excess)) : 0;
            advanceAmount = round2(Math.max(0, excess - dueAmount));
          } else if (Number(b.due_advance) < 0) {
            saleAmount = 0;
            dueAmount = 0;
            advanceAmount = payment;
          } else {
            saleAmount = 0;
            dueAmount = prev >= 0.005 ? round2(Math.min(prev, payment)) : 0;
            advanceAmount = round2(Math.max(0, payment - dueAmount));
          }
        } else {
          saleAmount = round2(Math.min(payment, totalBill));
          const cashExcess = round2(Math.max(0, payment - saleAmount));
          if (cashExcess >= 0.005) {
            if (prev >= 0.005) {
              dueAmount = round2(Math.min(prev, cashExcess));
              advanceAmount = round2(Math.max(0, cashExcess - dueAmount));
            } else {
              dueAmount = 0;
              advanceAmount = cashExcess;
            }
          }
        }

        const hasSale = saleAmount >= 0.005;
        const hasDue = dueAmount >= 0.005;
        const hasAdv = advanceAmount >= 0.005;

        let shortType = "Sale";
        if (hasSale && hasDue && hasAdv) shortType = "Sale + Due + Adv";
        else if (hasSale && hasDue) shortType = "Sale + Due";
        else if (hasSale && hasAdv) shortType = "Sale + Advance";
        else if (hasDue && hasAdv) shortType = "Due + Advance";
        else if (hasDue) shortType = "Due Paid";
        else if (hasAdv) shortType = "Advance";

        let transType = "Sales Cash";
        if (isCancelled && b.cancel_refund_mode === "keep_advance") {
          transType = "Advance (Cancelled Sale)";
        } else if (b.is_opening_balance) {
          transType = "Opening Balance";
        } else if (hasSale && hasDue) {
          transType = "Sale + Due Collection";
        } else if (hasSale && hasAdv) {
          transType = "Sale + Advance";
        } else if (hasDue && !hasSale) {
          transType = "Due Collection / Payment";
        } else if (hasAdv && !hasSale && !hasDue) {
          transType = "Advance Received";
        } else if (hasSale && payment < totalBill) {
          transType = "Sales Partial / Advance";
        } else if (hasSale) {
          transType = "Full Sales Payment";
        }

        // Summarize items for clean display
        let itemDesc = "";
        if (itemsArr.length > 0) {
          itemDesc = itemsArr
            .map((it) => it.description || it.item_name || it.name || "")
            .filter(Boolean)
            .join(", ");
        }
        if (!itemDesc && b.note) {
          itemDesc = b.note;
        }

        inflow.push({
          id: b.id,
          source: "customer_bill",
          date: b.date,
          billNo: b.bill_no || "—",
          party: b.customer_name || "Unknown Customer",
          phone: b.customer_mobile || "",
          transType,
          shortType,
          saleAmount,
          dueAmount,
          advanceAmount,
          totalBill,
          amount: payment,
          dueAdvance: Number(b.due_advance || 0),
          description: itemDesc || transType,
          note: b.note || "",
          entryBy: b.entry_by,
          createdAt: b.created_at,
        });
      });
    });

    // Sort inflows and due bills by date descending (default UI order unchanged)
    inflow.sort((a, b) => {
      const dt = (b.date || "").localeCompare(a.date || "");
      if (dt !== 0) return dt;
      return Number(b.id) - Number(a.id);
    });
    dueBills.sort((a, b) => {
      const dt = (b.date || "").localeCompare(a.date || "");
      if (dt !== 0) return dt;
      return Number(b.id) - Number(a.id);
    });

    // Process & classify cash outflows
    const outflow = [
      ...expenseRows.map((x) => ({
        id: x.id,
        source: "expense",
        date: x.date,
        category: x.category || "General Expense",
        party: x.paid_to || x.title || "Cash Expense",
        phone: x.phone || "",
        amount: Number(x.amount || 0),
        method: x.payment_method || "Cash",
        title: x.title,
        note: x.note || x.title || "",
        entryBy: x.entry_by,
        createdAt: x.created_at,
      })),
      ...supplierPaymentRows.map((s) => ({
        id: s.id,
        source: "supplier_payment",
        date: s.date,
        category: "Supplier Cash Payment",
        party: s.client_name || "Dealer / Supplier",
        phone: "",
        amount: Number(s.amount || 0),
        method: "Cash",
        title: `Payment to ${s.client_name}`,
        note: s.note || (s.bill_no ? `Bill #${s.bill_no}` : ""),
        entryBy: s.entry_by,
        createdAt: s.created_at,
      })),
    ];

    // Sort outflows by date descending
    outflow.sort((a, b) => {
      const dt = (b.date || "").localeCompare(a.date || "");
      if (dt !== 0) return dt;
      return b.id - a.id;
    });

    // 4. Fetch persistent Opening Cash Balance setting (defaulting to 2026-11-01: 8626)
    const openingSetting = await getSystemSetting("cash_book_opening", {
      date: "2026-11-01",
      amount: 8626,
      note: "Reconciled initial cash drawer baseline on 1st November 2026",
    });

    return NextResponse.json({
      ok: true,
      inflow,
      outflow,
      dueBills,
      openingSetting,
    });
  } catch (err) {
    console.error("Failed to load Cash Book data:", err);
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
    const date = (body.date || "2026-11-01").trim();
    const amount = Number(body.amount != null ? body.amount : 8626);
    const note = (body.note || "").trim();

    await setSystemSetting(
      "cash_book_opening",
      { date, amount, note },
      auth.username || "Admin"
    );

    return NextResponse.json({
      ok: true,
      openingSetting: { date, amount, note },
    });
  } catch (err) {
    console.error("Failed to update Cash Book opening setting:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
