import { createElement } from "react";

/** Composer-dock indicator proving the Operator Memory plugin loaded. */
export const inject = ["slots"];

function operatorVersion(config) {
  const version = config?.publicConfig?.version;
  return typeof version === "string" && version.length > 0 ? version : "0.5.1";
}

export function OperatorIndicator({ config } = {}) {
  return createElement(
    "span",
    { className: "operator-memory-indicator" },
    createElement(
      "span",
      { className: "operator-memory-indicator__label" },
      `Operator Ready (v${operatorVersion(config)})`,
    ),
  );
}

/** Mount the static badge beside the composer readings. */
export function apply(ctx, config) {
  const release = ctx.slots.inject("conversation.composer.dock", () =>
    ctx.slots.register(
      { name: "conversation.composer.dock", id: "operator-memory", priority: 0 },
      () => OperatorIndicator({ config }),
    ),
  );
  if (typeof ctx.effect === "function") return ctx.effect(() => release);
  return release;
}
