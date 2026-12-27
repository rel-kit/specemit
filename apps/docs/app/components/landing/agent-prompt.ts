/**
 * The prompt a developer pastes into a coding agent. Its `specemit` commands
 * come from `cli-commands.ts`, so the command spec covers them.
 */
import { cliCommands, commandText } from './cli-commands'

/** Paste-ready instructions for a coding agent. */
export const agentPrompt = `Generate a TypeScript SDK and docs from this project's OpenAPI spec with the specemit CLI. It needs Node.js 22.19+ or Bun 1.3.10+.

1. Find the spec and use its path in place of ./openapi.yaml.
2. Check it: ${commandText(cliCommands.agentInspect)}
3. List the changes: ${commandText(cliCommands.agentDryRun)}
4. Write them: ${commandText(cliCommands.agentGenerate)}

Rules:
- Read stdout as one JSON document. Progress goes to stderr.
- Exit 0 is success. 1: generation failed. 2: wrong usage or config. 3: spec missing or invalid.
- Don't edit files in ./specemit. Change the spec and run step 4 again.
- Don't pass --force. If the CLI stops on files it did not create, ask me.`
