import fs from 'node:fs';
import path from 'node:path';

const SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif";
const MONO =
  "'JetBrains Mono', 'Cascadia Code', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const KEIJ_BLUE_NIGHT = {
  '.': null,
  '0': '#0d121e',
  '1': '#1c3462',
  '2': '#386cd6',
  '3': '#72a7ff',
  '4': '#e8f1ff',
};

const KEIJ_BLUE_DAY = {
  '.': null,
  '0': '#0d121e',
  '1': '#1a3263',
  '2': '#255bfa',
  '3': '#5b94ff',
  '4': '#ffffff',
};

export function formatCount(value) {
  if (value < 1000) return String(value);
  return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`;
}

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cornerScrews(w, h, inset = 12, fill = '#3c4048') {
  const pts = [
    [inset, inset],
    [w - inset, inset],
    [inset, h - inset],
    [w - inset, h - inset],
  ];
  return pts
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.8" fill="${fill}"/>`)
    .join('\n    ');
}

/**
 * Renders a 2D ASCII pixel matrix into merged horizontal <rect> elements
 * for compact, crisp pixel-art SVGs.
 */
function renderPixelGrid(rows, palette, originX, originY, scale = 4) {
  const rects = [];
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const fill = palette[ch];
      if (!fill) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) {
        run++;
      }
      rects.push(
        `<rect x="${originX + x * scale}" y="${originY + y * scale}" width="${
          run * scale
        }" height="${scale}" fill="${fill}"/>`
      );
      x += run;
    }
  }
  return rects.join('\n      ');
}

function clockHandEndpoint(cx, cy, angleDeg, length) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: (cx + Math.cos(rad) * length).toFixed(1),
    y: (cy + Math.sin(rad) * length).toFixed(1),
  };
}

// ============================================================================
// 1. assets/hero-room.svg (840 x 310)
// ============================================================================
function buildHeroRoomSvg(mode, clockHour, clockMinute) {
  const W = 840;
  const H = 310;
  const isDay = mode === 'day';

  const resolvedHour = Number.isFinite(clockHour) ? clockHour : isDay ? 9 : 22;
  const resolvedMinute = Number.isFinite(clockMinute) ? clockMinute : 10;

  // Clock hands around center (760, 52)
  const hourAngle = ((resolvedHour % 12) + resolvedMinute / 60) * 30;
  const minuteAngle = resolvedMinute * 6;
  const hourPt = clockHandEndpoint(760, 52, hourAngle, 10.5);
  const minPt = clockHandEndpoint(760, 52, minuteAngle, 14.5);

  // Wall stripes
  const wallStripes = [];
  for (let x = 0; x < W; x += 20) {
    const idx = x / 20;
    const fill = isDay
      ? idx % 2 === 0
        ? '#e8edf5'
        : '#dfe6f1'
      : idx % 2 === 0
      ? '#121622'
      : '#161b29';
    wallStripes.push(`<rect x="${x}" y="0" width="20" height="224" fill="${fill}"/>`);
  }

  // Floor wood planks (y=232..310)
  const floorPlanks = [];
  const plankColors = isDay
    ? ['#b98e62', '#c99f72', '#a67c52', '#c2976b', '#b2865a', '#c99f72', '#a67c52']
    : ['#2b1f18', '#33241c', '#3a2a20', '#2e2119', '#463327', '#35261d', '#2b1f18'];
  const seamColor = isDay ? '#8f6841' : '#1b130e';
  const jointHighlight = isDay ? '#dfb98e' : '#4f3a2c';
  const jointOpacity = isDay ? '0.45' : '0.35';

  for (let row = 0; row < 7; row++) {
    const py = 232 + row * 12;
    const fill = plankColors[row % plankColors.length];
    floorPlanks.push(`<rect x="0" y="${py}" width="${W}" height="10" fill="${fill}"/>`);
    floorPlanks.push(`<rect x="0" y="${py + 10}" width="${W}" height="2" fill="${seamColor}"/>`);
    const offset = (row % 3) * 44 + 28;
    for (let jx = offset; jx < W; jx += 132) {
      floorPlanks.push(`<rect x="${jx}" y="${py}" width="2" height="10" fill="${seamColor}"/>`);
      floorPlanks.push(
        `<rect x="${jx + 2}" y="${py}" width="2" height="10" fill="${jointHighlight}" opacity="${jointOpacity}"/>`
      );
    }
  }

  // Pixel nameplate letters: KEIJ. (7 rows tall, 4px cell)
  const nameplateGrid = [
    'K...K..EEEE..III....JJ....',
    'K..K...E......I......J....',
    'K.K....E......I......J....',
    'KK.....EEE....I......J....',
    'K.K....E......I......J....',
    'K..K...E......I...J..J..DB',
    'K...K..EEEE..III...JJ...BB',
  ];
  const nameplatePalette = {
    '.': null,
    K: '#101114',
    E: '#101114',
    I: '#101114',
    J: '#101114',
    B: '#255bfa',
    D: '#72a7ff',
  };

  // Night crescent moon (8x8 at 4px)
  const moonGrid = [
    '...YY...',
    '..YHH...',
    '.YH.....',
    '.YH.....',
    '.YH.....',
    '.YHY....',
    '..YYYY..',
    '...YY...',
  ];
  const moonPalette = { '.': null, Y: '#f2d983', H: '#fff6cc' };

  // Day pixel sun (8x8 at 4px)
  const sunGrid = [
    '..YYYY..',
    '.YHHHHY.',
    'YHHHHHHY',
    'YHHWWWHY',
    'YHHWWWHY',
    'YHHHHHHY',
    '.YHHHHY.',
    '..YYYY..',
  ];
  const sunPalette = { '.': null, Y: '#f5b942', H: '#ffd166', W: '#fff3b0' };

  // Pixel clouds (at 4px)
  const cloud1Grid = ['..LLL...', '.LLLLL..', 'DDDDDDDD'];
  const cloud2Grid = ['.LLL..', 'DDDDDD'];
  const cloudPalette = isDay
    ? { '.': null, L: '#ffffff', D: '#e6f2ff' }
    : { '.': null, L: '#3e4c6b', D: '#2d374e' };

  // Potted plant (18x21 at 4px -> 72x84)
  const plantGrid = [
    '......GG..........',
    '.....GLLG...GG....',
    '....GLLG...GLLG...',
    '..G..GDG..GLLG....',
    '.GLG..DG..GDG..GG.',
    '.GLLG.DG..DG..GLLG',
    '..GDDGDG.GDG.GLLG.',
    '...GDDDG.DDGGDDG..',
    '....GDDDDDDDDDG...',
    '.....GDDDDDDDG....',
    '......DDDDDDD.....',
    '....TTTTTTTTTT....',
    '...THHHHHHHHHHT...',
    '...TTTTTTTTTTTT...',
    '....SBBBBBBBBS....',
    '....SBBBBBBBBS....',
    '....SBBBBBBBBS....',
    '.....SBBBBBBS.....',
    '.....SBBBBBBS.....',
    '.....SBBBBBBS.....',
    '......SSSSSS......',
  ];
  const plantPalette = isDay
    ? {
        '.': null,
        G: '#40916c',
        L: '#74c69d',
        D: '#2d6a4f',
        T: '#c96a42',
        H: '#e2855a',
        B: '#b45832',
        S: '#873d20',
      }
    : {
        '.': null,
        G: '#40916c',
        L: '#74c69d',
        D: '#2d6a4f',
        T: '#b85c38',
        H: '#d4744a',
        B: '#a84f2d',
        S: '#7a351b',
      };

  // Retro pixel camera on top shelf (10x7 at 4px -> 40x28)
  const cameraGrid = [
    '..DDDD....',
    '.DGGGGDDD.',
    'DG0110GGRD',
    'DG1241GGGD',
    'DG1321GGGD',
    'DG0110GGGD',
    '.DDDDDDDD.',
  ];
  const cameraPalette = {
    '.': null,
    D: '#17191c',
    G: isDay ? '#3c4350' : '#303235',
    R: '#ef4444',
    '0': '#0d121e',
    '1': '#1c3462',
    '2': '#386cd6',
    '3': '#72a7ff',
    '4': '#e8f1ff',
  };

  // Studio headphones on bottom shelf (11x9 at 4px -> 44x36)
  const headphonesGrid = [
    '...GGGGG...',
    '..GDDDDDG..',
    '.GD.....DG.',
    '.GD.....DG.',
    'BGD.....DGB',
    'BMD.....DMB',
    'BMD.....DMB',
    'BGD.....DGB',
    '.GG.....GG.',
  ];
  const headphonesPalette = {
    '.': null,
    G: isDay ? '#475569' : '#3c4048',
    D: '#222427',
    B: isDay ? '#255bfa' : '#72a7ff',
    M: '#17191c',
  };

  // Two golden pixel trophies on bottom shelf (13x7 at 4px -> 52x28)
  const trophiesGrid = [
    '.YYYYY.......',
    'YHHYYGY..YYYY',
    'Y.YYY.Y.YHYGY',
    '..YYY....YYY.',
    '...G......G..',
    '..GGG....GGG.',
    '.DDDDD..DDDDD',
  ];
  const trophiesPalette = {
    '.': null,
    Y: '#f5b942',
    H: '#ffe082',
    G: '#c98a1c',
    D: '#2b221e',
  };

  // Night: Sleeping orange tabby cat (20x8 at 5px -> 100x40)
  const catNightGrid = [
    '....O...O...........',
    '...OO...OO..........',
    '..OOHHOOOHOOO.......',
    '.OHOOOOOOOOBOOO.....',
    '.OOEOOOEOOOOBOOOB...',
    '.OHOOOOOOOHOOOOOOB..',
    '..OOOOOOOOOOOOOOBO..',
    '...BBBBBBBBBBBBBB...',
  ];

  // Interactive orange tabby cat sprites (5px scale matching sleeping cat; 11 rows = 55px tall)
  // Perched on chair facing RIGHT, leaning forward with front paw outstretched to mouse (19x11 at 5px -> originX=-35 -> tip touches mouse at x=492, y=199..209)
  const catReachRight = [
    '.......O...O.......',
    '.OO....OI.IO.......',
    'O..O...OOSOO.......',
    'O.....OOOOOEO......',
    'O.....OOHOHOO......',
    '.O..OOSOOOOO.......',
    '..OOSOOOOOOO.......',
    '..OOOOOOHHOOO......',
    '..OOOSOOOHHOOOOOOHI',
    '..OOOOO.OO.SSOOOOHI',
    '..SSSSS.SS.........',
  ];

  // Perched on chair (or mat) sitting upright facing RIGHT (16x11 at 5px -> originX=-35)
  const catSitWatchRight = [
    '......O...O.....',
    '.OO...OI.IO.....',
    'O..O..OOSOO.....',
    'O....OOOOOEO....',
    'O....OOHOHOO....',
    '.O..OOSOOOO.....',
    '..OOSOOOOOO.....',
    '..OOOOOOHHO.....',
    '..OOOSOOOHH.....',
    '..OOOOO.OO......',
    '..SSSSS.SS......',
  ];

  // Dynamic stretched mid-air leaping pose facing LEFT (18x11 at 5px -> originX=-45)
  const catJump = [
    '....O...O.........',
    '....OI.IO.........',
    '....OOSOO.........',
    '...OEOOEOO......OO',
    '...OHEHOOO.....OO.',
    '.OOOOOOOSOOOOOO...',
    'IO..OOOOOOSOOOO...',
    '....OHHHHHHHOOO...',
    '............OOO...',
    '.............OO...',
    '..............S...',
  ];

  // Low crouched ready-to-pounce/settle pose facing LEFT (16x11 at 5px -> originX=-40)
  const catCrouch = [
    '................',
    '................',
    '..O...O.........',
    '..OI.IO.........',
    '.OOOSOO......OO.',
    'OEOOEOO.......OO',
    'OHEHOOO.OSOSOO..',
    '.OHOOOOOOSOOO...',
    '..OOOOOOSOOOO...',
    '.OOOHHHHHHHOOO..',
    '.SSS......SSSS..',
  ];

  // Strolling 2-frame stride poses facing LEFT (16x11 at 5px -> 80x55, originX=-40)
  const catWalkFrameA = [
    '.O...O.....OO...',
    '.OI.IO....O..O..',
    '.OOSOO.......O..',
    'OEOOEOO......O..',
    'OHEHOOO.OSOSOO..',
    '.OHOOOOOOSOOO...',
    '..OOOOOOSOOOO...',
    '...OHHHHHHHO....',
    '...OO.....OO....',
    '..OO.......OO...',
    '..S.........S...',
  ];

  const catWalkFrameB = [
    '.O...O......OO..',
    '.OI.IO.......OO.',
    '.OOSOO........O.',
    'OEOOEOO......OO.',
    'OHEHOOO.OSOSOO..',
    '.OHOOOOOOSOOO...',
    '..OOOOOOSOOOO...',
    '...OHHHHHHHO....',
    '....OO...OO.....',
    '.....OO.OO......',
    '.....S...S......',
  ];

  const catWalkPalette = {
    '.': null,
    O: '#e08a3c',
    H: '#f4a950',
    S: '#b86524',
    E: '#17191c',
    I: '#ffd5a8',
  };

  const catPalette = {
    '.': null,
    O: '#e89242',
    H: '#f7b25c',
    B: '#bf6c28',
    E: '#101114',
    W: '#ffffff',
    P: '#f48fb1',
  };

  // Coffee mug (7x5 at 4px -> 28x20)
  const mugGrid = ['WWWWWW.', 'WCCCCWW', 'WWWWW.W', 'WWWWWWW', 'WSSSSW.'];
  const mugPalette = {
    '.': null,
    W: isDay ? '#ffffff' : '#f2f3ee',
    S: isDay ? '#cbd5e1' : '#c9ced6',
    C: '#3e2516',
  };

  // Pixel wall clock (13x13 at 4px -> 52x52)
  const clockGrid = [
    '....RRRRR....',
    '..RRFFFFFRR..',
    '.RFFFFBFFFFR.',
    '.RFFFFFFFFFR.',
    'RFFFFFFFFFFFR',
    'RFFFFFFFFFFFR',
    'RFBFFFCPFFBFR',
    'RFFFFFFFFFFFR',
    'RFFFFFFFFFFFR',
    '.RFFFFFFFFFR.',
    '.RFFFFBFFFFR.',
    '..RRFFFFFRR..',
    '....RRRRR....',
  ];
  const clockPalette = {
    '.': null,
    R: isDay ? '#22262f' : '#303235',
    F: isDay ? '#ffffff' : '#f2f3ee',
    B: isDay ? '#255bfa' : '#72a7ff',
    C: '#255bfa',
    P: '#101114',
  };

  // Terminal git log lines inside monitor
  const gitLines = [
    { hash: 'a7c4e12', repo: 'PennyLedger:', msg: 'feat(goals): savings & reports' },
    { hash: '8f3d901', repo: 'student-records:', msg: 'fix(filter): course analytics' },
    { hash: '4b19c55', repo: 'portfolio:', msg: 'feat(cam): 8-bit keij blue studio' },
    { hash: '2e8a014', repo: 'ComponentKit:', msg: 'feat(ui): material 3 kotlin' },
    { hash: '9d12f68', repo: 'Book-Mgmt:', msg: 'chore(db): mysql 8 schema sync' },
  ];

  const termPromptColor = isDay ? '#255bfa' : '#72a7ff';
  const termHashColor = isDay ? '#255bfa' : '#72a7ff';
  const termRepoColor = isDay ? '#0d7a5f' : '#93c5fd';
  const termMsgColor = isDay ? '#334155' : '#c9ced6';

  const gitLinesSvg = gitLines
    .map((line, i) => {
      const ly = 110 + i * 11;
      return `<text x="296" y="${ly}" font-family="${MONO}" font-size="7.3"><tspan fill="${termHashColor}">${escXml(
        line.hash
      )}</tspan><tspan fill="${termRepoColor}"> ${escXml(line.repo)}</tspan><tspan fill="${termMsgColor}"> ${escXml(
        line.msg
      )}</tspan></text>`;
    })
    .join('\n      ');

  // Mechanical keyboard keys
  const keyRects = [];
  const kbX = 344;
  const kbY = 200;
  for (let i = 0; i < 14; i++) {
    const fill = isDay
      ? i === 0
        ? '#72a7ff'
        : i === 13
        ? '#255bfa'
        : '#f2f3ee'
      : i === 0
      ? '#72a7ff'
      : i === 13
      ? '#255bfa'
      : '#303235';
    keyRects.push(`<rect x="${kbX + 4 + i * 9}" y="${kbY + 2}" width="7" height="3" fill="${fill}"/>`);
  }
  for (let i = 0; i < 13; i++) {
    const fill = isDay ? (i === 12 ? '#255bfa' : '#ffffff') : i === 12 ? '#72a7ff' : '#2a2e38';
    const kw = i === 12 ? 16 : 7;
    keyRects.push(`<rect x="${kbX + 4 + i * 9}" y="${kbY + 6}" width="${kw}" height="3" fill="${fill}"/>`);
  }
  const keyBase = isDay ? '#f2f3ee' : '#2a2e38';
  const spaceBar = isDay ? '#255bfa' : '#386cd6';
  keyRects.push(`<rect x="${kbX + 4}" y="${kbY + 10}" width="16" height="3" fill="${keyBase}"/>`);
  keyRects.push(`<rect x="${kbX + 22}" y="${kbY + 10}" width="16" height="3" fill="${keyBase}"/>`);
  keyRects.push(`<rect x="${kbX + 40}" y="${kbY + 10}" width="46" height="3" fill="${spaceBar}"/>`);
  keyRects.push(`<rect x="${kbX + 88}" y="${kbY + 10}" width="16" height="3" fill="${keyBase}"/>`);
  keyRects.push(`<rect x="${kbX + 106}" y="${kbY + 10}" width="22" height="3" fill="${keyBase}"/>`);

  // Wood palette for desk, shelves, window frame
  const wood = isDay
    ? {
        top: '#d49c6a',
        main: '#b87d4b',
        mid: '#9b6438',
        dark: '#7d4e2a',
        deep: '#633c1f',
        frameOuter: '#7d4e2a',
        frameInner: '#b87d4b',
        shadow: '#64748b',
        shadowOpacity: '0.28',
        floorShadow: '#6b4728',
        floorShadowOpacity: '0.42',
      }
    : {
        top: '#825636',
        main: '#6e472b',
        mid: '#55341e',
        dark: '#462b1a',
        deep: '#2c1b11',
        frameOuter: '#2b201a',
        frameInner: '#3c2d24',
        shadow: '#0b0e16',
        shadowOpacity: '0.45',
        floorShadow: '#120c08',
        floorShadowOpacity: '0.55',
      };

  const windowSkyContent = isDay
    ? `
        <rect x="40" y="40" width="140" height="38" fill="#5aa9ff"/>
        <rect x="40" y="78" width="140" height="40" fill="#8ac6ff"/>
        <rect x="40" y="118" width="140" height="38" fill="#c4e4ff"/>
        <!-- Sun halo & animated shimmer rays -->
        <g class="sun-rays">
          <rect x="64" y="42" width="4" height="4" fill="#fff3b0"/>
          <rect x="44" y="62" width="4" height="4" fill="#fff3b0"/>
          <rect x="84" y="62" width="4" height="4" fill="#fff3b0"/>
          <rect x="64" y="82" width="4" height="4" fill="#fff3b0"/>
          <rect x="48" y="46" width="4" height="4" fill="#ffd166"/>
          <rect x="80" y="46" width="4" height="4" fill="#ffd166"/>
          <rect x="48" y="78" width="4" height="4" fill="#ffd166"/>
          <rect x="80" y="78" width="4" height="4" fill="#ffd166"/>
        </g>
        <!-- Warm glowing pixel sun -->
        ${renderPixelGrid(sunGrid, sunPalette, 50, 48, 4)}
        <!-- Fluffy white drifting pixel clouds -->
        <g class="cloud-a">
          ${renderPixelGrid(cloud1Grid, cloudPalette, 40, 82, 4)}
        </g>
        <g class="cloud-b">
          ${renderPixelGrid(cloud2Grid, cloudPalette, 40, 122, 4)}
        </g>`
    : `
        <rect x="40" y="40" width="140" height="116" fill="url(#sky-grad)"/>
        <!-- Crescent moon -->
        ${renderPixelGrid(moonGrid, moonPalette, 52, 48, 4)}
        <!-- Twinkling pixel stars -->
        <g class="star-a">
          <rect x="92" y="52" width="4" height="4" fill="#e8f1ff"/>
          <rect x="156" y="60" width="4" height="4" fill="#72a7ff"/>
          <rect x="64" y="112" width="4" height="4" fill="#e8f1ff"/>
        </g>
        <g class="star-b">
          <rect x="128" y="48" width="4" height="4" fill="#fff6cc"/>
          <rect x="48" y="92" width="4" height="4" fill="#72a7ff"/>
          <rect x="148" y="120" width="4" height="4" fill="#e8f1ff"/>
        </g>
        <g class="star-c">
          <rect x="164" y="88" width="4" height="4" fill="#fff6cc"/>
          <rect x="104" y="132" width="4" height="4" fill="#72a7ff"/>
        </g>
        <!-- Drifting pixel clouds -->
        <g class="cloud-a">
          ${renderPixelGrid(cloud1Grid, cloudPalette, 40, 76, 4)}
        </g>
        <g class="cloud-b">
          ${renderPixelGrid(cloud2Grid, cloudPalette, 40, 118, 4)}
        </g>`;

  const catSection = isDay
    ? `
    <!-- Right Floor: Empty Cozy Light-Blue Cat Mat (Home Spot) -->
    <g shape-rendering="crispEdges">
      <rect x="662" y="268" width="116" height="16" fill="#72a7ff"/>
      <rect x="666" y="270" width="108" height="12" fill="#d7e5fc"/>
    </g>`
    : `
    <!-- Right Floor: Cozy Slate-Blue Cat Mat (Home Spot) -->
    <g shape-rendering="crispEdges">
      <rect x="662" y="268" width="116" height="16" fill="#0d121e"/>
      <rect x="666" y="270" width="108" height="12" fill="#1c3462"/>
    </g>`;

  const foregroundCat = isDay
    ? `
    <!-- Foreground: Daytime Interactive Pixel Orange Tabby Cat (5px scale) -->
    <g class="cat-pos">
      <ellipse class="cat-shadow" cx="0" cy="55" rx="30" ry="5" fill="${wood.floorShadow}"/>
      <g class="cat-flip">
        <g class="cat-reach" shape-rendering="crispEdges">
          ${renderPixelGrid(catReachRight, catWalkPalette, -35, 0, 5)}
        </g>
        <g class="cat-sit" shape-rendering="crispEdges">
          ${renderPixelGrid(catSitWatchRight, catWalkPalette, -35, 0, 5)}
        </g>
        <g class="cat-jump" shape-rendering="crispEdges">
          ${renderPixelGrid(catJump, catWalkPalette, -45, 0, 5)}
        </g>
        <g class="cat-crouch" shape-rendering="crispEdges">
          ${renderPixelGrid(catCrouch, catWalkPalette, -40, 0, 5)}
        </g>
        <g class="cat-walk-wrap">
          <g class="cat-frame-a" shape-rendering="crispEdges">
            ${renderPixelGrid(catWalkFrameA, catWalkPalette, -40, 0, 5)}
          </g>
          <g class="cat-frame-b" shape-rendering="crispEdges">
            ${renderPixelGrid(catWalkFrameB, catWalkPalette, -40, 0, 5)}
          </g>
        </g>
      </g>
    </g>`
    : `
    <!-- Foreground: Nighttime Cozy Strolling & Sleeping Pixel Orange Tabby Cat (5px scale) -->
    <g class="night-cat-pos">
      <ellipse class="night-cat-shadow" cx="0" cy="55" rx="30" ry="5" fill="${wood.floorShadow}"/>
      <g class="night-cat-flip">
        <g class="night-cat-crouch" shape-rendering="crispEdges">
          ${renderPixelGrid(catCrouch, catWalkPalette, -40, 0, 5)}
        </g>
        <g class="night-cat-walk-wrap">
          <g class="night-cat-frame-a" shape-rendering="crispEdges">
            ${renderPixelGrid(catWalkFrameA, catWalkPalette, -40, 0, 5)}
          </g>
          <g class="night-cat-frame-b" shape-rendering="crispEdges">
            ${renderPixelGrid(catWalkFrameB, catWalkPalette, -40, 0, 5)}
          </g>
        </g>
      </g>
    </g>
    <g class="night-cat-sleep-wrap">
      <g class="night-cat-breathe" shape-rendering="crispEdges">
        ${renderPixelGrid(catNightGrid, catPalette, 670, 236, 5)}
      </g>
    </g>
    <g class="night-zzz-gate">
      <text class="zzz-1" x="706" y="228" font-family="${MONO}" font-size="11" font-weight="700" fill="#72a7ff">z</text>
      <text class="zzz-2" x="722" y="216" font-family="${MONO}" font-size="14" font-weight="700" fill="#e8f1ff">Z</text>
    </g>`;

  const titleText = isDay
    ? 'keij. — Sunlit Day Coding Workspace'
    : 'keij. — Cozy Night Coding Workspace';
  const ariaLabel = isDay
    ? 'keij. pixel-art sunlit day coding workspace'
    : 'keij. pixel-art cozy night coding workspace';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escXml(
    ariaLabel
  )}">
  <title>${escXml(titleText)}</title>
  <defs>
    <clipPath id="hero-clip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14"/>
    </clipPath>
    <clipPath id="window-clip">
      <rect x="40" y="40" width="140" height="116"/>
    </clipPath>
    ${
      isDay
        ? `<linearGradient id="sun-beam" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fff8d6" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#fffdf2" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>`
        : `<radialGradient id="screen-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#72a7ff" stop-opacity="0.22"/>
      <stop offset="65%" stop-color="#255bfa" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#121622" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="lamp-cone" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffd166" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ffd166" stop-opacity="0.0"/>
    </linearGradient>
    <linearGradient id="sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#090c14"/>
      <stop offset="100%" stop-color="#111829"/>
    </linearGradient>`
    }
  </defs>

  <style>
    .star-a { animation: twinkle 3.2s steps(2, end) infinite; }
    .star-b { animation: twinkle 4.4s steps(2, end) 1.1s infinite; }
    .star-c { animation: twinkle 3.8s steps(2, end) 2.2s infinite; }
    .sun-rays { animation: shimmer 3.6s ease-in-out infinite; }
    .cloud-a { animation: driftA 22s linear infinite; }
    .cloud-b { animation: driftB 30s linear infinite; }
    .cursor-blink { animation: blink 1.1s steps(1, end) infinite; }
    .rec-dot { animation: blink 2.2s steps(1, end) infinite; }
    .steam-1 { animation: steamUp 3.2s ease-out infinite; }
    .steam-2 { animation: steamUp 3.2s ease-out 1.6s infinite; }
    .zzz-1 { animation: floatZ 3.6s ease-in-out infinite; }
    .zzz-2 { animation: floatZ 3.6s ease-in-out 1.8s infinite; }
    .clock-sec { transform-origin: 760px 52px; animation: tickHand 60s steps(60, end) infinite; }
    .cat-pos { transform: translate(432px, 159px); animation: catCycle 20s linear infinite; }
    .cat-flip { transform: scaleX(1); animation: catFlip 20s steps(1, end) infinite; }
    .cat-shadow { opacity: 0; animation: catShadow 20s steps(1, end) infinite; }
    .cat-reach { opacity: 1; animation: catPoseReach 20s steps(1, end) infinite; }
    .cat-sit { opacity: 0; animation: catPoseSit 20s steps(1, end) infinite; }
    .cat-jump { opacity: 0; animation: catPoseJump 20s steps(1, end) infinite; }
    .cat-crouch { opacity: 0; animation: catPoseCrouch 20s steps(1, end) infinite; }
    .cat-walk-wrap { opacity: 0; animation: catPoseWalk 20s steps(1, end) infinite; }
    .cat-frame-a { opacity: 1; animation: catFrameA 0.45s steps(1, end) infinite; }
    .cat-frame-b { opacity: 0; transform: translateY(-2px); animation: catFrameB 0.45s steps(1, end) infinite; }
    .desk-mouse { transform: translateX(0px); animation: mouseWiggle 20s ease-in-out infinite; }

    @keyframes twinkle {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.25; }
    }
    @keyframes shimmer {
      0%, 100% { opacity: 0.95; }
      50% { opacity: 0.45; }
    }
    @keyframes driftA {
      0% { transform: translateX(-24px); }
      100% { transform: translateX(156px); }
    }
    @keyframes driftB {
      0% { transform: translateX(-36px); }
      100% { transform: translateX(160px); }
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @keyframes steamUp {
      0% { transform: translateY(0px); opacity: 0.65; }
      70% { transform: translateY(-10px); opacity: 0.35; }
      100% { transform: translateY(-16px); opacity: 0; }
    }
    @keyframes floatZ {
      0% { transform: translate(0px, 0px); opacity: 0; }
      25% { opacity: 0.85; }
      80% { transform: translate(6px, -12px); opacity: 0.6; }
      100% { transform: translate(8px, -16px); opacity: 0; }
    }
    @keyframes tickHand {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes catCycle {
      0%, 38% { transform: translate(432px, 159px); }
      41.5% { transform: translate(480px, 146px); }
      45% { transform: translate(516px, 241px); }
      62%, 66% { transform: translate(668px, 241px); }
      85%, 90% { transform: translate(484px, 241px); }
      93.5% { transform: translate(460px, 138px); }
      97%, 100% { transform: translate(432px, 159px); }
    }
    @keyframes catFlip {
      0%, 66%, 100% { transform: scaleX(1); }
      38% { transform: scaleX(-1); }
    }
    @keyframes catShadow {
      0%, 90%, 100% { opacity: 0; }
      45% { opacity: 0.35; }
    }
    @keyframes catPoseReach {
      0%, 16%, 31% { opacity: 1; }
      10%, 25%, 38%, 100% { opacity: 0; }
    }
    @keyframes catPoseSit {
      0%, 16%, 31%, 66% { opacity: 0; }
      10%, 25%, 62%, 97%, 100% { opacity: 1; }
    }
    @keyframes catPoseJump {
      0%, 45%, 97%, 100% { opacity: 0; }
      38%, 90% { opacity: 1; }
    }
    @keyframes catPoseWalk {
      0%, 62%, 85%, 100% { opacity: 0; }
      45%, 66% { opacity: 1; }
    }
    @keyframes catPoseCrouch {
      0%, 90%, 100% { opacity: 0; }
      85% { opacity: 1; }
    }
    @keyframes catFrameA {
      0%, 49.9% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @keyframes catFrameB {
      0%, 49.9% { opacity: 0; }
      50%, 100% { opacity: 1; }
    }
    @keyframes mouseWiggle {
      0%, 2%, 8%, 18%, 24%, 33%, 37%, 100% { transform: translateX(0px); }
      4%, 20%, 34.5% { transform: translateX(4px); }
      6%, 22%, 36% { transform: translateX(1px); }
    }${
      isDay
        ? ''
        : `
    .night-cat-pos { transform: translate(310px, 241px); animation: nightCatPath 24s linear infinite; }
    .night-cat-flip { transform: scaleX(-1); animation: nightCatFlip 24s steps(1, end) infinite; }
    .night-cat-shadow { opacity: 0.35; animation: nightCatShadow 24s linear infinite; }
    .night-cat-walk-wrap { opacity: 1; animation: nightCatPoseWalk 24s steps(1, end) infinite; }
    .night-cat-crouch { opacity: 0; animation: nightCatPoseCrouch 24s steps(1, end) infinite; }
    .night-cat-frame-a { opacity: 1; animation: catFrameA 0.55s steps(1, end) infinite; }
    .night-cat-frame-b { opacity: 0; transform: translateY(-2px); animation: catFrameB 0.55s steps(1, end) infinite; }
    .night-cat-sleep-wrap { opacity: 0; animation: nightCatPoseSleep 24s steps(1, end) infinite; }
    .night-cat-breathe { transform-origin: 720px 276px; animation: catBreathe 4s ease-in-out infinite; }
    .night-zzz-gate { opacity: 0; animation: nightZzzGate 24s linear infinite; }

    @keyframes nightCatPath {
      0% { transform: translate(310px, 241px); }
      22% { transform: translate(696px, 241px); }
      26% { transform: translate(716px, 223px); }
      78% { transform: translate(716px, 223px); }
      82% { transform: translate(696px, 241px); }
      100% { transform: translate(310px, 241px); }
    }
    @keyframes nightCatFlip {
      0% { transform: scaleX(-1); }
      78%, 100% { transform: scaleX(1); }
    }
    @keyframes nightCatShadow {
      0%, 22% { opacity: 0.35; }
      26%, 78% { opacity: 0; }
      82%, 100% { opacity: 0.35; }
    }
    @keyframes nightCatPoseWalk {
      0%, 82%, 100% { opacity: 1; }
      22% { opacity: 0; }
    }
    @keyframes nightCatPoseCrouch {
      0%, 26%, 82%, 100% { opacity: 0; }
      22%, 78% { opacity: 1; }
    }
    @keyframes nightCatPoseSleep {
      0%, 78%, 100% { opacity: 0; }
      26% { opacity: 1; }
    }
    @keyframes catBreathe {
      0%, 100% { transform: scaleY(1); }
      50% { transform: scaleY(1.04); }
    }
    @keyframes nightZzzGate {
      0%, 28% { opacity: 0; }
      30%, 74% { opacity: 1; }
      76%, 100% { opacity: 0; }
    }`
    }
    @media (prefers-reduced-motion: reduce) {
      .star-a, .star-b, .star-c, .sun-rays, .cloud-a, .cloud-b,
      .cursor-blink, .rec-dot, .steam-1, .steam-2,
      .zzz-1, .zzz-2, .clock-sec,
      .cat-pos, .cat-flip, .cat-shadow,
      .cat-reach, .cat-sit, .cat-jump, .cat-crouch, .cat-walk-wrap,
      .cat-frame-a, .cat-frame-b, .desk-mouse${
        isDay
          ? ''
          : `,
      .night-cat-pos, .night-cat-flip, .night-cat-shadow,
      .night-cat-walk-wrap, .night-cat-crouch,
      .night-cat-frame-a, .night-cat-frame-b,
      .night-cat-sleep-wrap, .night-cat-breathe, .night-zzz-gate`
      } {
        animation: none !important;
      }${
        isDay
          ? ''
          : `
      .night-cat-pos { display: none !important; }
      .night-cat-sleep-wrap, .night-zzz-gate { opacity: 1 !important; }`
      }
    }
  </style>

  <g clip-path="url(#hero-clip)">
    <!-- Wall Stripes & Baseboard -->
    <g shape-rendering="crispEdges">
      ${wallStripes.join('\n      ')}
      <!-- Subtle ceiling vignette -->
      <rect x="0" y="0" width="${W}" height="12" fill="${isDay ? '#cbd5e1' : '#0b0e16'}" opacity="${
    isDay ? '0.35' : '0.5'
  }"/>
      <!-- Baseboard trim -->
      <rect x="0" y="220" width="${W}" height="4" fill="${isDay ? '#a8845d' : '#232838'}"/>
      <rect x="0" y="224" width="${W}" height="6" fill="${isDay ? '#8c6843' : '#171b26'}"/>
      <rect x="0" y="230" width="${W}" height="2" fill="${isDay ? '#7c5835' : '#0c0f17'}"/>
      <!-- Wood Plank Floor -->
      ${floorPlanks.join('\n      ')}
    </g>

    ${
      isDay
        ? `<!-- Subtle diagonal sunlit window beam across wall & floor -->
    <polygon points="40,156 180,40 364,296 156,296" fill="url(#sun-beam)"/>`
        : `<!-- Soft ambient screen glow on wall -->
    <ellipse cx="416" cy="134" rx="185" ry="92" fill="url(#screen-glow)"/>`
    }

    <!-- Top-Center Wall Nameplate Plaque: KEIJ. -->
    <g shape-rendering="crispEdges">
      <rect x="348" y="20" width="144" height="44" fill="${isDay ? '#94a3b8' : '#0a0c12'}" opacity="${
    isDay ? '0.35' : '0.65'
  }"/>
      <rect x="344" y="16" width="144" height="44" fill="${isDay ? '#22262f' : '#0f1116'}"/>
      <rect x="348" y="20" width="136" height="36" fill="${isDay ? '#ffffff' : '#f2f3ee'}"/>
      <rect x="348" y="52" width="136" height="4" fill="${isDay ? '#e2e8f0' : '#d5d9e2'}"/>
      <!-- Tiny plaque corner screws -->
      <rect x="352" y="24" width="3" height="3" fill="${isDay ? '#94a3b8' : '#8b919c'}"/>
      <rect x="477" y="24" width="3" height="3" fill="${isDay ? '#94a3b8' : '#8b919c'}"/>
      <rect x="352" y="49" width="3" height="3" fill="${isDay ? '#94a3b8' : '#8b919c'}"/>
      <rect x="477" y="49" width="3" height="3" fill="${isDay ? '#94a3b8' : '#8b919c'}"/>
      ${renderPixelGrid(nameplateGrid, nameplatePalette, 364, 24, 4)}
    </g>

    <!-- Left Wall: Framed 4-Pane Window -->
    <g>
      <!-- Outer shadow & frame -->
      <g shape-rendering="crispEdges">
        <rect x="36" y="36" width="152" height="128" fill="${wood.shadow}" opacity="${wood.shadowOpacity}"/>
        <rect x="32" y="32" width="156" height="128" fill="${wood.frameOuter}"/>
        <rect x="36" y="36" width="148" height="120" fill="${wood.frameInner}"/>
      </g>
      <!-- Sky interior -->
      <g clip-path="url(#window-clip)" shape-rendering="crispEdges">${windowSkyContent}
      </g>
      <!-- Window mullions & warm wood sill -->
      <g shape-rendering="crispEdges">
        <rect x="108" y="36" width="4" height="120" fill="${wood.frameOuter}"/>
        <rect x="36" y="96" width="148" height="4" fill="${wood.frameOuter}"/>
        <rect x="24" y="160" width="172" height="4" fill="${wood.top}"/>
        <rect x="24" y="164" width="172" height="6" fill="${wood.mid}"/>
        <rect x="28" y="170" width="164" height="4" fill="${wood.shadow}" opacity="${wood.shadowOpacity}"/>
      </g>
    </g>

    <!-- Left Floor: Potted Terracotta Plant -->
    <g shape-rendering="crispEdges">
      <ellipse cx="106" cy="272" rx="28" ry="6" fill="${wood.floorShadow}" opacity="${wood.floorShadowOpacity}"/>
      ${renderPixelGrid(plantGrid, plantPalette, 70, 188, 4)}
    </g>

    <!-- Top-Right Wall: Round Pixel Wall Clock -->
    <g>
      <g shape-rendering="crispEdges">
        <circle cx="762" cy="54" r="24" fill="${wood.shadow}" opacity="${wood.shadowOpacity}"/>
        ${renderPixelGrid(clockGrid, clockPalette, 734, 26, 4)}
      </g>
      <!-- Accurate Hour & Minute Hands -->
      <line x1="760" y1="52" x2="${hourPt.x}" y2="${hourPt.y}" stroke="#101114" stroke-width="2.4" stroke-linecap="square"/>
      <line x1="760" y1="52" x2="${minPt.x}" y2="${minPt.y}" stroke="#101114" stroke-width="1.8" stroke-linecap="square"/>
      <!-- Subtle animated accent second hand -->
      <line class="clock-sec" x1="760" y1="52" x2="760" y2="37" stroke="#255bfa" stroke-width="1.2" stroke-linecap="square"/>
      <rect x="758" y="50" width="4" height="4" fill="#101114" shape-rendering="crispEdges"/>
    </g>

    <!-- Right Wall: Two Floating Wood Shelves -->
    <g shape-rendering="crispEdges">
      <!-- Top shelf items: colorful pixel books + mini retro pixel camera -->
      <rect x="632" y="96" width="12" height="32" fill="#255bfa"/>
      <rect x="634" y="100" width="8" height="4" fill="#72a7ff"/>
      <rect x="644" y="100" width="10" height="28" fill="${isDay ? '#ffffff' : '#f2f3ee'}"/>
      <rect x="646" y="106" width="6" height="4" fill="#c9ced6"/>
      <rect x="654" y="94" width="12" height="34" fill="#43b574"/>
      <rect x="656" y="100" width="8" height="3" fill="#74c69d"/>
      <rect x="666" y="102" width="10" height="26" fill="#ffd166"/>
      <rect x="668" y="108" width="6" height="3" fill="#c98a1c"/>
      <rect x="676" y="98" width="12" height="30" fill="#72a7ff"/>
      <rect x="678" y="104" width="8" height="3" fill="#e8f1ff"/>
      <rect x="692" y="104" width="8" height="24" fill="#303235"/>
      <rect x="696" y="104" width="8" height="24" fill="#1c3462"/>
      <!-- Mini retro pixel camera (PIXEL CAM nod) -->
      ${renderPixelGrid(cameraGrid, cameraPalette, 744, 100, 4)}
      <rect class="rec-dot" x="776" y="108" width="4" height="4" fill="#ef4444"/>

      <!-- Top shelf plank -->
      <rect x="620" y="128" width="184" height="4" fill="${wood.top}"/>
      <rect x="620" y="132" width="184" height="6" fill="${wood.mid}"/>
      <rect x="624" y="138" width="176" height="4" fill="${wood.shadow}" opacity="${wood.shadowOpacity}"/>

      <!-- Bottom shelf items: studio headphones + 2 golden trophies -->
      ${renderPixelGrid(headphonesGrid, headphonesPalette, 636, 152, 4)}
      ${renderPixelGrid(trophiesGrid, trophiesPalette, 732, 160, 4)}

      <!-- Bottom shelf plank -->
      <rect x="620" y="188" width="184" height="4" fill="${wood.top}"/>
      <rect x="620" y="192" width="184" height="6" fill="${wood.mid}"/>
      <rect x="624" y="198" width="176" height="4" fill="${wood.shadow}" opacity="${wood.shadowOpacity}"/>
    </g>
${catSection}

    <!-- Center: Wood Desk & Setup -->
    <g>
      <!-- Desk shadow on floor -->
      <rect x="228" y="274" width="376" height="8" fill="${wood.floorShadow}" opacity="${wood.floorShadowOpacity}" shape-rendering="crispEdges"/>

      ${
        isDay
          ? ''
          : `<!-- Warm desk lamp light cone (Night only) -->
      <polygon points="246,154 276,154 294,196 226,196" fill="url(#lamp-cone)"/>`
      }

      <!-- Desk structure -->
      <g shape-rendering="crispEdges">
        <rect x="236" y="208" width="24" height="68" fill="${wood.dark}"/>
        <rect x="236" y="208" width="4" height="68" fill="${wood.mid}"/>
        <rect x="572" y="208" width="24" height="68" fill="${wood.dark}"/>
        <rect x="592" y="208" width="4" height="68" fill="${wood.deep}"/>
        <rect x="260" y="212" width="312" height="12" fill="${wood.deep}"/>
        <rect x="224" y="196" width="384" height="4" fill="${wood.top}"/>
        <rect x="224" y="200" width="384" height="8" fill="${wood.main}"/>
        <rect x="224" y="208" width="384" height="4" fill="${wood.dark}"/>
      </g>

      <!-- Desk Lamp (Left of Monitor) -->
      <g shape-rendering="crispEdges">
        <rect x="238" y="192" width="24" height="4" fill="${isDay ? '#334155' : '#222427'}"/>
        <rect x="242" y="188" width="16" height="4" fill="${isDay ? '#475569' : '#303235'}"/>
        <rect x="246" y="164" width="4" height="24" fill="${isDay ? '#64748b' : '#3c4048'}"/>
        <rect x="250" y="152" width="4" height="14" fill="${isDay ? '#64748b' : '#3c4048'}"/>
        <rect x="254" y="144" width="10" height="4" fill="${isDay ? '#64748b' : '#3c4048'}"/>
        <rect x="252" y="144" width="20" height="4" fill="${isDay ? '#334155' : '#222427'}"/>
        <rect x="248" y="148" width="28" height="6" fill="${isDay ? '#475569' : '#303235'}"/>
        <rect x="254" y="154" width="16" height="3" fill="${isDay ? '#cbd5e1' : '#ffd166'}"/>
      </g>

      <!-- Wide Monitor -->
      <g>
        <g shape-rendering="crispEdges">
          <rect x="404" y="180" width="24" height="12" fill="#232730"/>
          <rect x="384" y="192" width="64" height="4" fill="${isDay ? '#333a47' : '#303235'}"/>
          <rect x="280" y="76" width="272" height="108" fill="#232730"/>
          <rect x="280" y="76" width="272" height="4" fill="${isDay ? '#333a47' : '#303235'}"/>
          <rect x="284" y="80" width="264" height="96" fill="${isDay ? '#e2e8f0' : '#11141c'}"/>
          <rect x="288" y="84" width="256" height="88" fill="${isDay ? '#f8fafc' : '#0c1018'}"/>
          <rect x="536" y="179" width="4" height="2" fill="${isDay ? '#255bfa' : '#72a7ff'}"/>
        </g>
        <!-- Crisp Terminal Output -->
        <text x="296" y="96" font-family="${MONO}" font-size="7.6" font-weight="700" fill="${termPromptColor}">&gt; git log --oneline -5</text>
        ${gitLinesSvg}
        <text x="296" y="166" font-family="${MONO}" font-size="7.6" fill="${termPromptColor}">&gt; building with favor</text>
        <rect class="cursor-blink" x="394" y="159" width="5" height="8" fill="${termPromptColor}" shape-rendering="crispEdges"/>
      </g>

      <!-- Coffee Mug + Animated Steam (Right of Monitor) -->
      <g shape-rendering="crispEdges">
        ${renderPixelGrid(mugGrid, mugPalette, 560, 176, 4)}
        <g class="steam-1">
          <rect x="566" y="166" width="3" height="6" fill="${isDay ? '#94a3b8' : '#e8f1ff'}" opacity="0.5"/>
          <rect x="569" y="160" width="3" height="6" fill="${isDay ? '#94a3b8' : '#e8f1ff'}" opacity="0.35"/>
        </g>
        <g class="steam-2">
          <rect x="574" y="164" width="3" height="6" fill="${isDay ? '#94a3b8' : '#e8f1ff'}" opacity="0.45"/>
          <rect x="571" y="158" width="3" height="6" fill="${isDay ? '#94a3b8' : '#e8f1ff'}" opacity="0.3"/>
        </g>
      </g>

      <!-- Mechanical Keyboard & Mouse on Desk -->
      <g shape-rendering="crispEdges">
        <rect x="344" y="200" width="134" height="15" fill="${isDay ? '#cbd5e1' : '#17191c'}"/>
        <rect x="344" y="200" width="134" height="2" fill="${isDay ? '#94a3b8' : '#252830'}"/>
        ${keyRects.join('\n        ')}
        <!-- Mouse -->
        <g${isDay ? ' class="desk-mouse"' : ''}>
          <rect x="492" y="202" width="14" height="12" fill="${isDay ? '#cbd5e1' : '#17191c'}"/>
          <rect x="494" y="203" width="10" height="4" fill="${isDay ? '#ffffff' : '#303235'}"/>
          <rect x="498" y="204" width="2" height="3" fill="${isDay ? '#255bfa' : '#72a7ff'}"/>
        </g>
      </g>

      <!-- Ergonomic Desk Chair Silhouette (Centered Foreground) -->
      <g shape-rendering="crispEdges">
        <rect x="380" y="218" width="72" height="44" fill="${isDay ? '#272d38' : '#151821'}"/>
        <rect x="384" y="214" width="64" height="4" fill="${isDay ? '#3c4556' : '#252936'}"/>
        <rect x="384" y="218" width="64" height="40" fill="${isDay ? '#333a47' : '#1b1f2b'}"/>
        <rect x="414" y="222" width="4" height="32" fill="${isDay ? '#475569' : '#252936'}"/>
        <rect x="368" y="246" width="12" height="6" fill="${isDay ? '#3c4556' : '#252936'}"/>
        <rect x="372" y="252" width="4" height="16" fill="${isDay ? '#272d38' : '#151821'}"/>
        <rect x="452" y="246" width="12" height="6" fill="${isDay ? '#3c4556' : '#252936'}"/>
        <rect x="456" y="252" width="4" height="16" fill="${isDay ? '#272d38' : '#151821'}"/>
        <rect x="374" y="262" width="84" height="10" fill="${isDay ? '#272d38' : '#151821'}"/>
        <rect x="378" y="262" width="76" height="4" fill="${isDay ? '#3c4556' : '#252936'}"/>
        <rect x="412" y="272" width="8" height="18" fill="${isDay ? '#333a47' : '#222427'}"/>
        <rect x="384" y="290" width="64" height="5" fill="${isDay ? '#272d38' : '#17191c'}"/>
        <rect x="382" y="295" width="6" height="5" fill="${isDay ? '#475569' : '#303235'}"/>
        <rect x="413" y="295" width="6" height="5" fill="${isDay ? '#475569' : '#303235'}"/>
        <rect x="444" y="295" width="6" height="5" fill="${isDay ? '#475569' : '#303235'}"/>
      </g>
    </g>
${foregroundCat}
  </g>

  <!-- Card Border -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="none" stroke="${
    isDay ? '#cfd6e2' : '#303235'
  }" stroke-width="1"/>
</svg>
`;
}

// ============================================================================
// 2. assets/about-card.svg (840 x 162)
// ============================================================================
function buildAboutCardSvg(mode, avatarBase64, { repositories, apps }) {
  const W = 840;
  const H = 162;
  const isDay = mode === 'day';

  const t = isDay
    ? {
        bg: '#f7f8fa',
        border: '#cfd6e2',
        screw: '#adb6c4',
        eyebrow: '#255bfa',
        eyebrowNum: '#6b7280',
        pillBg: '#eaf1ff',
        pillBorder: '#bdd4fb',
        pillIcon: '☀',
        pillIconColor: '#255bfa',
        pillLabel: ' DAY · PHT',
        pillText: '#1e293b',
        pillX: 568,
        pillW: 116,
        name: '#101114',
        badgeBg: '#eef1f6',
        badgeBorder: '#cfd6e2',
        badgeKeij: '#484b50',
        badgeDot: '#255bfa',
        quote: '#101114',
        bio: '#333a45',
        divider: '#dfe4ec',
        meta: '#5a6270',
        bracket: '#255bfa',
        avatarBg: '#eef1f6',
        avatarStroke: '#101114',
      }
    : {
        bg: '#17191c',
        border: '#303235',
        screw: '#3c4048',
        eyebrow: '#72a7ff',
        eyebrowNum: '#525763',
        pillBg: '#111318',
        pillBorder: '#252830',
        pillIcon: '☾',
        pillIconColor: '#72a7ff',
        pillLabel: ' NIGHT · PHT',
        pillText: '#a4a8b0',
        pillX: 556,
        pillW: 128,
        name: '#f2f3ee',
        badgeBg: '#111318',
        badgeBorder: '#252830',
        badgeKeij: '#a4a8b0',
        badgeDot: '#72a7ff',
        quote: '#f2f3ee',
        bio: '#cfd4dc',
        divider: '#252830',
        meta: '#8b919c',
        bracket: '#72a7ff',
        avatarBg: '#111318',
        avatarStroke: '#f2f3ee',
      };

  const pillCx = t.pillX + t.pillW / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="About King James De Matta">
  <title>About — King James De Matta (keij.)</title>
  <defs>
    <clipPath id="avatar-clip">
      <rect x="710" y="29" width="104" height="104" rx="3"/>
    </clipPath>
  </defs>

  <!-- Card Background & Border -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <!-- Hardware Corner Screw Dots -->
  <g>
    ${cornerScrews(W, H, 12, t.screw)}
  </g>

  <!-- Top Row: Eyebrow + Right-Aligned Theme Pill -->
  <text x="28" y="33" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="0.8">
    <tspan fill="${t.eyebrow}">&gt; ABOUT</tspan><tspan fill="${t.eyebrowNum}" font-weight="500"> // 02</tspan>
  </text>

  <g>
    <rect x="${t.pillX}" y="18" width="${t.pillW}" height="22" rx="11" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
    <text x="${pillCx}" y="32.5" text-anchor="middle" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="0.7">
      <tspan fill="${t.pillIconColor}">${t.pillIcon}</tspan><tspan fill="${t.pillText}">${t.pillLabel}</tspan>
    </text>
  </g>

  <!-- Name + keij. Badge -->
  <text x="28" y="66" font-family="${SANS}" font-size="23" font-weight="700" fill="${t.name}" letter-spacing="-0.3">King James De Matta</text>
  <g>
    <rect x="274" y="47" width="54" height="23" rx="6" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
    <text x="301" y="62.5" text-anchor="middle" font-family="${MONO}" font-size="12.5" font-weight="700">
      <tspan fill="${t.badgeKeij}">keij</tspan><tspan fill="${t.badgeDot}">.</tspan>
    </text>
  </g>

  <!-- 2-Line Bio -->
  <text x="28" y="93" font-family="${SANS}" font-size="13.5" fill="${t.bio}">
    <tspan fill="${t.quote}" font-style="italic">&quot;Create, Build and Improve&quot;</tspan> — Third-year BSIT student building full-stack web apps,
  </text>
  <text x="28" y="113" font-family="${SANS}" font-size="13.5" fill="${t.bio}">
    backend systems, and Kotlin / Flutter mobile apps, plus UI design, video editing &amp; music.
  </text>

  <!-- Subtle Hairline Divider -->
  <line x1="28" y1="127" x2="684" y2="127" stroke="${t.divider}" stroke-width="1"/>

  <!-- Bottom Metadata Row -->
  <text x="28" y="145" font-family="${MONO}" font-size="11.5" fill="${t.meta}">
    Philippines  ·  BSIT 3rd Year  ·  @solikeij  ·  ${escXml(repositories)} repositories  ·  ${escXml(apps)} shipped apps
  </text>

  <!-- Right Framed Square Pixel Portrait -->
  <g>
    <!-- Outer viewfinder corner accent ticks -->
    <path d="M702 33 V21 H714 M810 21 H822 V33 M702 129 V141 H714 M810 141 H822 V129" fill="none" stroke="${t.bracket}" stroke-width="1.5" opacity="0.9"/>
    <!-- Crisp 2px inner portrait frame -->
    <rect x="706" y="25" width="112" height="112" rx="5" fill="${t.avatarBg}" stroke="${t.avatarStroke}" stroke-width="2"/>
    <!-- Embedded base64 pixel-dithered portrait -->
    <image href="data:image/png;base64,${avatarBase64}" x="710" y="29" width="104" height="104" clip-path="url(#avatar-clip)" preserveAspectRatio="xMidYMid slice" image-rendering="pixelated" style="image-rendering:pixelated"/>
  </g>
</svg>
`;
}

// ============================================================================
// 3. assets/stats-bar.svg (840 x 84)
// ============================================================================
function buildStatsBarSvg(mode, { contributions, repositories, apps, streak }) {
  const W = 840;
  const H = 84;
  const isDay = mode === 'day';

  const contribFmt = formatCount(contributions);
  const reposFmt = formatCount(repositories);
  const appsFmt = formatCount(apps);
  const summary = `${contribFmt} Contributions, ${reposFmt} Repositories, ${appsFmt} Shipped Apps, ${streak}D Best Streak`;

  const t = isDay
    ? {
        bg: '#f7f8fa',
        border: '#cfd6e2',
        screw: '#adb6c4',
        divider: '#dfe4ec',
        bar: '#255bfa',
        num: '#101114',
        label: '#5a6270',
      }
    : {
        bg: '#17191c',
        border: '#303235',
        screw: '#3c4048',
        divider: '#252830',
        bar: '#72a7ff',
        num: '#f2f3ee',
        label: '#8b919c',
      };

  const items = [
    { value: contribFmt, label: 'CONTRIBUTIONS' },
    { value: reposFmt, label: 'REPOSITORIES' },
    { value: appsFmt, label: 'SHIPPED APPS' },
    { value: `${streak}D`, label: 'BEST STREAK' },
  ];

  const colW = W / items.length;
  const colsSvg = items
    .map((s, idx) => {
      const cx = colW * idx + colW / 2;
      return `<g>
    <rect x="${cx - 9}" y="15" width="18" height="2" rx="1" fill="${t.bar}" opacity="0.9"/>
    <text x="${cx}" y="47" text-anchor="middle" font-family="${MONO}" font-size="26" font-weight="700" fill="${t.num}">${escXml(
      s.value
    )}</text>
    <text x="${cx}" y="67" text-anchor="middle" font-family="${MONO}" font-size="10.5" font-weight="600" fill="${t.label}" letter-spacing="1.4">${escXml(
      s.label
    )}</text>
  </g>`;
    })
    .join('\n  ');

  const dividers = [1, 2, 3]
    .map(
      (i) =>
        `<line x1="${i * colW}" y1="17" x2="${i * colW}" y2="${H - 17}" stroke="${t.divider}" stroke-width="1"/>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub and portfolio metrics">
  <title>Stats — ${escXml(summary)}</title>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <g>
    ${cornerScrews(W, H, 10, t.screw)}
  </g>

  ${dividers}
  ${colsSvg}
</svg>
`;
}

// ============================================================================
// 4. Featured Project Cards (416 x 126)
// ============================================================================
function buildProjectCardSvg(
  mode,
  { title, desc1, desc2, statusText, isFeaturedStar, langText, langDotColor, emblemGrid }
) {
  const W = 416;
  const H = 126;
  const isDay = mode === 'day';

  const t = isDay
    ? {
        bg: '#f7f8fa',
        border: '#cfd6e2',
        screw: '#adb6c4',
        emblemBg: '#eaf0fb',
        emblemBorder: '#bfd4f8',
        emblemPalette: KEIJ_BLUE_DAY,
        arrow: '#6b7280',
        title: '#101114',
        desc: '#4b5362',
        status: isFeaturedStar ? '#0f766e' : '#255bfa',
        pillBg: '#eef1f6',
        pillBorder: '#cfd6e2',
        pillText: '#2b313c',
      }
    : {
        bg: '#17191c',
        border: '#303235',
        screw: '#3c4048',
        emblemBg: '#0f1219',
        emblemBorder: '#253456',
        emblemPalette: KEIJ_BLUE_NIGHT,
        arrow: '#525763',
        title: '#f2f3ee',
        desc: '#9aa0ab',
        status: isFeaturedStar ? '#6ee7b7' : '#72a7ff',
        pillBg: '#111318',
        pillBorder: '#252830',
        pillText: '#c9ced6',
      };

  const pillW = Math.max(96, Math.round(langText.length * 6.6 + 26));
  const pillX = W - 18 - pillW;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escXml(
    title
  )} project card">
  <title>${escXml(title)}</title>

  <!-- Card Background -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <!-- Corner Screw Dots -->
  <g>
    ${cornerScrews(W, H, 10, t.screw)}
  </g>

  <!-- Recessed Emblem Box (84x84) -->
  <rect x="18" y="21" width="84" height="84" rx="8" fill="${t.emblemBg}" stroke="${t.emblemBorder}" stroke-width="1"/>

  <!-- 16x16 Pixel-Art Emblem in KEIJ BLUE Palette (4px scale = 64x64 centered at 28,31) -->
  <g shape-rendering="crispEdges">
    ${renderPixelGrid(emblemGrid, t.emblemPalette, 28, 31, 4)}
  </g>

  <!-- Subtle top-right arrow motif -->
  <text x="${W - 22}" y="35" text-anchor="end" font-family="${MONO}" font-size="12" fill="${t.arrow}">↘</text>

  <!-- Title & 2-Line Description -->
  <text x="118" y="40" font-family="${SANS}" font-size="16" font-weight="700" fill="${t.title}" letter-spacing="-0.2">${escXml(
    title
  )}</text>
  <text x="118" y="61" font-family="${SANS}" font-size="12" fill="${t.desc}">${escXml(desc1)}</text>
  <text x="118" y="78" font-family="${SANS}" font-size="12" fill="${t.desc}">${escXml(desc2)}</text>

  <!-- Bottom Metadata Row -->
  <text x="118" y="104" font-family="${MONO}" font-size="11" font-weight="600" fill="${t.status}">${escXml(
    statusText
  )}</text>

  <!-- Language Pill -->
  <g>
    <rect x="${pillX}" y="90" width="${pillW}" height="21" rx="5" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
    <circle cx="${pillX + 11}" cy="100.5" r="3.2" fill="${langDotColor}"/>
    <text x="${pillX + 19}" y="104" font-family="${MONO}" font-size="10.2" fill="${t.pillText}">${escXml(
      langText
    )}</text>
  </g>
</svg>
`;
}

// 16x16 KEIJ BLUE Pixel-Art Emblems
const EMBLEM_PENNYLEDGER = [
  '.....111111.....',
  '...1122333211...',
  '..123443332221..',
  '.12343222232211.',
  '.12322344322211.',
  '1232234222222210',
  '1232233332222210',
  '1232222234322210',
  '1232234433222210',
  '1222222322222110',
  '.12222222222110.',
  '.11222222221100.',
  '..112222221100..',
  '...1111111100...',
  '..001122221100..',
  '....00000000....',
];

const EMBLEM_STUDENT_RECORDS = [
  '.......11.......',
  '.....113311.....',
  '...1134443311...',
  '.11334433332211.',
  '1233332222222221',
  '.112222222222113',
  '...1112222111..3',
  '...1222222221..3',
  '...1233333321.34',
  '....11222211..33',
  '................',
  '.11111111111111.',
  '.13431222222221.',
  '.11111111111111.',
  '.13431222222221.',
  '.00000000000000.',
];

const EMBLEM_MOBILE_APPS = [
  '....11111111....',
  '...1222222221...',
  '...1200330021...',
  '...1200000021...',
  '...1203403321...',
  '...1203302321...',
  '...1200000021...',
  '...1202303421...',
  '...1202203321...',
  '...1200000021...',
  '...1203333021...',
  '...1200000021...',
  '...1200330021...',
  '...1222222221...',
  '....11111111....',
  '.....000000.....',
];

const EMBLEM_CREATIVE_CERTS = [
  '......1111......',
  '....11344311....',
  '...1344333321...',
  '..133332222211..',
  '...1111111111...',
  '................',
  '.11111111111111.',
  '.13411341134111.',
  '.11111111111111.',
  '.12000022000021.',
  '.12000234200021.',
  '.12000233200021.',
  '.12000022000021.',
  '.12222222222221.',
  '..111111111111..',
  '...0000000000...',
];

// ============================================================================
// 5. assets/card-stack.svg (840 x 128)
// ============================================================================
const CORE_STACK_ROWS = [
  [
    { name: 'JavaScript', color: '#f1e05a' },
    { name: 'TypeScript', color: '#3178c6' },
    { name: 'React', color: '#61dafb' },
    { name: 'PHP', color: '#8892bf' },
    { name: 'Laravel', color: '#ff2d20' },
    { name: 'Kotlin', color: '#a97bff' },
    { name: 'Flutter', color: '#54c5f8' },
  ],
  [
    { name: 'Java', color: '#e76f00' },
    { name: 'MySQL', color: '#4479a1' },
    { name: 'Tailwind', color: '#38bdf8' },
    { name: 'Vite', color: '#9b72ff' },
    { name: 'Docker', color: '#2496ed' },
    { name: 'AWS', color: '#ff9900' },
    { name: 'Figma', color: '#f24e1e' },
  ],
];

function buildStackCardSvg(mode) {
  const W = 840;
  const H = 128;
  const isDay = mode === 'day';

  const t = isDay
    ? {
        bg: '#f7f8fa',
        border: '#cfd6e2',
        screw: '#adb6c4',
        eyebrow: '#255bfa',
        eyebrowNum: '#6b7280',
        pillBg: '#eaf1ff',
        pillBorder: '#bdd4fb',
        pillText: '#255bfa',
        chipBg: '#eef1f6',
        chipBorder: '#cfd6e2',
        chipText: '#1e293b',
      }
    : {
        bg: '#17191c',
        border: '#303235',
        screw: '#3c4048',
        eyebrow: '#72a7ff',
        eyebrowNum: '#525763',
        pillBg: '#111318',
        pillBorder: '#252830',
        pillText: '#72a7ff',
        chipBg: '#111318',
        chipBorder: '#252830',
        chipText: '#cfd4dc',
      };

  const chipsSvg = CORE_STACK_ROWS.flatMap((row, rIdx) => {
    const cy = rIdx === 0 ? 46 : 84;
    return row.map((item, cIdx) => {
      const cx = 24 + cIdx * 114;
      return `<g>
    <rect x="${cx}" y="${cy}" width="108" height="30" rx="6" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>
    <rect x="${cx + 10}" y="${cy + 11}" width="8" height="8" fill="${item.color}" shape-rendering="crispEdges"/>
    <text x="${cx + 25}" y="${cy + 19}" font-family="${MONO}" font-size="10.8" font-weight="600" fill="${t.chipText}">${escXml(
        item.name
      )}</text>
  </g>`;
    });
  }).join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Core Tech Stack">
  <title>Core Stack — 14 Core Technologies (View Full 37-Tool Stack)</title>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <g>
    ${cornerScrews(W, H, 10, t.screw)}
  </g>

  <text x="24" y="30" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="0.8">
    <tspan fill="${t.eyebrow}">&gt; CORE STACK</tspan><tspan fill="${t.eyebrowNum}" font-weight="500"> // 04</tspan>
  </text>

  <g>
    <rect x="654" y="15" width="162" height="22" rx="11" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
    <text x="735" y="29.5" text-anchor="middle" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.5" fill="${t.pillText}">VIEW 37-TOOL STACK ↗</text>
  </g>

  ${chipsSvg}
</svg>
`;
}

// ============================================================================
// 6. assets/card-connect.svg (840 x 114) — Unified Connect + Socials + Footer
// ============================================================================
const SOCIAL_ICONS = {
  portfolio: [
    'BBBBBB',
    'B.B..B',
    'BBBBBB',
    'B....B',
    'B....B',
    'BBBBBB',
  ],
  github: [
    'B....B',
    'BBBBBB',
    'B.BB.B',
    'BBBBBB',
    '.BBBB.',
    '.B..B.',
  ],
  instagram: [
    '.BBBB.',
    'B...BB',
    'B.BB.B',
    'B.BB.B',
    'B....B',
    '.BBBB.',
  ],
  facebook: [
    '..BBBB',
    '.BB...',
    'BBBBBB',
    '.BB...',
    '.BB...',
    '.BB...',
  ],
  discord: [
    '.BBBB.',
    'BBBBBB',
    'B.BB.B',
    'BBBBBB',
    'BB..BB',
    'B....B',
  ],
  spotify: [
    '..B...',
    '..B.B.',
    'B.B.B.',
    'B.B.BB',
    'B.B.B.',
    '..B...',
  ],
  gmail: [
    'BBBBBB',
    'BB..BB',
    'B.BB.B',
    'B....B',
    'B....B',
    'BBBBBB',
  ],
};

function buildConnectCardSvg(mode) {
  const W = 840;
  const H = 114;
  const isDay = mode === 'day';

  const t = isDay
    ? {
        bg: '#f7f8fa',
        border: '#cfd6e2',
        screw: '#adb6c4',
        accent: '#255bfa',
        muted: '#6b7280',
        footerMuted: '#5a6270',
        text: '#101114',
        chipBg: '#eef1f6',
        chipBorder: '#cfd6e2',
        chipText: '#1e293b',
        divider: '#dfe4ec',
      }
    : {
        bg: '#17191c',
        border: '#303235',
        screw: '#3c4048',
        accent: '#72a7ff',
        muted: '#525763',
        footerMuted: '#8b919c',
        text: '#f2f3ee',
        chipBg: '#111318',
        chipBorder: '#252830',
        chipText: '#cfd4dc',
        divider: '#252830',
      };

  const socials = [
    { label: 'Portfolio', brandColor: isDay ? '#255bfa' : '#72a7ff', iconGrid: SOCIAL_ICONS.portfolio },
    { label: 'GitHub', brandColor: isDay ? '#101114' : '#f2f3ee', iconGrid: SOCIAL_ICONS.github },
    { label: 'Instagram', brandColor: '#e4405f', iconGrid: SOCIAL_ICONS.instagram },
    { label: 'Facebook', brandColor: '#1877f2', iconGrid: SOCIAL_ICONS.facebook },
    { label: 'Discord', brandColor: '#5865f2', iconGrid: SOCIAL_ICONS.discord },
    { label: 'Spotify', brandColor: '#1db954', iconGrid: SOCIAL_ICONS.spotify },
    { label: 'Email', brandColor: '#ea4335', iconGrid: SOCIAL_ICONS.gmail },
  ];

  const chipsSvg = socials
    .map((item, idx) => {
      const cx = 24 + idx * 114;
      const iconPalette = { '.': null, B: item.brandColor };
      return `<g>
    <rect x="${cx}" y="38" width="108" height="30" rx="6" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>
    <rect x="${cx + 6}" y="45" width="2.5" height="16" rx="1" fill="${item.brandColor}" opacity="0.95"/>
    <g shape-rendering="crispEdges">
      ${renderPixelGrid(item.iconGrid, iconPalette, cx + 14, 47, 2)}
    </g>
    <text x="${cx + 32}" y="57" font-family="${SANS}" font-size="11.2" font-weight="600" fill="${t.chipText}">${escXml(
        item.label
      )}</text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Connect and transmission footer">
  <title>Connect — Portfolio, GitHub, Instagram, Facebook, Discord, Spotify, Email</title>
  <style>
    .status-led { animation: ledPulse 2.6s ease-in-out infinite; }
    @keyframes ledPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    @media (prefers-reduced-motion: reduce) {
      .status-led { animation: none !important; opacity: 1; }
    }
  </style>

  <!-- Card Background & Border -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <!-- Hardware Corner Screw Dots -->
  <g>
    ${cornerScrews(W, H, 10, t.screw)}
  </g>

  <!-- Top Row: Eyebrow + Callout -->
  <text x="24" y="26" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="0.8">
    <tspan fill="${t.accent}">&gt; CONNECT</tspan><tspan fill="${t.muted}" font-weight="500"> // 05</tspan>
  </text>

  <text x="816" y="26" text-anchor="end" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="0.7">
    <tspan fill="${t.muted}">FIND ME / SAY HELLO </tspan><tspan fill="${t.accent}">✳</tspan>
  </text>

  <!-- Middle Row: 7 Recessed Social Chips -->
  ${chipsSvg}

  <!-- Hairline Divider -->
  <line x1="24" y1="80" x2="816" y2="80" stroke="${t.divider}" stroke-width="1"/>

  <!-- Bottom Row: Status LED + Transmission Footer -->
  <rect class="status-led" x="24" y="91" width="7" height="7" fill="${t.accent}" shape-rendering="crispEdges"/>
  <text x="38" y="99" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="0.6" fill="${t.text}">FEARFULLY AND WONDERFULLY MADE.</text>

  <text x="816" y="99" text-anchor="end" font-family="${MONO}" font-size="10.2" font-weight="600" letter-spacing="0.6">
    <tspan fill="${t.footerMuted}">FAVORED / 524  ·  END OF TRANSMISSION </tspan><tspan fill="${t.accent}" font-weight="700">✳</tspan>
  </text>
</svg>
`;
}

/**
 * Renders all profile SVG cards for the requested theme mode ('day' | 'night')
 * and live telemetry metrics. Returns a map of { 'assets/<name>.svg': svgString }.
 */
export function renderAllCards({
  mode = 'night',
  stats = {},
  avatarPngPath,
  outputDir,
  clockHour,
  clockMinute,
} = {}) {
  const resolvedMode = mode === 'day' ? 'day' : 'night';
  const resolvedStats = {
    contributions: stats.contributions ?? 192,
    repositories: stats.repositories ?? 15,
    apps: stats.apps ?? 8,
    streak: stats.streak ?? 4,
    stars: stats.stars ?? 1,
  };

  const resolvedAvatarPath =
    avatarPngPath ||
    (outputDir ? path.join(outputDir, 'assets', 'avatar-pixel.png') : path.resolve('assets/avatar-pixel.png'));
  const avatarBase64 = fs.readFileSync(resolvedAvatarPath).toString('base64');

  return {
    'assets/hero-room.svg': buildHeroRoomSvg(resolvedMode, clockHour, clockMinute),
    'assets/about-card.svg': buildAboutCardSvg(resolvedMode, avatarBase64, resolvedStats),
    'assets/stats-bar.svg': buildStatsBarSvg(resolvedMode, resolvedStats),
    'assets/card-pennyledger.svg': buildProjectCardSvg(resolvedMode, {
      title: 'PennyLedger',
      desc1: 'Personal budget & expense tracker for wallets,',
      desc2: 'category limits, savings goals & reports.',
      statusText: `★ ${resolvedStats.stars} · Finished`,
      isFeaturedStar: true,
      langText: 'React · Vite',
      langDotColor: '#f1e05a',
      emblemGrid: EMBLEM_PENNYLEDGER,
    }),
    'assets/card-student-records.svg': buildProjectCardSvg(resolvedMode, {
      title: 'Student Records CRUD',
      desc1: 'Academic enrollment portal with search, course',
      desc2: 'filters & real-time year-level analytics.',
      statusText: '✳ Full-Stack',
      isFeaturedStar: false,
      langText: 'PHP 8.3 · MySQL',
      langDotColor: '#8892bf',
      emblemGrid: EMBLEM_STUDENT_RECORDS,
    }),
    'assets/card-mobile-apps.svg': buildProjectCardSvg(resolvedMode, {
      title: 'Mobile Apps (6)',
      desc1: 'Where Did I Put It?, Campus Library, TaskNote,',
      desc2: 'MiniMart & Flutter dark-UI builds.',
      statusText: '✳ 6 Finished',
      isFeaturedStar: false,
      langText: 'Kotlin · Flutter',
      langDotColor: '#a97bff',
      emblemGrid: EMBLEM_MOBILE_APPS,
    }),
    'assets/card-creative-certs.svg': buildProjectCardSvg(resolvedMode, {
      title: 'Videos & AWS Certs',
      desc1: 'Cinematic video editing showcase & AWS cloud',
      desc2: 'credentials (Amazon EC2, Skill Builder).',
      statusText: '✳ Showcase',
      isFeaturedStar: false,
      langText: 'CapCut · Cloud',
      langDotColor: '#ff9900',
      emblemGrid: EMBLEM_CREATIVE_CERTS,
    }),
    'assets/card-stack.svg': buildStackCardSvg(resolvedMode),
    'assets/card-connect.svg': buildConnectCardSvg(resolvedMode),
  };
}
