export function tiktokUrl(q: string): string {
  return `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`
}

export function youtubeUrl(q: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
}

export function videoSource(url: string): 'tiktok' | 'youtube' | 'otro' {
  if (/tiktok\.com/i.test(url)) return 'tiktok'
  if (/youtu\.?be/i.test(url)) return 'youtube'
  return 'otro'
}

export function isUrl(s: string): boolean {
  return /^https?:\/\/\S+$/i.test(s.trim())
}
