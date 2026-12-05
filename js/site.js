(() => {
const D = window.LIFETRAIL;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, d = 1) => (v == null ? '–' : v.toFixed(d));
const MONO = new Set(['openai', 'xai', 'zai']);
const logo = (p, cls = 'logo') => `<img class="${cls}${MONO.has(p) ? ' mono' : ''}" src="assets/logos/${p}.png" alt="">`;
const ANSWERERS = {
  Qwen: { name: 'Qwen3.8-Flash', tone: 'qwen', logo: 'qwen' },
  DeepSeek: { name: 'DeepSeek-V4.1-Flash', tone: 'deepseek', logo: 'deepseek' },
  Luna: { name: 'GPT-6 Luna', tone: 'luna', logo: 'openai' },
};
const GROUPS = [
  ['Personalization', 'pers', ['Infer.', 'Rec.', 'Hallu.']],
  ['Memory', 'mem', ['Recall', 'Hallu.']],
  ['Proactive', 'pro', ['Infer.', 'Rec.']],
  ['Grounding', 'gro', ['Visual', 'Audio']],
];
const COLUMNS = GROUPS.flatMap(([cap, tone, subs]) => subs.map((s) => ({ cap, tone, sub: s })));
const ROW_NAMES = ['Inference', 'Recommendation', 'Hallucination probe', 'Recall and aggregation', 'Updated facts', 'Inference', 'Message selection', 'Visual', 'Audio'];
const TONE = Object.fromEntries(GROUPS.map(([cap, tone]) => [cap, tone]));
const EFFORTS = ['Off', 'Low', 'Med.', 'High', 'XHigh', 'Max'];

function refNumber(key) {
  const li = document.getElementById(`ref-${key}`);
  return li ? [...li.parentNode.children].indexOf(li) + 1 : null;
}
const cite = (key) => (key && refNumber(key) ? `<sup class="cite"><a href="#ref-${key}">${refNumber(key)}</a></sup>` : '');

function theme() {
  const btn = $('.theme-btn'), root = document.documentElement;
  const show = () => { btn.textContent = root.dataset.theme === 'dark' ? 'dark' : 'light'; };
  btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('lt-theme', root.dataset.theme);
    show();
  });
  show();
}

function rail() {
  const links = $$('.post-rail a');
  const targets = links.map((a) => document.getElementById(a.hash.slice(1)));
  const update = () => {
    let cur = -1;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * 0.3) cur = i; });
    links.forEach((a, i) => (i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    $$('.rail-group').forEach((g) => g.classList.toggle('is-open', cur >= 0 && g.contains(links[cur])));
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

function tooltip() {
  const tip = $('#tooltip');
  document.addEventListener('pointermove', (e) => {
    const t = e.target.closest ? e.target.closest('[data-tip], sup.cite a') : null;
    if (!t) { tip.hidden = true; return; }
    if (t.dataset.tip) tip.innerHTML = t.dataset.tip;
    else {
      const li = document.getElementById(t.hash.slice(1));
      if (!li) { tip.hidden = true; return; }
      tip.innerHTML = `<span class="ref">[${refNumber(t.hash.slice(5))}] ${li.textContent}</span>`;
    }
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = clamp(e.clientX + 14, 8, innerWidth - r.width - 8) + 'px';
    tip.style.top = (e.clientY + 18 + r.height > innerHeight ? e.clientY - r.height - 12 : e.clientY + 18) + 'px';
  });
}

function copy() {
  const btn = $('.copy');
  btn.addEventListener('click', async () => {
    await navigator.clipboard.writeText($('.bibtex code').textContent);
    btn.classList.add('done');
    $('span', btn).textContent = 'Copied';
    setTimeout(() => { btn.classList.remove('done'); $('span', btn).textContent = 'Copy'; }, 1800);
  });
}

function trail() {
  const fig = $('#stage'), canvas = $('.canvas', fig), date = $('.anchor b', fig), future = $('.future', fig);
  const REST = 0.8;
  let p = 0, target = REST, raf = 0, intro = true;
  const label = (v) => new Date(Date.UTC(2026, 6, 15 + Math.round(v * 90))).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const set = (v) => {
    p = v;
    fig.style.setProperty('--p', v);
    date.textContent = label(v);
    future.classList.toggle('off', v > 0.86);
  };
  const tick = () => {
    const next = p + (target - p) * (intro ? 0.022 : 0.18);
    if (Math.abs(target - next) < 0.001) { set(target); intro = false; raf = 0; return; }
    set(next);
    raf = requestAnimationFrame(tick);
  };
  const go = (t) => { target = t; if (!raf) raf = requestAnimationFrame(tick); };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    intro = false;
    go(clamp((e.clientX - r.left) / r.width, 0.03, 1));
  });
  canvas.addEventListener('pointerleave', () => go(REST));
  if (reduce) { set(REST); return; }
  set(0);
  setTimeout(() => go(REST), 700);
}

function count(el) {
  const to = +el.dataset.count, suffix = el.dataset.suffix || '';
  const show = (v) => { el.textContent = Math.round(v).toLocaleString('en-US') + suffix; };
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min((now - t0) / 1400, 1);
    show(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function reveal() {
  if (reduce || !('IntersectionObserver' in window)) { $$('.story, .board, .delta').forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(count);
    io.unobserve(e.target);
  }), { threshold: 0.2 });
  $$('.story, .board, .delta, .stats').forEach((el) => io.observe(el));
}

function types() {
  const table = $('#tab-types table'), reset = $('#tab-types .chip-reset');
  const caps = [...new Set(D.types.map((t) => t.capability))];
  table.innerHTML = `<thead><tr><th>Type</th><th>Label</th><th>Evidence packet</th><th>The question must respect</th><th class="num">n</th></tr></thead><tbody>${caps.map((cap) => {
    const rows = D.types.filter((t) => t.capability === cap);
    const n = rows.reduce((s, t) => s + t.n, 0);
    return `<tr class="group" data-cap="${cap}" style="--tone:var(--${TONE[cap]})"><td colspan="4">${cap}</td><td class="num">${n}</td></tr>${rows.map((t) => `<tr data-cap="${cap}" style="--tone:var(--${TONE[cap]})"><td>${esc(t.type)}</td><td class="lab ${t.label}"><i></i>${t.label}</td><td>${esc(t.packet)}</td><td class="task">${esc(t.task)}</td><td class="num">${t.n}</td></tr>`).join('')}`;
  }).join('')}</tbody>`;
  const select = (cap) => {
    $$('.cap').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cap === cap)));
    $$('tbody tr', table).forEach((tr) => tr.classList.toggle('hidden', !!cap && tr.dataset.cap !== cap));
    reset.hidden = !cap;
  };
  $$('.cap').forEach((b) => b.addEventListener('click', () => select(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.cap)));
  reset.addEventListener('click', () => select(null));
  select(null);
}

function compare() {
  const table = $('#tab-compare table');
  const mark = { y: '<span class="mk y" title="direct">●</span>', p: '<span class="mk p" title="partial">◐</span>', n: '<span class="mk n" title="none">○</span>' };
  const heads = ['CE', 'LE', 'SC', 'CF', 'UQ', 'MA', 'Pers.', 'Pro.'];
  table.innerHTML = `<thead><tr><th>Benchmark</th><th>Source</th><th>Span</th><th>Truth</th>${heads.map((h) => `<th class="ctr">${h}</th>`).join('')}</tr></thead><tbody>${D.comparison.map((r) => (r.group
    ? `<tr class="group"><td colspan="12">${esc(r.group)}</td></tr>`
    : `<tr class="${r.ours ? 'ours' : ''}"><td>${esc(r.name)}${r.own_reading ? '†' : ''}${cite(r.cite)}</td><td>${esc(r.source)}</td><td>${esc(r.span)}</td><td>${esc(r.truth)}</td>${r.marks.map((m) => `<td class="ctr">${mark[m]}</td>`).join('')}</tr>`)).join('')}</tbody>`;
}

function mainTable() {
  const fig = $('#tab-main'), table = $('table', fig);
  const render = (who) => {
    const rows = D.main.filter((r) => who === 'all' || r.answerer === who);
    const showAns = who === 'all';
    const famSpan = {}, methSpan = {};
    rows.forEach((r) => { famSpan[r.family] = (famSpan[r.family] || 0) + 1; methSpan[r.method] = (methSpan[r.method] || 0) + 1; });
    const seenFam = new Set(), seenMeth = new Set();
    const head = `<thead><tr><th rowspan="2"></th><th rowspan="2">Method</th>${showAns ? '<th rowspan="2">Answerer</th>' : ''}${GROUPS.map(([cap, tone, subs]) => `<th class="cap-h" colspan="${subs.length}" style="--tone:var(--${tone})">${cap}</th>`).join('')}<th class="num" rowspan="2">Overall</th><th class="num" rowspan="2">Input</th></tr>
      <tr>${COLUMNS.map((c, i) => `<th class="sub">${c.sub}<small>n=${D.main_n[i]}</small></th>`).join('')}</tr></thead>`;
    const body = rows.map((r, i) => {
      const a = ANSWERERS[r.answerer];
      const last = i === rows.length - 1 || rows[i + 1].method !== r.method;
      const famEnd = i === rows.length - 1 || rows[i + 1].family !== r.family;
      let html = `<tr class="${last ? 'split' : ''}${r.family === 'Lower' || r.family === 'Upper' ? ' bound' : ''}${famEnd ? ' famend' : ''}">`;
      if (!seenFam.has(r.family)) { seenFam.add(r.family); html += `<td class="fam" rowspan="${famSpan[r.family]}">${r.family}</td>`; }
      if (!seenMeth.has(r.method)) { seenMeth.add(r.method); html += `<td class="meth" rowspan="${methSpan[r.method]}">${esc(r.method)}${cite(r.cite)}</td>`; }
      if (showAns) html += `<td class="ans-c">${logo(a.logo, '')}${r.answerer}</td>`;
      html += r.groups.map((v, j) => {
        const d = r.delta[j] > 0 ? '<span class="up">▲</span>' : r.delta[j] < 0 ? '<span class="down">▼</span>' : '';
        return r.best[j]
          ? `<td class="num bestcell" style="--fill:var(--${a.tone}-fill)"><span>${fmt(v)}</span>${d}</td>`
          : `<td class="num">${fmt(v)}${d}</td>`;
      }).join('');
      html += r.best[9]
        ? `<td class="num ov bestcell" style="--fill:var(--${a.tone}-fill)"><span>${fmt(r.overall)}</span></td>`
        : `<td class="num ov">${fmt(r.overall)}</td>`;
      return html + `<td class="num tok">${fmt(r.input_k)}k</td></tr>`;
    }).join('');
    table.innerHTML = head + `<tbody>${body}</tbody>`;
  };
  $$('.seg button', fig).forEach((b) => b.addEventListener('click', () => {
    $$('.seg button', fig).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    render(b.dataset.answerer);
  }));
  render('all');
}

function bounds() {
  const box = $('#fig-bounds .bounds');
  const lo = 30, hi = 90, X = (v) => `${((v - lo) / (hi - lo)) * 100}%`;
  const layout = [];
  ['Memory', 'RAG'].forEach((fam) => {
    layout.push({ fam });
    [...new Set(D.main.filter((r) => r.family === fam).map((r) => r.method))].forEach((m) => layout.push({ method: m }));
  });
  const heights = layout.map((l) => (l.fam ? 24 : 30));
  const H = heights.reduce((s, h) => s + h, 0);
  const rowY = [];
  heights.reduce((y, h, i) => { rowY[i] = y + h / 2; return y + h; }, 0);
  let html = '<div></div>' + Object.entries(ANSWERERS).map(([, a]) => `<div class="hd" style="--tone:var(--${a.tone})">${logo(a.logo, '')}${a.name}</div>`).join('');
  html += `<div>${layout.map((l) => (l.fam ? `<div class="lab fam">${l.fam}</div>` : `<div class="lab">${esc(l.method)}</div>`)).join('')}</div>`;
  html += Object.entries(ANSWERERS).map(([key, a]) => {
    const rows = D.main.filter((r) => r.answerer === key);
    const lower = rows.find((r) => r.family === 'Lower').overall, gold = rows.find((r) => r.family === 'Upper').overall;
    const methods = rows.filter((r) => r.family === 'Memory' || r.family === 'RAG');
    const top = Math.max(...methods.map((r) => r.overall));
    const ticks = [40, 60, 80].map((t) => `<line class="grid" x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}"/><text class="axis" x="${X(t)}" y="${H + 30}" text-anchor="middle">${t}</text>`).join('');
    const dots = layout.map((l, i) => {
      if (!l.method) return '';
      const r = methods.find((m) => m.method === l.method);
      return `<circle class="dot" cx="${X(r.overall)}" cy="${rowY[i]}" r="4.5"/>${r.overall === top ? `<circle class="ring" cx="${X(r.overall)}" cy="${rowY[i]}" r="8"/>` : ''}<text class="val" x="${X(r.overall)}" dx="11" y="${rowY[i] + 4}">${fmt(r.overall)}</text>`;
    }).join('');
    return `<svg height="${H + 36}" style="--tone:var(--${a.tone});--fill:var(--${a.tone}-fill)" role="img" aria-label="${a.name}: no evidence ${lower}, gold evidence ${gold}">
      <rect class="band" x="${X(lower)}" width="${((gold - lower) / (hi - lo)) * 100}%" y="0" height="${H}"/>${ticks}
      <line class="bline" x1="${X(lower)}" x2="${X(lower)}" y1="0" y2="${H}"/><line class="bline" x1="${X(gold)}" x2="${X(gold)}" y1="0" y2="${H}"/>
      <text class="blab" x="${X(lower)}" y="${H + 14}" text-anchor="middle">none ${fmt(lower)}</text><text class="blab" x="${X(gold)}" y="${H + 14}" text-anchor="middle">gold ${fmt(gold)}</text>${dots}</svg>`;
  }).join('');
  box.innerHTML = html;
}

function delta() {
  const box = $('#fig-delta .delta');
  const lo = -40, hi = 25, span = hi - lo, zero = (-lo / span) * 100;
  const agentic = (who) => D.main.find((r) => r.method === 'Agentic RAG' && r.answerer === who);
  const rerank = (who) => D.main.find((r) => r.method === 'MM RAG w/ rerank' && r.answerer === who);
  let html = `<div class="legend">${Object.values(ANSWERERS).map((a) => `<span style="--tone:var(--${a.tone})"><i></i>${a.name}</span>`).join('')}</div>`;
  let cap = null;
  COLUMNS.forEach((c, j) => {
    if (c.cap !== cap) { cap = c.cap; html += `<div class="cap-l" style="--tone:var(--${c.tone})">${cap}</div>`; }
    const bars = Object.entries(ANSWERERS).map(([key, a]) => {
      const v = agentic(key).groups[j] - rerank(key).groups[j];
      const w = (Math.abs(v) / span) * 100;
      const left = v >= 0 ? zero : zero - w;
      const label = `<b style="${v >= 0 ? `left:calc(${zero + w}% + 4px)` : `right:calc(${100 - zero + w}% + 4px)`}">${v > 0 ? '+' : ''}${v.toFixed(1)}</b>`;
      return `<div class="bar" data-tip="<b>${a.name}</b><br>${esc(c.cap)} ${esc(ROW_NAMES[j])}: Agentic RAG ${fmt(agentic(key).groups[j])} vs. reranked MM RAG ${fmt(rerank(key).groups[j])}" style="--tone:var(--${a.tone})"><i class="${v >= 0 ? 'pos' : 'neg'}" style="left:${left}%;width:${w}%"></i>${label}</div>`;
    }).join('');
    html += `<div class="lab">${ROW_NAMES[j]}</div><div class="bars" style="--zero:${zero}%">${bars}</div>`;
  });
  html += `<div class="axis">${[-40, -20, 0, 20].map((t) => `<span style="left:${((t - lo) / span) * 100}%">${t > 0 ? '+' : ''}${t}</span>`).join('')}</div>`;
  box.innerHTML = html;
}

function board() {
  const fig = $('#fig-board'), wrap = $('.board', fig), more = $('.more', fig);
  const acc = (s) => (s ? s.acc : 0);
  const best = (m) => Math.max(acc(m.default), acc(m.highest));
  const side = (label, s) => (s ? `${label} (${s.effort}): ${s.acc}% · $${s.cost.toFixed(3)}/question<br>` : '');
  const rows = [...D.leaderboard].sort((a, b) => best(b) - best(a) || acc(b.default) - acc(a.default));
  $('.board-rows', wrap).innerHTML = rows.map((m, i) => `<div class="row" data-tip="<b>${esc(m.name)}</b><br>${side('default', m.default)}${side('highest', m.highest)}${m.open ? 'open-weight model' : ''}">
    <span class="rk">${i + 1}</span><span class="nm${m.open ? ' open' : ''}">${logo(m.logo)}<span>${esc(m.name)}</span></span>
    <span class="tk">${m.highest ? `<i class="hi" style="--hi:${m.highest.acc / 80 * 100};--i:${i % 10}"></i>` : ''}${m.default ? `<i class="df" style="--df:${m.default.acc / 80 * 100};--i:${i % 10}"></i>` : ''}</span>
    <span class="v">${m.default ? m.default.acc : '–'}<small>${m.highest ? m.highest.acc : '–'}</small></span></div>`).join('');
  more.addEventListener('click', () => {
    const all = wrap.classList.toggle('all');
    more.textContent = all ? 'Show top 10' : `Show all ${rows.length} models`;
  });
}

function pareto() {
  const box = $('#fig-pareto .pareto');
  const W = 880, H = 430, m = { l: 48, r: 18, t: 16, b: 44 };
  const xs = [0.0075, 1.9], ys = [18, 78];
  const X = (c) => m.l + (Math.log(c / xs[0]) / Math.log(xs[1] / xs[0])) * (W - m.l - m.r);
  const Y = (a) => H - m.b - ((a - ys[0]) / (ys[1] - ys[0])) * (H - m.t - m.b);
  const pts = [];
  D.leaderboard.filter((r) => r.key !== 'gpt-oss-120b').forEach((r) => {
    if (r.default) pts.push({ ...r.default, key: r.key, name: r.name, logo: r.logo, ringed: false });
    if (r.highest) pts.push({ ...r.highest, key: r.key, name: r.name, logo: r.logo, ringed: true });
  });
  const frontier = [];
  let top = -1;
  [...pts].sort((a, b) => a.cost - b.cost || b.acc - a.acc).forEach((p) => { if (p.acc > top) { frontier.push(p); top = p.acc; } });
  const line = frontier.map((p, i) => `${i ? 'L' : 'M'}${X(p.cost).toFixed(1)},${Y(p.acc).toFixed(1)}`).join('');
  const last = frontier[frontier.length - 1];
  const area = `${line}L${X(xs[1])},${Y(last.acc)}L${X(xs[1])},${Y(ys[0])}L${X(frontier[0].cost)},${Y(ys[0])}Z`;
  const gx = [0.01, 0.03, 0.1, 0.3, 1].map((t) => `<line class="grid" x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${H - m.b}"/><text class="axis" x="${X(t)}" y="${H - m.b + 18}" text-anchor="middle">$${t}</text>`).join('');
  const gy = [20, 30, 40, 50, 60, 70].map((t) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="axis" x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${t}%</text>`).join('');
  const marks = pts.map((p) => {
    const tip = `<b>${esc(p.name)}</b><br>${p.ringed ? 'highest' : 'default'} effort (${p.effort})<br>${p.acc}% accuracy · $${p.cost.toFixed(3)} per question`;
    return `<g class="pt" data-key="${p.key}" data-tip="${esc(tip)}" transform="translate(${X(p.cost).toFixed(1)},${Y(p.acc).toFixed(1)})">${p.ringed ? '<circle class="ring" r="13"/>' : '<circle r="13" fill="transparent"/>'}<image class="${MONO.has(p.logo) ? 'mono' : ''}" href="assets/logos/${p.logo}.png" x="-9" y="-9" width="18" height="18"/></g>`;
  }).join('');
  const labels = frontier.map((p, i) => {
    const text = `${esc(p.name)}${p.ringed ? ` (${p.effort})` : ''}`;
    return i === 0
      ? `<text class="lbl" x="${X(p.cost) + 17}" y="${Y(p.acc) + 4}">${text}</text>`
      : `<text class="lbl" x="${X(p.cost) - 15}" y="${Y(p.acc) - 11}" text-anchor="end">${text}</text>`;
  }).join('');
  const lx = W - m.r - 190, ly = H - m.b - 40;
  const legend = `<g class="legend" transform="translate(${lx},${ly})"><line class="front" x1="0" x2="26" y1="0" y2="0"/><text x="34" y="4">Pareto frontier</text><circle class="ring" cx="13" cy="22" r="9"/><text x="34" y="26">highest reasoning effort</text></g>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Accuracy versus cost per question on LifeTrail-Hard">
    ${gx}${gy}<path class="area" d="${area}"/><path class="front" d="${line}"/>${marks}${labels}${legend}
    <text class="title" x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">Cost per question (USD, list price, log scale)</text>
    <text class="title" transform="translate(12,${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">LifeTrail-Hard accuracy</text></svg>`;
  $$('.pt', box).forEach((g) => {
    g.addEventListener('pointerenter', () => $$(`.pt[data-key="${g.dataset.key}"]`, box).forEach((x) => x.classList.add('hl')));
    g.addEventListener('pointerleave', () => $$('.pt.hl', box).forEach((x) => x.classList.remove('hl')));
  });
}

function effort() {
  const table = $('#tab-effort table');
  const note = { S: '<sup>§</sup>', dagger: '<sup>‡</sup>' };
  table.innerHTML = `<thead><tr><th>Model</th>${EFFORTS.map((e) => `<th class="num">${e}</th>`).join('')}<th class="num">Gain</th><th class="num">Cost</th></tr></thead><tbody>${D.effort.map((r) => `<tr>
    <td>${logo(r.logo)} ${esc(r.model)}${r.note ? note[r.note] : ''}</td>${r.settings.map((s) => {
      if (s.acc == null) return '<td class="num na">–</td>';
      const cls = [s.default ? 'df' : '', s.best ? 'bs' : '', s.top ? 'peak' : ''].filter(Boolean).join(' ');
      return `<td class="num"><span class="${cls}">${s.acc}</span></td>`;
    }).join('')}<td class="num gain">+${r.gain}</td><td class="num">${r.cost == null ? 'n/a' : r.cost.toFixed(3)}</td></tr>`).join('')}</tbody>`;
  $$('td:first-child .logo', table).forEach((img) => { img.style.display = 'inline-block'; img.style.verticalAlign = '-4px'; img.style.marginRight = '6px'; });
}

function math() {
  if (!window.renderMathInElement) return;
  renderMathInElement(document.body, {
    delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
    throwOnError: false,
  });
}

theme();
rail();
tooltip();
copy();
trail();
types();
compare();
mainTable();
bounds();
delta();
board();
pareto();
effort();
reveal();
addEventListener('DOMContentLoaded', math);
})();
