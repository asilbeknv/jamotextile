/**
 * Flat garment illustrations for the landing page, drawn from the prototype's
 * mockup shapes (prototype/main.html). Each shows a small brand badge where a
 * client's logo would go.
 */

type Shape = "tee" | "hoodie" | "work" | "cap";

const SHAPES: Record<Shape, { body: string; details: string[]; darker?: string[]; reflective?: string[]; badge: [number, number] }> = {
  tee: {
    body: "M104 42 L66 58 L22 108 L54 134 L80 112 L80 266 L220 266 L220 112 L246 134 L278 108 L234 58 L196 42 Q150 62 104 42Z",
    darker: ["M104 42 Q150 84 196 42 Q150 62 104 42Z"],
    details: ["M80 256 L220 256", "M30 100 L58 128", "M270 100 L242 128"],
    badge: [188, 110],
  },
  hoodie: {
    body: "M102 56 L56 80 L22 222 L58 230 L82 136 L82 272 L218 272 L218 136 L242 230 L278 222 L244 80 L198 56 Q150 90 102 56Z",
    darker: ["M118 50 Q150 84 182 50 Q150 30 118 50Z"],
    details: ["M108 216 L192 216 L204 252 L96 252Z", "M140 80 L138 120", "M160 80 L162 120", "M82 258 L218 258"],
    badge: [186, 126],
  },
  work: {
    body: "M100 46 L54 68 L22 232 L60 240 L82 140 L82 276 L218 276 L218 140 L240 240 L278 232 L246 68 L200 46 Q150 70 100 46Z",
    darker: ["M100 46 L128 40 L150 72 L172 40 L200 46 Q150 76 100 46Z"],
    details: ["M150 74 L150 276", "M96 190 L136 190 L136 226 L96 226Z", "M164 190 L204 190 L204 226 L164 226Z"],
    reflective: ["M82 238 L218 238 L218 252 L82 252Z", "M30 196 L66 204 L64 216 L28 208Z", "M270 196 L234 204 L236 216 L272 208Z"],
    badge: [186, 112],
  },
  cap: {
    body: "M62 168 C58 92 100 62 150 62 C200 62 242 92 238 168 Z",
    darker: ["M48 168 Q150 140 252 168 Q248 214 150 218 Q52 214 48 168Z"],
    details: ["M150 64 L150 160", "M106 76 Q96 120 100 162", "M194 76 Q204 120 200 162"],
    badge: [150, 118],
  },
};

export function GarmentArt({ shape, color, className }: { shape: Shape; color: string; className?: string }) {
  const s = SHAPES[shape];
  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-hidden>
      <ellipse cx="150" cy="288" rx="92" ry="7" fill="#000" opacity=".08" />
      <path d={s.body} fill={color} />
      {s.darker?.map((d) => <path key={d} d={d} fill="#000" fillOpacity=".18" />)}
      {s.reflective?.map((d) => <path key={d} d={d} fill="#e6ebef" fillOpacity=".92" />)}
      {s.details.map((d) => (
        <path key={d} d={d} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" strokeDasharray="3 3" />
      ))}
      <g transform={`translate(${s.badge[0]} ${s.badge[1]})`}>
        <circle r="15" fill="#fff" />
        <text y="5.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="15" fill={color}>
          J
        </text>
      </g>
    </svg>
  );
}
