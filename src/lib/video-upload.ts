export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024

export function videoUploadError(file: Pick<File, 'size' | 'type'>): string | null {
  if (file.size === 0) return 'Select a video file to upload.'
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) return 'Video file must be 50 MB or smaller on the current storage plan.'
  if (!['video/mp4', 'video/webm'].includes(file.type)) return 'Video must be an MP4 or WebM file.'
  return null
}

export function videoFileExtension(type: string): 'mp4' | 'webm' {
  return type === 'video/webm' ? 'webm' : 'mp4'
}
