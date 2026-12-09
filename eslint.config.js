import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'

// 모노레포 경계 규칙: packages/* 는 apps/* (호스트·앱 코드)를 import할 수 없다.
// 상대경로(../../apps/..)와 워크스페이스 패키지명 모두 차단한다.
export default defineConfig([
  globalIgnores(['**/dist', '**/node_modules', 'apps', 'server']),
  {
    files: ['packages/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/apps/**', '**/apps', 'dl-ops', 'dl-ops/**', 'playground', 'playground/**'],
              message: 'packages는 apps(호스트/앱 코드)를 import할 수 없습니다.',
            },
            {
              group: ['**/server/**', '**/server'],
              message: 'packages와 server/는 서로 import할 수 없습니다. 계약은 REST 명세뿐입니다.',
            },
          ],
        },
      ],
    },
  },
])
