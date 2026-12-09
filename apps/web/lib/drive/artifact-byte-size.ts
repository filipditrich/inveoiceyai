/**
 * Length worth storing for a served artifact, or null. Only stored files have
 * a fixed length: an on-the-fly render can differ byte for byte next time.
 */
export function byteSizeToRecord(input: {
  storedUrl: string | null;
  recordedSize: number | null;
  status: number;
  bodyLength: number;
}): number | null {
  if (!input.storedUrl || input.recordedSize != null) {
    return null;
  }
  if (input.status !== 200 || input.bodyLength <= 0) {
    return null;
  }
  return input.bodyLength;
}
