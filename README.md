# Operator Memory

Operator Memory gives Agnes Harness durable project and user context maintained by agents as readable Markdown.

The plugin loads the Operator Memory partitions for the active session working directory and contributes the memory preamble to every request:

- User Partition — `~/.operator/user/` — private, global, applies to all projects.
- Project Private — `.operator/` — private, local, the default home for new project work.
- Project Shared — `.operator-shared/` — optional, published with the repository, team-wide knowledge.

Each partition may contain `operator.md` (instructions), `catalog.md` (a map of the partition), and freeform Markdown. Project partitions may also contain `index/` documents with `description` and `read_if` frontmatter.

## Install

Requires Node.js 22.19 or newer and Agnes Harness 0.1.x. The [Operator Helper](https://github.com/aerovato/operator-memory#install-operator) CLI performs initialization and repair.

```sh
agh plugins add ./aerovato-operator-deepseek-0.5.1.tgz --yes
```

The plugin is enabled for the current profile and injects its preamble into new sessions. Runner profiles that cannot reach a model with a system prompt still load the package without error.

## Verify

Web and Desktop display `Operator Ready (vX.Y.Z)` beside the active conversation's composer dock when the plugin is available. In a new conversation, ask the agent whether Operator Memory guidance is available; it should outline the Brain, partitions, and memory-aware workflow.

The badge is contributed through the package's `client/agnes.client.json` descriptor and registered by `client/index.js` on the `conversation.composer.dock` slot, with `client/operator-memory.css` supplying its styles.

## Skills

The plugin registers two skills that wrap the Helper operations:

- `operator-user-init` — initialize the User Partition (`operator-helper user init`).
- `operator-project-init` — initialize the Project Brain (`operator-helper project init`).

Agents should run these skills when the preamble asks for initialization, and otherwise follow the preamble's guidance.

## Runtime behavior

- Memory is read from the workspace of the running session, falling back to the process working directory.
- A failed load never proposes writes; the preamble contains an `<operator-diagnostic>` with the failing path instead.
- `~/.operator/settings.json` may set `{"preamble":{"beta":true}}` to opt into the v2.1 guidance. Without it, guidance version follows a stable machine-hash split.
- Rendered guidance is cached per session and cleared on shutdown.

## License

BSD-3-Clause. See [LICENSE](LICENSE).
