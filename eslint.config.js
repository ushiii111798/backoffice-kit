const { FlatCompat } = require('@eslint/eslintrc')
const js = require('@eslint/js')
const prettierPlugin = require('eslint-plugin-prettier')
const prettierConfig = require('eslint-config-prettier')

const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
})

module.exports = [
  // Ignore patterns
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'dist/**',
      'build/**',
      'coverage/**',
      '.turbo/**',
      'public/**',
      '*.config.js',
      '*.config.mjs',
      '*.config.ts',
      'scripts/**/*.js',
      '.prettierrc.js',
      'postcss.config.js',
      'tailwind.config.js',
      'next.config.js',
      'eslint.config.js',
      'prisma/**',
      'next-env.d.ts',
      'global.d.ts',
    ],
  },
  // Extend Next.js core-web-vitals and TypeScript configurations
  ...compat.config({
    extends: ['next', 'next/core-web-vitals', 'next/typescript', 'plugin:@next/next/recommended'],
    rules: {
      // TypeScript rules
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/triple-slash-reference': 'off',

      // React rules
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',

      // React Hooks rules
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',

      // Next.js rules (all enabled by default in core-web-vitals)

      // General JavaScript rules
      'no-undef': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-case-declarations': 'off',
      'no-useless-catch': 'off',
    },
  }),
  // Prettier configuration
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      ...prettierConfig.rules,
      'prettier/prettier': 'error',
    },
  },
  // Additional configuration for specific file types
  {
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
    rules: {
      '@typescript-eslint/no-var-requires': 'off',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]
