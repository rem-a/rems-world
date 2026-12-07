
const supabaseUrl = "https://lrztjdkgevdgaaxbnzrr.supabase.co";
const publishableKey = "sb_publishable_y9SMbfF8REzvzxya6NkAcQ_H4qg6tK2";
const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};

function json(data, status = 200) {
  return Response.json(data, {status, headers});
}

async function get(request) {
  const authorization = request.headers.get("authorization");
  if (!/^Bearer [^\s]+$/i.test(authorization ?? "")) return json({error:"Sign in to search books."}, 401);
  const {searchParams} = new URL(request.url);
  const cover = searchParams.get("cover");
  const query = (searchParams.get("q") ?? "").trim();
  if (cover !== null ? !/^[1-9]\d{0,11}$/.test(cover) : (!query || query.length > 200)) {
    return json({error:"Enter a book title, author, or ISBN."}, 400);
  }
  try {
    const session = await fetch(supabaseUrl + "/auth/v1/user", {
      headers:{apikey:publishableKey, authorization}, redirect:"error", signal:AbortSignal.timeout(4000)
    });
    if (session.status === 401 || session.status === 403) return json({error:"Sign in again to search books."}, 401);
    if (!session.ok) return json({error:"Couldn’t verify your sign-in."}, 502);
    const requestHeaders = {"User-Agent":"RemsWorld/1.0 (https://rems-world-dist.vercel.app/)"};
    if (cover !== null) {
      const url = "https://covers.openlibrary.org/b/id/" + cover + "-M.jpg?default=false";
      const response = await fetch(url, {headers:requestHeaders, signal:AbortSignal.timeout(6500)});
      const type = response.headers.get("content-type")?.split(";")[0];
      if (!response.ok || !/^image\/(?:jpeg|png|webp)$/.test(type ?? "") ||
          Number(response.headers.get("content-length")) > 2_000_000) {
        return json({error:"That cover is unavailable."}, 404);
      }
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 2_000_000) return json({error:"That cover is unavailable."}, 404);
      return new Response(bytes, {headers:{...headers,"Content-Type":type}});
    }
    const lookup = new URL("https://openlibrary.org/search.json");
    const isbn = query.replace(/[-\s]/g, "");
    if (/^(?:\d{9}[\dXx]|\d{13})$/.test(isbn)) lookup.searchParams.set("q", "isbn:" + isbn);
    else lookup.searchParams.set("q", query);
    lookup.searchParams.set("fields", "title,author_name,first_publish_year,cover_i");
    lookup.searchParams.set("limit", "8");
    const response = await fetch(lookup, {headers:{...requestHeaders,Accept:"application/json"},
      redirect:"error",signal:AbortSignal.timeout(6500)});
    if (response.status === 429) return json({error:"Book search is busy. Try again shortly."}, 429);
    if (!response.ok) return json({error:"Couldn’t reach Open Library right now."}, 502);
    const data = await response.json();
    if (!Array.isArray(data.docs)) return json({error:"Open Library returned an unexpected response."}, 502);
    return json({books:data.docs.filter(book => typeof book.title === "string").slice(0,8).map(book => ({
      title:book.title,
      author:Array.isArray(book.author_name) ? book.author_name.filter(x => typeof x === "string").slice(0,3).join(", ") : "",
      year:Number.isInteger(book.first_publish_year) ? book.first_publish_year : null,
      cover:Number.isSafeInteger(book.cover_i) && book.cover_i > 0 ? book.cover_i : null
    }))});
  } catch {
    return json({error:"Book search is unavailable right now. Try again shortly."}, 502);
  }
}

module.exports = async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({error:"Method not allowed."});
    return;
  }
  const url = new URL(request.url, "http://localhost");
  const requestHeaders = new Headers();
  if (typeof request.headers.authorization === "string") {
    requestHeaders.set("authorization", request.headers.authorization);
  }
  const result = await get(new Request(url, {headers:requestHeaders}));
  result.headers.forEach((value, name) => response.setHeader(name, value));
  response.status(result.status).send(Buffer.from(await result.arrayBuffer()));
};
