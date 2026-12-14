import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/study/[[...path]]/route";
import { signStudySession } from "@/lib/study/session";

const root = "https://example.test/study/videos";
const secret = "s".repeat(40);
const ctx = (...parts: string[]) => ({ params: Promise.resolve({ path: ["videos", ...parts] }) });
const read = (file: string, cookie = "", range = "bytes=10-12") =>
  GET(new NextRequest(root + "/" + file, { headers: { cookie, range } }), ctx(file));
const login = (password = "pass") => POST(new NextRequest(root + "?watch=hand", {
  method: "POST", body: new URLSearchParams({ username: "user", password }),
}), ctx());

describe("video access", () => {
  beforeEach(() => {
    vi.stubEnv("STUDY_VIDEO_LOGIN", "user:pass");
    vi.stubEnv("STUDY_SESSION_SECRET", secret);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://storage.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only");
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("gates the library and direct media independently of normal study cookies", async () => {
    expect(await (await GET(new NextRequest(root), ctx())).text()).toContain('type="password"');
    expect((await read("hand.mp4")).status).toBe(401);
    expect((await read("hand.mp4", "fg_study_videos=" + signStudySession(secret))).status).toBe(401);
    expect((await login("bad")).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("fails closed if the video credentials are missing", async () => {
    vi.stubEnv("STUDY_VIDEO_LOGIN", "");
    expect((await read("hand.mp4")).status).toBe(503);
  });
  it("limits the cookie and forwards only valid media ranges after sign-in", async () => {
    const res = await login();
    expect(res.headers.get("location")).toBe(root + "?watch=hand");
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Path=/study/videos");
    const token = cookie.split(";")[0];
    expect((await read("../index.html", token)).status).toBe(404);
    expect((await read("hand.mp4", token, "junk")).status).toBe(416);
    expect(fetch).not.toHaveBeenCalled();
    vi.mocked(fetch).mockResolvedValue(new Response("abc", {
      status: 206, headers: { "content-range": "bytes 10-12/100", "content-length": "3" },
    }));
    const clip = await read("hand.mp4", token);
    expect(clip.status).toBe(206);
    expect(clip.headers.get("content-range")).toBe("bytes 10-12/100");
    expect(clip.headers.get("cache-control")).toContain("no-store");
    expect(await clip.text()).toBe("abc");
    expect(fetch).toHaveBeenCalledWith("https://storage.test/storage/v1/object/authenticated/study-videos/hand.mp4",
      expect.objectContaining({ headers: expect.objectContaining({ Range: "bytes=10-12" }) }));
    vi.stubEnv("STUDY_VIDEO_LOGIN", "user:new");
    expect((await read("hand.mp4", token)).status).toBe(401);
  });
});
