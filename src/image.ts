/**
 * Fotoğrafları tarayıcıda küçültüp JPEG'e çevirir. localStorage kotası
 * sınırlı olduğu için orijinal (birkaç MB'lık) fotoğrafları saklamıyoruz.
 */
export async function compressImage(file: File, maxSize = 1280, quality = 0.72): Promise<string> {
  const original = await readFile(file)
  try {
    const image = await loadImage(original)
    const longest = Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height)
    // HEIC/HEIF (iPhone fotoğrafları) sunucu/AI tarafında her zaman JPEG'e çevrilmeli.
    const isHeic = /^data:image\/(heic|heif)/i.test(original)
    // Küçük dosyalar zaten yeterince hafif; yeniden kodlamaya gerek yok.
    if (!isHeic && longest <= maxSize && file.size <= 350_000) return original
    const scale = Math.min(1, maxSize / longest)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale))
    canvas.height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale))
    const context = canvas.getContext('2d')
    if (!context) return original
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const compressed = canvas.toDataURL('image/jpeg', quality)
    // Sıkıştırma dosyayı büyüttüyse orijinali kullan (HEIC hariç: format dönüşümü zorunlu).
    return isHeic || compressed.length < original.length ? compressed : original
  } catch {
    return original
  }
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Görsel okunamadı'))
    image.src = src
  })
}
