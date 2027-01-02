# Spec Delta

## MODIFIED Requirements

### Requirement: Configuration file

The CLI SHALL read `specemit.config.ts`, `.js` or `.json` from the working directory or the path given with `--config`, validated through an exported `defineConfig` helper. Flags SHALL override the configuration file, and the configuration file SHALL override defaults. `specemit init` SHALL write a configuration file from the interactive answers without generating, except that it SHALL also generate the selected targets when the user accepts the monorepo setup and selects `sdk` or `mcp`.

#### Scenario: Config drives generate

- **WHEN** a configuration file names an input, an output folder and three targets and `specemit generate` is run with no arguments
- **THEN** those three targets are generated into that folder with no prompts

#### Scenario: Flag overrides config

- **WHEN** the configuration file sets the SDK client to `fetch` and `specemit sdk --client axios` is run
- **THEN** the generated SDK uses the axios client

#### Scenario: Invalid config

- **WHEN** the configuration file contains an unknown target or an invalid option value
- **THEN** the CLI names the offending key and exits with code 2

#### Scenario: Init outside a monorepo

- **WHEN** `specemit init` is run in a folder that is not a monorepo root
- **THEN** it writes the configuration file and generates nothing

#### Scenario: Init with the monorepo setup

- **WHEN** the user accepts the monorepo setup and selects `sdk` and `docs`
- **THEN** `init` saves both targets and the monorepo layout in the configuration file and generates both targets
