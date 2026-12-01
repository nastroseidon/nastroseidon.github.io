// Original symbol artwork for the slot machines. Each shape is drawn in a 100x100 box
// and tinted with the symbol's colour. Not based on any published game's art.
(function () {
  'use strict';
  var SHAPES = {
    gem: '<polygon points="50,6 90,36 76,92 24,92 10,36" fill="{c}"/><polygon points="50,6 90,36 50,44 10,36" fill="#fff" opacity=".35"/><polyline points="10,36 50,92 90,36" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="2"/>',
    coin: '<circle cx="50" cy="50" r="44" fill="{c}"/><circle cx="50" cy="50" r="30" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="4"/><circle cx="50" cy="50" r="22" fill="#fff" opacity=".18"/>',
    bell: '<path d="M50 10c-18 0-30 14-30 36v22l-10 12h80l-10-12V46c0-22-12-36-30-36z" fill="{c}"/><circle cx="50" cy="84" r="8" fill="{c}"/><path d="M30 40c2-10 8-16 14-18" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="5" stroke-linecap="round"/>',
    flame: '<path d="M50 6c10 18 28 28 28 52a28 28 0 0 1-56 0c0-14 8-22 14-30 2 10 6 14 10 16C44 30 44 18 50 6z" fill="{c}"/><path d="M50 52c6 8 14 12 14 24a14 14 0 0 1-28 0c0-8 6-12 14-24z" fill="#fff" opacity=".35"/>',
    star: '<polygon points="50,6 61,36 93,37 67,56 77,88 50,70 23,88 33,56 7,37 39,36" fill="{c}"/>',
    crown: '<path d="M8 74L14 30l24 22 12-30 12 30 24-22 6 44z" fill="{c}"/><rect x="10" y="74" width="80" height="12" rx="3" fill="{c}"/><circle cx="50" cy="22" r="5" fill="#fff" opacity=".4"/>',
    fish: '<ellipse cx="44" cy="50" rx="34" ry="22" fill="{c}"/><path d="M72 50L94 30v40z" fill="{c}"/><circle cx="28" cy="44" r="5" fill="#000" opacity=".5"/>',
    leaf: '<path d="M14 86C10 40 40 12 90 10c2 50-26 80-76 76z" fill="{c}"/><path d="M20 80C40 58 56 42 74 26" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="3"/>',
    moon: '<path d="M62 8a42 42 0 1 0 30 70A36 36 0 0 1 62 8z" fill="{c}"/>',
    shield: '<path d="M50 6l38 14v30c0 24-16 40-38 46C28 90 12 74 12 50V20z" fill="{c}"/><path d="M50 16l28 10v22c0 18-12 30-28 36" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="4"/>',
    bar: '<rect x="8" y="30" width="84" height="40" rx="8" fill="{c}"/><rect x="14" y="36" width="72" height="8" rx="3" fill="#fff" opacity=".3"/><text x="50" y="62" font-size="26" font-family="Georgia,serif" font-weight="700" text-anchor="middle" fill="#111" opacity=".7">777</text>',
    orb: '<circle cx="50" cy="50" r="42" fill="{c}"/><circle cx="36" cy="34" r="12" fill="#fff" opacity=".45"/>'
  };

  function svg(shape, color) {
    var body = SHAPES[shape] || SHAPES.orb;
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      body.split('{c}').join(color) + '</svg>';
  }

  window.SlotIcons = { svg: svg, shapes: Object.keys(SHAPES) };
})();
