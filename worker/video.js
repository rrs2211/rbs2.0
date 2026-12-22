// Demo videos in /assets/demos/*.mp4. Workers static assets ignore Range headers, and Safari
// (so every iPhone) will not play a video without 206 responses, so slice the file here.
export async function video(request, env) {
  const headers = new Headers(request.headers);
  const range = headers.get("Range");
  headers.delete("Range");
  if (range) { headers.delete("If-None-Match"); headers.delete("If-Modified-Since"); }
  const res = await env.ASSETS.fetch(new Request(request.url, { method: range ? "GET" : request.method, headers }));
  const out = new Headers(res.headers);
  if (res.status === 200) out.set("Accept-Ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || "");
  if (res.status !== 200 || !m || (!m[1] && !m[2]) || request.headers.has("If-Range")) {
    return new Response(request.method === "HEAD" ? null : res.body, { status: res.status, headers: out });
  }
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  out.set("Content-Range", `bytes ${start}-${end}/${size}`);
  out.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers: out });
}
