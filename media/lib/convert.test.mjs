import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { audioExtension, convert } from './convert.mjs'

const png = (width, height) =>
  sharp({
    create: { width, height, channels: 4, background: { r: 200, g: 40, b: 40, alpha: 0.5 } },
  })
    .png()
    .toBuffer()

test('makes an illustration an AVIF, shrunk to the size of the recipe and never enlarged', async () => {
  const large = await png(600, 450)

  const thumb = await convert(large, { format: 'avif', size: 256, quality: 55, effort: 2 })
  const small = await convert(await png(30, 30), {
    format: 'avif',
    size: 256,
    quality: 55,
    effort: 2,
  })

  assert.deepEqual([thumb.extension, thumb.width, thumb.height], ['avif', 256, 192])
  assert.equal((await sharp(thumb.data).metadata()).format, 'heif')
  assert.ok((await sharp(thumb.data).metadata()).hasAlpha)
  assert.deepEqual([small.width, small.height], [30, 30])
})

test('keeps an animation as it is, at the size of one frame', async () => {
  const frame = (red) =>
    sharp({
      create: { width: 4, height: 3, channels: 4, background: { r: red, g: 0, b: 0, alpha: 1 } },
    })
      .png()
      .toBuffer()
  const gif = await sharp([await frame(255), await frame(0)], { join: { animated: true } })
    .gif()
    .toBuffer()

  const animation = await convert(gif, { format: 'gif' })

  assert.deepEqual([animation.extension, animation.width, animation.height], ['gif', 4, 3])
  assert.equal(animation.data, gif)
  await assert.rejects(convert(await frame(0), { format: 'gif' }), /not a GIF file/)
})

test('keeps pixel art without loss', async () => {
  const sprite = await png(96, 96)

  const made = await convert(sprite, { format: 'webp', effort: 4 })

  assert.deepEqual([made.extension, made.width, made.height], ['webp', 96, 96])
  const [before, after] = await Promise.all([
    sharp(sprite).raw().toBuffer(),
    sharp(made.data).raw().toBuffer(),
  ])
  assert.ok(before.equals(after))
})

test('keeps a sound as it is, under the extension of its real format', async () => {
  const ogg = Buffer.from('OggS\0\x02rest of the file')
  const mp3 = Buffer.from([0xff, 0xfb, 0x94, 0xc4, 0, 0])

  assert.deepEqual(await convert(ogg, { format: 'audio' }), {
    data: ogg,
    extension: 'ogg',
    width: null,
    height: null,
  })
  assert.equal(audioExtension(mp3), 'mp3')
  assert.equal(audioExtension(Buffer.from('ID3\x04 tagged mp3')), 'mp3')
  assert.equal(audioExtension(Buffer.from('RIFF\x10\0\0\0WAVEfmt ')), 'wav')
  assert.throws(
    () => audioExtension(Buffer.from('<html>Not found</html>')),
    /not an Ogg, WAV or MP3/,
  )
})
