/**
 * Reads an image file and returns a JPEG data URI no larger than `maxSize` pixels on its
 * longest side. Keeps uploads well under the API's 4 MB (food scan) / 6 MB (physique) limits.
 */
export async function downscaleImage(file, { maxSize = 1600, quality = 0.85 } = {}) {
  if (!file || !/^image\//.test(file.type || '')) {
    throw new Error('Choose an image file (JPEG, PNG or WebP).')
  }
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('That image could not be read. Try a JPEG or PNG photo.'))
      el.src = url
    })
    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#FFFFFF' // transparent PNG areas become white, not black, in JPEG
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}
