// Minh họa vector từ bản thử IndoorMap.
const airport = `<svg  viewBox="0 0 390 262" preserveAspectRatio="xMidYMax slice" >
<defs>
 <linearGradient id="airDay" x1="0%" y1="0%" x2="12%" y2="100%"><stop stop-color="#c5f0eb"/><stop offset=".62" stop-color="#e5f8f6"/><stop offset="1" stop-color="#fff1cf"/></linearGradient>
 <linearGradient id="airSun" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#ffc14e"/><stop offset="1" stop-color="#ffe9a4"/></linearGradient>
 <linearGradient id="airGlass" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#1c776b"/><stop offset="1" stop-color="#51cdbc"/></linearGradient>
 <pattern id="airWindows" patternUnits="userSpaceOnUse" width="10" height="16"><path d="M0 0h10v16" stroke="#7ce4d7" stroke-width="1.2" fill="none"/></pattern>
</defs>
<path fill="url(#airDay)" d="M0 0h390v262H0z"/>
<circle cx="337" cy="159" r="55" fill="url(#airSun)"/>
<g fill="#fff" opacity=".9"><path d="M143 90q4-6 18-6 6-14 20-7 11-22 30-16 13 3 18 14 16-3 21 8 13-1 19 7z"/><path d="M321 141q3-6 18-7 8-11 20-6 12-20 35-15v28z"/><path d="M-20 174q13-9 28-7 5-12 22-12 11-17 28-13 14 1 23 17 22-4 29 5 19-2 34 10z"/></g>
<path d="M146 192q66-13 111-50" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="4 5"/>
<path fill="#7cdbce" d="M0 205v-13h23v-5h12v9h34v-7h8v-8h11v10h7v7h24v-3h14v-7h20v-12h9v8h13v-5h7v10h15v-13h4v-9h5v-7h3v-5h3v12h4v22h8v-28h5v-11h3v-6h2v10h2v11h6v22h8v-7h15v7h37v-13h8v6h11v-7h16v-7h16v14h13v-19h12v13h16v-5h24v78H0z"/>
<path d="M0 210v-8h27v-6h30v8h36v-4h15v-7h9v3h22v4h19v-14h9v13h9v-4h18v4h45v-10h11v7h42v-7h98v52H0z" fill="#5fc6b9"/>
<g transform="translate(309 136)">
<path d="M-11 77l5-53H7l5 53" fill="#fff8e7"/><path d="M1 25h6l5 52H3z" fill="#5db8ab"/><path d="M-7 41H8l-1-11H-6z" fill="#e79d39"/>
<path d="M-21 10h42l-6 17h-30z" fill="#145a51"/><path d="M-18 13h36l-3 8h-30z" fill="#329d8f"/><path d="M-10 11l2 11m7-11v11m11-11L8 22" stroke="#ddf6f3" stroke-width="1.3"/>
<path d="M-16 9l5-5h22l6 5M-15 25h30v5h-30z" fill="#fffae9"/><path d="M-22 9h44v3h-44zm7 20h30v3h-30z" fill="#14655a"/><path d="M0 4v-16M-7 5v-9M7 5v-8" stroke="#1b645a" stroke-width="1.7"/><circle cy="-12" r="2.1" fill="#ec804a"/>
</g>
<g transform="translate(267 121) rotate(-20) scale(.83)">
<path fill="#23a493" d="M-10 0l-27-27h11L12 1z"/>
<path fill="#fff" d="M-68-22h10l19 14h76q16 0 26 9 2 4-9 6H-34l-24-5z"/>
<path d="M-55-1l30 4h85q-2 5-17 5h-72z" fill="#74e6d7"/>
<path d="M-67-22h10l20 15-20 5z" fill="#129e8c"/><path d="M-59-17l11 9-7 1z" fill="#ffd05d"/>
<path d="M-26-3H30" stroke="#1d655c" stroke-width="2.5" stroke-linecap="round" stroke-dasharray=".1 5"/>
<path d="M42-6L48-5 55-1H41z" fill="#196a5f"/>
<path d="M-12 3h28l-46 27h-12z" fill="#23dac1"/><path d="M-39 28l52-24-43 26z" fill="#188576"/>
<path d="M-13 15l4-5h14l-2 8h-13z" fill="#fff"/><path d="M3 10q5 4 0 8H0l2-8z" fill="#216d63"/>
</g>
<path d="M0 216l87-15 67 4 105-24 81 8 50-9v82H0z" fill="url(#airGlass)"/>
<path d="M0 216l87-15 67 4 105-24 81 8 50-9v82H0z" fill="url(#airWindows)"/>
<path d="M-5 212l86-17 74 6 103-26 82 9 56-12-6 10-50 10-82-9-104 24-69-5-85 17z" fill="#fffef7"/>
<path d="M-1 219l86-17 69 5 104-24 82 9 53-11" stroke="#1a6b60" stroke-width="2" fill="none"/>
<path d="M260 186v54m39-50v50m40-45v45m-126-45v41m-36-31v31" stroke="#dbf5f2" stroke-width="3"/>
<path d="M0 226l390-20v55H0z" fill="#338378"/><path d="M0 224l390-20" stroke="#dcf6f3" stroke-width="3"/>
</svg>
`;
function otherSky(id) {
  const university = id === 'school';
  const windows = (x, y, w, h, n, m, color) =>
    Array.from({ length: m }, (_, j) =>
      Array.from(
        { length: n },
        (_, i) =>
          '<rect x="' +
          (x + i * (w + 5)) +
          '" y="' +
          (y + j * (h + 5)) +
          '" width="' +
          w +
          '" height="' +
          h +
          '" rx="1" fill="' +
          color +
          '"/>',
      ).join(''),
    ).join('');
  const trees = [0, 37, 102, 152, 180, 210, 356, 388]
    .map(
      (x, i) =>
        '<g transform="translate(' +
        x +
        ' ' +
        (219 - (i % 3) * 4) +
        ')"><rect x="-2" y="0" width="4" height="33" fill="#558b91"/><circle r="' +
        (14 + (i % 4) * 2) +
        '" fill="' +
        (i % 2 ? '#68bdac' : '#399e97') +
        '"/><circle cx="-6" cy="-7" r="9" fill="#93d6b4"/></g>',
    )
    .join('');
  const tower = university
    ? '<path d="M201 220v-62h143v62" fill="#f8d59b"/><path d="M198 157h150v5H198z" fill="#288478"/>' +
      windows(209, 168, 9, 9, 10, 3, '#358278') +
      '<path fill="#fefaf1" d="M249 211v-84h67v84z"/><path fill="#1e7368" d="M237 131l45-29 46 29z"/><path d="M245 131h75v5h-75zM276 188h13v27h-13z" fill="#1e7368"/><circle cx="282" cy="151" r="11" stroke="#227065" stroke-width="2.3" fill="#fff"/><path d="M282 144v7l5 3M282 103V80" stroke="#1f5f57" stroke-width="2" fill="none"/><path fill="#1eae9b" d="M283 80l23 4-23 6z"/><path d="M260 171v41m9-41v41m26-41v41m9-41v41" stroke="#99ded5" stroke-width="5"/><path d="M243 166h80v6h-80z" fill="#298f81"/>'
    : '<path fill="#5fcdbe" d="M197 211v-62h165v62z"/>' +
      windows(204, 156, 11, 8, 10, 4, '#E2F6F2') +
      '<path fill="#fbfefe" d="M244 214V105h85v109z"/><path fill="#1c695f" d="M241 99h91v8h-91z"/><path fill="#108a88" d="M281 114h10v10h10v10h-10v10h-10v-10h-10v-10h10z"/>' +
      windows(250, 152, 8, 9, 6, 2, '#348e82') +
      '<path fill="#268a92" d="M247 183h79v8h-79z"/><path fill="#52c0b1" d="M271 191h30v25h-30z"/><path d="M286 191v25" stroke="#fff" stroke-width="2"/>';
  return (
    '<svg viewBox="0 0 390 262"  preserveAspectRatio="xMidYMax slice" ><defs><linearGradient id="clouds" x2="0%" y2="100%"><stop stop-color="' +
    (university ? '#c5f0eb' : '#94e9dd') +
    '"/><stop offset=".8" stop-color="#f2fcfb"/></linearGradient></defs><path fill="url(#clouds)" d="M0 0h390v262H0z"/><circle cx="330" cy="134" r="52" fill="#ffcf6a"/><path fill="#fff" d="M310 113q6-6 19-7 8-12 20-7 13-20 42-19v34zM40 187q19-15 32-9 20-22 42-7 19-7 37 16z"/><path d="M0 206l66-12 46 6 48-16 62 6 115-29 60 5v91H0z" fill="#99d5cd"/>' +
    '<g transform="translate(34 42) scale(.89)">' +
    tower +
    '</g>' +
    trees +
    '<path d="M0 213l141-10 79 7 100-7 70 13v46H0z" fill="#88c9ad"/></svg>'
  );
}
export const scenes = { airport, school: otherSky('school'), hospital: otherSky('hospital') };
