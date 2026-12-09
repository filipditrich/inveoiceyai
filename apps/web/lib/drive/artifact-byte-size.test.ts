import { describe, expect, it } from "vitest";

import { byteSizeToRecord } from "./artifact-byte-size";

const STORED = {
  storedUrl: "https://utfs.io/f/abc.pdf",
  recordedSize: null,
  status: 200,
  bodyLength: 575_292,
};

describe("byteSizeToRecord", () => {
  it("records the length of a stored artifact that has none yet", () => {
    expect(byteSizeToRecord(STORED)).toBe(575_292);
  });

  it("never records an empty body, which would bring back 0-byte Finder files", () => {
    expect(byteSizeToRecord({ ...STORED, bodyLength: 0 })).toBeNull();
  });

  it("skips on-the-fly renders, whose bytes can differ on the next render", () => {
    expect(byteSizeToRecord({ ...STORED, storedUrl: null })).toBeNull();
  });

  it("keeps a size already recorded at issue", () => {
    expect(byteSizeToRecord({ ...STORED, recordedSize: 575_000 })).toBeNull();
  });

  it("skips error responses", () => {
    expect(byteSizeToRecord({ ...STORED, status: 502 })).toBeNull();
  });
});
