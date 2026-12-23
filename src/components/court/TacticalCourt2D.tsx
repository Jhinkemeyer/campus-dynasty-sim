import React from "react";
import type { LiveGameSession } from "../../types/game";

interface Props {
  session: LiveGameSession;
}

// Half-court offensive/defensive coordinate templates (viewBox 0 0 400 210)
const LEFT_OFFENSE = [
  { x: 130, y: 105 },
  { x: 85, y: 35 },
  { x: 85, y: 175 },
  { x: 45, y: 70 },
  { x: 45, y: 140 },
];
const LEFT_DEFENSE = [
  { x: 112, y: 105 },
  { x: 75, y: 50 },
  { x: 75, y: 160 },
  { x: 35, y: 80 },
  { x: 35, y: 130 },
];
const RIGHT_OFFENSE = [
  { x: 270, y: 105 },
  { x: 315, y: 35 },
  { x: 315, y: 175 },
  { x: 355, y: 70 },
  { x: 355, y: 140 },
];
const RIGHT_DEFENSE = [
  { x: 288, y: 105 },
  { x: 325, y: 50 },
  { x: 325, y: 160 },
  { x: 365, y: 80 },
  { x: 365, y: 130 },
];

export const TacticalCourt2D: React.FC<Props> = ({ session }) => {
  const isHomeOff = session.possession === "home";
  const homeCoords = isHomeOff ? RIGHT_OFFENSE : LEFT_DEFENSE;
  const awayCoords = isHomeOff ? RIGHT_DEFENSE : LEFT_OFFENSE;

  // Add subtle jitter based on possession count so players visibly move each play
  const seed = session.homeStats.possessions + session.awayStats.possessions;
  const jitter = (idx: number) => ((seed * 17 + idx * 31) % 14) - 7;

  const homePlayers = session.homeLineup
    .map((id) => session.homeRoster.find((p) => p.id === id))
    .filter(Boolean);
  const awayPlayers = session.awayLineup
    .map((id) => session.awayRoster.find((p) => p.id === id))
    .filter(Boolean);

  const homeColor = session.homeTeam.primaryColor;

  return (
    <div className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-2 overflow-hidden space-y-1.5">
      <svg
        viewBox="0 0 400 210"
        className="w-full h-auto rounded-xl bg-[#18181f]"
      >
        {/* Court Outline */}
        <rect
          x="10"
          y="10"
          width="380"
          height="190"
          fill="none"
          stroke="#3f3f46"
          strokeWidth="2"
          rx="4"
        />

        {/* Half-Court Line & Home-Tinted Center Circle */}
        <line
          x1="200"
          y1="10"
          x2="200"
          y2="200"
          stroke="#3f3f46"
          strokeWidth="2"
        />
        <circle
          cx="200"
          cy="105"
          r="25"
          fill={homeColor}
          fillOpacity="0.2"
          stroke="#52525b"
          strokeWidth="2"
        />
        <text
          x="200"
          y="109"
          textAnchor="middle"
          fill="#ffffff"
          fillOpacity="0.45"
          fontSize="10"
          fontWeight="900"
          letterSpacing="1"
        >
          {session.homeTeam.abbreviation}
        </text>

        {/* Left Key & 3PT Arc */}
        <rect
          x="10"
          y="68"
          width="68"
          height="74"
          fill={homeColor}
          fillOpacity="0.14"
          stroke="#3f3f46"
          strokeWidth="1.5"
        />
        <path
          d="M 10 28 L 45 28 A 77 77 0 0 1 45 182 L 10 182"
          fill="none"
          stroke="#3f3f46"
          strokeWidth="1.5"
        />
        <circle
          cx="22"
          cy="105"
          r="5"
          fill="none"
          stroke="#f97316"
          strokeWidth="2"
        />

        {/* Right Key & 3PT Arc */}
        <rect
          x="322"
          y="68"
          width="68"
          height="74"
          fill={homeColor}
          fillOpacity="0.14"
          stroke="#3f3f46"
          strokeWidth="1.5"
        />
        <path
          d="M 390 28 L 355 28 A 77 77 0 0 0 355 182 L 390 182"
          fill="none"
          stroke="#3f3f46"
          strokeWidth="1.5"
        />
        <circle
          cx="378"
          cy="105"
          r="5"
          fill="none"
          stroke="#f97316"
          strokeWidth="2"
        />

        {/* Custom Court Name Sideline Signature */}
        {session.homeTeam.courtName && (
          <text
            x="200"
            y="194"
            textAnchor="middle"
            fill="#a1a1aa"
            fillOpacity="0.7"
            fontSize="7.5"
            fontWeight="700"
            letterSpacing="1.5"
          >
            {session.homeTeam.courtName.toUpperCase()}
          </text>
        )}

        {/* Home Team Tokens */}
        {homePlayers.map((p, i) => {
          const cx = homeCoords[i].x + jitter(i);
          const cy = homeCoords[i].y + jitter(i + 5);
          return (
            <g
              key={p!.id}
              className="transition-all duration-500 ease-out"
              transform={`translate(${cx}, ${cy})`}
            >
              <circle
                r="11"
                fill={homeColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                textAnchor="middle"
                dy="3.5"
                fill="#ffffff"
                fontSize="8"
                fontWeight="bold"
              >
                {p!.jerseyNumber}
              </text>
            </g>
          );
        })}

        {/* Away Team Tokens */}
        {awayPlayers.map((p, i) => {
          const cx = awayCoords[i].x + jitter(i + 10);
          const cy = awayCoords[i].y + jitter(i + 15);
          return (
            <g
              key={p!.id}
              className="transition-all duration-500 ease-out"
              transform={`translate(${cx}, ${cy})`}
            >
              <circle
                r="11"
                fill={session.awayTeam.primaryColor}
                stroke="#18181b"
                strokeWidth="1.5"
              />
              <text
                textAnchor="middle"
                dy="3.5"
                fill="#ffffff"
                fontSize="8"
                fontWeight="bold"
              >
                {p!.jerseyNumber}
              </text>
            </g>
          );
        })}

        {/* Basketball Indicator */}
        <circle
          cx={(isHomeOff ? homeCoords[0].x : awayCoords[0].x) + 12}
          cy={(isHomeOff ? homeCoords[0].y : awayCoords[0].y) - 10}
          r="4.5"
          fill="#f97316"
          stroke="#000"
          strokeWidth="1"
          className="transition-all duration-500"
        />
      </svg>
    </div>
  );
};
