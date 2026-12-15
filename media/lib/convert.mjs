// Makes one variant of a source, as a recipe of profiles.mjs describes it.
import sharp from 'sharp'

// The pipeline runs several conversions at once: one thread each, and no cache of decoded images,
// which would only grow over thousands of different files.
sharp.concurrency(1)
sharp.cache(false)

// Returns { data, extension, width, height }, width and height in pixels (null for a sound).
export async function convert(input, recipe) {
  switch (recipe.format) {
    case 'avif':
      return image(
        sharp(input)
          .resize(recipe.size, recipe.size, { fit: 'inside', withoutEnlargement: true })
          .avif({ quality: recipe.quality, effort: recipe.effort }),
        'avif',
      )
    case 'webp':
      return image(sharp(input).webp({ lossless: true, effort: recipe.effort }), 'webp')
    case 'gif':
      return gif(input)
    case 'audio':
      return { data: input, extension: audioExtension(input), width: null, height: null }
    default:
      throw new Error(`unknown format "${recipe.format}"`)
  }
}

async function image(pipeline, extension) {
  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true })

  return { data, extension, width: info.width, height: info.height }
}

// A GIF kept as it is: only its header is read, for its size. An animation is a strip of frames: its
// height is the one of a frame.
async function gif(input) {
  const metadata = await sharp(input, { animated: true }).metadata()
  if (metadata.format !== 'gif') {
    throw new Error('not a GIF file')
  }

  return {
    data: input,
    extension: 'gif',
    width: metadata.width,
    height: metadata.pageHeight ?? metadata.height,
  }
}

// The format of a sound, from its first bytes: Ogg, WAV, or MP3 (a tag, or the sync bits of a frame).
export function audioExtension(data) {
  if (data.subarray(0, 4).toString('latin1') === 'OggS') {
    return 'ogg'
  }
  if (
    data.subarray(0, 4).toString('latin1') === 'RIFF' &&
    data.subarray(8, 12).toString('latin1') === 'WAVE'
  ) {
    return 'wav'
  }
  if (
    data.subarray(0, 3).toString('latin1') === 'ID3' ||
    (data[0] === 0xff && (data[1] & 0xe0) === 0xe0)
  ) {
    return 'mp3'
  }
  throw new Error('not an Ogg, WAV or MP3 file')
}
