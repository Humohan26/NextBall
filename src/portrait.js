// Inked close-up of the setter, drawn on a separate layer.
function cutIn() {
  c.save();
  c.translate(1129 + Math.max(0, 0.2 - t) * 1650, 182);
  c.rotate(-0.045);
  const skin = '#f9ba89',
    shade = '#cb745d',
    hair = '#13233c',
    dark = '#081126',
    white = '#fefff6';
  shape(
    [
      [8, 0],
      [323, 0],
      [323, 222],
      [-18, 222],
    ],
    dark,
    mint,
    3,
  );
  shape(
    [
      [11, 4],
      [323, 4],
      [323, 143],
      [-7, 143],
    ],
    '#279f9f',
  );
  c.clip();
  for (let i = 0; i < 23; i++)
    shape(
      [
        [0, i * 7],
        [125, 59],
        [0, i * 7 + 3],
      ],
      '#affffda1',
    );
  function path(d, fill, stroke, w = 2) {
    let p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  }
  path('M52 0 L44 79 L63 114 L68 145 L112 189 L224 150 L272 42 L245 0Z', skin, dark, 4);
  path('M50 4L62 98L84 111L87 125L74 133L96 143L180 152L236 106L272 4Z', shade);
  path('M60 18L90 74L102 83L85 124L99 132L102 119L124 110L203 95L192 133L238 83L223 8Z', skin);
  path('M98 80 Q127 72 178 48 L173 72 Q154 103 116 100Z', white, dark, 2);
  path('M62 68 L88 85 L83 98 Q63 98 62 68', white, dark);
  c.save();
  c.clip(
    new Path2D('M98 80 Q127 72 178 48 L173 72 Q154 103 116 100Z M62 68 L88 85 L83 98 Q63 98 62 68'),
  );
  for (let [x, y, r] of [
    [129, 79, 17],
    [73, 84, 10],
  ]) {
    oval(x, y, r, r * 1.18, '#23b6bb', dark, 3);
    oval(x, y - 5, r * 0.83, r * 0.91, '#154261');
    oval(x, y, 6, 10, dark);
    oval(x + 3, y + 12, r * 0.53, 4, '#93ffe9');
    oval(x - 5, y - 8, 4, 4, white);
  }
  c.restore();
  path('M94 77 Q121 71 188 39 L177 56 L172 74 L171 56 Q134 75 99 83Z', dark);
  path('M89 73L57 55L62 65L85 80Z M96 65 Q142 48 185 19 Q153 31 99 56Z M93 70L86 51L86 62Z', dark);
  path('M116 106L149 103L126 109Z M106 110L95 125L103 127L96 124Z', shade);
  path(
    'M34 83L11 55L37 58L14 15L25 20L21 -8L305 -5L289 17L325 5L286 41L321 32L266 74L299 69L241 109L256 84L207 137L224 68L191 107L209 20L165 74L182 29L112 64L140 25L99 51L103 27L77 68L66 32L46 93L44 51Z',
    hair,
    dark,
    4,
  );
  path(
    'M25 3L62 46L57 18L74 37L86 12L109 4L96 23L151 0L127 23L176 6L147 40L215 3L209 18L247 3L227 36L268 13L237 51L293 12L248 25L258 1Z',
    '#32496a',
  );
  path('M262 135L283 99L312 76L287 118L319 95L308 146Z', dark);
  for (let j = 0; j < 6; j++) line(165 + j * 5, 113 - j * 2, 173 + j * 5, 106 - j * 2, '#b57057', 1);
  path('M210 105Q209 119 204 121Q196 117 210 105Z', '#fff8', white, 1);
  c.restore();
  c.save();
  c.translate(1129 + Math.max(0, 0.2 - t) * 1650, 182);
  c.rotate(-0.045);
  line(-6, 142, 322, 142, mint, 3);
  txt('09  /  影山飞雄', 14, 163, 15, mint, 'left');
  const lineText = decoy
    ? fooled()
      ? '他跳了！拉开。'
      : '没跟跳……换一侧。'
    : pass === 1
      ? '离网太远，给高球。'
      : streak >= 2
        ? '他可能不跟了。'
        : Math.abs(read) > 1
          ? '中间空出来了。'
          : chain > 1
            ? '再组织一次。'
            : '先看他的脚。';
  txt(lineText, 12, 195, 21, '#fff', 'left');
  c.restore();
}
