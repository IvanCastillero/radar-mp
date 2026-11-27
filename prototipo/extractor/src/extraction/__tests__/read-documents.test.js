import { afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { InputError, MAX_FILE_BYTES, readDocuments } from "../read-documents.js";

const SAMPLE_DIR = fileURLToPath(new URL("../../../test-fixtures/sample", import.meta.url));
const temporaryDirectories = [];

function createInputDirectory(clientsContent) {
  const directory = mkdtempSync(join(tmpdir(), "radar-mp-read-"));
  temporaryDirectories.push(directory);
  if (clientsContent !== undefined) writeFileSync(join(directory, "clients.json"), clientsContent);
  return directory;
}

afterEach(() => {
  while (temporaryDirectories.length > 0) rmSync(temporaryDirectories.pop(), { recursive: true, force: true });
});

describe("readDocuments", () => {
  it("lee los clientes y los documentos de la muestra, e ignora archivos sin prefijo válido", () => {
    const { clients, documents } = readDocuments(SAMPLE_DIR);
    expect(clients.map((client) => client.code)).toEqual(["CLI-A", "CLI-B"]);
    expect(documents).toHaveLength(7);
    expect(documents.some((document) => document.reference === "notas")).toBe(false);
  });

  // TC-F1-02
  it("toma la fecha de la línea Fecha: y deja null si no existe", () => {
    const { documents } = readDocuments(SAMPLE_DIR);
    const withDate = documents.find((document) => document.reference === "MP-A-2026-09");
    const withoutDate = documents.find((document) => document.reference === "IN-000530");
    expect(withDate.date).toBe("2026-09-15");
    expect(withoutDate.date).toBeNull();
  });

  // TC-F1-08
  it("marca como unreadable un archivo vacío y conserva los demás", () => {
    const { documents } = readDocuments(SAMPLE_DIR);
    const empty = documents.find((document) => document.reference === "SR-000901");
    expect(empty).toMatchObject({ status: "unreadable", text: "" });
    expect(documents.filter((document) => document.status !== "unreadable")).toHaveLength(6);
  });

  it("marca como unreadable un archivo con UTF-8 no válido", () => {
    const directory = createInputDirectory(JSON.stringify([{ code: "CLI-X", name: "Cliente X", segment: "Value" }]));
    mkdirSync(join(directory, "CLI-X"));
    writeFileSync(join(directory, "CLI-X", "IN_IN-1.txt"), Buffer.from([0xff, 0xfe, 0x41, 0xc3, 0x28]));
    const { documents } = readDocuments(directory);
    expect(documents[0]).toMatchObject({ status: "unreadable", text: "" });
  });

  it("lanza InputError si la carpeta no existe", () => {
    expect(() => readDocuments(join(tmpdir(), "radar-mp-no-existe-xyz"))).toThrow(InputError);
  });

  it("lanza InputError si falta clients.json", () => {
    expect(() => readDocuments(createInputDirectory())).toThrow(InputError);
  });

  it.each([
    ["JSON roto", "{no es json"],
    ["no es una lista", "{}"],
    ["lista vacía", "[]"],
    ["falta el nombre", JSON.stringify([{ code: "CLI-A", segment: "Value" }])],
    ["código con ruta", JSON.stringify([{ code: "../fuera", name: "X", segment: "Value" }])],
    ["código repetido", JSON.stringify([{ code: "A", name: "X", segment: "V" }, { code: "A", name: "Y", segment: "V" }])],
  ])("lanza InputError si clients.json no es válido (%s)", (_caso, content) => {
    expect(() => readDocuments(createInputDirectory(content))).toThrow(InputError);
  });
});

// Correcciones de la auditoría de cierre (H-05 y H-09).
describe("readDocuments: endurecimiento de la entrada", () => {
  const clientsJson = (name) => JSON.stringify([{ code: "CLI-A", name, segment: " Value " }]);

  it("guarda el nombre y el segmento del cliente sin espacios ni tabuladores a los lados", () => {
    const directory = createInputDirectory(clientsJson("\tCliente Alfa "));
    const { clients } = readDocuments(directory);
    expect(clients[0].name).toBe("Cliente Alfa");
    expect(clients[0].segment).toBe("Value");
  });

  it("no sigue una carpeta de cliente que es un enlace simbólico", () => {
    const directory = createInputDirectory(clientsJson("Cliente Alfa"));
    const outside = mkdtempSync(join(tmpdir(), "radar-mp-outside-"));
    temporaryDirectories.push(outside);
    writeFileSync(join(outside, "MP_MP-X-2026-01.txt"), "Recomendaciones:\n- Revisar el respaldo.\n");
    symlinkSync(outside, join(directory, "CLI-A"));

    const { documents } = readDocuments(directory);
    expect(documents).toHaveLength(0);
  });

  it("marca como unreadable un archivo de más de 5 MB sin leer su contenido", () => {
    const directory = createInputDirectory(clientsJson("Cliente Alfa"));
    mkdirSync(join(directory, "CLI-A"));
    writeFileSync(join(directory, "CLI-A", "MP_MP-A-2026-01.txt"), Buffer.alloc(MAX_FILE_BYTES + 1, 97));

    const { documents } = readDocuments(directory);
    expect(documents).toHaveLength(1);
    expect(documents[0].status).toBe("unreadable");
    expect(documents[0].text).toBe("");
  });
});
