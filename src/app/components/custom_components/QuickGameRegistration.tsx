"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2, Loader2, Plus } from "lucide-react";
import Stack, { type StackHandle } from "@/components/Stack";
import { fetchRegistrationSuggestions } from "@/app/apiService";
import { fetchGamesListFromDatabase, saveGameInDatabase } from "@/app/gameService";
import { registrationDirection } from "@/app/quick-game-registration";
import type { GameData } from "@/app/types";
import { Button } from "@/app/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/app/components/ui/dialog";
import { cn } from "@/app/lib/utils";

const actions = {
  up: { label: "Jogando agora", icon: ArrowUp, status: "playing", accent: "border-amber-400/40 text-amber-300" },
  right: { label: "Finalizado", icon: ArrowRight, status: "finished", accent: "border-emerald-400/40 text-emerald-300" },
  down: { label: "Platinado", icon: ArrowDown, status: "platinated", accent: "border-sky-400/40 text-sky-300" },
  left: { label: "Pular", icon: ArrowLeft, status: null, accent: "border-rose-400/40 text-rose-300" },
} as const;

type Direction = keyof typeof actions;
const exitDirections: Record<Direction, [number, number]> = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
};
type RegistrationProps = { onRegistered: (game: GameData) => void };
const suggestionPageKey = "nebula:registration-suggestion-page";

const arrowDirections: Partial<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

function RegistrationDeck({ onRegistered }: RegistrationProps) {
  const [games, setGames] = useState<GameData[]>([]);
  const [page, setPage] = useState(() => {
    try {
      const saved = Number(window.sessionStorage.getItem(suggestionPageKey));
      if (Number.isSafeInteger(saved) && saved > 0) return saved;
    } catch {
      // Storage can be unavailable in private or restricted browser sessions.
    }
    return 1;
  });
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState<Direction | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [retry, setRetry] = useState(0);
  const seen = useRef(new Set<number>());
  const pendingSave = useRef(false);
  const stackRef = useRef<StackHandle>(null);
  const activeGame = games[0];
  const hintedAction = hint ? actions[hint] : null;
  const HintIcon = hintedAction?.icon;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const library = await fetchGamesListFromDatabase();
        if (!library.success) throw new Error("Biblioteca indisponível");
        if (controller.signal.aborted) return;
        for (const game of library.data ?? []) {
          if (game.rawg_id) seen.current.add(game.rawg_id);
        }
        const suggestions = await fetchRegistrationSuggestions(library.data ?? [], page, controller.signal);
        if (controller.signal.aborted) return;
        const fresh = suggestions.games.filter(({ id }) => {
          if (seen.current.has(id)) return false;
          seen.current.add(id);
          return true;
        });
        setGames(fresh);
        setHasMore(suggestions.hasMore);
        try {
          window.sessionStorage.setItem(suggestionPageKey, String(suggestions.hasMore ? page + 1 : 1));
        } catch {
          // Pagination still works while the modal is open.
        }
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [page, retry]);

  async function choose(direction: Direction) {
    if (!activeGame || pendingSave.current) return;
    setHint(null);
    setFeedback("");
    const { status, label } = actions[direction];

    pendingSave.current = true;
    setSaving(true);
    try {
      if (status) {
        const result = await saveGameInDatabase(activeGame, status);
        if (result.success && result.data) {
          onRegistered(result.data);
          setFeedback(`${activeGame.name} registrado em ${label}.`);
        } else if (result.duplicate) {
          setFeedback(`${activeGame.name} já está na sua biblioteca.`);
        } else {
          setFeedback("Não foi possível registrar. Tente a mesma ação novamente ou pule o jogo.");
          return;
        }
      }
      await stackRef.current?.dismissTop(exitDirections[direction]);
      setGames((current) => current.slice(1));
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  }

  function handleArrowKey(event: KeyboardEvent<HTMLDivElement>) {
    const direction = arrowDirections[event.key];
    if (!direction || !activeGame || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    event.preventDefault();
    if (!event.repeat) void choose(direction);
  }

  return (
    <DialogContent onKeyDown={handleArrowKey} className="max-h-[100dvh] w-full max-w-3xl gap-4 overflow-y-auto border-0 bg-transparent px-4 py-5 text-center text-white shadow-none focus:outline-none sm:py-7 dark:bg-transparent">
      <header className="px-8">
        <DialogTitle className="text-2xl sm:text-3xl">Registrar jogos</DialogTitle>
        <DialogDescription className="mt-2 text-zinc-300 dark:text-zinc-300">Arraste o cartão, use as setas do teclado ou escolha uma ação abaixo.</DialogDescription>
      </header>
      {loading ? (
        <p className="flex min-h-44 items-center justify-center gap-2 text-sm" role="status">
          <Loader2 className="size-4 motion-safe:animate-spin" /> Buscando sugestões…
        </p>
      ) : loadError || !activeGame ? (
        <div className="flex min-h-44 flex-col items-center justify-center gap-4 text-center text-sm">
          <p role="status">{loadError ? "Não foi possível carregar as sugestões." : "Você chegou ao fim deste lote."}</p>
          {loadError ? (
            <Button onClick={() => setRetry((value) => value + 1)}>Tentar novamente</Button>
          ) : hasMore ? (
            <Button onClick={() => setPage((value) => value + 1)}>Carregar mais jogos</Button>
          ) : (
            <p className="text-muted-foreground">Não há mais sugestões por agora.</p>
          )}
        </div>
      ) : (
        <>
          <div className="relative mx-auto aspect-[2/3] w-[min(19rem,38dvh,65vw)]" aria-busy={saving}>
            <Stack
              ref={stackRef}
              className={saving ? "pointer-events-none" : undefined}
              key={activeGame.id}
              layout="pile"
              visible={3}
              spread={1.25}
              radius={24}
              tilt={12}
              onDragOffset={(x, y) => {
                if (!pendingSave.current) setHint(registrationDirection(x, y, 18));
              }}
              onDragRelease={(x, y) => {
                const direction = registrationDirection(x, y);
                if (direction) void choose(direction);
              }}
              cards={games.slice(0, 3).map((game) => (
                <article key={game.id} className="relative isolate flex h-full flex-col justify-end overflow-hidden bg-zinc-800 text-white">
                  {game.cover_url ? (
                    <img src={game.cover_url} alt="" draggable={false} className="absolute inset-0 -z-10 size-full object-cover" />
                  ) : (
                    <Gamepad2 aria-hidden="true" className="absolute top-1/3 left-1/2 -translate-x-1/2 size-12 text-zinc-400" />
                  )}
                  <h3 className="bg-gradient-to-t from-black via-black/85 to-transparent px-5 pt-14 pb-4 text-lg font-semibold sm:text-xl">{game.name}</h3>
                </article>
              ))}
            />
            {hintedAction && HintIcon && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
                <span className={cn("flex items-center gap-2 whitespace-nowrap rounded-full border bg-black/85 px-4 py-2.5 text-sm font-semibold shadow-lg backdrop-blur-sm", hintedAction.accent)}>
                  <HintIcon className="size-5" /> {hintedAction.label}
                </span>
              </div>
            )}
          </div>
          <div className="mx-auto grid w-full max-w-[29rem] grid-cols-2 justify-center gap-2 pt-2 sm:flex sm:flex-wrap" role="group" aria-label="Ações do jogo">
            {(Object.keys(actions) as Direction[]).map((direction) => {
              const { icon: Icon, label, accent } = actions[direction];
              return (
                <Button
                  key={direction}
                  variant="outline"
                  aria-disabled={saving}
                  onClick={() => void choose(direction)}
                  className={cn("min-h-11 rounded-full bg-zinc-950/80 px-3 hover:bg-zinc-800 hover:text-white dark:bg-zinc-950/80 dark:hover:bg-zinc-800", accent, hint === direction && "bg-zinc-800 ring-1 ring-current dark:bg-zinc-800")}
                >
                  <Icon aria-hidden="true" /> {label}
                </Button>
              );
            })}
          </div>
        </>
      )}
      <p className="min-h-5 text-center text-sm text-zinc-300" role="status">
        {saving ? "Registrando…" : feedback}
      </p>
    </DialogContent>
  );
}

export default function QuickGameRegistration({ onRegistered }: RegistrationProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Registrar jogos" title="Registrar jogos">
          <Plus aria-hidden="true" />
        </Button>
      </DialogTrigger>
      {open && <RegistrationDeck onRegistered={onRegistered} />}
    </Dialog>
  );
}
