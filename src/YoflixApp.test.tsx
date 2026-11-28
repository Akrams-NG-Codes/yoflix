import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import YoflixApp from './YoflixApp'

vi.mock('./lib/supabase', () => ({ supabase: null, isSupabaseConfigured: () => false }))

test('renders an empty catalogue instead of placeholder titles', () => {
  window.history.pushState({}, '', '/')
  render(<YoflixApp />)
  expect(screen.getByText('Your catalogue starts here')).toBeInTheDocument()
  expect(screen.queryByRole('article')).not.toBeInTheDocument()
  expect(screen.getAllByText('YOFLIX').length).toBeGreaterThan(0)
})

test('renders the genres page', () => {
  window.history.pushState({}, '', '/genres')
  render(<YoflixApp />)
  expect(screen.getByRole('heading', { name: 'Genres & Categories' })).toBeInTheDocument()
})

test('renders account screen', () => {
  window.history.pushState({}, '', '/account')
  render(<YoflixApp />)
  expect(screen.getByText('CUSTOMER ACCOUNT')).toBeInTheDocument()
})

test('navigation and search controls respond to clicks', () => {
  window.history.pushState({}, '', '/')
  render(<YoflixApp />)
  fireEvent.click(screen.getByRole('link', { name: 'Series' }))
  expect(screen.getByRole('heading', { name: 'Series' })).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Search' })[0])
  expect(screen.getByPlaceholderText('Titles, people, genres')).toBeInTheDocument()
})

test('admin dashboard is protected from unauthenticated visitors', async () => {
  window.history.pushState({}, '', '/admin')
  render(<YoflixApp />)
  expect(await screen.findByText('Supabase is not configured.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth')
})
