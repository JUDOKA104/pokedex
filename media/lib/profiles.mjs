// What the pipeline makes of each kind of source (App\Enum\MediaKind in the API): its variants
// (App\Enum\MediaVariant), each with its format. Measured on the sprites of PokéAPI:
// - artwork: a PNG of 475 to 512 pixels (about 100 KB) becomes an AVIF of 10 to 15 KB, 7 KB for the thumbnail;
// - animated: the GIFs of Showdown, kept as they are: lossless WebP would save only 7 %, for half of the
//   conversion time of a first run;
// - sprite: pixel art and icons, lossless WebP, at their size;
// - cry: kept as it is, under the extension of its real format: some "ogg" cries of PokéAPI are MP3 or WAV files.
// effort: the time the encoder spends searching for a smaller file. AVIF at 2 instead of 4: 5 times
// faster, for files 2 % larger; above, the gain does not pay for the time.
// A change of a recipe changes the cache key of what it makes: those files are made again on the next run.

export const PROFILES = {
  artwork: [
    { variant: 'thumb', format: 'avif', size: 256, quality: 55, effort: 2 },
    { variant: 'full', format: 'avif', size: 512, quality: 60, effort: 2 },
  ],
  sprite: [{ variant: 'full', format: 'webp', effort: 4 }],
  animated: [{ variant: 'full', format: 'gif' }],
  cry: [{ variant: 'full', format: 'audio' }],
}

export const KINDS = Object.keys(PROFILES)
