// TC-F1-131 (CA-V15, revisión 5.1; límite de eventos 5 y 20 desde la 5.2): la plantilla conserva las protecciones de D-V14 a D-V20 y D-V25.
// Se lee como texto: no se instala un intérprete de YAML. `sam validate --lint` se corre en el ensayo del dev.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const template = fs.readFileSync(path.join(root, "deploy/template.yaml"), "utf8");
const readme = fs.readFileSync(path.join(root, "deploy/README.md"), "utf8");

// Bloque indentado de un recurso (o de cualquier clave) de la plantilla.
function block(pattern) {
  const lines = template.split("\n");
  const start = lines.findIndex((line) => pattern.test(line));
  assert.notEqual(start, -1, `no se encontró ${pattern}`);
  const indent = lines[start].match(/^ */)[0].length;
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].trim() !== "" && lines[i].match(/^ */)[0].length <= indent) break;
    out.push(lines[i]);
  }
  return out.join("\n");
}

test("TC-F1-131: sin SdlCodes; ReservedConcurrency y BudgetEmail con sus condiciones", () => {
  assert.doesNotMatch(template, /SdlCodes|SDL_CODES/);
  const concurrency = block(/^  ReservedConcurrency:/);
  assert.match(concurrency, /Default:\s*5\b/);
  assert.match(template, /^  HasReservedConcurrency:\s*!Not \[!Equals \[!Ref ReservedConcurrency, 0\]\]/m);
  assert.match(block(/^  ApiFunction:/), /ReservedConcurrentExecutions:\s*!If \[HasReservedConcurrency, !Ref ReservedConcurrency, !Ref "?AWS::NoValue"?\]/);
  assert.match(block(/^  BudgetEmail:/), /Default:\s*""/);
  assert.match(template, /^  HasBudgetEmail:\s*!Not \[!Equals \[!Ref BudgetEmail, ""\]\]/m);
  const budget = block(/^  MonthlyBudget:/);
  assert.match(template, /^  MonthlyBudget:\s*\n\s+Type:\s*AWS::Budgets::Budget\s*\n\s+Condition:\s*HasBudgetEmail/m);
  assert.match(budget, /Amount:\s*10\b/);
  assert.match(budget, /Unit:\s*USD/);
  assert.match(budget, /TimeUnit:\s*MONTHLY/);
  assert.match(budget, /SubscriptionType:\s*EMAIL/);
  assert.match(budget, /Address:\s*!Ref BudgetEmail/);
});

test("TC-F1-131: límite propio para POST /sdl/{code}/events (5 y 20) y límite general", () => {
  const routes = block(/^\s+RouteSettings:/);
  assert.match(routes, /"POST \/sdl\/\{code\}\/events":/);
  assert.match(routes, /ThrottlingRateLimit:\s*5\b/);
  assert.match(routes, /ThrottlingBurstLimit:\s*20\b/);
  const defaults = block(/DefaultRouteSettings:/);
  assert.match(defaults, /ThrottlingRateLimit:\s*10\b/);
  assert.match(defaults, /ThrottlingBurstLimit:\s*20\b/);
});

test("TC-F1-131: la tabla tiene Retain, UpdateReplacePolicy Retain y recuperación a un punto en el tiempo", () => {
  const table = block(/^  AnswersTable:/);
  assert.match(table, /^\s{4}DeletionPolicy:\s*Retain/m);
  assert.match(table, /^\s{4}UpdateReplacePolicy:\s*Retain/m);
  assert.match(table, /PointInTimeRecoveryEnabled:\s*true/);
});

test("TC-F1-131: política de cabeceras propia con HSTS, marcos, nosniff, Referrer-Policy y la CSP de D-V19", () => {
  const policy = block(/^  SiteResponseHeadersPolicy:/);
  assert.match(template, /^  SiteResponseHeadersPolicy:\s*\n\s+Type:\s*AWS::CloudFront::ResponseHeadersPolicy/m);
  assert.match(policy, /StrictTransportSecurity:/);
  assert.match(policy, /FrameOption:\s*DENY/);
  assert.match(policy, /ContentTypeOptions:/);
  assert.match(policy, /ReferrerPolicy:\s*strict-origin-when-cross-origin/);
  const csp = policy.match(/ContentSecurityPolicy:\s*(!Sub\s+)?"?(default-src[^"\n]+)"?/)?.[2];
  assert.ok(csp, "falta la Content-Security-Policy");
  for (const directive of [
    "default-src 'self'", "style-src 'self' 'unsafe-inline'",
    "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
  ]) {
    assert.ok(csp.split("; ").includes(directive), `falta «${directive}»`);
  }
  // La 6.1 agrega los dominios de Clarity a img-src (TC-F1-202): sigue con 'self' y data:.
  assert.ok(csp.split("; ").some((directive) => directive.startsWith("img-src 'self' data:")), "falta img-src con 'self' y data:");
  // connect-src: 'self' y el origen de la API, y desde la 6.1 los de Clarity. Ver el comentario de la plantilla sobre la dependencia circular.
  assert.match(csp, /connect-src 'self' https:\/\/[^ ;]*execute-api\.\$\{AWS::Region\}\.\$\{AWS::URLSuffix\}( https:\/\/[^ ;]+)*;/);
  assert.doesNotMatch(csp, /\*\s*;|\s\*\s|connect-src[^;]*https:\s*;/);
  assert.doesNotMatch(csp, /unsafe-eval|script-src[^;]*unsafe-inline/);
});

test("TC-F1-131: el bucket de exportaciones es privado, cifrado y se conserva", () => {
  const bucket = block(/^  ExportBucket:/);
  assert.match(template, /^  ExportBucket:\s*\n\s+Type:\s*AWS::S3::Bucket/m);
  assert.match(bucket, /^\s{4}DeletionPolicy:\s*Retain/m);
  assert.match(bucket, /^\s{4}UpdateReplacePolicy:\s*Retain/m);
  for (const key of ["BlockPublicAcls", "BlockPublicPolicy", "IgnorePublicAcls", "RestrictPublicBuckets"]) {
    assert.match(bucket, new RegExp(`${key}:\\s*true`));
  }
  assert.match(bucket, /SSEAlgorithm:\s*AES256/);
});

test("TC-F1-131: dynamodb:Scan y s3:PutObject solo en ExportFunction; la función HTTP no tiene Scan", () => {
  assert.match(template, /^  ExportFunction:\s*\n\s+Type:\s*AWS::Serverless::Function/m);
  const exporter = block(/^  ExportFunction:/);
  const api = block(/^  ApiFunction:/);
  assert.match(exporter, /dynamodb:Scan/);
  assert.match(exporter, /s3:PutObject/);
  assert.match(exporter, /\$\{ExportBucket\.Arn\}\/\*/);
  assert.doesNotMatch(exporter, /Events:/, "ExportFunction no tiene evento HTTP");
  assert.doesNotMatch(exporter, /dynamodb:(?!Scan)\w+/, "ExportFunction solo lee con Scan");
  assert.doesNotMatch(api, /dynamodb:Scan/);
  assert.doesNotMatch(api, /s3:/);
  assert.equal([...template.matchAll(/dynamodb:Scan/g)].length, 1);
  assert.equal([...template.matchAll(/s3:PutObject/g)].length, 1);
});

test("TC-F1-131: CodeUri apunta a src/ y nada de src/ depende de archivos fuera de src/", () => {
  assert.equal([...template.matchAll(/CodeUri:\s*\.\.\/backend\/src\//g)].length, 2);
  const srcDir = path.join(root, "backend/src");
  const files = fs.readdirSync(srcDir).filter((name) => name.endsWith(".mjs"));
  assert.ok(files.length > 0);
  for (const name of files) {
    const text = fs.readFileSync(path.join(srcDir, name), "utf8");
    for (const match of text.matchAll(/(?:from\s+|import\()\s*["']([^"']+)["']/g)) {
      const target = match[1];
      if (target.startsWith(".")) {
        const resolved = path.resolve(srcDir, target);
        assert.ok(resolved.startsWith(`${srcDir}${path.sep}`), `${name} importa ${target}, fuera de src/`);
      }
    }
    // Los archivos que se leen en tiempo de ejecución también deben estar dentro de src/.
    for (const match of text.matchAll(/new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url/g)) {
      assert.ok(!match[1].startsWith(".."), `${name} lee ${match[1]}, fuera de src/`);
    }
  }
});

test("TC-F1-131: las funciones tienen su grupo de logs a 30 días y hay salidas del bucket de exportaciones", () => {
  assert.match(block(/^  ExportLogGroup:/), /RetentionInDays:\s*30\b/);
  const outputs = template.slice(template.indexOf("\nOutputs:"));
  for (const name of ["ExportBucketName", "ExportFunctionName"]) {
    assert.match(outputs, new RegExp(`^\\s{2}${name}:`, "m"));
  }
});

test("TC-F1-131: el README contiene los pasos de CA-V15 (5.1)", () => {
  const required = [
    /crypto\.randomInt/, /build-allowed-ids\.mjs/, /sam build/, /aws s3 cp/, /aws dynamodb scan --table-name/,
    /ReservedConcurrency/, /BudgetEmail/, /Retain/, /borre(la)? a mano|a mano/i, /POST \/sdl\/\{code\}\/events/,
    /evaluar el prototipo/, /GBM Sensitivo/,
  ];
  for (const pattern of required) {
    assert.match(readme, pattern, `al README le falta ${pattern}`);
  }
  assert.match(readme, /Costo estimado/i);
  assert.match(readme, /abuso/i);
});
