/** The MCP tool explorer: every tool of the server, and the selected one in detail. */
import { Button } from '@specemit/ui/components/button'
import { useState } from 'react'
import type { McpData } from '../preview-data.types'
import { ToolDetails } from './tool-details'

/** The tool list beside the selected tool. */
export const ToolExplorer = ({
  components,
  tools,
}: {
  readonly components: McpData['components']
  readonly tools: NonNullable<McpData['tools']>
}) => {
  const [name, setName] = useState(tools[0]?.name)
  const selected = tools.find((tool) => tool.name === name) ?? tools[0]
  if (!selected) return <p>This server has no tools.</p>
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="mb-2 px-2 text-xs font-semibold uppercase text-slate-500">
          {tools.length} available tools
        </p>
        <nav
          aria-label="MCP tools"
          className="max-h-72 space-y-1 overflow-auto p-0.5 lg:max-h-[34rem]"
        >
          {tools.map((tool) => (
            <Button
              aria-current={tool === selected ? 'true' : undefined}
              className="h-auto w-full justify-start whitespace-normal px-2 py-2 text-left"
              key={tool.name}
              onClick={() => setName(tool.name)}
              type="button"
              variant={tool === selected ? 'secondary' : 'ghost'}
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-5">
                  {tool.description}
                </span>
                <span className="mt-1 block font-mono text-xs font-normal text-slate-500 [overflow-wrap:anywhere]">
                  {tool.method} {tool.path}
                </span>
              </span>
            </Button>
          ))}
        </nav>
      </div>
      <ToolDetails
        components={components}
        key={selected.name}
        tool={selected}
      />
    </div>
  )
}
