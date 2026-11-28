import { expect, test } from 'vitest'
import { googleAuthErrorMessage } from './google-auth-error'

test('explains how to fix a disabled Google auth provider', () => {
  expect(googleAuthErrorMessage({
    code: 'validation_failed',
    message: 'Unsupported provider: provider is not enabled',
  })).toContain('configure Google under Supabase Authentication')
})

test('preserves useful Google auth errors', () => {
  expect(googleAuthErrorMessage(new Error('OAuth request failed'))).toBe('OAuth request failed')
})
