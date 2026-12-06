import React from "react";
import { Newspaper } from "lucide-react";
import type { Team } from "../../types/team";
import { getLocalPaperName, type NewsArticle } from "../../engine/newspaper";

interface Props {
  userTeam: Team;
  seasonYear: number;
  articles: NewsArticle[];
}

const TAG_STYLES: Record<NewsArticle["tag"], string> = {
  PRESEASON: "bg-accent-purple/20 text-accent-purpleLight",
  UPSET: "bg-accent-green/20 text-accent-green",
  THRILLER: "bg-accent-orange/20 text-accent-orange",
  STREAK: "bg-blue-500/20 text-blue-300",
  TOURNAMENT: "bg-yellow-500/20 text-yellow-300",
  RECAP: "bg-zinc-800 text-zinc-300",
  CHAMPIONSHIP: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
};

export const LocalNewspaper: React.FC<Props> = ({
  userTeam,
  seasonYear,
  articles,
}) => {
  const paperName = getLocalPaperName(userTeam);
  const [leadStory, ...archive] = articles;

  return (
    <div className="space-y-4">
      {/* Classic Newspaper Masthead */}
      <div className="bg-bg-card border-y-2 border-zinc-700 rounded-2xl p-4 text-center space-y-1">
        <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
          <Newspaper className="w-3.5 h-3.5 text-accent-purpleLight" />
          Campus Sports Desk · Est. {seasonYear}
        </div>
        <h2 className="text-2xl font-black tracking-tight text-white font-serif">
          {paperName}
        </h2>
        <div className="text-[11px] text-zinc-400">
          {userTeam.name} {userTeam.mascot} ({userTeam.wins}-{userTeam.losses})
          · {userTeam.conferenceId} ({userTeam.tier})
        </div>
      </div>

      {/* Front Page Lead Story */}
      {!leadStory ? (
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
          Play your first game to print the opening edition of {paperName}.
        </div>
      ) : (
        <article className="bg-bg-card border border-zinc-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md ${TAG_STYLES[leadStory.tag]}`}
            >
              {leadStory.tag}
            </span>
            <span className="text-[11px] text-zinc-500 font-semibold">
              {leadStory.dateline}
            </span>
          </div>

          <h3 className="text-lg font-black text-white leading-snug">
            {leadStory.headline}
          </h3>
          <div className="text-xs font-semibold text-accent-purpleLight">
            {leadStory.subhead}
          </div>
          <div className="text-[11px] text-zinc-500 border-b border-zinc-800 pb-2">
            By {leadStory.byline}
          </div>

          <div className="space-y-2.5 text-xs text-zinc-200 leading-relaxed">
            {leadStory.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </article>
      )}

      {/* Earlier Editions Archive */}
      {archive.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">
            Recent Editions ({archive.length})
          </div>
          {archive.map((art) => (
            <div
              key={art.id}
              className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${TAG_STYLES[art.tag]}`}
                >
                  {art.tag}
                </span>
                <span className="text-[10px] text-zinc-500">
                  {art.dateline}
                </span>
              </div>
              <div className="text-sm font-bold text-white leading-snug">
                {art.headline}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {art.paragraphs[0]}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
