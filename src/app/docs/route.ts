import spec from "@/lib/api/openapi.json";

const SCALAR = "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.88.0";

// Turns off Scalar's toolbar, AI chat and telemetry: this page only needs the reference.
// Escaped so that no text in the spec can close the script tag.
const config = JSON.stringify({
  content: spec,
  showDeveloperTools: "never",
  agent: { disabled: true },
  telemetry: false,
}).replaceAll("<", "\\u003c");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Aqqrue Bank Feed API</title>
  </head>
  <body>
    <div id="app"></div>
    <script src="${SCALAR}"></script>
    <script>Scalar.createApiReference("#app", ${config});</script>
  </body>
</html>`;

/** Interactive API reference, built from the spec that `yarn codegen` writes. */
export function GET() {
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
