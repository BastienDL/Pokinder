window.TYPE_COLORS = {
  "Plante": "#2ca85c",
  "Normal": "#8b8d98",
  "Ténèbres": "#4c3f57",
  "Dragon": "#5b4fe9",
  "Eau": "#2589f5",
  "Électrik": "#eab308",
  "Spectre": "#6e48aa",
  "Acier": "#64748b",
  "Feu": "#ef5336",
  "Fée": "#e879b9"
};

function svgUri(svg) {
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg.trim());
}

// 1. Kangolésia (Face + Dos)
const KANGOLESIA_FRONT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <radialGradient id="kb" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#5b54c2"/><stop offset="100%" stop-color="#251d5c"/></radialGradient>
    <radialGradient id="kp" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ff4d5a"/><stop offset="100%" stop-color="#b91c2c"/></radialGradient>
  </defs>
  <path d="M262 290 C328 295 348 250 330 218" fill="none" stroke="#2f276e" stroke-width="24" stroke-linecap="round"/>
  <circle cx="330" cy="212" r="22" fill="url(#kp)"/>
  <ellipse cx="122" cy="214" rx="46" ry="24" transform="rotate(-18 122 214)" fill="url(#kp)"/>
  <circle cx="105" cy="212" r="5" fill="#fff"/><circle cx="132" cy="206" r="4" fill="#fff"/>
  <ellipse cx="278" cy="214" rx="46" ry="24" transform="rotate(18 278 214)" fill="url(#kp)"/>
  <circle cx="292" cy="210" r="5" fill="#fff"/><circle cx="268" cy="206" r="4" fill="#fff"/>
  <ellipse cx="164" cy="116" rx="16" ry="34" transform="rotate(-18 164 116)" fill="#22a854"/>
  <ellipse cx="236" cy="116" rx="16" ry="34" transform="rotate(18 236 116)" fill="#22a854"/>
  <ellipse cx="200" cy="272" rx="76" ry="82" fill="url(#kb)"/>
  <circle cx="200" cy="164" r="48" fill="url(#kb)"/>
  <circle cx="176" cy="158" r="9" fill="#fbbf24"/><circle cx="176" cy="158" r="4.5" fill="#0f172a"/>
  <circle cx="224" cy="158" r="9" fill="#fbbf24"/><circle cx="224" cy="158" r="4.5" fill="#0f172a"/>
  <path d="M184 180 Q200 192 216 180" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M148 276 Q200 342 252 276 Q200 296 148 276 Z" fill="url(#kp)"/>
  <circle cx="176" cy="300" r="4.5" fill="#fff"/><circle cx="224" cy="300" r="4.5" fill="#fff"/>
  <circle cx="200" cy="270" r="22" fill="#4f46e5"/>
  <path d="M192 246 L200 232 L208 246 Z" fill="#ef4444"/>
  <circle cx="192" cy="268" r="3.5" fill="#fff"/><circle cx="208" cy="268" r="3.5" fill="#fff"/>
</svg>`);

const KANGOLESIA_BACK = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <radialGradient id="kb2" cx="50%" cy="35%" r="70%"><stop offset="0%" stop-color="#4e47b5"/><stop offset="100%" stop-color="#1e174a"/></radialGradient>
    <radialGradient id="kp2" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#ff4d5a"/><stop offset="100%" stop-color="#a81827"/></radialGradient>
  </defs>
  <ellipse cx="164" cy="112" rx="16" ry="34" transform="rotate(-18 164 112)" fill="#1c8f47"/>
  <ellipse cx="236" cy="112" rx="16" ry="34" transform="rotate(18 236 112)" fill="#1c8f47"/>
  <ellipse cx="200" cy="270" rx="76" ry="82" fill="url(#kb2)"/>
  <circle cx="200" cy="162" r="46" fill="url(#kb2)"/>
  <!-- Feuillage dorsal + collerette Rafflesia -->
  <ellipse cx="136" cy="212" rx="52" ry="26" transform="rotate(-16 136 212)" fill="url(#kp2)"/>
  <ellipse cx="264" cy="212" rx="52" ry="26" transform="rotate(16 264 212)" fill="url(#kp2)"/>
  <ellipse cx="200" cy="204" rx="46" ry="24" fill="url(#kp2)"/>
  <circle cx="134" cy="210" r="5" fill="#fff"/><circle cx="266" cy="210" r="5" fill="#fff"/><circle cx="200" cy="202" r="5" fill="#fff"/>
  <path d="M150 232 L200 284 L250 232 L200 250 Z" fill="#1f9d50"/>
  <path d="M164 258 L200 304 L236 258 L200 272 Z" fill="#15803d"/>
  <!-- Queue-bulbe au premier plan -->
  <path d="M200 318 C135 335 90 305 88 262" fill="none" stroke="#2d2568" stroke-width="26" stroke-linecap="round"/>
  <circle cx="88" cy="252" r="24" fill="url(#kp2)"/>
  <path d="M72 262 L88 278 L104 262 Z" fill="#16a34a"/>
</svg>`);

// 2. Noctégon (Face + Dos)
const NOCTEGON_FRONT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="nb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2d3446"/><stop offset="100%" stop-color="#11141d"/></linearGradient>
  </defs>
  <!-- Ailes vert menthe -->
  <path d="M155 198 L54 148 L72 240 L122 224 L152 244 Z" fill="#7be8c6" stroke="#1b202c" stroke-width="7" stroke-linejoin="round"/>
  <path d="M245 198 L346 148 L328 240 L278 224 L248 244 Z" fill="#7be8c6" stroke="#1b202c" stroke-width="7" stroke-linejoin="round"/>
  <!-- Queue à 3 plumes -->
  <path d="M232 308 Q305 312 325 256" fill="none" stroke="#1b202c" stroke-width="20" stroke-linecap="round"/>
  <path d="M286 286 L296 299" stroke="#facc15" stroke-width="8"/>
  <ellipse cx="328" cy="240" rx="12" ry="26" transform="rotate(14 328 240)" fill="#1b202c" stroke="#facc15" stroke-width="4"/>
  <ellipse cx="344" cy="254" rx="10" ry="22" transform="rotate(42 344 254)" fill="#1b202c" stroke="#facc15" stroke-width="4"/>
  <!-- Oreilles Noctali -->
  <ellipse cx="158" cy="92" rx="18" ry="52" transform="rotate(-22 158 92)" fill="url(#nb)"/>
  <path d="M140 76 L167 66" stroke="#facc15" stroke-width="10"/>
  <ellipse cx="242" cy="92" rx="18" ry="52" transform="rotate(22 242 92)" fill="url(#nb)"/>
  <path d="M233 66 L260 76" stroke="#facc15" stroke-width="10"/>
  <!-- Corps + ventre menthe -->
  <ellipse cx="200" cy="272" rx="54" ry="76" fill="url(#nb)"/>
  <ellipse cx="200" cy="274" rx="30" ry="58" fill="#8df0d2"/>
  <!-- Croissant doré -->
  <path d="M196 226 A18 18 0 1 0 218 248 A14 14 0 1 1 196 226 Z" fill="#fbbf24"/>
  <!-- Tête -->
  <circle cx="200" cy="162" r="52" fill="url(#nb)"/>
  <ellipse cx="200" cy="186" rx="34" ry="18" fill="#8df0d2"/>
  <circle cx="200" cy="134" r="11" fill="none" stroke="#facc15" stroke-width="5"/>
  <!-- Lentilles rouges Libégon -->
  <ellipse cx="176" cy="164" rx="18" ry="14" fill="rgba(239,68,68,0.82)" stroke="#7f1d1d" stroke-width="3"/>
  <ellipse cx="224" cy="164" rx="18" ry="14" fill="rgba(239,68,68,0.82)" stroke="#7f1d1d" stroke-width="3"/>
  <circle cx="178" cy="164" r="6" fill="#fde047"/><circle cx="222" cy="164" r="6" fill="#fde047"/>
  <path d="M188 190 Q200 198 212 190" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
</svg>`);

const NOCTEGON_BACK = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="nb2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#272e40"/><stop offset="100%" stop-color="#0e111a"/></linearGradient>
  </defs>
  <ellipse cx="158" cy="92" rx="18" ry="52" transform="rotate(-22 158 92)" fill="url(#nb2)"/>
  <path d="M140 76 L167 66" stroke="#facc15" stroke-width="10"/>
  <ellipse cx="242" cy="92" rx="18" ry="52" transform="rotate(22 242 92)" fill="url(#nb2)"/>
  <path d="M233 66 L260 76" stroke="#facc15" stroke-width="10"/>
  <ellipse cx="200" cy="272" rx="54" ry="76" fill="url(#nb2)"/>
  <circle cx="200" cy="162" r="50" fill="url(#nb2)"/>
  <!-- Ailes déployées vue arrière -->
  <path d="M174 202 L54 148 L72 240 L122 224 L168 248 Z" fill="#6de3bf" stroke="#171c27" stroke-width="7" stroke-linejoin="round"/>
  <path d="M226 202 L346 148 L328 240 L278 224 L232 248 Z" fill="#6de3bf" stroke="#171c27" stroke-width="7" stroke-linejoin="round"/>
  <!-- Queue vue dos au premier plan -->
  <path d="M196 312 Q115 322 86 260" fill="none" stroke="#171c27" stroke-width="22" stroke-linecap="round"/>
  <path d="M124 294 L112 308" stroke="#facc15" stroke-width="9"/>
  <ellipse cx="82" cy="242" rx="13" ry="28" transform="rotate(-18 82 242)" fill="#171c27" stroke="#facc15" stroke-width="4"/>
  <ellipse cx="64" cy="258" rx="11" ry="22" transform="rotate(-48 64 258)" fill="#171c27" stroke="#facc15" stroke-width="4"/>
</svg>`);

// 3. Pharalass (Face + Dos)
const PHARALASS_FRONT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="py" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="100%" stop-color="#eab308"/></linearGradient>
    <radialGradient id="pl" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient>
  </defs>
  <!-- Queue Pharamp -->
  <path d="M276 286 Q344 276 340 198" fill="none" stroke="#eab308" stroke-width="22" stroke-linecap="round"/>
  <path d="M322 244 L344 244 M326 220 L347 220" stroke="#1f2937" stroke-width="9"/>
  <circle cx="338" cy="186" r="18" fill="#ef4444" stroke="#fca5a5" stroke-width="3"/>
  <!-- Carapace phare -->
  <path d="M168 258 C178 192 278 192 292 258 Z" fill="#0f766e" stroke="#b48a3c" stroke-width="10"/>
  <ellipse cx="230" cy="200" rx="28" ry="22" fill="url(#pl)" stroke="#b48a3c" stroke-width="5"/>
  <!-- Corps + Nageoires -->
  <ellipse cx="204" cy="282" rx="92" ry="44" fill="url(#py)"/>
  <ellipse cx="116" cy="306" rx="46" ry="15" transform="rotate(-18 116 306)" fill="#0284c7"/>
  <ellipse cx="222" cy="322" rx="54" ry="18" transform="rotate(14 222 322)" fill="#0284c7"/>
  <!-- Long cou -->
  <path d="M148 278 Q128 205 144 134" fill="none" stroke="url(#py)" stroke-width="46" stroke-linecap="round"/>
  <path d="M122 228 L164 228 M120 206 L162 206" stroke="#1f2937" stroke-width="9"/>
  <!-- Cornes rayées -->
  <path d="M126 118 Q94 74 114 58 Q134 56 132 82" fill="none" stroke="#eab308" stroke-width="18" stroke-linecap="round"/>
  <path d="M106 86 L124 94" stroke="#1f2937" stroke-width="8"/>
  <!-- Tête -->
  <ellipse cx="156" cy="134" rx="40" ry="30" fill="url(#py)"/>
  <polygon points="164,106 176,120 164,132 152,120" fill="#ef4444"/>
  <circle cx="144" cy="132" r="8" fill="#0369a1"/><circle cx="146" cy="130" r="3" fill="#fff"/>
  <path d="M150 148 Q170 156 186 144" fill="none" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
</svg>`);

const PHARALASS_BACK = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="py2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient>
    <radialGradient id="pl2" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient>
  </defs>
  <!-- Cou vu de l'arrière -->
  <path d="M242 260 Q258 190 246 128" fill="none" stroke="url(#py2)" stroke-width="44" stroke-linecap="round"/>
  <path d="M224 212 L266 212 M226 190 L268 190" stroke="#1f2937" stroke-width="9"/>
  <ellipse cx="240" cy="124" rx="34" ry="26" fill="url(#py2)"/>
  <path d="M262 112 Q292 70 272 56" fill="none" stroke="#eab308" stroke-width="18" stroke-linecap="round"/>
  <path d="M268 82 L286 90" stroke="#1f2937" stroke-width="8"/>
  <!-- Corps + Nageoires arrière -->
  <ellipse cx="196" cy="282" rx="92" ry="44" fill="url(#py2)"/>
  <ellipse cx="284" cy="306" rx="46" ry="15" transform="rotate(18 284 306)" fill="#0284c7"/>
  <ellipse cx="176" cy="322" rx="54" ry="18" transform="rotate(-14 176 322)" fill="#0284c7"/>
  <!-- Carapace phare bien visible de dos -->
  <path d="M108 266 C122 184 242 184 256 266 Z" fill="#0f766e" stroke="#b48a3c" stroke-width="10"/>
  <path d="M182 198 L182 266 M142 214 L152 266 M222 214 L212 266" stroke="#b48a3c" stroke-width="6"/>
  <ellipse cx="182" cy="192" rx="30" ry="22" fill="url(#pl2)" stroke="#b48a3c" stroke-width="5"/>
  <!-- Queue Pharamp au premier plan gauche -->
  <path d="M132 288 Q68 272 72 192" fill="none" stroke="#eab308" stroke-width="24" stroke-linecap="round"/>
  <path d="M62 238 L86 238 M61 214 L84 214" stroke="#1f2937" stroke-width="9"/>
  <circle cx="74" cy="180" r="19" fill="#ef4444" stroke="#fca5a5" stroke-width="3"/>
</svg>`);

// 4. Ectoyox (Face + Dos)
const ECTOYOX_FRONT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <ellipse cx="134" cy="252" rx="48" ry="16" transform="rotate(-28 134 252)" fill="rgba(226,232,240,0.55)" stroke="#a78bfa" stroke-width="3"/>
  <ellipse cx="266" cy="252" rx="48" ry="16" transform="rotate(28 266 252)" fill="rgba(226,232,240,0.55)" stroke="#a78bfa" stroke-width="3"/>
  <!-- Pinces -->
  <circle cx="96" cy="184" r="38" fill="#be123c" stroke="#4c1d95" stroke-width="6"/>
  <ellipse cx="86" cy="184" rx="10" ry="16" fill="#d8b4fe"/>
  <circle cx="304" cy="184" r="38" fill="#be123c" stroke="#4c1d95" stroke-width="6"/>
  <ellipse cx="314" cy="184" rx="10" ry="16" fill="#d8b4fe"/>
  <!-- Torse -->
  <path d="M164 204 L236 204 L222 288 L178 288 Z" fill="#be123c" stroke="#3b0764" stroke-width="5"/>
  <polygon points="200,224 216,240 200,258 184,240" fill="#c084fc"/>
  <!-- Crêtes + Tête -->
  <polygon points="154,122 140,62 178,104" fill="#6d28d9"/>
  <polygon points="184,104 200,48 216,104" fill="#6d28d9"/>
  <polygon points="246,122 260,62 222,104" fill="#6d28d9"/>
  <circle cx="200" cy="150" r="48" fill="#581c87"/>
  <ellipse cx="180" cy="144" rx="14" ry="10" fill="#ef4444"/><ellipse cx="220" cy="144" rx="14" ry="10" fill="#ef4444"/>
  <path d="M170 168 Q200 186 230 168 Q200 176 170 168 Z" fill="#ffffff"/>
</svg>`);

const ECTOYOX_BACK = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <polygon points="154,122 140,62 178,104" fill="#5b21b6"/>
  <polygon points="184,104 200,48 216,104" fill="#5b21b6"/>
  <polygon points="246,122 260,62 222,104" fill="#5b21b6"/>
  <circle cx="200" cy="148" r="46" fill="#4c1d95"/>
  <circle cx="96" cy="184" r="36" fill="#9f1239" stroke="#3b0764" stroke-width="6"/>
  <circle cx="304" cy="184" r="36" fill="#9f1239" stroke="#3b0764" stroke-width="6"/>
  <!-- Dos blindé + pointes dorsales + ailes -->
  <path d="M164 202 L236 202 L226 306 L174 306 Z" fill="#9f1239" stroke="#3b0764" stroke-width="5"/>
  <polygon points="200,192 212,216 188,216" fill="#6d28d9"/>
  <polygon points="200,224 214,250 186,250" fill="#6d28d9"/>
  <ellipse cx="136" cy="264" rx="56" ry="18" transform="rotate(-32 136 264)" fill="rgba(226,232,240,0.68)" stroke="#a78bfa" stroke-width="3"/>
  <ellipse cx="264" cy="264" rx="56" ry="18" transform="rotate(32 264 264)" fill="rgba(226,232,240,0.68)" stroke="#a78bfa" stroke-width="3"/>
</svg>`);

// 5. Pikalosse (Face + Dos)
const PIKALOSSE_FRONT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <path d="M148 190 L58 148 L74 236 L142 228 Z" fill="#14b8a6" stroke="#d97706" stroke-width="8" stroke-linejoin="round"/>
  <path d="M252 190 L342 148 L326 236 L258 228 Z" fill="#14b8a6" stroke="#d97706" stroke-width="8" stroke-linejoin="round"/>
  <!-- Queue éclair -->
  <polygon points="256,288 308,266 296,236 350,206 330,264 282,292" fill="#facc15" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
  <!-- Oreilles + Antennes -->
  <ellipse cx="152" cy="100" rx="16" ry="44" transform="rotate(-24 152 100)" fill="#fbbf24"/>
  <path d="M130 62 L152 54 L156 76 L136 82 Z" fill="#1f2937"/>
  <ellipse cx="248" cy="100" rx="16" ry="44" transform="rotate(24 248 100)" fill="#fbbf24"/>
  <path d="M248 54 L270 62 L264 82 L244 76 Z" fill="#1f2937"/>
  <!-- Corps + Ventre crème -->
  <ellipse cx="200" cy="274" rx="68" ry="76" fill="#f59e0b"/>
  <ellipse cx="200" cy="282" rx="44" ry="58" fill="#fef3c7"/>
  <circle cx="200" cy="166" r="52" fill="#fbbf24"/>
  <circle cx="164" cy="178" r="11" fill="#ef4444"/><circle cx="236" cy="178" r="11" fill="#ef4444"/>
  <circle cx="178" cy="160" r="8" fill="#1f2937"/><circle cx="222" cy="160" r="8" fill="#1f2937"/>
  <path d="M188 182 Q200 194 212 182" fill="none" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
</svg>`);

const PIKALOSSE_BACK = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <ellipse cx="152" cy="100" rx="16" ry="44" transform="rotate(-24 152 100)" fill="#f59e0b"/>
  <path d="M130 62 L152 54 L156 76 L136 82 Z" fill="#1f2937"/>
  <ellipse cx="248" cy="100" rx="16" ry="44" transform="rotate(24 248 100)" fill="#f59e0b"/>
  <path d="M248 54 L270 62 L264 82 L244 76 Z" fill="#1f2937"/>
  <ellipse cx="200" cy="274" rx="68" ry="76" fill="#f59e0b"/>
  <circle cx="200" cy="166" r="50" fill="#f59e0b"/>
  <!-- Rayures brunes dos Pikachu -->
  <rect x="160" y="246" width="80" height="14" rx="7" fill="#78350f"/>
  <rect x="166" y="274" width="68" height="14" rx="7" fill="#78350f"/>
  <!-- Ailes vues de dos -->
  <path d="M162 204 L58 148 L74 236 L146 228 Z" fill="#d97706" stroke="#92400e" stroke-width="6" stroke-linejoin="round"/>
  <path d="M238 204 L342 148 L326 236 L254 228 Z" fill="#d97706" stroke="#92400e" stroke-width="6" stroke-linejoin="round"/>
  <!-- Queue éclair au premier plan -->
  <polygon points="184,312 108,292 122,256 68,224 94,284 158,322" fill="#facc15" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
</svg>`);

window.DEMO_DECK = [
  {
    id: "kangolesia-001",
    name: "Kangolésia",
    parents: ["Kangourex", "Rafflesia"],
    types: ["Plante", "Normal"],
    category: "Pokémon Marsupial Floral",
    signature_move: "Pollen Maternel",
    fx_color: "#4ade80",
    lore: "Protège son petit dans un calice de pétales charnus. En combat, sa queue-bulbe frappe le sol en libérant un nuage de spores dorées.",
    stats: { PV: 105, ATK: 95, DEF: 90, "ATK S": 95, "DEF S": 85, VIT: 70 },
    image_front: KANGOLESIA_FRONT,
    image_back: KANGOLESIA_BACK,
    animation_gif: null,
    prompts: {
      front: "Official 3D CGI render Super Smash Bros. Ultimate style, solid #FFFFFF background, no shadow. Stylized bipedal plant-marsupial creature with smooth indigo skin, crimson white-spotted petals forming a belly calyx pouch with a small baby wearing a red bud, leafy shoulder collar, and floral bulb tail.",
      back: "True back three-quarter battle view (player side, head in lost profile) of the exact same creature on solid #FFFFFF background, showing back leaves, crimson shoulder petals and floral bulb tail.",
      gif: "3-second 3D attack animation on pure #000000 background: creature slams its floral bulb tail forward and releases a swirling burst of glowing golden spores."
    }
  },
  {
    id: "noctegon-002",
    name: "Noctégon",
    parents: ["Noctali", "Libégon"],
    types: ["Ténèbres", "Dragon"],
    category: "Pokémon Mirage Lunaire",
    signature_move: "Éclipse de Sable",
    fx_color: "#facc15",
    lore: "Plane silencieusement au-dessus des dunes nocturnes. Son croissant doré capte la lueur lunaire pour aveugler ses adversaires.",
    stats: { PV: 85, ATK: 90, DEF: 95, "ATK S": 95, "DEF S": 105, VIT: 100 },
    image_front: NOCTEGON_FRONT,
    image_back: NOCTEGON_BACK,
    animation_gif: null,
    prompts: {
      front: "Official 3D CGI render Super Smash Bros. Ultimate style, solid #FFFFFF background, no shadow. Cohesive bipedal lunar-dragon fox with velvety midnight-black body, pastel mint underbelly and diamond wings, glowing golden rings, ruby goggle-lenses, and golden chest crescent.",
      back: "True back three-quarter battle view (player side, lost profile) of the exact same creature on solid #FFFFFF background, showing back of diamond mint wings and three-plume tail.",
      gif: "3-second 3D attack animation on pure #000000 background: golden rings and chest crescent glow brightly, wings flare out and launch a swirling crescent wave of golden lunar energy."
    }
  },
  {
    id: "pharalass-003",
    name: "Pharalass",
    parents: ["Lokhlass", "Pharamp"],
    types: ["Eau", "Électrik"],
    category: "Pokémon Phare Marin",
    signature_move: "Faisceau des Abysses",
    fx_color: "#38bdf8",
    lore: "Guide les navires dans la brume grâce au dôme de cristal ambré enchâssé dans sa carapace océanique.",
    stats: { PV: 115, ATK: 80, DEF: 85, "ATK S": 105, "DEF S": 95, VIT: 60 },
    image_front: PHARALASS_FRONT,
    image_back: PHARALASS_BACK,
    animation_gif: null,
    prompts: {
      front: "Official 3D CGI render Super Smash Bros. Ultimate style, solid #FFFFFF background, no shadow. Aquatic lighthouse-plesiosaur with warm golden-yellow body, cerulean flipper tips, charcoal neck rings, ruby forehead and tail orbs, and deep-teal shell topped with glowing amber lighthouse dome.",
      back: "True back three-quarter battle view (player side, lost profile) of the exact same creature on solid #FFFFFF background, showcasing the teal lighthouse shell, amber dome and ringed ruby tail.",
      gif: "3-second 3D attack animation on pure #000000 background: ruby orbs and amber lighthouse dome blaze as crackling golden electricity and a pressurized water beam fire forward."
    }
  },
  {
    id: "ectoyox-004",
    name: "Ectoyox",
    parents: ["Ectoplasma", "Cizayox"],
    types: ["Spectre", "Acier"],
    category: "Pokémon Pince Fantôme",
    signature_move: "Pince Spectrale",
    fx_color: "#c084fc",
    lore: "Frappe en un éclair à travers les ombres. Ses pinces carmin absorbent la chaleur avant chaque taillade croisée.",
    stats: { PV: 70, ATK: 115, DEF: 85, "ATK S": 100, "DEF S": 80, VIT: 95 },
    image_front: ECTOYOX_FRONT,
    image_back: ECTOYOX_BACK,
    animation_gif: null,
    prompts: {
      front: "Official 3D CGI render Super Smash Bros. Ultimate style, solid #FFFFFF background, no shadow. Stylized spectral-steel mantis creature with smooth plum-violet and crimson carapace, mischievous white grin, ruby eyes, rounded pincers with lavender eye-spots, and translucent wings.",
      back: "True back three-quarter battle view (player side, lost profile) of the exact same creature on solid #FFFFFF background, showing three head crests, dorsal shadow spikes and translucent wings.",
      gif: "3-second 3D attack animation on pure #000000 background: wings buzz rapidly, pincers ignite with purple spectral fire and unleash a fast glowing X-slash."
    }
  },
  {
    id: "pikalosse-005",
    name: "Pikalosse",
    parents: ["Pikachu", "Dracolosse"],
    types: ["Électrik", "Dragon"],
    category: "Pokémon Dragon Foudre",
    signature_move: "Draco-Tonnerre",
    fx_color: "#fbbf24",
    lore: "Malgré sa rondeur rassurante, il fend les nuages d'orage à vitesse supersonique en chargeant sa queue-éclair.",
    stats: { PV: 88, ATK: 102, DEF: 82, "ATK S": 98, "DEF S": 90, VIT: 105 },
    image_front: PIKALOSSE_FRONT,
    image_back: PIKALOSSE_BACK,
    animation_gif: null,
    prompts: {
      front: "Official 3D CGI render Super Smash Bros. Ultimate style, solid #FFFFFF background, no shadow. Plump stylized bipedal dragon-rodent with smooth golden-ochre skin, cream ribbed belly, red electric cheeks, teal-gold dragon wings, and muscular lightning-fin tail.",
      back: "True back three-quarter battle view (player side, lost profile) of the exact same creature on solid #FFFFFF background, showing brown back stripes, dragon wings and lightning-fin tail.",
      gif: "3-second 3D attack animation on pure #000000 background: red cheeks spark violently and golden-blue lightning arcs erupt around its wings and tail."
    }
  }
];
