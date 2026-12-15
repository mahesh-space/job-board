// This single-process board has a tiny list. A synchronous update keeps two
// requests from reading the same old list and overwriting each other's edits.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

export function readSaved(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export function updateSaved(file, id, saving) {
  const ids = readSaved(file);
  if (ids.includes(id) === saving) return false;
  const next = saving ? [...ids, id] : ids.filter((item) => item !== id);
  writeFileSync(file + ".tmp", JSON.stringify(next) + "\n");
  renameSync(file + ".tmp", file);
  return true;
}
