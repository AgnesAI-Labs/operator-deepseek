---
name: operator-project-init
description: Initialize the Operator Memory Project Brain through the Operator Helper CLI and follow its Project Setup guide.
---

# Initialize the Operator Project Brain

1. Run `operator-helper version`. If an update is available, run `operator-helper upgrade` before continuing.
2. Run `operator-helper project init`. Follow the Project Setup guide in its output, including when initialization reports failures.

Project init creates `.operator` (private, local) and optionally `.operator-shared` (published with the repository) with `index/`, `operator.md`, and `catalog.md`.

## Recovery

- If Helper cannot start, install or repair the npm package `@aerovato/operator-helper` globally and retry the failed command.
- If the version check or upgrade fails, diagnose the error and retry.
- If `operator-helper project init` reports a failure, use its output to resolve it and rerun it as needed.
- If you cannot resolve a problem, report the blocker.

Use Helper output as working context. Do not reproduce it wholesale or reimplement Helper logic.
