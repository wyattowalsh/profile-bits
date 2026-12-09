import {
  ChesscomClientError,
  type ChesscomFetch,
  createChesscomClient,
} from "../../../integrations/src/chesscom/client.js";
import type { ChesscomDump } from "../../../integrations/src/chesscom/payload.js";
import {
  createLichessClient,
  type LichessFetch,
} from "../../../integrations/src/lichess/client.js";
import type { LichessDump } from "../../../integrations/src/lichess/payload.js";

export type ChessLoadedDump =
  | { readonly source: "chesscom"; readonly dump: ChesscomDump }
  | { readonly source: "lichess"; readonly dump: LichessDump };

export type ChessLoadDeps = {
  fetch?: ChesscomFetch & LichessFetch;
  signal?: AbortSignal | undefined;
};

/**
 * Chess.com first. Lichess runs only when chess.com reports HTTP 404.
 * Widgets do not call this; the pack loader does.
 */
export async function loadChessDump(
  user: string,
  deps: ChessLoadDeps = {},
): Promise<ChessLoadedDump> {
  const options = {
    ...(deps.fetch === undefined ? {} : { fetch: deps.fetch }),
    ...(deps.signal === undefined ? {} : { signal: deps.signal }),
  };
  const chesscom = createChesscomClient(options);
  try {
    const dump = await chesscom.fetchDump(user);
    return { source: "chesscom", dump };
  } catch (error: unknown) {
    if (error instanceof ChesscomClientError && error.status === 404) {
      const lichess = createLichessClient(options);
      const dump = await lichess.fetchDump(user);
      return { source: "lichess", dump };
    }
    throw error;
  }
}
