import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SAMPLE_DIR = fileURLToPath(new URL("../../../test-fixtures/sample", import.meta.url));
const REFERENCE_FILE = fileURLToPath(new URL("../../../test-fixtures/reference.json", import.meta.url));
const EXTRACT_BIN = fileURLToPath(new URL("../../../bin/extract.js", import.meta.url));
const EVALUATE_BIN = fileURLToPath(new URL("../../../bin/evaluate.js", import.meta.url));

let outputDirectory;

function run(binary, args) {
  return spawnSync(process.execPath, [binary, ...args], { encoding: "utf8" });
}

beforeAll(() => {
  outputDirectory = mkdtempSync(join(tmpdir(), "radar-mp-cli-"));
});

afterAll(() => {
  rmSync(outputDirectory, { recursive: true, force: true });
});

describe("bin/extract.js", () => {
  // TC-F1-09
  it("termina con código 0 y escribe el JSON con la muestra", () => {
    const outputFile = join(outputDirectory, "ok.json");
    const result = run(EXTRACT_BIN, ["--input", SAMPLE_DIR, "--output", outputFile]);
    expect(result.status).toBe(0);
    const dataset = JSON.parse(readFileSync(outputFile, "utf8"));
    expect(dataset.recommendations).toHaveLength(8);
    expect(existsSync(`${outputFile}.part`)).toBe(false);
  });

  // TC-F1-09
  it("termina con código 2 y no crea la salida si la carpeta no existe", () => {
    const outputFile = join(outputDirectory, "no-debe-existir.json");
    const result = run(EXTRACT_BIN, ["--input", join(outputDirectory, "no-existe"), "--output", outputFile]);
    expect(result.status).toBe(2);
    expect(existsSync(outputFile)).toBe(false);
  });

  it("termina con código 2 si faltan argumentos u hay argumentos desconocidos", () => {
    expect(run(EXTRACT_BIN, []).status).toBe(2);
    expect(run(EXTRACT_BIN, ["--input", SAMPLE_DIR]).status).toBe(2);
    expect(run(EXTRACT_BIN, ["--input", SAMPLE_DIR, "--output", join(outputDirectory, "x.json"), "--otro", "1"]).status).toBe(2);
  });

  it("termina con código 1 ante un error que no es de entrada (salida en una ruta imposible)", () => {
    const blocker = join(outputDirectory, "archivo.txt");
    writeFileSync(blocker, "x");
    const result = run(EXTRACT_BIN, ["--input", SAMPLE_DIR, "--output", join(blocker, "dentro.json")]);
    expect(result.status).toBe(1);
  });

  // TC-F1-10
  it("imprime conteos y ningún texto de las recomendaciones ni de los documentos", () => {
    const outputFile = join(outputDirectory, "counts.json");
    const result = run(EXTRACT_BIN, ["--input", SAMPLE_DIR, "--output", outputFile]);
    const dataset = JSON.parse(readFileSync(outputFile, "utf8"));
    const console_ = `${result.stdout}\n${result.stderr}`;
    expect(console_).toMatch(/\d/);
    expect(result.stdout).toContain("Documentos: 7");
    expect(result.stdout).toContain("Recomendaciones: 8");
    for (const recommendation of dataset.recommendations) {
      expect(console_).not.toContain(recommendation.text);
      expect(console_).not.toContain(recommendation.text.slice(0, 25));
    }
  });
});

describe("bin/evaluate.js", () => {
  it("imprime la cobertura global y por cliente, sin textos", () => {
    const datasetFile = join(outputDirectory, "evaluate.json");
    run(EXTRACT_BIN, ["--input", SAMPLE_DIR, "--output", datasetFile]);
    const result = run(EVALUATE_BIN, ["--dataset", datasetFile, "--reference", REFERENCE_FILE]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Cobertura global: 83% (5 de 6)");
    expect(result.stdout).toContain("CLI-A: 75% (3 de 4), faltantes: 1");
    expect(result.stdout).toContain("CLI-B: 100% (2 de 2), faltantes: 0");
    expect(result.stdout).not.toContain("certificado");
  });

  it("termina con código 2 si falta un archivo o la referencia no es válida", () => {
    const badReference = join(outputDirectory, "bad-reference.json");
    writeFileSync(badReference, JSON.stringify([{ clientCode: "CLI-A" }]));
    expect(run(EVALUATE_BIN, ["--dataset", join(outputDirectory, "no.json"), "--reference", REFERENCE_FILE]).status).toBe(2);
    expect(run(EVALUATE_BIN, ["--dataset", join(outputDirectory, "evaluate.json"), "--reference", badReference]).status).toBe(2);
  });
});
