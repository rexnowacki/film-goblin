// Image optimization is off (next.config.mjs), so posters load at whatever size
// is stored on the film. Both artwork hosts serve smaller files by URL; pick the
// smallest one that stays sharp at the rendered CSS width.

const DENSITY = 2.5;

// Apple's NxN is a bounding box, so a 2:3 poster is only 2/3 of N wide.
const APPLE_BOXES = [200, 300, 400, 500, 600];
const TMDB_WIDTHS = [154, 185, 342, 500, 780];

const APPLE_RE = /^(https:\/\/[a-z0-9-]+\.mzstatic\.com\/.+\/)(\d+)x\2(bb\.\w+)$/;
const TMDB_RE = /^(https:\/\/image\.tmdb\.org\/t\/p\/w)(\d+)(\/.+)$/;

export function posterSrc(url: string, cssWidth: number): string {
  const needed = cssWidth * DENSITY;

  const apple = url.match(APPLE_RE);
  if (apple) {
    const stored = Number(apple[2]);
    const box = APPLE_BOXES.find((n) => (n * 2) / 3 >= needed) ?? stored;
    return box < stored ? `${apple[1]}${box}x${box}${apple[3]}` : url;
  }

  const tmdb = url.match(TMDB_RE);
  if (tmdb) {
    const stored = Number(tmdb[2]);
    const width = TMDB_WIDTHS.find((n) => n >= needed) ?? stored;
    return width < stored ? `${tmdb[1]}${width}${tmdb[3]}` : url;
  }

  return url;
}
