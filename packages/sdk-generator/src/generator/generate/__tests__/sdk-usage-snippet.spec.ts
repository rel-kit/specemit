import { describe, expect, it } from 'bun:test'

import { renderSdkUsageCall, toTypeScriptLiteral } from '../sdkUsageSnippet'

describe('SDK usage snippet literal rendering', () => {
  it('escapes multiline strings and control characters in nested literals', () => {
    expect(
      toTypeScriptLiteral({
        'field\nname': "Line 1\r\nLine 2\tTabbed\\Path's ${value} `tick`",
        nested: [
          'first\nsecond',
          {
            control: 'start\u0001end\u2028next\u2029paragraph',
            missing: undefined,
          },
        ],
      }),
    ).toBe(
      [
        '{',
        "  'field\\nname': 'Line 1\\r\\nLine 2\\tTabbed\\\\Path\\'s ${value} `tick`',",
        '  nested: [',
        "    'first\\nsecond',",
        '    {',
        "      control: 'start\\x01end\\u2028next\\u2029paragraph',",
        '      missing: undefined,',
        '    },',
        '  ],',
        '}',
      ].join('\n'),
    )
  })

  it('renders SDK calls without raw newline characters inside string literals', () => {
    expect(
      renderSdkUsageCall('sdk.articles.createArticle', [
        {
          category: 'sports',
          text: '# Title\n\n## Head Line\n\nBody',
        },
      ]),
    ).toEqual([
      'const result = await sdk.articles.createArticle({',
      "  category: 'sports',",
      "  text: '# Title\\n\\n## Head Line\\n\\nBody',",
      '});',
    ])
  })
})
