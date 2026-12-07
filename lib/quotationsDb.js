let quotationsTableReady = false;
let quotationsInitPromise = null;

export async function ensureQuotationsTable(sql) {
  if (quotationsTableReady) return;
  if (quotationsInitPromise) return quotationsInitPromise;

  quotationsInitPromise = (async () => {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS quotations (
          id SERIAL PRIMARY KEY,
          quote_no TEXT NOT NULL,
          quote_date DATE NOT NULL,
          customer_name TEXT DEFAULT '',
          company TEXT DEFAULT '',
          phone TEXT DEFAULT '',
          total_amount NUMERIC(14, 2) DEFAULT 0,
          payload JSONB NOT NULL,
          created_by TEXT DEFAULT 'Admin',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW(),
          is_deleted BOOLEAN DEFAULT FALSE
        );
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_quotations_date ON quotations (quote_date DESC, id DESC);
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_quotations_no ON quotations (quote_no);
      `;
      quotationsTableReady = true;
    } finally {
      quotationsInitPromise = null;
    }
  })();

  return quotationsInitPromise;
}

export async function listQuotations(sql, search = "") {
  await ensureQuotationsTable(sql);
  const q = (search || "").trim();

  if (q) {
    const pattern = `%${q}%`;
    return sql`
      SELECT id,
             quote_no,
             to_char(quote_date, 'YYYY-MM-DD') AS quote_date,
             customer_name,
             company,
             phone,
             total_amount::float AS total_amount,
             payload,
             COALESCE(created_by, 'Admin') AS created_by,
             to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
             to_char(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
      FROM quotations
      WHERE COALESCE(is_deleted, false) = false
        AND (
          quote_no ILIKE ${pattern}
          OR customer_name ILIKE ${pattern}
          OR company ILIKE ${pattern}
          OR phone ILIKE ${pattern}
        )
      ORDER BY quote_date DESC, id DESC
      LIMIT 300
    `;
  }

  return sql`
    SELECT id,
           quote_no,
           to_char(quote_date, 'YYYY-MM-DD') AS quote_date,
           customer_name,
           company,
           phone,
           total_amount::float AS total_amount,
           payload,
           COALESCE(created_by, 'Admin') AS created_by,
           to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
           to_char(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
    FROM quotations
    WHERE COALESCE(is_deleted, false) = false
    ORDER BY quote_date DESC, id DESC
    LIMIT 300
  `;
}

export async function getNextQuoteNoForDate(sql, dateStr) {
  await ensureQuotationsTable(sql);
  if (!dateStr) return "";
  const ymd = dateStr.replace(/-/g, "");
  const prefix = `CEW-${ymd}-`;
  const rows = await sql`
    SELECT quote_no
    FROM quotations
    WHERE COALESCE(is_deleted, false) = false
      AND quote_no LIKE ${prefix + "%"}
  `;
  let maxSeq = 0;
  for (const r of rows) {
    const m = /^CEW-\d{8}-(\d+)$/.exec(String(r.quote_no || "").trim());
    if (m) {
      const n = Number(m[1]);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${maxSeq + 1}`;
}

export async function createQuotation(sql, payload, username = "Admin") {
  await ensureQuotationsTable(sql);
  const quoteNo = String(payload?.quote?.no || "").trim() || `CEW-${Date.now()}`;
  const quoteDate = String(payload?.quote?.date || "").trim() || new Date().toISOString().slice(0, 10);
  const customerName = String(payload?.client?.name || "").trim();
  const company = String(payload?.client?.company || "").trim();
  const phone = String(payload?.client?.phone || "").trim();
  const totalAmount = Number(String(payload?.total || 0).replace(/,/g, "")) || 0;

  const [row] = await sql`
    INSERT INTO quotations (
      quote_no, quote_date, customer_name, company, phone, total_amount, payload, created_by
    )
    VALUES (
      ${quoteNo}, ${quoteDate}, ${customerName}, ${company}, ${phone}, ${totalAmount}, ${sql.json(payload)}, ${username}
    )
    RETURNING id,
              quote_no,
              to_char(quote_date, 'YYYY-MM-DD') AS quote_date,
              customer_name,
              company,
              phone,
              total_amount::float AS total_amount,
              payload,
              COALESCE(created_by, 'Admin') AS created_by,
              to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
              to_char(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
  `;
  return row;
}

export async function updateQuotation(sql, id, payload) {
  await ensureQuotationsTable(sql);
  const quoteNo = String(payload?.quote?.no || "").trim() || `CEW-${Date.now()}`;
  const quoteDate = String(payload?.quote?.date || "").trim() || new Date().toISOString().slice(0, 10);
  const customerName = String(payload?.client?.name || "").trim();
  const company = String(payload?.client?.company || "").trim();
  const phone = String(payload?.client?.phone || "").trim();
  const totalAmount = Number(String(payload?.total || 0).replace(/,/g, "")) || 0;

  const [row] = await sql`
    UPDATE quotations
    SET quote_no = ${quoteNo},
        quote_date = ${quoteDate},
        customer_name = ${customerName},
        company = ${company},
        phone = ${phone},
        total_amount = ${totalAmount},
        payload = ${sql.json(payload)},
        updated_at = NOW()
    WHERE id = ${id}
      AND COALESCE(is_deleted, false) = false
    RETURNING id,
              quote_no,
              to_char(quote_date, 'YYYY-MM-DD') AS quote_date,
              customer_name,
              company,
              phone,
              total_amount::float AS total_amount,
              payload,
              COALESCE(created_by, 'Admin') AS created_by,
              to_char(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
              to_char(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
  `;
  return row || null;
}

export async function softDeleteQuotation(sql, id) {
  await ensureQuotationsTable(sql);
  const [row] = await sql`
    UPDATE quotations
    SET is_deleted = true,
        updated_at = NOW()
    WHERE id = ${id}
    RETURNING id
  `;
  return row || null;
}
