// Inline SVG keeps touch controls, map legends and the journal readable at
// device resolution. Every symbol is also distinguishable without colour.
const marks: Record<string, string> = {
  sun: '<g stroke="#d3661d" stroke-width="2.6"><path d="M16 1V5M16 27V31M1 16H5M27 16H31M5 5l3 3m16 16 3 3M27 5l-3 3M8 24l-3 3"/><circle cx="16" cy="16" r="8" fill="#ffce35"/></g><path d="M11 15q1-4 5-4" stroke="white" stroke-width="2.5" fill="none"/>',
  moon: '<path fill="#aaa2ff" stroke="#5856a8" stroke-width="2" d="M24 3C8 0-6 24 14 29Q25 32 30 19C18 27 9 8 24 3Z"/><path fill="#ffae33" d="m24 5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>',
  bell: '<g stroke="#a4561d" stroke-width="1.9"><circle cx="16" cy="26" r="4" fill="#fc7541"/><path d="M5 23Q8 19 8 13Q8 7 14 6V4Q16 1 18 4V6Q24 7 24 13Q24 19 28 23V25H5Z" fill="#ffbe32"/></g><path d="M12 15Q12 10 15 10M9 21H23" stroke="#fff9b4" stroke-width="2.5" fill="none"/>',
  cup: '<g stroke="#993e45" stroke-width="2"><path fill="none" d="M23 12Q33 9 30 15Q28 21 20 19"/><path fill="#ff8687" d="M2 10H25Q25 26 14 26Q2 26 2 10Z"/><ellipse fill="#bd753f" cx="13.5" cy="10" rx="11.5" ry="3"/><path d="M3 27H25"/></g><path d="m13 17q4-5 5 0l-5 5-5-5q1-5 5 0" fill="#fffeca"/>',
  kite: '<path d="M21 19Q20 31 6 29" fill="none" stroke="#7e3f48" stroke-width="2"/><path fill="#f45755" stroke="#993e45" stroke-width="1.8" d="M3 10 16 2 28 9 21 23Z"/><path fill="#ffeb84" d="M5 10 17 10 16 3ZM17 10 27 9 21 21"/><path fill="#3477c8" d="m10 24 5 2 4-4 2 7-6-1-3 3Z"/>',
  band: '<g stroke="#932d27" stroke-width="1.5"><path d="M2 11 Q15 7 30 11V20Q14 16 2 20Z" fill="#ff5725"/><path d="M25 16l5 11-6-3-3 5-1-10Z" fill="#ee4b21"/></g><path d="M16 5l8 10-8 9-8-9Z" fill="#ffdb53" stroke="#ba601f" stroke-width="1.6"/><path d="M16 9l4 6-4 5-4-5Z" fill="#135d7e"/><circle cx="16" cy="14" r="1.9" fill="#fffdd0"/>',
  wings:
    '<path fill="#f8bb52" stroke="#934c31" stroke-width="1.7" d="M28 3C17 5 4 12 4 22a6 6 0 0 0 9 5l8-3-4-2c5-1 10-5 11-9l-6 1c4-3 7-7 6-11Z"/><path fill="#fff3c2" d="M27 5Q10 10 7 21L17 15Q23 11 27 5M24 16L10 22Q17 21 24 16"/><circle cx="8" cy="24" r="4.5" fill="#12cecd" stroke="#7c512e" stroke-width="1.7"/>',
  lamp: '<g stroke="#713d35" stroke-width="2"><rect x="11" y="2" width="10" height="11" rx="5" fill="none"/><path fill="#ef8347" d="M6 12 10 8H22L26 12 24 14V24L26 26V29H6V26L8 24V14Z"/><rect fill="#ffe35f" x="9" y="14" width="14" height="10" rx="2"/></g><path fill="#fffede" d="m16 14 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>',
  heart:
    '<path fill="#ff4963" stroke="#88354c" stroke-width="1.8" d="M16 28C7 22 2 17 2 10 2 2 12 1 16 8 20 1 30 2 30 10 30 17 25 22 16 28Z"/><path fill="#cc3658" d="M4 15Q17 27 29 12Q27 21 16 27Q8 22 4 15"/><path d="M7 11Q8 7 11 8" stroke="white" stroke-width="3" fill="none"/>',
  gem: '<path fill="#27b6ef" stroke="#184365" stroke-width="2" d="M2 12 9 4H23L30 12 16 28Z"/><path fill="#97ffff" d="M3 12 10 5H22L29 12"/><path fill="#3de2fc" d="M10 12 16 5 22 12 16 26Z"/><path fill="#2474d1" d="M16 26 22 12H29Z"/><path fill="#fff" d="M5 11 10 5H15L10 11Z"/>',
  journal:
    '<path stroke="#ffd780" fill="#984a32" stroke-width="2" d="M6 3H25Q28 3 28 6V28H6Q3 28 3 25V6Q3 3 6 3Z"/><path fill="#fff4ce" d="M7 23H27V27H7Q3 25 7 23"/><path fill="#ffc24a" d="M6 3H9V22H6ZM18 6 20 11 25 13 20 15 18 20 16 15 11 13 16 11Z"/><path fill="#ff715a" d="M12 23H17V31L14.5 29 12 31Z"/>',
  star: '<path fill="#ffbf42" stroke="#be6b27" stroke-width="1.7" d="m16 2 4.5 9 10 1.4-7.2 7 1.7 10-9-4.7-9 4.7 1.7-10-7.2-7 10-1.4Z"/><path fill="#fff7bf" d="m16 5 1 10-9-1.7 5-.7Z"/>',
  pearl:
    '<circle cx="16" cy="16" r="13" fill="#d9c8f8" stroke="#746ca8" stroke-width="2"/><circle cx="14" cy="13" r="10" fill="#fff1eb"/><circle cx="11" cy="10" r="4" fill="white"/>',
  air: '<path fill="none" stroke="#acfcf8" stroke-width="3.5" d="M4 11H16C25 10 18 0 14 6M2 17H25C32 16 28 8 25 11M8 23H18C24 23 21 31 17 28"/>',
  water:
    '<path fill="#2ebafe" stroke="#b1faff" stroke-width="2.2" d="M16 2C15 9 5 13 5 19A11 10 0 0 0 27 19C27 12 19 8 16 2Z"/><path d="M10 19 12 16" stroke="white" stroke-width="3"/>',
  rock: '<path fill="#b87b58" stroke="#ffe0a2" stroke-width="2" d="m2 22 6-15 12-3 10 14-4 9H7Z"/><path fill="#70485e" d="m10 17 11-3 7 4-3 8H12Z"/><path fill="#f9ae61" d="m9 8 10-3-4 7L7 14Z"/>',
  forest:
    '<path fill="#41b94f" stroke="#b3ff88" stroke-width="2" d="M7 25Q0 6 28 3Q27 25 7 25Z"/><path stroke="#eeff91" stroke-width="2.8" fill="none" d="M3 29 22 10M11 21V13M14 18H22"/>',
  fire: '<path d="M16 2Q26 8 22 16Q25 15 27 11C37 36 -2 36 5 15Q8 11 9 9Q9 14 12 15Q17 9 16 2" fill="#ff6341" stroke="#ffc63c" stroke-width="2"/><path fill="#ffec7f" d="M16 13Q10 22 10 24C10 32 23 30 22 23Q22 19 16 13"/>',
  ice: '<path d="M16 2 27 11 24 23 16 30 7 23 4 11Z" fill="#67c3ff" stroke="#d3faff" stroke-width="1.8"/><path d="M16 4V28M6 11 26 21M6 21 26 11M12 7 16 11 20 7M12 25 16 21 20 25" stroke="#fff" stroke-width="2" fill="none"/>',
  base: '<path fill="#ffe2a1" stroke="#ffaf5c" stroke-width="1.8" d="M27 8C21 2 21 8 25 14 35 35-5 33 6 13Q19-5 27 8Z"/><path d="M12 17v2m8-2v2" stroke="#432738" stroke-width="2.8"/><path fill="#ad4040" d="M13.5 20Q16 21 18.5 20Q16 26 13.5 20"/>',
  globe:
    '<circle cx="16" cy="16" r="13" fill="#39b7d1" stroke="#29567a" stroke-width="1.8"/><path fill="#beec72" d="M5 12 11 6 17 4 21 9 15 13 13 19 5 17ZM20 17 26 13 28 20 23 26 19 27 16 21Z"/>',
  settings:
    '<path d="M5 8H27M5 16H27M5 24H27" stroke="currentColor" stroke-width="3"/><g stroke="currentColor" fill="#ffcb65" stroke-width="2"><circle cx="12" cy="8" r="3"/><circle cx="21" cy="16" r="3"/><circle cx="10" cy="24" r="3"/></g>',
  scroll:
    '<path fill="#ffdf98" stroke="#a76933" stroke-width="2" d="M6 4H25Q31 4 29 10H24V25Q24 29 18 29H5Q1 28 3 22H8V10H3Q1 4 6 4Z"/><path stroke="#a76933" stroke-width="2" d="M12 11H20M12 16H19M12 21H17"/>',
  close: '<path d="M8 8 24 24M24 8 8 24" stroke="currentColor" stroke-width="4"/>',
  lock: '<path d="M10 15V10A6 6 0 0 1 22 10V15" stroke="currentColor" stroke-width="4" fill="none"/><rect x="6" y="13" width="20" height="16" rx="5" fill="currentColor"/><path d="M16 19v4" stroke="#233b50" stroke-width="3"/>',
  check: '<path d="m6 16 7 7L26 8" stroke="currentColor" stroke-width="5" fill="none"/>',
  jump: '<path stroke="currentColor" d="M16 24V5M6 15 16 5 26 15M8 28H24" stroke-width="3.4" fill="none"/>',
  roll: '<path stroke="currentColor" d="M8 24C-4 6 27-5 28 15 30 30 9 31 11 17 12 10 22 13 19 18M4 24H9V18" stroke-width="3" fill="none"/>',
  blade: '<path fill="#eafaf6" stroke="#2e7f74" stroke-width="1.6" d="M29 3 27 11 14 23 9 18 21 5Z"/><path stroke="#2e8f78" stroke-width="1.8" d="M13 19 25 7"/><path stroke="#ffbf42" stroke-width="4" fill="none" d="M6 16Q8 23 16 26"/><path stroke="#ffbf42" stroke-width="3.4" d="M9 23 4 28"/>',
  down: '<path stroke="currentColor" d="M7 11 16 20 25 11M6 25H26M16 4V18" stroke-width="3.5" fill="none"/>',
  marker:
    '<path d="M16 30Q5 19 5 12A11 11 0 0 1 27 12Q27 19 16 30Z" fill="currentColor"/><circle cx="16" cy="12" r="4" fill="#155276"/>',
  gloop:
    '<path fill="#231c3a" d="M2 22Q2 11 16 8L23 3V10Q30 14 30 22C30 32 2 32 2 22Z"/><path stroke="#fff0d4" stroke-width="5" d="M11 17v3m9-3v3"/>',
};
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" class="icon icon-' +
    name +
    '" viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round">' +
    marks[name] +
    "</svg>"
  );
}

export function cut(tier: number) {
  return `<span class="cut" style="--cut:${tier * 20}%" aria-hidden="true"></span>`;
}
