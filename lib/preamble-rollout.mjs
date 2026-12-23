import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { platform } from "node:os";

const V21_ROLLOUT_PERCENTAGE = 20;

export function selectPreambleVersion(betaPreamble) {
  if (betaPreamble) return "2.1";
  const identity = readMachineIdentity();
  return identity !== null && isRolloutAssigned(identity, V21_ROLLOUT_PERCENTAGE) ? "2.1" : "2.0";
}

export function isRolloutAssigned(identity, percentage) {
  return createHash("sha256").update(identity).digest().readUInt32BE(0) % 100 < percentage;
}

export function readMachineIdentity() {
  try {
    switch (platform()) {
      case "linux": {
        const value = readFileSync("/etc/machine-id", "utf8").trim().toLowerCase();
        return /^[a-f0-9]{32}$/.test(value) && !/^0+$/.test(value) ? value : null;
      }
      case "darwin": {
        const output = execFileSync("/usr/sbin/ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"], {
          encoding: "utf8",
          timeout: 2000,
          stdio: ["ignore", "pipe", "ignore"],
        });
        return normalizeUuid(output.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/)?.[1]);
      }
      case "win32": {
        const output = execFileSync(
          "reg.exe",
          ["query", "HKLM\\SOFTWARE\\Microsoft\\Cryptography", "/v", "MachineGuid", "/reg:64"],
          { encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"] },
        );
        return normalizeUuid(output.match(/MachineGuid\s+REG_SZ\s+(\S+)/i)?.[1]);
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

function normalizeUuid(value) {
  const normalized = value?.toLowerCase();
  return normalized !== undefined &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(normalized) &&
    normalized !== "00000000-0000-0000-0000-000000000000"
    ? normalized
    : null;
}
