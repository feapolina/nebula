"use strict";
"use client";

import { useState, useEffect } from "react";
import { LayoutGrid, List } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { Toaster } from "@/app/components/ui/toaster";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";
import { useToast } from "@/app/hooks/use-toast";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";

import CountUp from "@/app/components/react-bits/CountUp";
import { Button } from "@/app/components/ui/button";
import { Label } from "@/app/components/ui/label";

import Image from "next/image";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  DragStartEvent,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { GameData } from "./types";
import {
  fetchGamesListFromDatabase,
  saveGameInDatabase,
  deleteGameFromDatabase,
  updateGameStatus,
  setPlayingAfterFinish,
} from "./gameService";
import {
  DraggableGameCard,
  GameCard,
} from "@/app/components/custom_components/DraggableGameCard";
import SearchbarWithList from "@/app/components/custom_components/SearchBar";
import ToDoList from "@/app/components/custom_components/ToDoListComponent";
import Footer from "@/app/components/custom_components/Footer";
import { GameImageSkeletonGrid } from "@/app/components/custom_components/GameImageSkeleton";
import DroppableContainer from "@/app/components/custom_components/DroppableContainer";
import EmptyListMessage from "@/app/components/custom_components/EmptyListMessage";
import Navbar from "@/app/components/custom_components/Navbar";
import { coverUrlForDialog } from "@/app/apiService";
import { cn } from "@/app/lib/utils";

const playingViews = [
  { value: "grid", label: "Grade", Icon: LayoutGrid },
  { value: "list", label: "Lista", Icon: List },
] as const;

export default function HomePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [selectedGames, setSelectedGames] = useState<GameData[]>([]);
  const [wishlistSelectedGames, setWishlistSelectedGames] = useState<
    GameData[]
  >([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentGame, setCurrentGame] = useState<GameData | null>(null);
  const [activeTaskCount, setActiveTaskCount] = useState(0);
  const [activeGame, setActiveGame] = useState<GameData | null>(null);
  const [finishedGameToResume, setFinishedGameToResume] = useState<GameData | null>(null);
  const [isResuming, setIsResuming] = useState(false);
  const [playingView, setPlayingView] = useState<"grid" | "list">("grid");
  const isListView = playingView === "list";

  // New State for Platform Selection
  const [gameToAdd, setGameToAdd] = useState<GameData | null>(null);
  const [isPlatformDialogOpen, setIsPlatformDialogOpen] = useState(false);
  const [deletingGames, setDeletingGames] = useState<number[]>([]);

  // Tracks rawg_ids of ALL user games (any status) to prevent duplicates
  const [existingRawgIds, setExistingRawgIds] = useState<Set<number>>(new Set());

  // Mobile Detection
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    // Check initially
    checkMobile();

    // Add listener
    window.addEventListener("resize", checkMobile);

    // Cleanup
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // ... (rest of code) ...

  useEffect(() => {
    const loadGames = async () => {
      setIsLoading(true);
      try {
        const result = await fetchGamesListFromDatabase();
        if (result.success) {
          const games = result.data ?? [];
          setSelectedGames(games.filter((game) => game.status === "playing" || game.playing_after_finish));
          setWishlistSelectedGames(
            games.filter((game) => game.status === "wishlist"),
          );
          // Build a Set of ALL rawg_ids the user already owns (any status)
          setExistingRawgIds(
            new Set(games.flatMap((game) => game.rawg_id ? [game.rawg_id as number] : []))
          );
        } else {
          console.error("Erro ao buscar jogos: ", result.error);
          toast({
            title: "Erro ao buscar os jogos",
            description: "Não foi possível buscar os jogos no banco de dados.",
            variant: "destructive",
          });
        }
      } catch (err) {
        console.error("Error fetching games:", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadGames();
  }, [toast]);

  const handleAddGame = async (gameFromSearch: GameData) => {
    const library = await fetchGamesListFromDatabase();
    if (!library.success) {
      toast({ title: "Não foi possível consultar sua biblioteca", variant: "destructive" });
      return;
    }
    const existingGame: GameData | undefined = library.data?.find(
      (game) => game.rawg_id === gameFromSearch.id,
    );
    if (existingGame?.status === "finished" && !existingGame.playing_after_finish) {
      setFinishedGameToResume(existingGame);
      return;
    }
    if (existingGame) {
      toast({
        title: "Jogo já adicionado",
        description: `${gameFromSearch.name} já está na sua biblioteca.`,
        variant: "destructive",
      });
      return;
    }
    setGameToAdd(gameFromSearch);
    setIsPlatformDialogOpen(true);
  };

  const handleResumeFinishedGame = async () => {
    if (!finishedGameToResume || isResuming) return;
    setIsResuming(true);
    try {
      const { data, error } = await setPlayingAfterFinish(finishedGameToResume.id, true);
      if (error || !data) throw error ?? new Error("Jogo indisponível");
      setSelectedGames((games) => games.some((game) => game.id === data.id)
        ? games.map((game) => game.id === data.id ? data : game)
        : [...games, data]);
      setFinishedGameToResume(null);
      toast({ title: "Jogo de volta em Jogando Agora" });
    } catch {
      toast({ title: "Não foi possível voltar a jogar", variant: "destructive" });
    } finally {
      setIsResuming(false);
    }
  };

  const handleConfirmAddGame = async (platform: string) => {
    if (!gameToAdd) return;

    const result = await saveGameInDatabase(gameToAdd, "playing", platform);
    if (result.success && result.data) {
      const savedGame = result.data;
      setSelectedGames((prev) => [...prev, savedGame]);
      // Keep the rawg_id Set in sync so re-adding is blocked in the same session
      setExistingRawgIds((prev) => new Set([...prev, gameToAdd.id]));
      toast({
        title: "Jogo adicionado!",
        description: `${gameToAdd.name} foi adicionado na plataforma ${platform}.`,
      });
      setIsPlatformDialogOpen(false);
      setGameToAdd(null);
    } else {
      toast({
        title: "Erro ao adicionar o jogo",
        description: "Não foi possível adicionar o jogo ao banco de dados.",
        variant: "destructive",
      });
    }
  };

  const handleAddGameToWishlist = async (gameFromSearch: GameData) => {
    // Duplicate guard
    if (existingRawgIds.has(gameFromSearch.id)) {
      toast({
        title: "Jogo já adicionado",
        description: `${gameFromSearch.name} já está na sua biblioteca.`,
        variant: "destructive",
      });
      return;
    }

    const result = await saveGameInDatabase(gameFromSearch, "wishlist");
    if (result.success && result.data) {
      const savedGame = result.data;
      setWishlistSelectedGames((prev) => [...prev, savedGame]);
      // Keep the rawg_id Set in sync
      setExistingRawgIds((prev) => new Set([...prev, gameFromSearch.id]));
      toast({
        title: "Jogo adicionado!",
        description: `${gameFromSearch.name} foi adicionado.`,
      });
    } else {
      toast({
        title: "Erro ao adicionar o jogo",
        description: "Não foi possível adicionar o jogo ao banco de dados.",
        variant: "destructive",
      });
    }
  };

  const handleRemoveGame = async (id: number) => {
    // 0. Find game name for toast
    const gameToRemove = selectedGames.find((g) => g.id === id);
    const gameName = gameToRemove?.name || "O jogo";

    // 1. Start animation
    setDeletingGames((prev) => [...prev, id]);

    // 2. Wait for animation
    setTimeout(async () => {
      const removed = gameToRemove?.playing_after_finish
        ? !(await setPlayingAfterFinish(id, false)).error
        : (await deleteGameFromDatabase(id)).success;
      if (removed) {
        setDeletingGames((prev) => prev.filter((gameId) => gameId !== id));
        setSelectedGames((prev) => prev.filter((game) => game.id !== id));
        toast({
          title: "Jogo removido!",
          description: `${gameName} foi removido com sucesso.`,
        });
      } else {
        toast({
          title: "Erro ao remover o jogo",
          description: "Não foi possível remover o jogo do banco de dados.",
          variant: "destructive",
        });
        // If failed, remove from deleting list so it reappears/interactable
        setDeletingGames((prev) => prev.filter((gameId) => gameId !== id));
      }
    }, 300); // 300ms matches standard transition duration
  };

  const handleRemoveGameFromWishlist = async (id: number) => {
    // 0. Find game name for toast
    const gameToRemove = wishlistSelectedGames.find((g) => g.id === id);
    const gameName = gameToRemove?.name || "O jogo";

    // 1. Start animation
    setDeletingGames((prev) => [...prev, id]);

    // 2. Wait for animation
    setTimeout(async () => {
      const result = await deleteGameFromDatabase(id);
      if (result.success) {
        setWishlistSelectedGames((prev) =>
          prev.filter((game) => game.id !== id),
        );
        toast({
          title: "Jogo removido!",
          description: `${gameName} foi removido com sucesso da lista de desejos.`,
        });
      } else {
        toast({
          title: "Erro ao remover o jogo",
          description: "Não foi possível remover o jogo do banco de dados.",
          variant: "destructive",
        });
        setDeletingGames((prev) => prev.filter((gameId) => gameId !== id));
      }
    }, 300);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const activeId = Number(event.active.id);
    const game =
      selectedGames.find((g) => g.id === activeId) ||
      wishlistSelectedGames.find((g) => g.id === activeId);
    if (game) setActiveGame(game);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveGame(null);

    if (!over) return;

    const activeId = Number(active.id);
    const overId = over.id; // can be string (container) or number (item)

    // Find where the item came from
    const isFromPlaying = selectedGames.some((g) => g.id === activeId);
    const isFromWishlist = wishlistSelectedGames.some((g) => g.id === activeId);

    // Find where appropriate item is going
    // NOTE: overId can be the container ID ("playing-list", "wishlist-list") OR a game ID inside that list.

    let targetContainer: "playing" | "wishlist" | null = null;

    if (overId === "playing-list") targetContainer = "playing";
    else if (overId === "wishlist-list") targetContainer = "wishlist";
    else {
      // It's over another item, check which list that item belongs to
      const isOverPlayingItem = selectedGames.some(
        (g) => g.id === Number(overId),
      );
      const isOverWishlistItem = wishlistSelectedGames.some(
        (g) => g.id === Number(overId),
      );

      if (isOverPlayingItem) targetContainer = "playing";
      else if (isOverWishlistItem) targetContainer = "wishlist";
    }

    if (!targetContainer) return; // Dropped somewhere unknown

    // If dropped in the same list, just do nothing (or reorder if we supported full reordering)
    if (isFromPlaying && targetContainer === "playing") return;
    if (isFromWishlist && targetContainer === "wishlist") return;

    // Moving Logic
    const gameToMove = isFromPlaying
      ? selectedGames.find((g) => g.id === activeId)
      : wishlistSelectedGames.find((g) => g.id === activeId);

    if (!gameToMove) return;

    // Optimistic Update
    if (targetContainer === "playing") {
      setWishlistSelectedGames((prev) => prev.filter((g) => g.id !== activeId));
      setSelectedGames((prev) => [
        ...prev,
        { ...gameToMove, status: "playing" } as GameData,
      ]); // status field update relies on local shape if it existed
    } else {
      setSelectedGames((prev) => prev.filter((g) => g.id !== activeId));
      setWishlistSelectedGames((prev) => [
        ...prev,
        { ...gameToMove, status: "wishlist" } as GameData,
      ]);
    }

    // Backend Update
    await updateGameStatus(activeId, targetContainer);
  };

  const handleMarkFinished = async () => {
    if (!currentGame) return;
    const result = await updateGameStatus(currentGame.id, "finished", currentGame.playing_after_finish);
    if (result.success) {
      setSelectedGames((prev) => prev.filter((g) => g.id !== currentGame.id));
      setIsModalOpen(false);
      setCurrentGame(null);
      toast({
        title: "Jogo finalizado! 🏆",
        description: `${currentGame.name} foi marcado como finalizado.`,
      });
    } else {
      toast({
        title: "Erro ao finalizar jogo",
        description: "Não foi possível atualizar o status do jogo.",
        variant: "destructive",
      });
    }
  };

  const handleMarkPlatinated = async () => {
    if (!currentGame) return;
    const result = await updateGameStatus(currentGame.id, "platinated", currentGame.playing_after_finish);
    if (result.success) {
      setSelectedGames((prev) => prev.filter((g) => g.id !== currentGame.id));
      setIsModalOpen(false);
      setCurrentGame(null);
      toast({
        title: "Jogo platinado! 💎",
        description: `${currentGame.name} foi marcado como platinado. Muito bem!`,
      });
      router.push("/profile#platinados");
    } else {
      toast({
        title: "Erro ao platinar jogo",
        description: "Não foi possível atualizar o status do jogo.",
        variant: "destructive",
      });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveGame(null)}
    >
      <div id="wrapper" className="min-h-screen">
        <Toaster />
        <div className="min-h-screen bg-[#f5f5f5] dark:bg-neutral-950 transition-colors duration-200 font-display antialiased">
          <Navbar onGameRegistered={(game) => {
            if (game.rawg_id) {
              const rawgId = game.rawg_id;
              setExistingRawgIds((previous) => new Set([...previous, rawgId]));
            }
            if (game.status === "playing") {
              setSelectedGames((previous) => previous.some(({ id }) => id === game.id) ? previous : [...previous, game]);
            }
          }} />
          <div className="container mx-auto px-4 flex flex-col justify-center items-center">
            {/* Old Logo Removed from here */}

            <SearchbarWithList
              onAddGameToWishlist={handleAddGameToWishlist}
              onAddGame={handleAddGame}
            />

            <div className="w-full h-full mt-10 mb-20">
              {/* Jogando Agora */}
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="border-l-8 border-violet-700 pl-3 text-2xl font-bold text-neutral-800 sm:text-4xl dark:text-gray-100">
                  Jogando Agora
                </h2>
                <div
                  role="group"
                  aria-label="Visualização de Jogando Agora"
                  className="relative isolate inline-flex shrink-0 rounded-xl border border-neutral-300 bg-neutral-100 p-0.5 dark:border-neutral-700 dark:bg-neutral-900"
                >
                  {playingViews.map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      title={label}
                      aria-label={label}
                      aria-pressed={playingView === value}
                      disabled={activeGame !== null}
                      onClick={() => setPlayingView(value)}
                      className="z-10 grid h-9 w-10 cursor-pointer place-items-center rounded-lg text-neutral-700 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 aria-pressed:text-white dark:text-neutral-300 dark:hover:text-white"
                    >
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  ))}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-0.5 left-0.5 w-10 rounded-lg bg-violet-700 transition-transform duration-300 ease-out motion-reduce:transition-none",
                      isListView && "translate-x-full",
                    )}
                  />
                </div>
              </div>

              {isLoading ? (
                <GameImageSkeletonGrid count={3} />
              ) : (
                <DroppableContainer id="playing-list">
                  <SortableContext
                    items={selectedGames.map((g) => g.id)}
                    strategy={isListView ? verticalListSortingStrategy : rectSortingStrategy}
                  >
                    {selectedGames.length === 0 ? (
                      <EmptyListMessage />
                    ) : (
                      <MotionConfig
                        reducedMotion="user"
                        transition={{ layout: { type: "spring", duration: 0.42, bounce: 0 } }}
                      >
                        <div
                          className={cn(
                            "grid items-start",
                            isListView
                              ? "grid-cols-1 gap-2"
                              : "grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5",
                          )}
                        >
                          {selectedGames.map((game) => (
                            <motion.div
                              key={game.id}
                              layout="position"
                              layoutDependency={playingView}
                              className="min-w-0"
                            >
                              <DraggableGameCard
                                game={game}
                                variant="playing"
                                listView={isListView}
                                disabled={isMobile || game.playing_after_finish}
                                onRemove={handleRemoveGame}
                                className={
                                  deletingGames.includes(game.id)
                                    ? "opacity-0 scale-90 pointer-events-none"
                                    : ""
                                }
                                onClick={(g) => {
                                  setActiveTaskCount(0);
                                  setCurrentGame(g);
                                  setIsModalOpen(true);
                                }}
                              />
                            </motion.div>
                          ))}
                        </div>
                      </MotionConfig>
                    )}
                  </SortableContext>
                </DroppableContainer>
              )}
            </div>

            {/* Lista de desejos */}
            <div className="w-full h-full mt-10 mb-20 ">
              <div className="flex gap-3 justify-center ">
                <div className="w-2 h-10 bg-amber-400"></div>
                <h2 className="font-bold text-4xl w-full h-full mb-5 text-neutral-800 dark:text-gray-100">
                  Lista de desejos
                </h2>
              </div>
              {isLoading ? (
                <GameImageSkeletonGrid count={3} />
              ) : (
                <DroppableContainer id="wishlist-list">
                  <SortableContext
                    items={wishlistSelectedGames.map((g) => g.id)}
                    strategy={rectSortingStrategy}
                  >
                    {wishlistSelectedGames.length === 0 ? (
                      <EmptyListMessage />
                    ) : (
                      <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-6 ">
                        {wishlistSelectedGames.map((game) => (
                          <DraggableGameCard
                            key={game.id}
                            game={game}
                            variant="wishlist"
                            disabled={isMobile}
                            onRemove={handleRemoveGameFromWishlist}
                            className={
                              deletingGames.includes(game.id)
                                ? "opacity-0 scale-90 pointer-events-none"
                                : ""
                            }
                          />
                        ))}
                      </div>
                    )}
                  </SortableContext>
                </DroppableContainer>
              )}
            </div>
          </div>
        </div>

        <AlertDialog
          open={finishedGameToResume !== null}
          onOpenChange={(open) => { if (!open && !isResuming) setFinishedGameToResume(null); }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Você ainda está jogando {finishedGameToResume?.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                Você já registrou este jogo como finalizado. Ele pode voltar para Jogando Agora e continuar como finalizado no seu perfil, com a badge Pós-créditos.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isResuming}>Cancelar</AlertDialogCancel>
              <Button disabled={isResuming} onClick={handleResumeFinishedGame}>
                {isResuming ? "Salvando…" : "Continuar jogando"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <DragOverlay>
          {activeGame ? (
            <GameCard
              game={activeGame}
              variant={activeGame.status as "playing" | "wishlist"}
              listView={isListView && activeGame.status === "playing"}
              isOverlay
            />
          ) : null}
        </DragOverlay>

        <Dialog open={isModalOpen} onOpenChange={() => setIsModalOpen(false)}>
          <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden bg-[#f5f5f5] dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 max-h-[90vh] flex flex-col">
            <DialogHeader className="sr-only">
              <DialogTitle>
                Lista de tarefas para {currentGame?.name}
              </DialogTitle>
            </DialogHeader>

            {/* Custom Header Section */}
            <div className="relative w-full h-56 bg-neutral-900">
              {currentGame?.cover_url && (
                <img
                  src={coverUrlForDialog(currentGame.cover_url)}
                  alt={currentGame.name}
                  className="w-full h-full object-cover opacity-90"
                />
              )}
              {/* Gradient Overlay (Darker at bottom) */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />

              {/* Content Overlay */}
              <div className="absolute bottom-0 left-0 right-0 p-6 flex flex-row items-end justify-between gap-3 z-10">
                <div className="space-y-1">
                  <Label className="text-white/60 text-xs font-medium uppercase tracking-wider">
                    Gerenciando
                  </Label>
                  <h2 className="text-3xl font-bold text-white tracking-tight drop-shadow-lg leading-none">
                    {currentGame?.name}
                  </h2>
                </div>

                {/* Count Up Component */}
                <div className="flex shrink-0 flex-col items-end space-y-1">
                  <span className="text-xs font-medium text-white/50 uppercase tracking-wider">
                    Tarefas ativas
                  </span>
                  <div className="text-4xl font-bold text-white tracking-tighter drop-shadow-lg leading-none">
                    <CountUp
                      from={0}
                      to={activeTaskCount}
                      separator=","
                      direction="up"
                      duration={1}
                      className="count-up-text"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <ToDoList
                key={currentGame?.id}
                gameId={currentGame?.id}
                onActiveTaskCountChange={setActiveTaskCount}
                onMarkFinished={currentGame ? handleMarkFinished : undefined}
                onMarkPlatinated={currentGame ? handleMarkPlatinated : undefined}
              />
            </div>
          </DialogContent>
        </Dialog>

        {/* Platform Selection Dialog */}
        <Dialog
          open={isPlatformDialogOpen}
          onOpenChange={setIsPlatformDialogOpen}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adicionar {gameToAdd?.name}</DialogTitle>
            </DialogHeader>
            <div className="grid w-full items-center gap-4">
              <Label className="text-center mb-2">Selecione a plataforma</Label>
              <div className="flex flex-wrap justify-center gap-4">
                <Button
                  className="bg-neutral-500 hover:bg-neutral-600 text-white min-w-[100px]"
                  onClick={() => handleConfirmAddGame("PC")}
                >
                  PC
                </Button>
                <Button
                  className="bg-blue-600 hover:bg-blue-700 text-white min-w-[100px]"
                  onClick={() => handleConfirmAddGame("PlayStation")}
                >
                  PlayStation
                </Button>
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white min-w-[100px]"
                  onClick={() => handleConfirmAddGame("Xbox")}
                >
                  Xbox
                </Button>
                <Button
                  className="bg-red-600 hover:bg-red-700 text-white min-w-[100px]"
                  onClick={() => handleConfirmAddGame("Switch")}
                >
                  Switch
                </Button>
                <Button
                  className="bg-neutral-900 hover:bg-black text-white min-w-[100px]"
                  onClick={() => handleConfirmAddGame("Mobile")}
                >
                  Mobile
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Footer />
      </div>
    </DndContext>
  );
}
