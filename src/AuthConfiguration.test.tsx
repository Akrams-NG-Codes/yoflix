import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({
  supabase: null,
  isSupabaseConfigured: () => false,
}))

import YoflixApp from './YoflixApp'

test('explains when Supabase auth is not configured', () => {
  window.history.pushState({}, '', '/auth')
  render(<YoflixApp />)
  expect(screen.getByRole('alert')).toHaveTextContent('Authentication is not connected yet.')
  expect(screen.getByRole('alert')).toHaveTextContent('then redeploy')
})
