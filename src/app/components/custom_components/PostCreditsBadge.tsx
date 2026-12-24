import { Clapperboard } from "lucide-react";

export default function PostCreditsBadge() {
  return (
    <span
      title="Finalizado e ainda jogando"
      className="absolute left-2 top-8 inline-flex items-center gap-1 rounded-full border border-violet-300/50 bg-violet-950 px-2 py-0.5 text-[10px] font-semibold text-violet-100"
    >
      <Clapperboard aria-hidden="true" className="size-3" />
      Pós-créditos
    </span>
  );
}
