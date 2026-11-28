import { expect, test } from 'vitest'
import { MAX_VIDEO_UPLOAD_BYTES, videoFileExtension, videoUploadError } from './video-upload'

test('accepts supported video files up to the configured storage limit', () => {
  expect(videoUploadError({ size: MAX_VIDEO_UPLOAD_BYTES, type: 'video/mp4' })).toBeNull()
  expect(videoUploadError({ size: 1024, type: 'video/webm' })).toBeNull()
})

test('rejects empty, oversized, and unsupported video files', () => {
  expect(videoUploadError({ size: 0, type: 'video/mp4' })).toMatch(/Select a video/)
  expect(videoUploadError({ size: MAX_VIDEO_UPLOAD_BYTES + 1, type: 'video/mp4' })).toMatch(/50 MB/)
  expect(videoUploadError({ size: 1024, type: 'video/quicktime' })).toMatch(/MP4 or WebM/)
})

test('maps supported MIME types to safe object extensions', () => {
  expect(videoFileExtension('video/webm')).toBe('webm')
  expect(videoFileExtension('video/mp4')).toBe('mp4')
})
