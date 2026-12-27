/**
 * The preview's own Scalar viewer files. They load the generated bundle
 * (copied unchanged into `public/assets/scalar/`) with the controls a
 * view-only preview must not show turned off. Pure: returns file contents.
 */

/**
 * The preview's own Scalar viewer, loaded beside the copied bundle. The
 * generated `index.html` keeps Scalar's defaults, which on localhost add the
 * developer toolbar (Configure, Share, Deploy), Ask AI and Generate MCP; the
 * preview is view-only, so its viewer turns those off and sends no telemetry.
 * The generated files are not changed.
 * @returns The HTML page and its viewer script, paths relative to the copied Scalar folder.
 */
export const scalarPreviewViewer = (): ReadonlyArray<{
  readonly path: string
  readonly content: string
}> => [
  {
    path: 'preview.html',
    content:
      '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width,initial-scale=1" />\n    <title>API Reference</title>\n  </head>\n  <body>\n    <div id="app"></div>\n    <script src="./scalar.js"></script>\n    <script src="./preview-viewer.js"></script>\n  </body>\n</html>\n',
  },
  {
    path: 'preview-viewer.js',
    content: `Scalar.createApiReference('#app', ${JSON.stringify(
      {
        url: './openapi.json',
        hideTestRequestButton: false,
        hideClientButton: false,
        persistAuth: false,
        telemetry: false,
        withDefaultFonts: false,
        showDeveloperTools: 'never',
        agent: { disabled: true },
        mcp: { disabled: true },
      },
      null,
      2,
    )})\n`,
  },
]
