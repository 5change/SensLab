(function () {
  'use strict';
  const paths = {
    aim: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.01',
    focus:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.01',
    history:'M3.5 5V10H8.5M3.5 10a9 9 0 1 1 .8 6.6M12 7v5l3.5 2',
    settings:'M10 2h4l.7 2.4 2.1.9 2.3-1.1 2 3.5-1.6 1.9v4.8l1.6 1.9-2 3.5-2.3-1.1-2.1.9L14 22h-4l-.7-2.4-2.1-.9-2.3 1.1-2-3.5 1.6-1.9V9.6L2.9 7.7l2-3.5 2.3 1.1 2.1-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
    timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 14l3-4M9 2h6M18 8l2-2',
    layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    eyeoff:'M3 3l18 18M9 5.5A14 14 0 0 1 22 12a19 19 0 0 1-3 3.8M6 6.7A16 16 0 0 0 2 12q5 9 14 6M10 10a3 3 0 0 0 4 4',
    sliders:'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-5 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    reset:'M3 5v5h5M3 10a9 9 0 1 1 1 7',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.2',
    mouse:'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 6v4',
    bolt:'M14 2 4 14h7l-1 8L20 9h-7z',
    arrow:'M3 12h17m-7-7 7 7-7 7',
    back:'M21 12H4m7-7-7 7 7 7',
    down:'M6 9l6 6 6-6',
    chevron:'M9 6l6 6-6 6',
    shield:'M12 2q5 3 8 3v6q0 7-8 11-8-4-8-11V5q3 0 8-3ZM8.5 12l2.5 2.5 5-5',
    ruler:'M2 15 15 2l7 7-13 13zM6 11l3 3m1-7 2 2m2-6 3 3',
    play:'M7 4.5v15l12-7.5z',
    close:'M5 5l14 14M5 19 19 5',
    check:'M4 12l5 5L20 6',
    copy:'M8 8h13v13H8zM4 16H3V3h13v1',
    trash:'M3 6h18m-12 0V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    download:'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
    monitor:'M2 4h20v13H2zM8 21h8m-4-4v4',
    chart:'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z'
  };
  function icon(name) {
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[name]}"/></svg>`;
  }
  let tileNumber=0;
  function tile(index) {
    const id='scene'+index+'_'+(++tileNumber);
    const target = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r*2.5}" fill="url(#${id}glow)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}red)" stroke="#ff6370" stroke-width=".8"/>`;
    const cross = (x,y,scale) => `<g transform="translate(${x},${y}) scale(${scale})" stroke="#fff" stroke-width="1.8" fill="none"><path d="M-10 0h7M3 0h7M0 -10v7M0 3v7"/><circle r=".8" fill="white" stroke="none"/></g>`;
    const drawings=[
      `<path d="M24 53Q41 17 91 23" stroke="#ff9d97" fill="none" stroke-dasharray="4 3" stroke-width="1.4"/><path d="m79 17 10 5-10 5" stroke="#ffb2a9" fill="none"/>${target(98,23,9)}${cross(25,53,.92)}`,
      `<g fill="none" stroke="#ff6167"><circle cx="67" cy="39" r="29" opacity=".34"/><circle cx="67" cy="39" r="21" opacity=".74"/><circle cx="67" cy="39" r="13" opacity=".95"/></g>${target(67,39,5)}${cross(67,39,1.14)}`,
      `<path d="M6 53Q20 20 44 38T87 46L124 23" fill="none" stroke="#ff8683" stroke-width="1.6" stroke-dasharray="4 3"/><path d="m113 22 11 1-4 10" fill="none" stroke="#ff877e" stroke-width="1.6"/><g opacity=".27">${target(53,44,8)}</g><g opacity=".54">${target(68,48,9)}</g>${target(84,47,10)}${cross(84,47,1.25)}`,
    `<path d="M8 40h118" stroke="#ff848b" stroke-dasharray="5 4" stroke-width="2"/>${target(105,40,7)}${cross(44,40,1.35)}`,
   `<path d="M18 32H74m-66 9h46m-24 9h46M96 26l18 14-18 14" stroke="#ff737d" stroke-width="2.8" fill="none"/>${target(81,40,10)}${cross(110,40,1.18)}`,
   `<path d="M8 13L104 29 30 52l94 12" stroke="#ff8087" stroke-width="2.8" fill="none" stroke-dasharray="6 3"/>${target(30,52,8)}${cross(44,48,1.12)}`
    ];
    return `<svg class="tile" aria-hidden="true" viewBox="0 0 134 78" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="${id}" patternUnits="userSpaceOnUse" width="15" height="15" x="7" y="9"><path d="M15 0H0V15" fill="none" stroke="#8490a4" opacity=".24"/></pattern>
        <radialGradient id="${id}red" cx=".38" cy=".3" r=".76"><stop stop-color="#ff8782"/><stop offset=".48" stop-color="#ff3947"/><stop offset="1" stop-color="#ad0b28"/></radialGradient>
        <radialGradient id="${id}glow"><stop stop-color="#ff1a2f" stop-opacity=".55"/><stop offset="1" stop-color="#ff192e" stop-opacity="0"/></radialGradient>
        <linearGradient id="${id}bg" x2=".2" y2="1"><stop stop-color="#141922"/><stop offset="1" stop-color="#2a303c"/></linearGradient>
      </defs>
      <path fill="url(#${id}bg)" d="M0 0h134v78H0z"/><path fill="url(#${id})" d="M0 0h134v78H0z"/>
      ${drawings[index]}</svg>`;
  }
  window.Art = {icon, tile};
})();
