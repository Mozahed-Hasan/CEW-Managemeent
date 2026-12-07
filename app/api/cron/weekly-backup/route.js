import { NextResponse } from "next/server";
import { gzipSync } from "zlib";
import { Resend } from "resend";
import * as XLSX from "xlsx";
import { getSql, initPg } from "@/lib/db";
import { getAuthUser } from "@/lib/serverAuth";

export const dynamic = "force-dynamic";

const todayStr = () => new Date().toISOString().slice(0, 10);

function serializeCell(val) {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "object") return JSON.stringify(val);
  return val;
}

function buildExcelBackupBuffer(tableDump, dateStr) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Overview
  const overviewRows = [
    ["CHOWDHURY ENGINEERING WORKS - WEEKLY DATABASE BACKUP"],
    [`Backup Date: ${dateStr}`],
    [`Generated At (UTC): ${new Date().toISOString()}`],
    [],
    ["Table Name", "Total Rows"],
  ];

  const tableNames = Object.keys(tableDump);
  let grandTotalRows = 0;
  for (const name of tableNames) {
    const count = tableDump[name].length;
    grandTotalRows += count;
    overviewRows.push([name, count]);
  }
  overviewRows.push([]);
  overviewRows.push(["TOTAL RECORDS", grandTotalRows]);

  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview["!cols"] = [{ wch: 32 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, "Backup Overview");

  // Add individual sheets for each non-empty table (Excel sheet name max 31 chars)
  const usedNames = new Set(["Backup Overview"]);
  for (const name of tableNames) {
    const rows = tableDump[name];
    if (!rows || rows.length === 0) continue;

    const cols = Object.keys(rows[0]);
    const sheetAoa = [
      cols,
      ...rows.map((r) => cols.map((c) => serializeCell(r[c]))),
    ];
    const ws = XLSX.utils.aoa_to_sheet(sheetAoa);

    let sheetName = name.slice(0, 31).replace(/[\[\]\*\?\/\\:]/g, "_");
    let suffix = 1;
    while (usedNames.has(sheetName)) {
      const tag = `_${suffix++}`;
      sheetName = name.slice(0, 31 - tag.length) + tag;
    }
    usedNames.add(sheetName);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

export async function GET(req) {
  try {
    const url = new URL(req.url);
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get("authorization") || "";
    const isVercelCron = req.headers.get("x-vercel-cron") === "1";
    const authUser = await getAuthUser(req);

    if (cronSecret) {
      const hasValidSecret = authHeader === `Bearer ${cronSecret}`;
      if (!hasValidSecret && !authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    } else if (!isVercelCron && !authUser && process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "RESEND_API_KEY is not configured" }, { status: 500 });
    }

    const recipient =
      url.searchParams.get("to") ||
      process.env.REPORT_RECIPIENT_EMAIL ||
      "acc.cew1@gmail.com";

    const sql = getSql();
    await initPg(sql);

    // Discover all user tables in public schema dynamically
    const tableList = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name ASC
    `;

    const tableDump = {};
    const tableStats = [];

    for (const row of tableList) {
      const tName = row.table_name;
      if (!/^[a-zA-Z0-9_]+$/.test(tName)) continue;

      const records = await sql.unsafe(`SELECT * FROM "${tName}"`);
      tableDump[tName] = records;
      tableStats.push({ name: tName, count: records.length });
    }

    const currentDate = todayStr();
    const totalRows = tableStats.reduce((s, t) => s + t.count, 0);

    // 1. Restore-ready compressed JSON backup (.json.gz)
    const jsonPayload = JSON.stringify({
      exportedAt: new Date().toISOString(),
      provider: "supabase-postgres",
      tableCount: tableStats.length,
      totalRows,
      tables: tableDump,
    });
    const gzBuffer = gzipSync(Buffer.from(jsonPayload, "utf-8"));
    const jsonFileName = `CEW_Full_DB_Backup_${currentDate}.json.gz`;

    // 2. Human-readable Excel backup (.xlsx)
    const xlsxBuffer = buildExcelBackupBuffer(tableDump, currentDate);
    const xlsxFileName = `CEW_Full_DB_Backup_${currentDate}.xlsx`;

    const statsRowsHtml = tableStats
      .map(
        (t) => `
          <tr>
            <td style="padding: 5px 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${t.name}</td>
            <td style="padding: 5px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${t.count}</td>
          </tr>`
      )
      .join("");

    const resend = new Resend(apiKey);
    const emailResponse = await resend.emails.send({
      from: "CEW Database Backup <onboarding@resend.dev>",
      to: [recipient],
      subject: `Weekly Full Database Backup: Chowdhury Engineering Works (${currentDate})`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 620px; line-height: 1.6;">
          <h2 style="color: #0f172a; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px;">
            Chowdhury Engineering Works — Weekly Database Backup
          </h2>
          <p>Assalamu Alaikum,</p>
          <p>
            Here is your automated <strong>Weekly Full Supabase Database Backup</strong> generated on
            <strong>${currentDate}</strong>.
          </p>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 16px 0;">
            <div style="font-size: 14px; margin-bottom: 10px;">
              <strong>Total Tables:</strong> ${tableStats.length} &nbsp;|&nbsp;
              <strong>Total Records:</strong> ${totalRows}
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead>
                <tr style="background: #e2e8f0; color: #0f172a;">
                  <th style="padding: 6px 8px; text-align: left;">Table Name</th>
                  <th style="padding: 6px 8px; text-align: right;">Rows</th>
                </tr>
              </thead>
              <tbody>
                ${statsRowsHtml}
              </tbody>
            </table>
          </div>

          <p style="font-size: 13px; color: #475569;">
            <strong>Attachments included:</strong><br/>
            1. <strong>${jsonFileName}</strong> — Compressed full database snapshot (restore-ready JSON).<br/>
            2. <strong>${xlsxFileName}</strong> — Multi-sheet Excel workbook with all tables for easy viewing.
          </p>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 22px;" />
          <p style="font-size: 12px; color: #94a3b8;">
            Automated Weekly Backup • Chowdhury Engineering Works (Supabase PostgreSQL)
          </p>
        </div>
      `,
      attachments: [
        { filename: jsonFileName, content: gzBuffer },
        { filename: xlsxFileName, content: xlsxBuffer },
      ],
    });

    if (emailResponse.error) {
      console.error("Resend backup email error:", emailResponse.error);
      return NextResponse.json(
        {
          success: false,
          error: emailResponse.error.message,
          details: emailResponse.error,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Weekly full database backup sent to ${recipient}`,
      date: currentDate,
      tableCount: tableStats.length,
      totalRows,
      emailId: emailResponse.data?.id,
    });
  } catch (err) {
    console.error("Weekly backup cron error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
