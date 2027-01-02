---
'specemit': minor
---

`specemit init` can set up the SDK as a package of your monorepo.

- **Setup.** Run `init` in a terminal at the root of a pnpm, npm, Yarn or Bun workspace with at least one package, and it offers to generate the SDK as a package your apps import by name, with the MCP server beside it if you select `mcp`. It suggests folders and names, adds the packages to the workspace and to the apps you pick, saves `specemit.config.ts` and runs the install if you agree. Nothing is written before the last answer. If you decline, outside a monorepo, without a terminal, and with `--yes` or `--json`, `init` works as before.
- **Layout.** The new configuration value `layout: 'monorepo'`, with `mcp.out` and `mcp.packageName`, makes every command write ordinary workspace packages. The MCP server depends on the SDK package instead of holding a copy of it. Your own files in a package are left alone, and a generated `package.json`, once written, only gets entries that are missing. `preview` shows both packages.
- **Limits.** The packages are private TypeScript source without a build, so an app needs a bundler, or a runtime that loads TypeScript such as Bun or `jiti`, and `"moduleResolution": "bundler"`. Nx tsconfig paths, Rush and Deno workspaces are not supported.

Without `layout`, generated output, the manifest and `--json` do not change.
