// TC-F1-119 (CA-V15): la plantilla de AWS SAM y el README conservan lo que protege el despliegue.
// Se lee como texto: no se instala un intérprete de YAML. `sam validate` se corre en el ensayo del dev.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const deployDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../deploy");
const template = fs.readFileSync(path.join(deployDir, "template.yaml"), "utf8");
const readme = fs.readFileSync(path.join(deployDir, "README.md"), "utf8");

// Devuelve el bloque indentado que sigue a una línea que cumple el patrón.
function blockAfter(pattern, text = template) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => pattern.test(line));
  assert.notEqual(start, -1, `no se encontró ${pattern}`);
  const indent = lines[start].match(/^ */)[0].length;
  const block = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() !== "" && line.match(/^ */)[0].length <= indent) {
      break;
    }
    block.push(line);
  }
  return block.join("\n");
}

test("TC-F1-119: la plantilla es AWS SAM con los parámetros de V3.6", () => {
  assert.match(template, /Transform:\s*AWS::Serverless-2016-10-31/);
  assert.match(template, /ProjectName:[\s\S]*?Default:\s*radar-mp-proto/);
  assert.match(template, /^\s{2}SiteOrigin:/m);
  assert.match(template, /Conditions:\s*\n\s+HasSiteOrigin:/);
});

test("TC-F1-119: los buckets bloquean todo acceso público y cifran con SSE-S3", () => {
  for (const name of ["SiteBucket", "ExportBucket"]) {
    const bucket = blockAfter(new RegExp(`^  ${name}:`));
    const block = blockAfter(/PublicAccessBlockConfiguration:/, bucket);
    for (const key of ["BlockPublicAcls", "BlockPublicPolicy", "IgnorePublicAcls", "RestrictPublicBuckets"]) {
      assert.match(block, new RegExp(`${key}:\\s*true`), `${name} ${key}`);
    }
    assert.match(bucket, /SSEAlgorithm:\s*AES256/, name);
  }
});

test("TC-F1-119: solo CloudFront lee el bucket, por OAC y con el ARN de la distribución", () => {
  assert.match(template, /Type:\s*AWS::CloudFront::OriginAccessControl/);
  assert.match(template, /OriginAccessControlId:/);
  assert.match(template, /SigningBehavior:\s*always/);
  const policy = blockAfter(/^\s*SiteBucketPolicy:/);
  assert.match(policy, /Service:\s*cloudfront\.amazonaws\.com/);
  assert.match(policy, /AWS:SourceArn:/);
  assert.match(policy, /distribution\/\$\{SiteDistribution\}/);
  // Desde la 5.2 la política lleva también un Deny sin TLS (Principal "*" solo ahí; ver TC-F1-137).
  const allowStatement = policy.split(/\n(?=\s+- Sid:)/).find((statement) => /Effect:\s*Allow/.test(statement));
  assert.ok(allowStatement, "falta la sentencia Allow");
  assert.doesNotMatch(allowStatement, /Principal:\s*["']?\*/);
});

test("TC-F1-119: CloudFront redirige a HTTPS, cachea con la política administrada y reescribe /main/", () => {
  assert.match(template, /ViewerProtocolPolicy:\s*redirect-to-https/);
  assert.match(template, /CachePolicyId:\s*658327ea-f89d-4fab-a63d-7e88639e58f6/);
  // Las cabeceras de seguridad vienen de una política propia (D-V19); TC-F1-131 revisa su contenido.
  assert.match(template, /ResponseHeadersPolicyId:\s*!Ref SiteResponseHeadersPolicy/);
  assert.doesNotMatch(template, /67f7725c-6f97-4210-82d7-5512b31e9d03/);
  assert.match(template, /Runtime:\s*cloudfront-js-2\.0/);
  assert.match(template, /\/main\//);
  assert.doesNotMatch(template, /CustomErrorResponses/);
});

test("TC-F1-119: CloudFront usa el certificado por defecto, sin TLS 1.2 mínimo (desviación D-V22)", () => {
  // Sin dominio propio no se puede fijar MinimumProtocolVersion en CloudFront: el certificado por
  // defecto lo deja en TLSv1. Es una desviación declarada, no un cumplimiento; el tráfico es siempre
  // HTTPS por redirect-to-https. Si alguien agrega un certificado propio, el valor debe ser TLSv1.2 o más.
  assert.match(template, /CloudFrontDefaultCertificate:\s*true/);
  const versions = [...template.matchAll(/MinimumProtocolVersion:\s*(\S+)/g)].map((m) => m[1]);
  assert.deepEqual(versions, [], "con el certificado por defecto no se declara MinimumProtocolVersion");
  assert.match(template, /ViewerProtocolPolicy:\s*redirect-to-https/);
});

test("TC-F1-119: las funciones usan nodejs22.x (D-V27) con los límites de V3.6 y D-V20", () => {
  const api = blockAfter(/^  ApiFunction:/);
  assert.match(api, /Runtime:\s*nodejs22\.x/);
  assert.match(api, /MemorySize:\s*128/);
  assert.match(api, /Timeout:\s*10\b/);
  assert.match(api, /Handler:\s*index\.handler/);
  assert.match(api, /CodeUri:\s*\.\.\/backend\/src\//);
  const exporter = blockAfter(/^  ExportFunction:/);
  assert.match(exporter, /Runtime:\s*nodejs22\.x/);
  assert.match(exporter, /MemorySize:\s*512/);
  assert.match(exporter, /Timeout:\s*60\b/);
  assert.match(exporter, /Handler:\s*export-handler\.handler/);
});

test("TC-F1-119: CORS solo para el origen del sitio, sin comodín, y límites de la etapa", () => {
  const cors = blockAfter(/CorsConfiguration:/);
  assert.doesNotMatch(cors, /\*/);
  assert.match(cors, /AllowOrigins:/);
  assert.match(cors, /HasSiteOrigin/);
  for (const method of ["GET", "PUT", "POST", "OPTIONS"]) {
    assert.match(cors, new RegExp(`-\\s*${method}\\b`));
  }
  assert.doesNotMatch(cors, /DELETE/);
  assert.match(cors, /content-type/);
  const limits = blockAfter(/DefaultRouteSettings:/);
  assert.match(limits, /ThrottlingRateLimit:\s*10\b/);
  assert.match(limits, /ThrottlingBurstLimit:\s*20\b/);
});

test("TC-F1-119: la tabla tiene TTL en expiresAt, cifrado y facturación por demanda", () => {
  const ttl = blockAfter(/TimeToLiveSpecification:/);
  assert.match(ttl, /AttributeName:\s*expiresAt/);
  assert.match(ttl, /Enabled:\s*true/);
  assert.match(template, /SSEEnabled:\s*true/);
  assert.match(template, /BillingMode:\s*PAY_PER_REQUEST/);
});

test("TC-F1-119: los logs se retienen 30 días", () => {
  assert.match(template, /Type:\s*AWS::Logs::LogGroup/);
  assert.match(template, /RetentionInDays:\s*30\b/);
});

test("TC-F1-119: ninguna política de IAM usa dynamodb:* ni Resource comodín", () => {
  assert.doesNotMatch(template, /dynamodb:\*/);
  // s3:* solo se admite en sentencias Deny (la que niega el acceso sin TLS, D-V30).
  for (const statement of template.split(/\n(?=\s+- (?:Sid|Effect):)/).filter((text) => /s3:\*/.test(text))) {
    assert.match(statement, /Effect:\s*Deny/);
  }
  assert.doesNotMatch(template, /Resource:\s*["']?\*["']?\s*$/m);
  assert.doesNotMatch(template, /-\s*["']?\*["']?\s*$/m);
  const api = blockAfter(/^  ApiFunction:/);
  const listed = [...api.matchAll(/-\s*(dynamodb:\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, ["dynamodb:DeleteItem", "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem"]);
  assert.match(api, /Resource:\s*!GetAtt AnswersTable\.Arn/);
});

test("TC-F1-119: las salidas de V3.6 existen", () => {
  const outputs = template.slice(template.indexOf("\nOutputs:"));
  for (const name of ["SiteUrl", "ApiUrl", "BucketName", "DistributionId", "FunctionName"]) {
    assert.match(outputs, new RegExp(`^\\s{2}${name}:`, "m"));
  }
});

test("TC-F1-119: el README cubre las secciones de V3.6", () => {
  const required = [
    /Requisitos/i, /Qué crea/i, /sam deploy --guided/, /VITE_RADAR_DATASET=sdl/, /VITE_RADAR_API_URL/,
    /aws s3 sync dist\/ s3:\/\/.+ --delete/, /create-invalidation/, /datasets\/sdl\//, /"fictitious": true/,
    /aws lambda invoke/, /sam delete/, /Tiempo estimado/i, /Costo estimado/i,
    /main\/radar-mp\?sdl=/,
  ];
  assert.doesNotMatch(readme, /SdlCodes/, "el README ya no usa SdlCodes (D-V14)");
  for (const pattern of required) {
    assert.match(readme, pattern);
  }
});
