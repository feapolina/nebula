import { GameData } from "./types";

// ─── Image URL helpers ────────────────────────────────────────────────────────

/**
 * Resizes a RAWG background_image URL to a smaller thumbnail.
 * RAWG CDN supports on-the-fly resizing via the /resize/ path segment.
 * Example: https://media.rawg.io/media/games/foo.jpg
 *       -> https://media.rawg.io/media/resize/420/-/games/foo.jpg
 */
export function optimizeCoverUrl(url: string, width = 420): string {
  if (!url) return url;
  try {
    // Handle RAWG media URLs
    if (url.includes("media.rawg.io/media/")) {
      return url.replace("/media/", `/media/resize/${width}/-/`);
    }
    // IGDB-style token swap: t_thumb → t_cover_big (264x374, plenty for cards)
    if (url.includes("t_thumb")) {
      return url.replace("t_thumb", "t_cover_big");
    }
  } catch {
    // fall through to original URL
  }
  return url;
}

/**
 * Returns a medium-quality version for use in the dialog hero banner.
 * RAWG: resize to 640px wide. IGDB: use t_cover_big.
 */
export function coverUrlForDialog(url: string): string {
  if (!url) return url;
  try {
    if (url.includes("media.rawg.io/media/")) {
      return url.replace("/media/", "/media/resize/640/-/");
    }
    if (url.includes("t_thumb")) {
      return url.replace("t_thumb", "t_cover_big"); // 264x374 IGDB
    }
    if (url.includes("t_1080p")) {
      return url.replace("t_1080p", "t_720p");
    }
  } catch {
    // fall through
  }
  return url;
}

/**
 * Faz o fetch da api da RAWG.
 *
 * @param {string} query - O valor contido no input para realizar a busca na API com esse valor.
 * @returns {Promise<GameData[]>} - O array de jogos que batem a com a busca.
 * @example
 * const newTodo = await addTodo(1, "Complete o desafio diário");
 * console.log(newTodo);
 */

const API_KEY = process.env.NEXT_PUBLIC_RAWG_API_KEY;
const BASE_URL = "https://api.rawg.io/api/games";

const romanSequels = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

function normalizeGameTitle(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+(iii|ii|iv|viii|vii|vi|v|ix|x)(?=$|\s*[:–—-])/g, (_, numeral) =>
      ` ${romanSequels.indexOf(numeral)}`,
    )
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export async function searchGamesRAWG(query: string, signal?: AbortSignal): Promise<GameData[]> {
  const search = normalizeGameTitle(query);
  if (!search) return [];

  const url = `${BASE_URL}?key=${API_KEY}&search=${encodeURIComponent(query.trim())}&exclude_additions=true`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`RAWG search failed (${res.status})`);
  const json = await res.json();

  const searchWords = search.split(" ");
  const ranked = (json.results as { id: number; name: string; background_image: string }[])
    .filter((game) => !/\s[-–—:]\s*.*\bbundle\b/i.test(game.name))
    .map((game) => {
      const title = normalizeGameTitle(game.name);
      const words = title.split(" ");
      const rank = title === search ? 0
        : title.startsWith(`${search} `) ? 1
        : searchWords.every((word) => words.includes(word)) ? 2
        : 3;
      return { game, rank };
    })
    .sort((a, b) => a.rank - b.rank);

  const matches = ranked.filter(({ rank }) => rank < 3);
  return (matches.length ? matches : ranked).map(({ game }) => ({
    id: game.id,
    name: game.name,
    cover_url: game.background_image,
  }));
}

/**
 * Fetches screenshots for a specific game by its RAWG ID.
 * Returns an array of image URLs suitable for use as wallpapers.
 */
export async function fetchGameScreenshots(gameId: number): Promise<string[]> {
  const url = `${BASE_URL}/${gameId}/screenshots?key=${API_KEY}&page_size=18`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  return (json.results ?? []).map((s: any) => s.image as string);
}

type CatalogGame = {
  id: number;
  name: string;
  background_image: string | null;
};

export async function fetchRegistrationSuggestions(
  library: GameData[],
  page: number,
  signal: AbortSignal,
) {
  async function catalog(genre?: number) {
    const query = new URLSearchParams({
      key: API_KEY ?? "",
      exclude_additions: "true",
      ordering: "-added",
      page_size: "24",
      page: String(page),
    });
    if (genre) query.set("genres", String(genre));
    const response = await fetch(`${BASE_URL}?${query}`, { signal });
    if (!response.ok) throw new Error("Catálogo indisponível");
    return await response.json() as { results: CatalogGame[]; next: string | null };
  }

  async function personalized() {
    const seeds = library
      .filter((game) => game.rawg_id && game.status !== "wishlist")
      .sort((a, b) => b.id - a.id)
      .slice(0, 3);
    const genres = await Promise.all(seeds.map(async ({ rawg_id }) => {
      const response = await fetch(`${BASE_URL}/${rawg_id}?key=${API_KEY}`, { signal });
      if (!response.ok) return [];
      const game = await response.json() as { genres?: { id: number }[] };
      return game.genres?.map(({ id }) => id) ?? [];
    }));
    const frequency = new Map<number, number>();
    for (const id of genres.flat()) frequency.set(id, (frequency.get(id) ?? 0) + 1);
    const favorites = [...frequency].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (favorites.length === 0) return [];
    const [genre] = favorites[(page - 1) % favorites.length];
    return (await catalog(genre)).results;
  }

  const [popular, tailored] = await Promise.all([
    catalog(),
    personalized().catch(() => []),
  ]);
  return {
    games: [...tailored, ...popular.results]
      .filter(({ name }) => !/\s[-–—:]\s*.*\bbundle\b/i.test(name))
      .map(({ id, name, background_image }) => ({
        id,
        name,
        cover_url: background_image ?? "",
      })),
    hasMore: Boolean(popular.next),
  };
}
