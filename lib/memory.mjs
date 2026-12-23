import { constants } from "node:fs";
import { access, readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";

export const PROJECT_PRIVATE_ROOT = ".operator";
export const PROJECT_SHARED_ROOT = ".operator-shared";

const success = (value) => ({ ok: true, value });
const failure = (error) => ({ ok: false, error });

function hasCode(error, code) {
  return error instanceof Error && "code" in error && error.code === code;
}

async function readOptionalContent(path) {
  try {
    return success(await readFile(path, "utf8"));
  } catch (cause) {
    return hasCode(cause, "ENOENT") ? success(null) : failure({ path, cause });
  }
}

async function readContent(path) {
  try {
    return success(await readFile(path, "utf8"));
  } catch (cause) {
    return failure({ path, cause });
  }
}

async function readDirectory(path) {
  try {
    return success(await readdir(path, { withFileTypes: true }));
  } catch (cause) {
    return failure({ path, cause });
  }
}

const FRONTMATTER_PATTERN = /^---[\t ]*\r?\n([\s\S]*?)\r?\n---[\t ]*(?:\r?\n|$)/;

function parseScalar(raw) {
  const text = raw.trim();
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
  if (text.startsWith("'") && text.endsWith("'") && text.length >= 2) {
    return text.slice(1, -1).replaceAll("''", "'");
  }
  if (text === "" || text.startsWith("#")) return null;
  return text;
}

export function parseIndexFrontmatter(content) {
  const source = FRONTMATTER_PATTERN.exec(content)?.[1];
  if (source === undefined) return failure({ kind: "missing", message: "Frontmatter is missing" });

  const values = {};
  for (const rawLine of source.split(/\r?\n/)) {
    if (rawLine.trim() === "" || /^\s*#/.test(rawLine)) continue;
    if (/^\s/.test(rawLine)) {
      return failure({ kind: "invalid", message: "Frontmatter must use single-line scalar fields" });
    }
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(rawLine);
    if (match === null) {
      return failure({ kind: "invalid", message: "Frontmatter must be a YAML mapping" });
    }
    if (Object.hasOwn(values, match[1])) {
      return failure({ kind: "invalid", message: `Duplicate key ${match[1]}` });
    }
    const value = parseScalar(match[2]);
    if (value === null && !/^\s*["']/.test(match[2])) {
      return failure({ kind: "invalid", message: `Field ${match[1]} must be a string` });
    }
    values[match[1]] = value;
  }

  const description = values.description;
  const readIf = values.read_if;
  if (typeof description !== "string" || typeof readIf !== "string") {
    return failure({
      kind: "invalid",
      message: "Frontmatter requires string description and read_if fields",
    });
  }
  if (description.trim() === "" || readIf.trim() === "") {
    return failure({
      kind: "invalid",
      message: "Frontmatter requires non-empty description and read_if fields",
    });
  }
  return success({ description, readIf });
}

async function listMarkdownFiles(root, directory) {
  const entries = await readDirectory(directory);
  if (!entries.ok) {
    return directory === root && hasCode(entries.error.cause, "ENOENT") ? success([]) : entries;
  }
  const paths = [];
  for (const entry of entries.value) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await listMarkdownFiles(root, path);
      if (!nested.ok) return nested;
      paths.push(...nested.value);
    } else if (entry.isFile() && extname(entry.name) === ".md") {
      paths.push(path);
    }
  }
  return success(paths);
}

async function readIndexes(root) {
  const paths = await listMarkdownFiles(root, root);
  if (!paths.ok) return paths;
  paths.value.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  const indexes = [];
  for (const path of paths.value) {
    const content = await readContent(path);
    if (!content.ok) return content;
    indexes.push({
      path: relative(root, path).split(sep).join("/"),
      content: content.value,
      frontmatter: parseIndexFrontmatter(content.value),
    });
  }
  return success(indexes);
}

export async function loadProjectPartition(root) {
  const directory = await readDirectory(root);
  if (!directory.ok) {
    return hasCode(directory.error.cause, "ENOENT")
      ? success({ exists: false, operatorInstructions: null, catalog: null, indexes: [] })
      : directory;
  }
  const operatorInstructions = await readOptionalContent(join(root, "operator.md"));
  if (!operatorInstructions.ok) return operatorInstructions;
  const catalog = await readOptionalContent(join(root, "catalog.md"));
  if (!catalog.ok) return catalog;
  const indexes = await readIndexes(join(root, "index"));
  if (!indexes.ok) return indexes;
  return success({
    exists: true,
    operatorInstructions: operatorInstructions.value,
    catalog: catalog.value,
    indexes: indexes.value,
  });
}

export async function loadUserPartition(root) {
  const operatorInstructions = await readOptionalContent(join(root, "operator.md"));
  if (!operatorInstructions.ok) return operatorInstructions;
  const catalog = await readOptionalContent(join(root, "catalog.md"));
  if (!catalog.ok) return catalog;
  if (operatorInstructions.value !== null || catalog.value !== null) {
    return success({
      exists: true,
      operatorInstructions: operatorInstructions.value,
      catalog: catalog.value,
    });
  }
  const directory = await readDirectory(root);
  if (!directory.ok) {
    return hasCode(directory.error.cause, "ENOENT")
      ? success({ exists: false, operatorInstructions: null, catalog: null })
      : directory;
  }
  return success({ exists: true, operatorInstructions: null, catalog: null });
}

export const defaultSettings = { preamble: { beta: false } };

async function loadSettings(homeDirectory) {
  const path = join(homeDirectory, ".operator", "settings.json");
  const content = await readOptionalContent(path);
  if (!content.ok || content.value === null) {
    return { settings: defaultSettings, unparseableSettingsPath: null };
  }
  let raw;
  try {
    raw = JSON.parse(content.value);
  } catch {
    return { settings: defaultSettings, unparseableSettingsPath: path };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { settings: defaultSettings, unparseableSettingsPath: null };
  }
  const beta = raw?.preamble?.beta;
  return {
    settings: { preamble: { beta: typeof beta === "boolean" ? beta : false } },
    unparseableSettingsPath: null,
  };
}

export async function loadMemorySnapshot(projectDirectory, homeDirectory) {
  const sharedRoot = resolve(projectDirectory, PROJECT_SHARED_ROOT);
  const userRoot = resolve(homeDirectory, ".operator", "user");
  const privateRoot = resolve(projectDirectory, PROJECT_PRIVATE_ROOT);

  const [settings, shared, user, privatePartition] = await Promise.all([
    loadSettings(homeDirectory),
    loadProjectPartition(sharedRoot),
    loadUserPartition(userRoot),
    loadProjectPartition(privateRoot),
  ]);

  return { shared, user, private: privatePartition, ...settings };
}
