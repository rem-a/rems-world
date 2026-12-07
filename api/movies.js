
const supabaseUrl = "https://lrztjdkgevdgaaxbnzrr.supabase.co";
const publishableKey = "sb_publishable_y9SMbfF8REzvzxya6NkAcQ_H4qg6tK2";
const posterPath = /^\/[A-Za-z0-9_-]{1,120}\.(?:jpg|jpeg|png|webp)$/i;
const noStore = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};

function json(data, status = 200) {
  return Response.json(data, {status, headers:noStore});
}

function imdbTitleId(query) {
  if (/^tt\d{7,12}$/i.test(query)) return query.toLowerCase();
  try {
    const raw = /^(?:www\.)?imdb\.com\//i.test(query) ? "https://" + query : query;
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol) || !["imdb.com", "www.imdb.com", "m.imdb.com"].includes(url.hostname)) return null;
    return url.pathname.match(/^\/title\/(tt\d{7,12})(?:\/|$)/i)?.[1].toLowerCase() ?? null;
  } catch {
    return null;
  }
}

async function GET(request) {
  const authorization = request.headers.get("authorization");
  if (!/^Bearer [^\s]+$/i.test(authorization ?? "")) return json({error:"Sign in to search movies."}, 401);
  const {searchParams} = new URL(request.url);
  const poster = searchParams.get("poster");
  const query = (searchParams.get("q") ?? "").trim();
  if (poster !== null ? !posterPath.test(poster) : (!query || query.length > 250)) {
    return json({error:"Enter a movie title or IMDb link."}, 400);
  }

  try {
    const session = await fetch(supabaseUrl + "/auth/v1/user", {
      headers:{apikey:publishableKey, authorization},
      redirect:"error", signal:AbortSignal.timeout(4000)
    });
    if (session.status === 401 || session.status === 403) return json({error:"Sign in again to search movies."}, 401);
    if (!session.ok) return json({error:"Couldn’t verify your sign-in. Try again shortly."}, 502);
    const token = process.env.TMDB_READ_TOKEN?.trim();
    if (!token) return json({error:"Movie search needs TMDB_READ_TOKEN in Vercel."}, 503);

    if (poster !== null) {
      const image = await fetch("https://image.tmdb.org/t/p/w500" + poster, {
        redirect:"error", signal:AbortSignal.timeout(5000)
      });
      const type = image.headers.get("content-type")?.split(";")[0];
      if (!image.ok || !/^image\/(?:jpeg|png|webp)$/.test(type ?? "") ||
          Number(image.headers.get("content-length")) > 2_000_000) {
        return json({error:"That poster is unavailable."}, 404);
      }
      const data = await image.arrayBuffer();
      if (data.byteLength > 2_000_000) return json({error:"That poster is unavailable."}, 404);
      return new Response(data, {headers:{...noStore, "Content-Type":type}});
    }

    const imdbId = imdbTitleId(query);
    const lookup = new URL("https://api.themoviedb.org/3/" + (imdbId ? "find/" + imdbId : "search/movie"));
    lookup.searchParams.set("language", "en-US");
    if (imdbId) lookup.searchParams.set("external_source", "imdb_id");
    else {
      lookup.searchParams.set("query", query);
      lookup.searchParams.set("include_adult", "false");
    }

    const response = await fetch(lookup, {
      headers:{Authorization:"Bearer " + token, Accept:"application/json"},
      redirect:"error", signal:AbortSignal.timeout(5000)
    });
    if (response.status === 404 && imdbId) return json({movies:[]});
    if (response.status === 429) return json({error:"Movie search is busy. Try again shortly."}, 429);
    if (!response.ok) return json({error:"Couldn’t reach the movie catalog. Check the TMDB token and try again."}, 502);
    const data = await response.json();
    const results = imdbId ? data.movie_results : data.results;
    if (!Array.isArray(results)) return json({error:"The movie catalog returned an unexpected response."}, 502);
    const movies = results.filter(movie => !movie.adult && typeof movie.title === "string")
      .slice(0, 10).map(movie => ({
        title:movie.title,
        year:/^\d{4}/.exec(movie.release_date ?? "")?.[0] ?? "",
        poster:posterPath.test(movie.poster_path ?? "") ? movie.poster_path : null
      }));
    return json({movies});
  } catch {
    return json({error:"Movie search is unavailable right now. Try again shortly."}, 502);
  }
}

module.exports = async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({error:"Method not allowed."});
    return;
  }
  const url = new URL(request.url, "http://localhost");
  const headers = new Headers();
  if (typeof request.headers.authorization === "string") {
    headers.set("authorization", request.headers.authorization);
  }
  const result = await GET(new Request(url, {headers}));
  result.headers.forEach((value, name) => response.setHeader(name, value));
  response.status(result.status).send(Buffer.from(await result.arrayBuffer()));
};