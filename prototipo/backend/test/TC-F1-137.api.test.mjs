// TC-F1-137 (CA-V15, revisión 5.2): la plantilla y el README conservan D-V27 a D-V32 y D-V37.
// Se lee como texto: no se instala un intérprete de YAML. `sam validate --lint` se corre en el ensayo del dev.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const template = fs.readFileSync(path.join(root, "deploy/template.yaml"), "utf8");
const readme = fs.readFileSync(path.join(root, "deploy/README.md"), "utf8");

// Bloque indentado que sigue a la primera línea que cumple el patrón.
function block(pattern, text = template) {
  const lines = text.split("\n");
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

test("TC-F1-137: nodejs22.x en las dos funciones y ninguna nodejs20.x (D-V27)", () => {
  assert.doesNotMatch(template, /nodejs20\.x/);
  assert.equal([...template.matchAll(/Runtime:\s*nodejs22\.x/g)].length, 2);
});

test("TC-F1-137: límite de eventos 5 y 20 (D-V28)", () => {
  const routes = block(/^\s+RouteSettings:/);
  assert.match(routes, /"POST \/sdl\/\{code\}\/events":/);
  assert.match(routes, /ThrottlingRateLimit:\s*5\b/);
  assert.match(routes, /ThrottlingBurstLimit:\s*20\b/);
});

test("TC-F1-137: logs de acceso de la HTTP API sin IP ni agente de usuario, a 30 días (D-V28)", () => {
  const settings = block(/^\s+AccessLogSettings:/);
  assert.match(settings, /DestinationArn:\s*!GetAtt AccessLogGroup\.Arn/);
  for (const field of ["requestId", "routeKey", "status", "requestTime"]) {
    assert.match(settings, new RegExp(field), `falta ${field}`);
  }
  assert.doesNotMatch(settings, /sourceIp|userAgent/);
  const group = block(/^  AccessLogGroup:/);
  assert.match(template, /^  AccessLogGroup:\s*\n\s+Type:\s*AWS::Logs::LogGroup/m);
  assert.match(group, /RetentionInDays:\s*30\b/);
  assert.doesNotMatch(template, /sourceIp|userAgent/);
});

test("TC-F1-137: el bucket de exportaciones vence sus objetos a los 120 días (D-V30)", () => {
  const bucket = block(/^  ExportBucket:/);
  const rules = block(/LifecycleConfiguration:/, bucket);
  assert.match(rules, /Status:\s*Enabled/);
  assert.match(rules, /ExpirationInDays:\s*120\b/);
});

test("TC-F1-137: los dos buckets niegan el acceso sin TLS (D-V30)", () => {
  const site = block(/^  SiteBucketPolicy:/);
  const exports = block(/^  ExportBucketPolicy:/);
  assert.match(template, /^  ExportBucketPolicy:\s*\n\s+Type:\s*AWS::S3::BucketPolicy/m);
  assert.match(exports, /Bucket:\s*!Ref ExportBucket/);
  for (const [name, policy] of [["sitio", site], ["exportaciones", exports]]) {
    assert.match(policy, /Effect:\s*Deny/, name);
    assert.match(policy, /aws:SecureTransport:\s*["']?false["']?/, name);
    assert.match(policy, /Principal:\s*["']?\*["']?/, name);
    assert.match(policy, /s3:\*/, name);
  }
  // La política del sitio conserva la lectura para CloudFront por OAC.
  assert.match(site, /Service:\s*cloudfront\.amazonaws\.com/);
});

test("TC-F1-137: la CSP de la cabecera agrega form-action 'none' y conserva lo demás (D-V32)", () => {
  const policy = block(/^  SiteResponseHeadersPolicy:/);
  const csp = policy.match(/ContentSecurityPolicy:\s*(!Sub\s+)?"?(default-src[^"\n]+)"?/)?.[2];
  assert.ok(csp.split("; ").includes("form-action 'none'"));
  assert.ok(csp.split("; ").includes("frame-ancestors 'none'"));
  assert.match(csp, /connect-src 'self' https:\/\/\*\.execute-api\./);
});

test("TC-F1-137: el README cubre runtimes, PITR antes de borrar, --release, la etiqueta meta y ~/radar-mp-exports/", () => {
  const required = [
    /docs\.aws\.amazon\.com\/lambda\/latest\/dg\/lambda-runtimes\.html/,
    /update-continuous-backups/, /PointInTimeRecoveryEnabled=false/, /35 días/,
    /--release/, /T4K2Q8M1ZP\.json/, /T9Q7W3R5XN\.json/, /fuera de `datasets\/sdl\/`/,
    /~\/radar-mp-exports\//, /<meta/, /VITE_RADAR_API_URL=<ApiUrl>/, /URL `https:\/\/`/,
  ];
  for (const pattern of required) {
    assert.match(readme, pattern, `al README le falta ${pattern}`);
  }
  // PITR se desactiva antes de borrar la tabla.
  assert.ok(readme.indexOf("PointInTimeRecoveryEnabled=false") < readme.indexOf("aws dynamodb delete-table"));
  assert.doesNotMatch(readme, /nodejs20/);
});
