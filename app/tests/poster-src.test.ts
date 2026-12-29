import { describe, expect, it } from "vitest";
import { posterSrc } from "@/lib/poster-src";

const APPLE = "https://is1-ssl.mzstatic.com/image/thumb/Video/x/poster.jpg/600x600bb.jpg";
const TMDB = "https://image.tmdb.org/t/p/w780/abc.jpg";
const appleAt = (box: number) => APPLE.replace("600x600", `${box}x${box}`);
const tmdbAt = (size: string) => TMDB.replace("w780", size);

describe("posterSrc", () => {
  it("serves small files to thumbnails", () => {
    expect(posterSrc(APPLE, 40)).toBe(appleAt(200));
    expect(posterSrc(TMDB, 40)).toBe(tmdbAt("w154"));
    expect(posterSrc(APPLE, 88)).toBe(appleAt(400));
    expect(posterSrc(TMDB, 88)).toBe(tmdbAt("w342"));
  });

  it("keeps grid posters sharp: Apple's 600 box is only 400px wide", () => {
    expect(posterSrc(APPLE, 180)).toBe(APPLE);
    expect(posterSrc(TMDB, 180)).toBe(tmdbAt("w500"));
  });

  it("never requests more than the stored size", () => {
    expect(posterSrc(APPLE, 420)).toBe(APPLE);
    expect(posterSrc(TMDB, 420)).toBe(TMDB);
    expect(posterSrc(tmdbAt("w342"), 180)).toBe(tmdbAt("w342"));
  });

  it("leaves unknown hosts and shapes untouched", () => {
    for (const url of ["/local.png", "https://example.com/600x600bb.jpg", "https://image.tmdb.org/t/p/original/a.jpg", ""]) {
      expect(posterSrc(url, 40)).toBe(url);
    }
  });
});
