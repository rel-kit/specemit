/** The selected MCP tool: what it calls, an input to validate, and its schema. */
import { Button } from '@specemit/ui/components/button'
import { Label } from '@specemit/ui/components/label'
import { Textarea } from '@specemit/ui/components/textarea'
import { useState } from 'react'
import { MethodBadge } from '../method-badge'
import type { McpData, McpTool } from '../preview-data.types'
import { validateToolInput } from './validate-input'

/** One tool's details. */
export const ToolDetails = ({
  components,
  tool,
}: {
  readonly components: McpData['components']
  readonly tool: McpTool
}) => {
  const [input, setInput] = useState('{}')
  const [result, setResult] = useState<string>()
  return (
    <div className="min-w-0 space-y-4 rounded-md border border-slate-200 p-4">
      <div>
        <MethodBadge method={tool.method} />
        <h3 className="!mt-2">{tool.description}</h3>
        <code className="mt-2 inline-block text-xs">{tool.name}</code>
        <p className="mt-1 font-mono text-xs text-slate-600 [overflow-wrap:anywhere]">
          {tool.path}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="mcp-tool-input">Tool input</Label>
        <Textarea
          className="min-h-44 font-mono text-xs"
          id="mcp-tool-input"
          onChange={(event) => setInput(event.target.value)}
          spellCheck={false}
          value={input}
        />
        <Button
          onClick={() =>
            void validateToolInput(tool, components, input).then(setResult)
          }
          type="button"
        >
          Validate input
        </Button>
        <p className="whitespace-pre-wrap text-sm" role="status">
          {result}
        </p>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Input schema
        </summary>
        <pre className="mt-2 max-h-80 overflow-auto rounded-md bg-slate-100 p-3 text-xs leading-5">
          {JSON.stringify(tool.inputSchema, null, 2)}
        </pre>
      </details>
    </div>
  )
}
