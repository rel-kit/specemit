import { generateParityManifest } from './parityRunner'

/**
 * Output path used by regression verification.
 */
const outputPath = process.argv[2]

if (!outputPath) {
  throw new Error('Missing parity manifest output path.')
}

await Bun.write(
  outputPath,
  `${JSON.stringify(await generateParityManifest())}\n`,
)
