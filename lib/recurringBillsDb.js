import { createExpense } from "@/lib/db";

let recurringTableReady = false;
let recurringInitPromise = null;

export async function ensureRecurringBillsTable(sql) {
  if (recurringTableReady) return;
  if (recurringInitPromise) return recurringInitPromise;

  recurringInitPromise = (async () => {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS recurring_bills (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          category TEXT DEFAULT 'General',
          estimated_amount NUMERIC(14, 2) DEFAULT 0,
          payment_method TEXT DEFAULT 'Cash',
          paid_to TEXT DEFAULT '',
          due_day INTEGER NOT NULL DEFAULT 10,
          remind_days INTEGER NOT NULL DEFAULT 5,
          note TEXT DEFAULT '',
          last_paid_month TEXT DEFAULT '',
          last_expense_id INTEGER,
          is_active BOOLEAN DEFAULT TRUE,
          created_by TEXT DEFAULT 'Admin',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `;
      recurringTableReady = true;
    } finally {
      recurringInitPromise = null;
    }
  })();

  return recurringInitPromise;
}

export async function listRecurringBills(sql) {
  await ensureRecurringBillsTable(sql);
  return sql`
    SELECT rb.id,
           rb.title,
           rb.category,
           rb.estimated_amount::float AS estimated_amount,
           rb.payment_method,
           rb.paid_to,
           rb.due_day,
           rb.remind_days,
           rb.note,
           CASE
             WHEN rb.last_expense_id IS NOT NULL AND COALESCE(ex.is_deleted, false) = true THEN ''
             ELSE COALESCE(rb.last_paid_month, '')
           END AS last_paid_month,
           CASE
             WHEN rb.last_expense_id IS NOT NULL AND COALESCE(ex.is_deleted, false) = true THEN NULL
             ELSE rb.last_expense_id
           END AS last_expense_id,
           to_char(ex.expense_date, 'YYYY-MM-DD') AS last_paid_date,
           ex.amount::float AS last_paid_amount
    FROM recurring_bills rb
    LEFT JOIN expenses ex ON ex.id = rb.last_expense_id
    WHERE COALESCE(rb.is_active, true) = true
    ORDER BY rb.due_day ASC, rb.id ASC
  `;
}

export async function createRecurringBill(sql, data, username = "Admin") {
  await ensureRecurringBillsTable(sql);
  const dueDay = Math.min(31, Math.max(1, Number(data.due_day) || 10));
  const remindDays = Math.min(30, Math.max(0, Number(data.remind_days ?? 5)));
  const [row] = await sql`
    INSERT INTO recurring_bills (
      title, category, estimated_amount, payment_method, paid_to, due_day, remind_days, note, created_by
    )
    VALUES (
      ${String(data.title || "").trim()},
      ${String(data.category || "General").trim()},
      ${Number(data.estimated_amount) || 0},
      ${String(data.payment_method || "Cash").trim()},
      ${String(data.paid_to || "").trim()},
      ${dueDay},
      ${remindDays},
      ${String(data.note || "").trim()},
      ${username}
    )
    RETURNING *
  `;
  return row;
}

export async function updateRecurringBill(sql, id, data) {
  await ensureRecurringBillsTable(sql);
  const dueDay = Math.min(31, Math.max(1, Number(data.due_day) || 10));
  const remindDays = Math.min(30, Math.max(0, Number(data.remind_days ?? 5)));
  const [row] = await sql`
    UPDATE recurring_bills
    SET title = ${String(data.title || "").trim()},
        category = ${String(data.category || "General").trim()},
        estimated_amount = ${Number(data.estimated_amount) || 0},
        payment_method = ${String(data.payment_method || "Cash").trim()},
        paid_to = ${String(data.paid_to || "").trim()},
        due_day = ${dueDay},
        remind_days = ${remindDays},
        note = ${String(data.note || "").trim()},
        updated_at = NOW()
    WHERE id = ${Number(id)}
    RETURNING *
  `;
  return row || null;
}

export async function payRecurringBill(sql, id, paymentData, username = "Admin") {
  await ensureRecurringBillsTable(sql);
  const [bill] = await sql`
    SELECT * FROM recurring_bills WHERE id = ${Number(id)} AND COALESCE(is_active, true) = true
  `;
  if (!bill) {
    throw new Error("Monthly bill template not found");
  }

  const expenseDate = String(paymentData.expense_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const paidMonth = expenseDate.slice(0, 7);
  const amount = Number(paymentData.amount);
  if (!amount || amount <= 0) {
    throw new Error("Valid payment amount is required");
  }

  const savedExpense = await createExpense({
    expense_date: expenseDate,
    title: String(paymentData.title || bill.title).trim(),
    category: String(paymentData.category || bill.category || "General").trim(),
    amount,
    payment_method: String(paymentData.payment_method || bill.payment_method || "Cash").trim(),
    paid_to: String(paymentData.paid_to || bill.paid_to || "").trim(),
    from_bank: String(paymentData.from_bank || "").trim(),
    to_bank: String(paymentData.to_bank || "").trim(),
    note: String(paymentData.note || bill.note || `Monthly Bill (${paidMonth})`).trim(),
    created_by: username,
  });

  await sql`
    UPDATE recurring_bills
    SET last_paid_month = ${paidMonth},
        last_expense_id = ${savedExpense.id},
        updated_at = NOW()
    WHERE id = ${Number(id)}
  `;

  return { expense: savedExpense, paidMonth };
}

export async function deactivateRecurringBill(sql, id) {
  await ensureRecurringBillsTable(sql);
  await sql`
    UPDATE recurring_bills
    SET is_active = false, updated_at = NOW()
    WHERE id = ${Number(id)}
  `;
  return true;
}
