import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DOCUMENT_TYPES } from "./extraction-rules.js";

/** Tamaño máximo por documento: 5 MB. Un informe de unas 21 páginas en texto queda muy por debajo. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

const FILE_NAME_PATTERN = new RegExp(`^(${DOCUMENT_TYPES.join("|")})_(.+)\\.txt$`);
const DATE_LINE_PATTERN = /^Fecha:\s*(\d{4}-\d{2}-\d{2})\s*$/m;
// El código de cliente forma parte de una ruta: se limita para evitar salir de la carpeta de entrada.
const CLIENT_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Error de entrada inválida (carpeta, clients.json o argumentos). */
export class InputError extends Error {
  /**
   * @param {string} message Descripción en español, sin contenido de documentos.
   */
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

function readClients(inputDirectory) {
  const clientsFile = join(inputDirectory, "clients.json");
  if (!existsSync(clientsFile)) throw new InputError("No se encontró clients.json en la carpeta de entrada.");

  let clients;
  try {
    clients = JSON.parse(readFileSync(clientsFile, "utf8"));
  } catch {
    throw new InputError("clients.json no es un JSON válido.");
  }

  const isValidClient = (client) =>
    client !== null &&
    typeof client === "object" &&
    typeof client.code === "string" &&
    CLIENT_CODE_PATTERN.test(client.code) &&
    typeof client.name === "string" &&
    client.name.trim() !== "" &&
    typeof client.segment === "string";
  const codes = Array.isArray(clients) ? clients.map((client) => client?.code) : [];
  if (!Array.isArray(clients) || clients.length === 0 || !clients.every(isValidClient) || new Set(codes).size !== codes.length) {
    throw new InputError("clients.json debe ser una lista no vacía de clientes con code, name y segment, sin códigos repetidos.");
  }
  // Se guardan recortados: un espacio o tabulador inicial no debe llegar al CSV del sitio.
  return clients.map((client) => ({ ...client, name: client.name.trim(), segment: client.segment.trim() }));
}

// Devuelve null si el texto no es UTF-8 válido o está vacío.
function decodeText(buffer) {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return text.trim() === "" ? null : text;
  } catch {
    return null;
  }
}

function extractDate(text) {
  const match = DATE_LINE_PATTERN.exec(text);
  if (!match) return null;
  const date = new Date(`${match[1]}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== match[1] ? null : match[1];
}

/**
 * Lee la muestra anonimizada: `clients.json` y un archivo `.txt` por documento
 * con prefijo MP_, IN_ o SR_. Los archivos vacíos o con UTF-8 no válido quedan
 * `unreadable`; los demás quedan `readable` (el estado final lo asigna
 * `buildDataset`). Los archivos sin prefijo válido se ignoran. Una carpeta de
 * cliente ausente se trata como un cliente sin documentos.
 * @param {string} inputDirectory Carpeta de la muestra.
 * @returns {{ clients: Array<{code: string, name: string, segment: string}>,
 *   documents: Array<{clientCode: string, type: string, reference: string, date: (string|null), text: string, status: string}> }}
 * @throws {InputError} Si la carpeta o clients.json no existen o no son válidos.
 */
export function readDocuments(inputDirectory) {
  if (typeof inputDirectory !== "string" || !existsSync(inputDirectory) || !statSync(inputDirectory).isDirectory()) {
    throw new InputError("La carpeta de entrada no existe.");
  }
  const clients = readClients(inputDirectory);
  const documents = [];

  for (const client of clients) {
    const clientDirectory = join(inputDirectory, client.code);
    // lstat no sigue enlaces simbólicos: una carpeta enlazada podría apuntar a datos sin anonimizar.
    if (!existsSync(clientDirectory) || !lstatSync(clientDirectory).isDirectory()) continue;

    const fileNames = readdirSync(clientDirectory, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();
    for (const fileName of fileNames) {
      const match = FILE_NAME_PATTERN.exec(fileName);
      if (!match) continue;

      const filePath = join(clientDirectory, fileName);
      // Un archivo de más de MAX_FILE_BYTES se marca como ilegible sin leerlo (sección 9.13).
      const text = statSync(filePath).size > MAX_FILE_BYTES ? null : decodeText(readFileSync(filePath));
      documents.push({
        clientCode: client.code,
        type: match[1],
        reference: match[2],
        date: text === null ? null : extractDate(text),
        text: text ?? "",
        status: text === null ? "unreadable" : "readable",
      });
    }
  }
  return { clients, documents };
}
