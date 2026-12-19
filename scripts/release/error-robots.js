// Next injects a second, bare noindex outside the metadata API on errors.
module.exports = async function errorRobots(response) {
  const { headers, status, body } = response;
  const tag = headers.get("x-robots-tag");
  if (status < 400 || !body || !tag || !headers.get("content-type")?.startsWith("text/html")) return response;
  const encoding = headers.get("content-encoding");
  if (encoding && encoding !== "gzip") return response;
  const bytes = await response.bytes();
  const html = encoding ? Bun.gunzipSync(bytes) : bytes;
  const output = new Headers(headers);
  for (const key of ["content-encoding", "content-length", "etag"]) output.delete(key);
  let seen = false;
  return new HTMLRewriter()
    .on('meta[name="robots"]', {
      element(el) {
        if (seen) el.remove();
        else el.setAttribute("content", tag);
        seen = true;
      },
    })
    .transform(new Response(html, { status, headers: output }));
};
