/**
 * Safely serialize data for embedding inside a
 * `<script type="application/ld+json">…</script>` element.
 *
 * `JSON.stringify` does not escape `<`, `>` or `&`, so any value that contains
 * `</script>` (or `<!--`) can terminate the script element and inject markup /
 * execute script. Escaping those characters to their `\uXXXX` form keeps the
 * JSON valid while making it inert inside HTML.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
