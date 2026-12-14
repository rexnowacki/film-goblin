import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { checkStudyLogin, signStudySession, verifyStudySession } from "./session";

const ROOT = "/study/videos";
const COOKIE = "fg_study_videos";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

function failure(status: number) {
  return new NextResponse(null, { status, headers });
}

function login(wrong = false) {
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · Positioning videos</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;
padding:20px;background:#fcf5e5;color:#161313;font:16px Helvetica,Arial,sans-serif}
main{width:min(100%,380px)}form{display:grid;gap:18px;border:2px solid;padding:26px;
background:#fffaf0;box-shadow:7px 7px #8514df;margin-top:24px}
h1{font:bold 32px/1 Georgia;margin:0}a{color:inherit}label{display:grid;gap:6px;font-weight:bold}
input,button{font:inherit;border:2px solid;padding:12px;width:100%;border-radius:4px}
button{background:#7817ce;color:white;font-weight:bold;cursor:pointer;border-color:#7817ce}
p{color:#972424;margin:0}small{font-weight:bold;letter-spacing:.14em;color:#7817ce}</style></head>
<body><main><a href="/study">← Positioning Cards</a><form method="post">
<small>VIDEO LIBRARY</small><h1>Positioning videos</h1>
${wrong ? '<p role="alert">Check your username and password.</p>' : ""}
<label>Username<input name="username" autocomplete="username" autocapitalize="none" required></label>
<label>Password<input type="password" name="password" autocomplete="current-password" required></label>
<button>Sign in</button></form></main></body></html>`, {
    status: wrong ? 401 : 200, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function studyVideos(request: NextRequest, path: string[]) {
  const config = process.env.STUDY_VIDEO_LOGIN;
  const signingKey = process.env.STUDY_SESSION_SECRET;
  const separator = config?.indexOf(":") ?? -1;
  if (!config || separator < 1 || separator === config.length - 1 || !signingKey || signingKey.length < 32)
    return failure(503);

  // Domain separation prevents reuse of ordinary study sessions. Rotation revokes old logins.
  const secret = createHmac("sha256", signingKey).update("videos:v1:" + config).digest("hex");
  if (request.method === "POST") {
    const response = NextResponse.redirect(new URL(ROOT + request.nextUrl.search, request.url), { status: 303, headers });
    if (path.length === 2 && path[1] === "logout") {
      response.cookies.set(COOKIE, "", { path: ROOT, maxAge: 0 });
      return response;
    }
    if (path.length !== 1) return failure(405);
    const form = await request.formData().catch(() => null);
    if (!checkStudyLogin(String(form?.get("username") ?? ""), String(form?.get("password") ?? ""), {
      username: config.slice(0, separator), password: config.slice(separator + 1), secret,
    })) {
      await new Promise(resolve => setTimeout(resolve, 700));
      return login(true);
    }
    response.cookies.set(COOKIE, signStudySession(secret), {
      path: ROOT, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    });
    return response;
  }

  const library = path.length === 1;
  if (!verifyStudySession(request.cookies.get(COOKIE)?.value, secret))
    return library ? login() : failure(401);
  if (!library && (path.length !== 2 || !/^[a-z0-9-]+\.mp4$/.test(path[1]))) return failure(404);

  // This bucket is separate from the open /study object namespace. Never send the
  // browser a storage token. Forward byte ranges for Safari playback and scrubbing.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return failure(503);
  const object = library ? "index.html" : path[1];
  const range = library ? null : request.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return failure(416);
  const upstream = await fetch(`${url}/storage/v1/object/authenticated/study-videos/${object}`, {
    cache: "no-store", redirect: "error", signal: request.signal,
    headers: { apikey: key, Authorization: "Bearer " + key, ...(range ? { Range: range } : {}) },
  });
  if (!upstream.ok) return failure(upstream.status === 416 ? 416 : 404);
  const out = new Headers(headers);
  out.set("Content-Type", library ? "text/html; charset=utf-8" : "video/mp4");
  if (!library) {
    out.set("Accept-Ranges", "bytes");
    for (const name of ["content-range", "content-length"]) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: out });
}
