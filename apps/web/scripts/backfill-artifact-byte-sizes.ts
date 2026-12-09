/**
 * Fills `invoices.pdf_byte_size` / `isdoc_byte_size` for stored artifacts that
 * predate the columns. Dry run by default; pass `--apply` to write.
 *
 *   bun --conditions react-server scripts/backfill-artifact-byte-sizes.ts [--apply]
 */
import "@invoicey/env/load";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";

import { invoices } from "@invoicey/db";
import { db } from "@invoicey/db/client";
import { downloadInvoiceArtifact } from "@invoicey/invoice-tools/artifact-download";

const apply = process.argv.includes("--apply");

const rows = await db
  .select({
    id: invoices.id,
    number: invoices.number,
    pdfUrl: invoices.pdfUrl,
    isdocUrl: invoices.isdocUrl,
    pdfSha256: invoices.pdfSha256,
    isdocSha256: invoices.isdocSha256,
    pdfByteSize: invoices.pdfByteSize,
    isdocByteSize: invoices.isdocByteSize,
  })
  .from(invoices)
  .where(
    or(
      and(isNotNull(invoices.pdfUrl), isNull(invoices.pdfByteSize)),
      and(isNotNull(invoices.isdocUrl), isNull(invoices.isdocByteSize)),
    ),
  );

async function measure(
  url: string | null,
  recorded: number | null,
  sha256: string | null,
): Promise<number | null> {
  if (!url || recorded != null) {
    return null;
  }
  const bytes = await downloadInvoiceArtifact(url, sha256);
  return bytes.byteLength > 0 ? bytes.byteLength : null;
}

let updated = 0;
let failed = 0;
for (const row of rows) {
  try {
    const pdfByteSize = await measure(
      row.pdfUrl,
      row.pdfByteSize,
      row.pdfSha256,
    );
    const isdocByteSize = await measure(
      row.isdocUrl,
      row.isdocByteSize,
      row.isdocSha256,
    );
    if (pdfByteSize == null && isdocByteSize == null) {
      continue;
    }
    console.log(
      `${row.number ?? row.id}: pdf=${pdfByteSize ?? "-"} isdoc=${isdocByteSize ?? "-"}`,
    );
    if (apply) {
      await db
        .update(invoices)
        .set({
          pdfByteSize: pdfByteSize ?? row.pdfByteSize,
          isdocByteSize: isdocByteSize ?? row.isdocByteSize,
        })
        .where(eq(invoices.id, row.id));
    }
    updated += 1;
  } catch (cause) {
    failed += 1;
    const message = cause instanceof Error ? cause.message : String(cause);
    console.error(`${row.number ?? row.id}: ${message}`);
  }
}

console.log(
  `${apply ? "Updated" : "Would update"} ${updated} of ${rows.length} invoices; ${failed} failed.`,
);
process.exit(failed > 0 ? 1 : 0);
