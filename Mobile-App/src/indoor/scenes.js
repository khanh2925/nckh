// Minh họa vector từ bản thử IndoorMap.
const airport = `<svg  viewBox="0 0 390 262" preserveAspectRatio="xMidYMax slice" >
<defs>
 <linearGradient id="airDay" x1="0%" y1="0%" x2="12%" y2="100%"><stop stop-color="#BADCFA"/><stop offset=".62" stop-color="#E6F3FC"/><stop offset="1" stop-color="#FFF3D7"/></linearGradient>
 <linearGradient id="airSun" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#FFB655"/><stop offset="1" stop-color="#FFE7AA"/></linearGradient>
 <linearGradient id="airGlass" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#366896"/><stop offset="1" stop-color="#88BADE"/></linearGradient>
 <pattern id="airWindows" patternUnits="userSpaceOnUse" width="10" height="16"><path d="M0 0h10v16" stroke="#ADD3E9" stroke-width="1.2" fill="none"/></pattern>
</defs>
<path fill="url(#airDay)" d="M0 0h390v262H0z"/>
<circle cx="337" cy="159" r="55" fill="url(#airSun)"/>
<g fill="#fff" opacity=".9"><path d="M143 90q4-6 18-6 6-14 20-7 11-22 30-16 13 3 18 14 16-3 21 8 13-1 19 7z"/><path d="M321 141q3-6 18-7 8-11 20-6 12-20 35-15v28z"/><path d="M-20 174q13-9 28-7 5-12 22-12 11-17 28-13 14 1 23 17 22-4 29 5 19-2 34 10z"/></g>
<path d="M146 179q66-13 111-50" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="4 5"/>
<path fill="#ABCCE1" d="M0 205v-13h23v-5h12v9h34v-7h8v-8h11v10h7v7h24v-3h14v-7h20v-12h9v8h13v-5h7v10h15v-13h4v-9h5v-7h3v-5h3v12h4v22h8v-28h5v-11h3v-6h2v10h2v11h6v22h8v-7h15v7h37v-13h8v6h11v-7h16v-7h16v14h13v-19h12v13h16v-5h24v78H0z"/>
<path d="M0 210v-8h27v-6h30v8h36v-4h15v-7h9v3h22v4h19v-14h9v13h9v-4h18v4h45v-10h11v7h42v-7h98v52H0z" fill="#84AFCE"/>
<g transform="translate(309 136)">
<path d="M-11 77l5-53H7l5 53" fill="#fff8e7"/><path d="M1 25h6l5 52H3z" fill="#8BB1CB"/><path d="M-7 41H8l-1-11H-6z" fill="#e79d39"/>
<path d="M-21 10h42l-6 17h-30z" fill="#183B62"/><path d="M-18 13h36l-3 8h-30z" fill="#498AB9"/><path d="M-10 11l2 11m7-11v11m11-11L8 22" stroke="#ddf6f3" stroke-width="1.3"/>
<path d="M-16 9l5-5h22l6 5M-15 25h30v5h-30z" fill="#fffae9"/><path d="M-22 9h44v3h-44zm7 20h30v3h-30z" fill="#214A71"/><path d="M0 4v-16M-7 5v-9M7 5v-8" stroke="#264563" stroke-width="1.7"/><circle cy="-12" r="2.1" fill="#ec804a"/>
</g>
<g transform="translate(267 111) rotate(-20) scale(.83)">
<path fill="#237E92" d="M-10 0l-27-27h11L12 1z"/>
<path fill="#fff" d="M-68-22h10l19 14h76q16 0 26 9 2 4-9 6H-34l-24-5z"/>
<path d="M-55-1l30 4h85q-2 5-17 5h-72z" fill="#ACCDE0"/>
<path d="M-67-22h10l20 15-20 5z" fill="#007B70"/><path d="M-59-17l11 9-7 1z" fill="#ffd05d"/>
<path d="M-26-3H30" stroke="#133856" stroke-width="2.5" stroke-linecap="round" stroke-dasharray=".1 5"/>
<path d="M42-6L48-5 55-1H41z" fill="#173652"/>
<path d="M-12 3h28l-46 27h-12z" fill="#60BABD"/><path d="M-39 28l52-24-43 26z" fill="#137780"/>
<path d="M-13 15l4-5h14l-2 8h-13z" fill="#fff"/><path d="M3 10q5 4 0 8H0l2-8z" fill="#284D64"/>
</g>
<path d="M0 216l87-15 67 4 105-24 81 8 50-9v82H0z" fill="url(#airGlass)"/>
<path d="M0 216l87-15 67 4 105-24 81 8 50-9v82H0z" fill="url(#airWindows)"/>
<path d="M-5 212l86-17 74 6 103-26 82 9 56-12-6 10-50 10-82-9-104 24-69-5-85 17z" fill="#fffef7"/>
<path d="M-1 219l86-17 69 5 104-24 82 9 53-11" stroke="#214C73" stroke-width="2" fill="none"/>
<path d="M260 186v54m39-50v50m40-45v45m-126-45v41m-36-31v31" stroke="#D3E8F2" stroke-width="3"/>
<path fill="#fff" opacity=".22" d="M84 205h13l-10 21H74zm13 0h5l-10 21h-5zm157-20h16l-11 29h-16zm26 2h7l-10 26h-7z"/>
<path d="M0 226l390-20v55H0z" fill="#2E536F"/><path d="M0 224l390-20" stroke="#ECF6FC" stroke-width="3"/>
</svg>
`;
function windows(x, y, cols, rows, w, h, fill) {
  return Array.from(
    { length: rows * cols },
    (_, i) =>
      `<rect x="${x + (i % cols) * (w + 4)}" y="${y + Math.floor(i / cols) * (h + 5)}" width="${w}" height="${h}" fill="${fill}" opacity="${i % 4 === 1 ? 0.7 : 1}"/>`,
  ).join('');
}

function trees(points, light, dark) {
  return points
    .map(
      ([x, y, r]) => `<g transform="translate(${x} ${y})">
    <ellipse cy="-3" rx="${r}" ry="${r * 1.28}" fill="${dark}"/>
    <ellipse cx="-3" cy="-7" rx="${r * 0.8}" ry="${r}" fill="${light}"/>
    <path d="M0 27V-5m0 13-6-7m6 10 6-6" fill="none" stroke="#395856" stroke-width="2.5"/>
  </g>`,
    )
    .join('');
}

// Brick arcades and a clock tower frame the campus courtyard.
const school = `<svg viewBox="0 0 390 262" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="campusSky" x2="0%" y2="100%"><stop stop-color="#FFDEBA"/><stop offset=".85" stop-color="#FFF6E2"/></linearGradient></defs>
<path fill="url(#campusSky)" d="M0 0h390v262H0z"/>
<circle cx="323" cy="124" r="48" fill="#FFB650"/>
<path fill="#FFFDF7" d="M147 78q8-10 17-8 17-16 33-4 13-4 21 6 14-2 24 6zM305 132q12-9 21-7 15-21 36-13 14-11 32-8v28z"/>
<path d="M0 183q57-26 115 0t103-4l83-18 89 10v90H0z" fill="#E0D3A7"/>
<path d="M0 203q54-31 114-12t94-1l90-4 92 4v72H0z" fill="#A6B78E"/>
<path d="M190 224v-68h177v68z" fill="#D77448"/><path d="M187 153h182v7H187z" fill="#823F32"/>
${windows(195, 165, 15, 3, 7, 11, '#654439')}
<path d="M190 183h177M190 199h177" stroke="#FFDBAC" stroke-width="3"/>
<path fill="#954429" d="M248 127h72v99h-72z"/>
<path fill="#FFF2D8" d="M242 128h69v96h-69z"/><path fill="#B35534" d="M233 132l44-31 44 31z"/>
<path d="M238 134h78M239 171h76" stroke="#853D2D" stroke-width="4"/>
<path d="M277 106V76" stroke="#744C37" stroke-width="2"/><path fill="#D74837" d="M278 76l23 6-23 6z"/>
<circle cx="277" cy="152" r="12" stroke="#88492E" stroke-width="3" fill="#fff"/>
<path d="M277 144v8l6 3" stroke="#4B4744" stroke-width="2" fill="none"/>
<path fill="#6B4A3A" d="M246 224v-32a7 7 0 0 1 14 0v32zm21 0v-31a10 10 0 0 1 20 0v31zm27 0v-32a7 7 0 0 1 14 0v32z"/>
<path d="M0 225l128-11 262 4v44H0z" fill="#87A978"/>
<path d="M266 217h22l61 45H158z" fill="#F7D49F"/>
${trees(
  [
    [1, 197, 24],
    [43, 208, 14],
    [92, 196, 19],
    [121, 208, 15],
    [170, 190, 22],
    [202, 205, 14],
    [352, 202, 17],
    [380, 183, 30],
  ],
  '#729764',
  '#426D56',
)}
</svg>`;

const hospital = `<svg viewBox="0 0 390 262" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="medicalSky" x2="0%" y2="100%"><stop stop-color="#C1E5EE"/><stop offset="1" stop-color="#F9FBF5"/></linearGradient></defs>
<path fill="url(#medicalSky)" d="M0 0h390v262H0z"/>
<path fill="white" d="M153 88q12-12 24-9 16-23 38-12 15 0 24 13 13-2 21 8zM300 122q17-15 37-10 15-23 31-18 15-12 27-10v38z"/>
<path fill="#B1D2D8" d="M0 208v-27h26v8h54v-14h31v22h44v-31h26v14h28v-30h34v50h104v-51h19v-8h24v111H0z"/>
<path fill="#92B6CA" d="M191 225v-76h187v76z"/>
${windows(198, 156, 13, 4, 10, 9, '#E4F2F7')}
<path fill="#D5E5E9" d="M230 121l34-20h76v126H230z"/>
<path fill="#FFF" d="M253 105h87v122h-87z"/>
<path d="M252 105h90v6h-90z" fill="#4884A4"/>
<path fill="#008572" d="M291 118h11v10h10v11h-10v10h-11v-10h-10v-11h10z"/>
${windows(261, 156, 6, 2, 9, 10, '#447C9E')}
<path fill="#44869A" d="M263 190h67v34h-67z"/><path d="M295 192v29m-21-29v29m42-29v29" stroke="#CCE6E8" stroke-width="3"/>
<path fill="#007C74" d="M246 187h100v7H246z"/><path fill="#53869B" d="M227 122l25-17v6l-25 17z"/>
<path d="M0 228Q81 182 214 218l176-1v45H0z" fill="#94C1A6"/>
<path d="M275 219h45l65 43H183z" fill="#D3DEDC"/>
${trees(
  [
    [8, 208, 14],
    [58, 207, 17],
    [80, 201, 22],
    [142, 211, 11],
    [179, 192, 22],
    [218, 206, 15],
    [365, 201, 18],
    [388, 193, 24],
  ],
  '#69AD86',
  '#408672',
)}
</svg>`;

export const scenes = { airport, school, hospital };
// A close crop of the same landmark appears in the map list.
export const thumbnails = Object.fromEntries(
  Object.entries(scenes).map(([key, scene]) => [
    key,
    scene.replace('0 0 390 262', key === 'airport' ? '189 57 197 168' : '186 65 195 166'),
  ]),
);
