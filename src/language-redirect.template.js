const supported = __PUBLISHED_LANGUAGES__;

// Historic WordPress shortlinks found in the pre-migration page headers.
const wordpressShortlinks = new Map([
  ["1989", "/en/houses/"],
  ["2347", "/en/horses/"],
  ["5829", "/en/horses/facilities/"],
  ["5902", "/en/houses/"],
]);

function preferredLanguage(request) {
  const cookie = request.headers.get("cookie") || "";
  const saved = cookie.match(/(?:^|;\s*)prepinson-language=([a-z]{2})(?:;|$)/);
  if (saved && supported.includes(saved[1])) return saved[1];

  const ranges = (request.headers.get("accept-language") || "")
    .split(",")
    .map((part) => {
      const [tag, quality = "q=1"] = part.trim().toLowerCase().split(";");
      return { code: tag.split("-")[0], q: Number(quality.replace("q=", "")) || 0 };
    })
    .filter(({ q }) => Number.isFinite(q) && q > 0 && q <= 1)
    .sort((a, b) => b.q - a.q);
  return ranges.find(({ code }) => supported.includes(code))?.code || "__FALLBACK_LANGUAGE__";
}

export default async (request, context) => {
  const incoming = new URL(request.url);
  if (incoming.pathname !== "/") return context.next();
  const postIds = incoming.searchParams.getAll("p");
  const legacyPath = postIds.length === 1 ? wordpressShortlinks.get(postIds[0]) : undefined;
  const destination = new URL(legacyPath ?? `/${preferredLanguage(request)}/`, incoming.origin);
  destination.search = incoming.search;
  if (legacyPath) destination.searchParams.delete("p");
  return new Response(null, {
    status: legacyPath ? 301 : 302,
    headers: {
      location: destination.toString(),
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      "cross-origin-opener-policy": "same-origin",
      "permissions-policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
      "referrer-policy": "strict-origin-when-cross-origin",
      vary: "Accept-Language, Cookie",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
    },
  });
};
