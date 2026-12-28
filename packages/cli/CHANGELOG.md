# specemit

## 0.2.0

### Minor Changes

- 3402a81: `specemit preview` no longer needs Blume. The preview site ships with the package, starts immediately, installs nothing and shows edits when you reload the page. `--install` is gone.

  The Docs view lists every resource with its operations and has search, diagrams and an "On this page" list; it also works on narrow screens. Scalar uses the full width, MCP starts with steps to build the server and connect a client, and Postman starts with the collection download. The SDK view is gone; SDK usage is on the SDK Overview and operation pages.

  `specemit docs` writes Markdown pages and `meta.json` navigation to `docs/reference/` instead of Blume pages. Operation pages moved to `docs/reference/(api)/<tag>/`; update links that point to them. Every page compiles as MDX, also when your specification holds text such as `{id}` or `<token>`. The `--base-path` and `--no-blume-config` options and the `docs.basePath` and `docs.blumeConfig` settings are removed: delete them from `specemit.config.ts`, which otherwise fails with exit code 2.

  `specemit init` no longer adds `.specemit/` to `.gitignore`; you can delete that folder.

  `specemit preview --build` never replaces a file, the project folder, the generated output or a folder that holds anything Specemit did not build, even with `--force`. `--force` only replaces the files of an earlier build, which it lists in `preview-files.json`; delete a site built by an older version yourself.

## 0.1.1

### Patch Changes

- 5029bbe: The npm package now links to its homepage, source repository and issue tracker.
