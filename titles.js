/* Matn animatsiyasi: har bir harf holati faqat musiqa vaqtiga bog'liq. */
(function () {
  const box = document.getElementById('titles');
  const cl = x => Math.min(1, Math.max(0, x)), out3 = x => 1 - (1 - x) ** 3;
  const back = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
  const rnd = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  const items = window.CAPTIONS.map((c, ci) => {
    const el = document.createElement('p'); el.className = 'title'; el.style.setProperty('--size', c.size || 1);
    el.setAttribute('aria-label', c.text.replace(/[{}/|]/g, '').replace(/\s+/g, ' ')); el.hidden = true;
    const letters = []; let w = 0, accent = false, row = document.createElement('span'); row.className = 'row'; row.ariaHidden = 'true'; el.append(row);
    c.text.split(/\s+/).forEach(tok => {
      if (tok === '/') { row = document.createElement('span'); row.className = 'row'; row.ariaHidden = 'true'; el.append(row); return; }
      if (tok === '|') { const br = document.createElement('span'); br.className = 'phone-break'; row.append(br); return; }
      if (tok[0] === '{') accent = true;
      const word = document.createElement('span'); word.className = 'word' + (accent ? ' accent' : '');
      const chars = [...tok.replace(/[{}]/g, '')];
      chars.forEach((ch, i) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; word.append(s);
        letters.push({ s, t: c.from + w * c.pace + i / chars.length * c.pace * .8, a: rnd(ci * 50 + letters.length), b: rnd(ci * 90 + letters.length + 7) }); });
      row.append(word, ' '); w++; if (tok.endsWith('}')) accent = false;
    });
    box.append(el); return { c, el, letters };
  });

  function layout() {
    const phone = innerWidth < innerHeight;
    for (const { c, el } of items) {
      const [x, y, al] = phone ? c.atPhone : c.at;
      el.style.textAlign = al; el.style.top = y + '%';
      el.style.left = al === 'right' ? 'auto' : x + '%'; el.style.right = al === 'right' ? 100 - x + '%' : 'auto';
      el.style.translate = al === 'center' ? '-50% 0' : '0 0';
    }
  }
  addEventListener('resize', layout); layout();

  const SHOW = {
    rise: (k, l) => [0, (1 - out3(k)) * .9, (1 - out3(k)) * 14, 1, k],
    petals: (k, l) => { const e = 1 - out3(k); return [e * (l.a - .5) * 5, -e * (1 + 2.4 * l.b), e * (l.a - .5) * 400, 1 - .5 * e, k * 1.4]; },
    write: k => [(1 - out3(k)) * -.35, 0, 0, .8 + .2 * out3(k), k * 1.6],
    burst: (k, l) => { const e = back(k); return [0, 0, (1 - out3(k)) * (l.a - .5) * 60, .2 + .8 * e, k * 2.5]; },
  };
  const LEAVE = {
    wind: (k, l) => [k * k * (2.5 + 4 * l.a), -k * k * (1 + 3 * l.b), k * k * (l.a - .3) * 260, 1 - .4 * k, 1 - k],
    sink: (k, l) => [0, k * k * (.6 + l.a), k * (l.a - .5) * 40, 1, 1 - k],
    scatter: (k, l) => { const a = l.a * 6.283, r = out3(k) * (1.5 + 4 * l.b); return [Math.cos(a) * r, Math.sin(a) * r, k * (l.b - .5) * 500, 1 - .6 * k, 1 - k]; },
  };

  window.drawTitles = function (t, pulse) {
    for (const { c, el, letters } of items) {
      const on = t >= c.from - .05 && t < c.to + .9;
      if (el.hidden === on) el.hidden = !on;
      if (!on) continue;
      el.style.setProperty('--veil', cl((t - c.from) / .5) * (1 - cl((t - c.to) / .6)));
      el.style.scale = 1 + pulse * .025;
      for (const l of letters) {
        const k = cl((t - l.t) / (c.show === 'petals' ? .95 : .6)), q = cl((t - c.to - l.a * .3) / .6);
        const [x, y, r, s, o] = q > 0 ? LEAVE[c.leave](q, l) : SHOW[c.show](k, l);
        l.s.style.transform = `translate(${x.toFixed(3)}em,${y.toFixed(3)}em) rotate(${r.toFixed(1)}deg) scale(${s.toFixed(3)})`;
        l.s.style.opacity = cl(o).toFixed(3);
      }
    }
  };
})();
