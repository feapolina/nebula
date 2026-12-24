import React, { forwardRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "motion/react";
import { GameData } from "../../types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/app/components/ui/alert-dialog";
import { LucideTrash } from "lucide-react";
import { Badge } from "@/app/components/ui/badge";
import { cn } from "@/app/lib/utils";
import { optimizeCoverUrl } from "@/app/apiService";

interface GameCardProps {
  game: GameData;
  variant: "playing" | "wishlist";
  listView?: boolean;
  onRemove?: (id: number) => void;
  onClick?: (game: GameData) => void;
  style?: React.CSSProperties;
  className?: string;
  isOverlay?: boolean;
  isDragging?: boolean;
  disabled?: boolean;
}

// Helper for platform colors
const getPlatformColor = (platform: string = "") => {
  const p = platform.toLowerCase();
  if (p.includes("pc"))
    return "border-blue-500/30 bg-blue-500/15 text-blue-300";
  if (p.includes("playstation"))
    return "border-indigo-500/30 bg-indigo-500/15 text-indigo-300";
  if (p.includes("xbox"))
    return "border-green-500/30 bg-green-500/15 text-green-300";
  if (p.includes("switch"))
    return "border-red-500/30 bg-red-500/15 text-red-300";
  if (p.includes("mobile"))
    return "border-pink-500/30 bg-pink-500/15 text-pink-300";
  return "border-neutral-500/30 bg-neutral-500/15 text-neutral-300";
};

// Visual Component (Pure UI)
export const GameCard = forwardRef<HTMLDivElement, GameCardProps>(
  (
    {
      game,
      variant,
      listView = false,
      onRemove,
      onClick,
      style,
      className,
      isOverlay,
      isDragging,
      disabled,
      ...props
    },
    ref,
  ) => {
    // Common styles
    // touch-none prevents scrolling. We only want that when DND is active (!disabled).
    const touchClass = disabled ? "touch-manipulation" : "touch-none";

    const baseClasses = `relative rounded-lg shadow-md group hover:shadow-xl transition-all duration-300 cursor-pointer ${touchClass}`;

    const overlayClasses = isOverlay
      ? "scale-105 shadow-2xl ring-2 ring-violet-500/50 rotate-2 cursor-grabbing z-50"
      : cn(!listView && "hover:scale-105", "cursor-grab active:cursor-grabbing");

    const draggingClasses = isDragging ? "opacity-30 grayscale" : "opacity-100";

    const handleDelete = (e: React.MouseEvent | React.PointerEvent) => {
      e.stopPropagation();
    };

    if (variant === "playing") {
      const platformBadge = (
        <Badge className={cn(
          "h-5 w-20 rounded-full text-[10px] font-semibold backdrop-blur-sm",
          getPlatformColor(game.platform || "PC"),
        )}>
          <span className="min-w-0 truncate">{game.platform || "PC"}</span>
        </Badge>
      );

      return (
        <div
          ref={ref}
          style={{
            ...style,
            background: "linear-gradient(145deg, #575757ff, #000000)",
          }}
          className={cn(
            baseClasses,
            "w-full h-fit p-[1.5px] overflow-hidden",
            listView ? "rounded-[14px]" : "rounded-[20px]",
            overlayClasses,
            draggingClasses,
            className,
          )}
          {...props}
        >
          <div className={cn(
            "relative flex h-full w-full overflow-hidden bg-neutral-900",
            listView ? "items-center rounded-[13px]" : "flex-col rounded-[18px]",
          )}>
            <div
              onClick={() => onClick?.(game)}
              className={cn(
                "group/content flex h-full w-full min-w-0",
                listView
                  ? "items-center gap-3 px-2 py-2 sm:gap-5 sm:px-4"
                  : "flex-col gap-3 p-4",
              )}
            >
              <motion.div
                layout={!isOverlay}
                layoutDependency={listView}
                className={cn(
                  "relative overflow-hidden",
                  listView
                    ? "h-12 w-16 shrink-0 rounded-lg sm:h-14 sm:w-36"
                    : "aspect-[4/3] w-full rounded-[14px]",
                )}
              >
                <img
                  src={optimizeCoverUrl(game.cover_url)}
                  alt={game.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/content:scale-110 pointer-events-none"
                />
                {!listView && (
                  <>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/70 via-transparent to-black/60" />
                    <div className="pointer-events-none absolute top-2 left-2">
                      {platformBadge}
                    </div>
                  </>
                )}
              </motion.div>

              <div className={cn(
                "pointer-events-none min-w-0",
                listView && "flex flex-1 flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap",
              )}>
                <h3 className={cn(
                  "line-clamp-1 font-bold leading-tight text-white",
                  listView ? "w-full text-sm sm:flex-1 sm:text-lg" : "text-lg",
                )}>
                  {game.name}
                </h3>
                {listView && (
                  <div className="flex items-center sm:w-32 sm:shrink-0 sm:justify-center">
                    {platformBadge}
                  </div>
                )}
              </div>
            </div>

            {!isOverlay && onRemove && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    aria-label={game.playing_after_finish ? `Tirar ${game.name} de Jogando Agora` : `Excluir ${game.name}`}
                    className={cn(
                      "cursor-pointer rounded-full text-white/70 transition-colors hover:text-red-400",
                      listView
                        ? "mr-1 grid size-10 shrink-0 place-items-center hover:bg-white/10 sm:mr-3"
                        : "absolute right-3 top-3 bg-black/40 p-1.5 backdrop-blur-sm hover:bg-black/80",
                    )}
                    onPointerDown={handleDelete}
                    onClick={handleDelete}
                  >
                    <LucideTrash size={16} />
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {game.playing_after_finish
                        ? "Tirar este jogo de Jogando Agora?"
                        : "Tem certeza que deseja excluir esse jogo?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {game.playing_after_finish
                        ? "O jogo continuará como finalizado no seu perfil."
                        : "Essa ação não pode ser desfeita."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={(e) => e.stopPropagation()}>
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(game.id);
                      }}
                    >
                      {game.playing_after_finish ? "Tirar da lista" : "Deletar"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
      );
    }

    // Wishlist variant
    return (
      <div
        ref={ref}
        style={{
          ...style,
          background: "linear-gradient(145deg, #575757ff",
        }}
        className={cn(
          baseClasses,
          "w-full h-full p-[1.5px] rounded-[20px] overflow-hidden", // h-full for wishlist to fill grid?
          overlayClasses,
          draggingClasses,
          className,
        )}
        {...props}
      >
        <div className="relative w-full h-full bg-neutral-900 rounded-[18px] overflow-hidden">
          <div
            onClick={() => onClick?.(game)}
            className="w-full h-full relative group/content"
          >
            <img
              src={optimizeCoverUrl(game.cover_url)}
              alt={game.name}
              loading="lazy"
              className="w-full h-full object-cover pointer-events-none transition-transform duration-500 group-hover/content:scale-110"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
            <h3 className="absolute bottom-4 left-4 right-4 text-white font-bold text-lg leading-tight line-clamp-2 pointer-events-none drop-shadow-lg">
              {game.name}
            </h3>
          </div>

          {!isOverlay && onRemove && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  className="absolute top-3 right-3 text-white/70 bg-black/40 hover:bg-black/80 p-1.5 rounded-full backdrop-blur-sm transition-all hover:text-red-400 cursor-pointer"
                  onPointerDown={handleDelete}
                  onClick={handleDelete}
                >
                  <LucideTrash size={16} />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Tem certeza que deseja excluir esse jogo?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Essa ação não pode ser desfeita.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={(e) => e.stopPropagation()}>
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(game.id);
                    }}
                  >
                    Deletar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
    );
  },
);

GameCard.displayName = "GameCard";

// Logic Component (Dnd Wrapper)
interface DraggableGameCardProps extends GameCardProps {
  disabled?: boolean;
}

export function DraggableGameCard({
  game,
  variant,
  onRemove,
  onClick,
  disabled,
  ...props
}: DraggableGameCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: game.id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <GameCard
      ref={setNodeRef}
      style={style}
      game={game}
      variant={variant}
      onRemove={onRemove}
      onClick={onClick}
      isDragging={isDragging}
      disabled={disabled}
      {...attributes}
      {...listeners}
      {...props}
    />
  );
}
