export function googleAuthErrorMessage(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : ''
  const normalized = `${code} ${message}`.toLowerCase()

  if (normalized.includes('unsupported provider') || normalized.includes('provider is not enabled') || normalized.includes('provider not enabled')) {
    return 'Google sign-in is not enabled for YOFLIX yet. The site owner must configure Google under Supabase Authentication → Sign In / Providers, then try again.'
  }

  return message || 'Google sign-in could not be started.'
}
