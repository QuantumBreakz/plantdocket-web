import { Check, FileText, Search } from "lucide-react";

/**
 * Technical blueprint schematic SVG modelled directly on SmartLogics' ProductMock:
 * 14px blueprint grid, #2b6eb8 industrial linework, dimension ticks, and the signature
 * orange (#e0782a) revision cloud + delta badge showing the exact revision marker.
 */
export function BlueprintDiagram({
  revLabel = "D",
  variant = "floorplan",
}: {
  revLabel?: string;
  variant?: "floorplan" | "wiring" | "policy";
}) {
  return (
    <svg viewBox="0 0 460 250" className="h-auto w-full select-none" aria-hidden="true">
      <defs>
        <pattern id="pd-bp-grid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#2b6eb8" strokeOpacity="0.085" strokeWidth="1" />
        </pattern>
      </defs>

      <rect width="460" height="250" fill="url(#pd-bp-grid)" />

      {/* Sheet registration border + corner crop ticks */}
      <rect x="14" y="12" width="432" height="226" fill="none" stroke="#2b6eb8" strokeOpacity="0.22" strokeWidth="1" />
      <g stroke="#2b6eb8" strokeOpacity="0.45" strokeWidth="1.2">
        <path d="M 14 22 L 14 12 L 24 12 M 436 12 L 446 12 L 446 22 M 14 228 L 14 238 L 24 238 M 436 238 L 446 238 L 446 228" fill="none" />
      </g>

      {variant === "policy" ? (
        <g stroke="#2b6eb8" strokeWidth="1.4" fill="none">
          {/* Controlled policy document schematic */}
          <rect x="78" y="34" width="304" height="182" fill="#ffffff" fillOpacity="0.72" strokeOpacity="0.45" />
          <line x1="78" y1="64" x2="382" y2="64" strokeOpacity="0.35" />
          <rect x="96" y="44" width="110" height="8" rx="1" fill="#2b6eb8" fillOpacity="0.25" stroke="none" />
          <rect x="316" y="44" width="48" height="8" rx="1" fill="#1f7a52" fillOpacity="0.25" stroke="none" />
          {[82, 98, 114, 136, 152, 168, 184].map((y, idx) => (
            <rect
              key={y}
              x="96"
              y={y}
              width={idx === 2 || idx === 6 ? 170 : 268}
              height="6"
              rx="1"
              fill="#101014"
              fillOpacity={idx % 3 === 0 ? "0.18" : "0.09"}
              stroke="none"
            />
          ))}
          {/* Revision cloud around updated clause */}
          <path
            d="M 88 128 C 92 120 104 120 110 126 C 118 119 134 119 142 126 C 152 120 166 120 174 126 C 184 119 200 120 208 126 C 218 120 232 120 240 126 C 250 120 264 120 272 126 C 282 121 296 121 304 127 C 314 121 328 121 336 127 C 346 121 360 122 368 128 C 374 134 374 146 368 154 C 362 162 348 162 340 156 C 330 163 316 162 308 156 C 298 162 284 162 276 156 C 266 162 252 162 244 156 C 234 162 220 162 212 156 C 202 162 188 162 180 156 C 170 162 156 162 148 156 C 138 162 124 162 116 156 C 106 162 94 161 88 154 C 82 146 82 135 88 128 Z"
            stroke="#e0782a"
            strokeWidth="1.5"
            fill="#e0782a"
            fillOpacity="0.06"
          />
          <g transform="translate(362, 114)">
            <polygon points="10,0 20,18 0,18" fill="#e0782a" />
            <text x="10" y="14.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700" fontFamily="monospace">
              {revLabel}
            </text>
          </g>
        </g>
      ) : variant === "wiring" ? (
        <g stroke="#2b6eb8" strokeWidth="1.5" fill="none">
          {/* Electrical panel schematic */}
          <rect x="44" y="38" width="372" height="162" strokeWidth="2.2" fill="#ffffff" fillOpacity="0.45" />
          {/* Busbars */}
          <line x1="68" y1="62" x2="392" y2="62" strokeWidth="2" />
          <line x1="68" y1="74" x2="392" y2="74" strokeWidth="1.4" strokeOpacity="0.7" />
          <line x1="68" y1="86" x2="392" y2="86" strokeWidth="1.4" strokeOpacity="0.5" />
          {/* Breakers & branches */}
          {[104, 176, 248, 320].map((x, idx) => (
            <g key={x}>
              <line x1={x} y1="62" x2={x} y2="112" />
              <rect x={x - 16} y="112" width="32" height="26" fill="#2b6eb8" fillOpacity="0.08" />
              <line x1={x - 8} y1="125" x2={x + 8} y2="125" />
              <line x1={x} y1="138" x2={x} y2="176" />
              <circle cx={x} cy="176" r="4" fill="#ffffff" />
              <text x={x} y="192" textAnchor="middle" fill="#101014" fillOpacity="0.45" fontSize="8.5" fontFamily="monospace" stroke="none">
                CB-0{idx + 1}
              </text>
            </g>
          ))}
          {/* Dimension line */}
          <g stroke="#101014" strokeOpacity="0.35" strokeWidth="1">
            <line x1="44" y1="216" x2="416" y2="216" />
            <line x1="44" y1="211" x2="44" y2="221" />
            <line x1="416" y1="211" x2="416" y2="221" />
          </g>
          <text x="230" y="228" textAnchor="middle" fill="#101014" fillOpacity="0.48" fontSize="9" fontFamily="monospace" stroke="none">
            400V 3-PHASE DISTRIBUTION · PANEL-07
          </text>
          {/* Revision cloud around CB-03 / CB-04 */}
          <path
            d="M 224 102 C 232 92 248 92 256 100 C 266 91 284 91 294 100 C 304 92 320 92 330 100 C 340 94 352 102 350 116 C 358 124 356 142 346 148 C 344 160 328 164 316 156 C 304 164 286 164 276 156 C 264 164 246 164 236 155 C 224 160 214 148 218 136 C 212 126 214 108 224 102 Z"
            stroke="#e0782a"
            strokeWidth="1.6"
            fill="#e0782a"
            fillOpacity="0.06"
          />
          <g transform="translate(342, 86)">
            <polygon points="10,0 20,18 0,18" fill="#e0782a" />
            <text x="10" y="14.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700" fontFamily="monospace">
              {revLabel}
            </text>
          </g>
        </g>
      ) : (
        <g stroke="#2b6eb8" strokeWidth="1.6" fill="none">
          {/* Packing plant floorplan (exact SmartLogics ProductMock lineage) */}
          <rect x="44" y="34" width="372" height="164" strokeWidth="2.3" fill="#ffffff" fillOpacity="0.45" />
          {/* Internal partitions */}
          <line x1="176" y1="34" x2="176" y2="128" />
          <line x1="176" y1="152" x2="176" y2="198" />
          <line x1="302" y1="34" x2="302" y2="198" />
          <line x1="44" y1="118" x2="132" y2="118" />
          <line x1="154" y1="118" x2="176" y2="118" />
          {/* Machinery / conveyor silhouettes */}
          <rect x="64" y="54" width="90" height="40" fill="#2b6eb8" fillOpacity="0.07" />
          <rect x="196" y="54" width="84" height="32" fill="#2b6eb8" fillOpacity="0.07" />
          <rect x="196" y="102" width="84" height="32" fill="#2b6eb8" fillOpacity="0.07" />
          <rect x="322" y="56" width="72" height="118" strokeDasharray="4 3" fill="#2b6eb8" fillOpacity="0.05" />
          {/* Zone labels */}
          <g fill="#101014" fillOpacity="0.42" fontSize="8.5" fontFamily="monospace" stroke="none">
            <text x="109" y="77" textAnchor="middle">LINE A</text>
            <text x="238" y="73" textAnchor="middle">PACKER 01</text>
            <text x="238" y="121" textAnchor="middle">PACKER 02</text>
            <text x="358" y="118" textAnchor="middle">BAY 04</text>
          </g>
          {/* Dimension line */}
          <g stroke="#101014" strokeOpacity="0.35" strokeWidth="1">
            <line x1="44" y1="216" x2="416" y2="216" />
            <line x1="44" y1="211" x2="44" y2="221" />
            <line x1="416" y1="211" x2="416" y2="221" />
          </g>
          <text x="230" y="228" textAnchor="middle" fill="#101014" fillOpacity="0.48" fontSize="9" fontFamily="monospace" stroke="none">
            48.0 m · SCALE 1:100
          </text>
          {/* Signature orange revision cloud + delta badge */}
          <path
            d="M 186 96 C 194 86 210 86 218 94 C 228 85 246 86 254 94 C 266 86 282 88 288 98 C 296 106 296 124 288 134 C 284 146 266 150 254 142 C 244 150 226 150 216 142 C 204 150 188 144 184 132 C 176 122 178 104 186 96 Z"
            stroke="#e0782a"
            strokeWidth="1.6"
            fill="#e0782a"
            fillOpacity="0.06"
          />
          <g transform="translate(282, 78)">
            <polygon points="10,0 20,18 0,18" fill="#e0782a" />
            <text x="10" y="14.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700" fontFamily="monospace">
              {revLabel}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

/**
 * High-craft ProductMock workbench showcase rendered on the /login split screen,
 * embodying the exact 3-pane PlantDocket visual language from SmartLogics.
 */
export function LoginWorkbenchPreview() {
  const docs = [
    { code: "PK-LAY-001", rev: "Rev D", title: "Packing plant floor plan", active: true },
    { code: "EL-PNL-007", rev: "Rev B", title: "Panel-7 wiring diagram", active: false },
    { code: "QA-SOP-014", rev: "Rev C", title: "Line changeover checklist", active: false },
  ];
  const steps = [
    { label: "Drafted", initials: "AK", done: true },
    { label: "Reviewed", initials: "SM", done: true },
    { label: "Approved", initials: "RH", done: true },
  ];

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[3px] border border-black/10 bg-white text-[#101014] shadow-[0_40px_90px_-40px_rgba(16,16,20,0.35)]"
    >
      {/* Window chrome */}
      <div className="flex items-center justify-between gap-3 border-b border-black/10 bg-[#f7f7f5] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
          </div>
          <span className="text-[12px] font-semibold text-ink">PlantDocket</span>
          <span className="hidden text-[11px] text-black/45 sm:inline">Plant North › Floor Plans › Controlled</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-md border border-black/10 bg-white px-2.5 py-1 text-[11px] text-black/40">
          <Search className="h-3 w-3" />
          <span>Search drawings…</span>
        </div>
      </div>

      {/* 3-pane SmartLogics ProductMock layout */}
      <div className="grid sm:grid-cols-[175px_1fr] xl:grid-cols-[175px_1fr_175px]">
        {/* Left pane: document list */}
        <div className="hidden border-r border-black/10 py-2.5 sm:block">
          <p className="px-3.5 pb-1.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-black/40">Drawings</p>
          {docs.map((d) => (
            <div
              key={d.code}
              className={`mx-2 mb-1 flex items-start gap-2 rounded-[3px] px-2.5 py-2 ${
                d.active ? "bg-[#2b6eb8]/[0.08]" : ""
              }`}
            >
              <FileText className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${d.active ? "text-[#2b6eb8]" : "text-black/35"}`} />
              <div className="min-w-0">
                <p className={`truncate text-[11.5px] leading-tight ${d.active ? "font-semibold text-ink" : "font-medium text-black/70"}`}>
                  {d.title}
                </p>
                <p className="mt-0.5 font-mono text-[9.5px] text-black/45">
                  {d.code} · {d.rev}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Center pane: blueprint canvas */}
        <div className="bg-[#f3f6fa] p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
            <span className="font-semibold text-ink">PK-LAY-001 · Packing plant floor plan</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1f8a5b]/12 px-2 py-0.5 text-[10px] font-bold text-[#1f7a52]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1f7a52]" />
              Rev D · Issued for use
            </span>
          </div>
          <BlueprintDiagram revLabel="D" variant="floorplan" />
        </div>

        {/* Right pane: revisions & approval rail */}
        <div className="hidden flex-col justify-between border-l border-black/10 p-3.5 xl:flex">
          <div>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-black/40">Revisions</p>
            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">Rev D</span>
                <span className="font-semibold text-[#1f7a52]">Current</span>
              </div>
              <div className="flex items-center justify-between text-black/40">
                <span className="line-through">Rev C</span>
                <span>Superseded</span>
              </div>
              <div className="flex items-center justify-between text-black/40">
                <span className="line-through">Rev B</span>
                <span>Superseded</span>
              </div>
            </div>

            <p className="mt-5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-black/40">Approval</p>
            <div className="mt-2 space-y-2 text-[11px]">
              {steps.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#2b6eb8] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    {s.label}
                  </span>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/[0.06] text-[9px] font-bold text-black/55">
                    {s.initials}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 border-t border-black/10 pt-2.5 text-[10px] leading-snug text-black/45">
            Immutable bytes · SHA-256 verified before release
          </p>
        </div>
      </div>
    </div>
  );
}
