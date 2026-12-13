/*
 * Writes the OpenAPI spec from the Zod contracts, and fails if the routes on disk don't match
 * them. Run through `yarn codegen`, which then generates the typed client from the spec.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { apiFailureSchema, apiSuccessSchema } from "@/lib/bank-feed/contracts";
import { type Operation, operations } from "@/lib/bank-feed/operations";

const OUTPUT = "src/lib/api/openapi.json";
const COMPONENTS = "#/components/schemas/";
const entries = Object.entries(operations) as [string, Operation][];

checkRoutes();

const pascal = (name: string) => name[0].toUpperCase() + name.slice(1);
const ref = (name: string) => ({ $ref: COMPONENTS + name });
const json = (schema: object) => ({ "application/json": { schema } });
const envelopeName = (id: string) => `${pascal(id)}Envelope`;

const paths: Record<string, Record<string, unknown>> = {};
for (const [id, operation] of entries) {
  apiSuccessSchema(operation.data).meta({ id: envelopeName(id) });
  const bodyName = operation.body.meta()?.id;
  const hasBody = !(operation.body instanceof z.ZodUndefined);
  if (hasBody && !bodyName) throw new Error(`${id}: name its body schema with .meta({ id })`);

  paths[operation.path] ??= {};
  paths[operation.path][operation.method.toLowerCase()] = {
    operationId: id,
    summary: operation.summary,
    parameters: [...parameters(operation.params, "path"), ...parameters(operation.query, "query")],
    ...(bodyName && { requestBody: { required: true, content: json(ref(bodyName)) } }),
    responses: {
      [operation.status]: { description: "Success", content: json(ref(envelopeName(id))) },
      ...Object.fromEntries(
        [...operation.errors, 500].map((status) => [
          status,
          { description: "Failure", content: json(ref("ApiFailure")) },
        ]),
      ),
    },
  };
}

if (!z.globalRegistry.has(apiFailureSchema)) throw new Error("ApiFailure is not registered");
const { schemas } = z.toJSONSchema(z.globalRegistry, { uri: (id) => COMPONENTS + id });

const spec = {
  openapi: "3.1.0",
  info: { title: "Aqqrue Bank Feed API", version: "1.0.0" },
  paths,
  components: {
    schemas: Object.fromEntries(Object.entries(schemas).map(([k, v]) => [k, clean(v)])),
  },
};
writeFileSync(OUTPUT, `${JSON.stringify(spec, null, 2)}\n`);
console.log(`Wrote ${OUTPUT} (${entries.length} operations)`);

function parameters(schema: z.ZodObject, location: "path" | "query") {
  return Object.entries(schema.shape).map(([name, field]) => ({
    name,
    in: location,
    required: !(field instanceof z.ZodOptional),
    schema: clean(z.toJSONSchema(field)),
  }));
}

/** Drops JSON Schema bookkeeping and points local references at the shared components. */
function clean(schema: object) {
  const {
    $schema: _schema,
    $id: _id,
    id: _name,
    $defs: _defs,
    ...rest
  } = schema as Record<string, unknown>;
  return JSON.parse(JSON.stringify(rest).replaceAll("#/$defs/", COMPONENTS));
}

function checkRoutes() {
  const expected = new Set(
    entries.map(([id, { method, path }]) => {
      const file = `src/app${path.replaceAll("{", "[").replaceAll("}", "]")}/route.ts`;
      return `${file}: ${method} → ${id}`;
    }),
  );
  const actual = new Set(
    routeFiles().flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          /export (?:const|(?:async )?function) (GET|POST|PUT|PATCH|DELETE)\b(?:\s*=\s*handleApi\(\s*operations\.(\w+))?/g,
        ),
      ].map(([, method, id]) => `${file}: ${method} → ${id ?? "no contract"}`),
    ),
  );
  const problems = [
    ...[...expected].filter((e) => !actual.has(e)).map((e) => `missing     ${e}`),
    ...[...actual].filter((a) => !expected.has(a)).map((a) => `unexpected  ${a}`),
  ];
  if (problems.length > 0) {
    console.error(`Routes don't match src/lib/bank-feed/operations.ts:\n${problems.join("\n")}`);
    process.exit(1);
  }
}

function routeFiles() {
  return readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
    .filter((file) => /(^|\/)route\.tsx?$/.test(file))
    .map((file) => `src/app/api/${file}`);
}
