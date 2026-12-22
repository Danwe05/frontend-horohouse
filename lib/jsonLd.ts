/**
 * JSON for a <script type="application/ld+json"> tag. Plain JSON.stringify leaves "</script>"
 * as is, so a listing title containing it could close the tag and run its own script.
 * Escaping <, > and & (and the two line separators JS treats as newlines) makes that impossible.
 */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    // U+2028 / U+2029: valid in JSON but line breaks in a script
    .split(String.fromCharCode(0x2028)).join('\\u2028')
    .split(String.fromCharCode(0x2029)).join('\\u2029');
}
