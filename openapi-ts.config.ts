import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "src/lib/api/openapi.json",
  output: "src/lib/api/generated",
  plugins: [
    { name: "@hey-api/client-fetch", throwOnError: true, baseUrl: false },
    "@hey-api/typescript",
    "@hey-api/sdk",
    "@tanstack/react-query",
  ],
});
