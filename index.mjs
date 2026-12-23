import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { loadMemorySnapshot } from "./lib/memory.mjs";
import { renderPreamble } from "./lib/preamble.mjs";

const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url));

/** Operator Memory guidance, injected as one stable prompt section per session. */
export const operatorMemory = {
  inject: ["hooks", "skills"],
  apply(ctx) {
    const renders = new Map();

    ctx.hooks.register("context", async (payload, context) => {
      const projectDirectory = resolveProjectDirectory(context);
      const key = `${context?.session?.key ?? "session"}\u0000${projectDirectory}`;
      let pending = renders.get(key);
      if (pending === undefined) {
        pending = renderAgentPreamble(projectDirectory);
        renders.set(key, pending);
      }
      const text = await pending;
      const section = { id: "operator-memory", order: 0, text };
      const existing = Array.isArray(payload?.sections) ? payload.sections : [];
      const withoutOurs = existing.filter((item) => item?.id !== section.id);
      return { sections: [...withoutOurs, section], refreshOnRequest: true };
    });

    ctx.hooks.register("shutdown", async () => {
      renders.clear();
    });

    for (const skill of INIT_SKILLS) {
      ctx.skills.register({
        name: skill.name,
        description: skill.description,
        body: readFileSync(join(PACKAGE_ROOT, "skills", `${skill.name}.md`), "utf8"),
      });
    }
  },
};

const INIT_SKILLS = [
  {
    name: "operator-user-init",
    description:
      "Initialize the Operator Memory User Partition (~/.operator/user) through the Operator Helper CLI, then follow its User Setup guide.",
  },
  {
    name: "operator-project-init",
    description:
      "Initialize the Operator Memory Project Brain (.operator and .operator-shared) through the Operator Helper CLI, then follow its Project Setup guide.",
  },
];

function resolveProjectDirectory(context) {
  const candidates = [
    context?.session?.cwd,
    context?.session?.workspace,
    context?.cwd,
    context?.workspace,
    process.cwd(),
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0) return candidate;
  }
  return process.cwd();
}

async function renderAgentPreamble(projectDirectory) {
  const memory = await loadMemorySnapshot(projectDirectory, homedir());
  return renderPreamble(memory).content;
}
