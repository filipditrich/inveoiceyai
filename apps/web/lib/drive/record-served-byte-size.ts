import { NextResponse } from "next/server";

import { recordDriveArtifactByteSize } from "@invoicey/db";
import { db } from "@invoicey/db/client";

import { byteSizeToRecord } from "./artifact-byte-size";

/**
 * Measures a Drive download and stores its length when the row has none yet,
 * so the next index tells Finder the real size before the file is opened.
 */
export async function recordServedByteSize(input: {
  response: NextResponse;
  invoiceId: string;
  kind: "pdf" | "isdoc";
  storedUrl: string | null;
  recordedSize: number | null;
}): Promise<NextResponse> {
  if (!input.storedUrl || input.recordedSize != null || !input.response.ok) {
    return input.response;
  }
  const body = await input.response.arrayBuffer();
  const byteSize = byteSizeToRecord({
    storedUrl: input.storedUrl,
    recordedSize: input.recordedSize,
    status: input.response.status,
    bodyLength: body.byteLength,
  });
  if (byteSize != null) {
    try {
      await recordDriveArtifactByteSize(db, {
        invoiceId: input.invoiceId,
        kind: input.kind,
        byteSize,
      });
    } catch {
      /** the download still succeeds; the backfill script catches missed rows */
    }
  }
  return new NextResponse(body, {
    status: input.response.status,
    headers: input.response.headers,
  });
}
