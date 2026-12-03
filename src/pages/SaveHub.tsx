import React, { useEffect, useState, useRef } from "react";
import {
  Trophy,
  Plus,
  Play,
  Trash2,
  Download,
  Upload,
  Clock,
} from "lucide-react";
import {
  SAVE_SLOT_IDS,
  listSaveSlots,
  deleteSaveSlot,
  exportSlotToJson,
  importJsonToSlot,
  type SaveSlotId,
  type SaveSlotSummary,
} from "../db/saveSlots";

interface Props {
  onSelectExistingSlot: (slotId: SaveSlotId) => void;
  onStartNewInSlot: (slotId: SaveSlotId) => void;
}

export const SaveHub: React.FC<Props> = ({
  onSelectExistingSlot,
  onStartNewInSlot,
}) => {
  const [slots, setSlots] = useState<Record<
    SaveSlotId,
    SaveSlotSummary | null
  > | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [importTarget, setImportTarget] = useState<SaveSlotId | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSlots = async () => {
    const data = await listSaveSlots();
    setSlots(data);
  };

  useEffect(() => {
    refreshSlots();
  }, []);

  const handleDelete = async (slotId: SaveSlotId, teamName: string) => {
    const confirmed = window.confirm(
      `Delete your ${teamName} dynasty in ${slotId.toUpperCase()}? This cannot be undone.`,
    );
    if (!confirmed) return;
    await deleteSaveSlot(slotId);
    setStatusMsg(`Cleared ${slotId.toUpperCase()}.`);
    refreshSlots();
  };

  const handleTriggerImport = (slotId: SaveSlotId) => {
    setImportTarget(slotId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !importTarget) return;
    const res = await importJsonToSlot(importTarget, file);
    setStatusMsg(
      res.ok
        ? `Imported save into ${importTarget.toUpperCase()}!`
        : res.error || "Import failed.",
    );
    e.target.value = "";
    setImportTarget(null);
    refreshSlots();
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen bg-bg-main text-zinc-100 max-w-lg mx-auto px-4 py-8 space-y-6">
      {/* Hidden JSON File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Title Header */}
      <div className="text-center space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-purple/15 border border-accent-purple/30 text-accent-purpleLight text-xs font-bold uppercase tracking-wider">
          <Trophy className="w-3.5 h-3.5" />
          Campus Dynasty Sim
        </div>
        <h1 className="text-3xl font-black text-white">Select Save Slot</h1>
        <p className="text-xs text-zinc-400">
          5 local offline dynasty slots · Export JSON backups anytime
        </p>
      </div>

      {statusMsg && (
        <div className="bg-accent-purple/15 border border-accent-purple/40 text-accent-purpleLight text-xs font-semibold px-4 py-2.5 rounded-xl text-center">
          {statusMsg}
        </div>
      )}

      {/* 5 Save Slot Cards */}
      <div className="space-y-3">
        {SAVE_SLOT_IDS.map((slotId, index) => {
          const summary = slots?.[slotId];

          if (!summary) {
            return (
              <div
                key={slotId}
                className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Slot {index + 1} · Empty
                  </div>
                  <div className="text-sm font-semibold text-zinc-300 mt-0.5">
                    Ready for a new coaching career
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleTriggerImport(slotId)}
                    title="Import JSON Save"
                    className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-white transition"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onStartNewInSlot(slotId)}
                    className="px-4 py-2.5 rounded-xl bg-accent-purple hover:bg-accent-purpleLight text-white text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Plus className="w-4 h-4" />
                    New Dynasty
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={slotId}
              className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3 hover:border-accent-purple/50 transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0 border border-white/10"
                    style={{ backgroundColor: summary.teamColor }}
                  >
                    {summary.teamAbbr}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">
                        {summary.teamName}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">
                        {summary.tier}
                      </span>
                      <span className="text-[10px] text-accent-purpleLight font-bold">
                        {summary.seasonYear}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Coach {summary.coachName} · Season {summary.wins}-
                      {summary.losses} (Career {summary.careerWins}-
                      {summary.careerLosses})
                    </div>
                    <div className="text-[10px] text-zinc-500 flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      Slot {index + 1} · Saved {formatTime(summary.updatedAt)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Row */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70 gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => exportSlotToJson(slotId)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-[11px] font-semibold text-zinc-300 flex items-center gap-1 transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Export
                  </button>
                  <button
                    onClick={() => handleTriggerImport(slotId)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-[11px] font-semibold text-zinc-300 flex items-center gap-1 transition"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import
                  </button>
                  <button
                    onClick={() => handleDelete(slotId, summary.teamName)}
                    className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-accent-red/60 text-zinc-500 hover:text-accent-red transition"
                    title="Delete Save"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => onSelectExistingSlot(slotId)}
                  className="px-4 py-2 rounded-xl bg-accent-green hover:bg-green-400 text-zinc-950 font-black text-xs flex items-center gap-1.5 transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Load Dynasty
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
