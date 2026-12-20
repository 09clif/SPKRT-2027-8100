import { $, $$, icon, esc, read, save, copy, toast, title, number, words, norm, artwork, empty } from './common.js'

import { measure, decimal, parseAmount, equivalence, lk, kitchen } from './takaran.js'
const dialog = $('#detail')
let opened = null
let people = Math.min(Math.max(parseInt(read('art', 1), 10) || 1, 1), 10)
const picks = read('picks', {})
const selection = (k) => (opened ? picks[opened.id]?.[k] || '' : '')
function chip(k, q = '') {
  return `<span class="code">${k}${q ? `<b>${q}</b>` : ''}</span>`
}
function codeButton(k, q = '') {
  return `<button class="codebtn" data-copy="${k + q}" aria-label="Salin kode ${k + q}" title="Salin kode">${chip(k, q)}${icon('Copy')}</button>`
}
function unit(c) {
  if (c.group === 'bl') return ''
  if (!c.unit) return ' · Satuan belum ada di LK'
  return ' · ' + esc(c.unit) + (c.source === 'perkiraan' ? ' (perkiraan)' : '')
}
let times = 1
const edits = new Map()
function ingredient(x) {
  const n = selection(x.k)
  const match = x.c.values.find(([q]) => n === q)
  const name = match ? x.c.name.split(' / ')[0] + ' — ' + title(match[1]) : x.c.name
  const q = match ? n : ''
  const result = measure(x, q, people * times, edits.get(x.k))
  return { name, q, ...result }
}
function amount(x) {
  const { qty, hint, metricText, changed, total } = ingredient(x)
  if (!total) return '<b>Tidak dipakai</b> · Ubah takaran'
  return `<b>${esc(qty)}</b>${x.c.source === 'perkiraan' ? ' (satuan perkiraan)' : ''}${metricText ? ' · ' + esc(metricText) : ''}${hint ? ' ≈ ' + esc(hint) : ''}${changed ? ' · <b>Diubah</b>' : ''}`
}
function reference(opt, u) {
  return `<p><strong>${esc(equivalence(opt, u))}</strong> · ${esc(opt.label)}<br><small>${opt.line ? 'Susenas Kepulauan Aru, Maret 2020 · Baris ' + opt.line : 'Asumsi dapur, periksa ukuran yang dipakai.'}</small></p>`
}
function info(c) {
  const issue = c.issue ? `<p class="caution">${esc(c.issue)}</p>` : ''
  if (!opened)
    return c.market.length || issue
      ? `<div class="reference">${c.market.map((s) => reference(s, kitchen(c))).join('')}${issue}</div>`
      : ''
  const x = opened.items.find((x) => x.k === c.k)
  const { u, per, factor, opt, changed, uncertain } = ingredient(x)
  const options = [[1, u]]
  if (factor !== 1) options.push([factor, lk(c)])
  if (opt) options.push([opt.factor, opt.unit])
  return `<div class="reference">
    <p><strong>${per ? esc(decimal(per, 6)) + ' ' + esc(u) + ' per sajian' : 'Belum dihitung'}</strong>${factor !== 1 ? ' · 1 ' + esc(lk(c)) + ' = ' + factor + ' ' + esc(u) : ''}</p>
    ${opt ? reference(opt, u) : ''}
    ${uncertain ? '<p>Ukuran untuk kualitas ini belum terkonfirmasi. Periksa berat atau isi kemasannya.</p>' : ''}
    ${issue}
    <details class="adjust"><summary>Sesuaikan takaran${changed ? ' · Diubah' : ''}</summary>
    <form class="editAmount">
      <select class="basis" aria-label="Dasar perhitungan">
      <option value="1">Per sajian untuk 1 ART</option>
      <option value="total">Total rumah tangga sehari</option></select>
      <div><input class="manual" aria-label="Jumlah bahan" type="text" placeholder="0,5 atau 1/2" maxlength="24" autocomplete="off" required>
      <select aria-label="Satuan takaran" class="units">${options.map(([v, label]) => `<option value="${v}">${esc(label)}</option>`).join('')}</select></div>
      <p>Isi 0 jika tidak dipakai. Perubahan berlaku sampai resep ditutup. Total dibagi rata per sajian.</p>
      <div><button class="primary" type="submit">Terapkan</button>${x.extra ? '<button class="mutedbtn" type="button" data-remove>Hapus bahan</button>' : changed ? '<button class="mutedbtn" type="button" data-default>Takaran awal</button>' : ''}</div>
    </form></details></div>`
}
function replaceRow(wrap, c) {
  const x = opened.items.find((x) => x.k === c.k)
  const parent = wrap.parentNode
  wrap.outerHTML = row(c, x)
  countItems()
  $('.dataRow[data-key="' + c.k + '"] .expand', parent).focus({ preventScroll: true })
}
dialog.addEventListener('submit', (e) => {
  if (!e.target.matches('.editAmount')) return
  e.preventDefault()
  const form = e.target,
    field = $('.manual', form),
    value = parseAmount(field.value)
  if (value == null) {
    field.focus()
    toast('Isi angka 0 sampai 1000000 atau pecahan seperti 1/3.')
    return
  }
  const wrap = form.closest('.dataRow')
  const c = opened.items.find((x) => x.k === wrap.dataset.key).c
  const divisor = $('.basis', form).value === 'total' ? people * times : 1
  edits.set(c.k, (value * Number($('.units', form).value)) / divisor)
  replaceRow(wrap, c)
  toast(value ? 'Takaran diubah untuk resep ini' : 'Bahan dikeluarkan dari hasil salin')
})
function row(c, x) {
  const { name, q } = x ? ingredient(x) : { name: c.name, q: '' }
  return `<div class="dataRow${q ? ' chosen' : ''}" data-key="${c.k}">
    <div class="summary">
      <button class="expand" aria-expanded="false"><span class="sr-only">${x ? 'Pilih' : 'Lihat'} kualitas </span>
        <span class="rowtext"><strong>${x?.main ? icon('Star') : ''}${esc(name)}</strong>
        <span class="sub">${x ? amount(x) : esc(c.category) + ' · ' + c.values.length + ' kualitas' + unit(c)}</span></span>${icon('ChevronDown')}
      </button>
      ${codeButton(c.k, q)}
    </div>
    <div class="panel" hidden></div>
  </div>`
}
export function renderCodes(db, page, s) {
  const tokens = words(s.query)
  const fits = (c) => c.group === page && (!s.category || c.k.startsWith(s.category))
  const list = db.codes.filter((c) => fits(c) && tokens.every((t) => c.n.includes(t)))
  const matches = tokens.length
    ? db.allValues.filter(
        (v) =>
          fits(v.c) &&
          tokens.some((t) => v.n.includes(t)) &&
          tokens.every((t) => v.c.n.includes(t) || v.n.includes(t)),
      )
    : []
  $('#ccount').textContent = number(list.length)
  $('#moreCodes').hidden = list.length <= s.limit
  $('#codeList').innerHTML =
    list
      .slice(0, s.limit)
      .map((c) => row(c))
      .join('') ||
    (matches.length ? '' : empty('Komoditas tidak ditemukan', 'Periksa nama, kode, atau kelas komoditas.'))
  $('#qResults').hidden = !matches.length
  $('#qcount').textContent = number(matches.length)
  $('#moreQuality').hidden = matches.length <= s.qlimit
  $('#qualityList').innerHTML = matches
    .slice(0, s.qlimit)
    .map(
      (v) => `<button class="direct" data-copy="${v.c.k + v.q}"><span class="rowtext">
    <strong>${esc(v.name)}</strong><span class="sub">${esc(v.c.name)}${v.c.duplicates.has(v.q) ? ' · Kode ganda di data sumber' : ''}</span></span>
    ${chip(v.c.k, v.q)}${icon('Copy')}</button>`,
    )
    .join('')
}
function fillValues(panel, c) {
  const current = selection(c.k)
  const limit = Number(panel.dataset.limit)
  const tokens = words($('.qualitySearch', panel)?.value || '')
  const values = c.values.filter(([q, name]) => tokens.every((t) => norm(name + ' ' + c.k + q).includes(t)))
  if (current) values.sort((a, b) => Number(b[0] === current) - Number(a[0] === current))
  const option = ([
    q,
    name,
  ]) => `<button ${opened ? 'data-pick="' + q + '" aria-pressed="' + (q === current) + '"' : 'data-copy="' + c.k + q + '"'} class="quality">
    <span>${esc(name)}${c.duplicates.has(q) ? '<small>Kode ganda di data sumber</small>' : ''}</span>${chip(c.k, q)}${opened ? (q === current ? icon('Check') : '') : icon('Copy')}</button>`
  $('.choices', panel).innerHTML =
    (opened ? option(['', 'Tanpa kualitas']) : '') +
    (values.slice(0, limit).map(option).join('') || '<p class="nomatch">Tidak ada kualitas yang cocok.</p>') +
    (values.length > limit ? '<button class="more" data-more>Tampilkan lebih banyak</button>' : '')
}
function expand(btn, c) {
  const panel = $('.panel', btn.closest('.dataRow'))
  const open = panel.hidden
  btn.setAttribute('aria-expanded', String(open))
  panel.hidden = !open
  if (!open) return
  panel.dataset.limit = '40'
  panel.innerHTML = `${info(c)}<div class="panelhead"><strong>${opened ? 'Pilih kualitas' : 'Daftar kualitas'}</strong><small>${opened ? 'Kode 10 digit' : 'Pilih untuk menyalin kode'}</small></div>
    ${c.values.length > 8 ? '<input class="qualitySearch" type="search" aria-label="Cari kualitas" placeholder="Cari kualitas atau kode…" autocomplete="off">' : ''}
    <div class="choices"></div>`
  fillValues(panel, c)
  const container = panel.closest('.dialogbody')
  const bottom = container
    ? container.getBoundingClientRect().bottom
    : window.innerHeight - (window.innerWidth <= 740 ? 66 : 0)
  const needed = Math.min(panel.offsetHeight, 260)
  const diff = panel.getBoundingClientRect().top + needed - bottom
  if (diff > 0) (container || window).scrollBy(0, diff + 8)
}
let ingredients = []
function bindExtras() {
  const search = $('#findExtra'),
    list = $('#extraList'),
    more = $('#extra')
  search.oninput = () => {
    const tokens = words(search.value)
    const found = tokens.length
      ? ingredients
          .filter((c) => tokens.every((t) => c.n.includes(t)) && !opened.items.some((x) => x.k === c.k))
          .slice(0, 12)
      : []
    list.hidden = !tokens.length
    list.innerHTML =
      found
        .map(
          (c) =>
            `<button data-add="${c.k}" class="quality"><span>${esc(c.name)}</span>${chip(c.k)}${icon('Plus')}</button>`,
        )
        .join('') || '<p class="nomatch">Tidak ditemukan atau sudah ada di daftar bahan.</p>'
  }
  list.onclick = (e) => {
    const btn = e.target.closest('[data-add]')
    if (!btn) return
    const c = ingredients.find((c) => c.k === btn.dataset.add)
    if (!c || opened.items.some((x) => x.k === c.k)) return
    const ratio =
      {
        Kilogram: 1000,
        Ons: 100,
        Liter: 1000,
        'Botol (140 ml)': 140,
        'Kaleng (397 gram)': 397,
        'Bungkus (150 gram)': 150,
        'Bungkus (400 gram)': 400,
      }[c.unit] || 1
    const x = { c, k: c.k, main: 0, metric: [0, kitchen(c), ratio, false], menu: opened.id, extra: true }
    opened.items.push(x)
    $('.recipeTable').insertAdjacentHTML('beforeend', row(c, x))
    const wrap = $('.recipeTable').lastElementChild
    search.value = ''
    search.oninput()
    more.open = false
    expand($('.expand', wrap), c)
    $('.adjust', wrap).open = true
    $('.manual', wrap).focus({ preventScroll: true })
    wrap.scrollIntoView({ block: 'start' })
  }
}
function countItems() {
  $('.ingtitle .count').textContent = opened.items.filter((x) => ingredient(x).total > 0).length
}
export function bindRows(db) {
  ingredients = db.codes.filter((c) => c.k.startsWith('01') && c.unit && c.values.length)
  for (const c of db.codes) {
    const seen = new Set()
    c.duplicates = new Set()
    c.values.forEach(([q]) => {
      if (seen.has(q)) c.duplicates.add(q)
      seen.add(q)
    })
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    const { copy: code, pick, more } = btn.dataset
    if (code) return copy(code, 'Kode ' + code + ' disalin')
    const wrap = btn.closest('.dataRow')
    if (!wrap) return
    const k = wrap.dataset.key,
      c = db.byCode.get(k)
    if (btn.matches('.expand')) expand(btn, c)
    if (btn.hasAttribute('data-remove') && opened?.items.some((x) => x.k === k && x.extra)) {
      edits.delete(k)
      opened.items = opened.items.filter((x) => x.k !== k)
      wrap.remove()
      countItems()
      $('#extra summary').focus({ preventScroll: true })
      return
    }
    if (btn.hasAttribute('data-default') && opened) {
      edits.delete(k)
      replaceRow(wrap, c)
      toast('Takaran awal dipakai kembali')
    }
    if (pick !== undefined && opened) {
      const item = opened.items.find((x) => x.k === k)
      if (edits.has(k) && c.k === '0127002') {
        const old = ingredient(item).opt,
          next = measure(item, pick, 1).opt
        if (old && next) edits.set(k, (edits.get(k) / old.factor) * next.factor)
      }
      const map = (picks[opened.id] ??= {})
      if (pick) map[k] = pick
      else delete map[k]
      const ok = save('picks', picks)
      replaceRow(wrap, c)
      toast(
        ok
          ? pick
            ? 'Kualitas dipilih · ' + k + pick
            : 'Kembali ke kode komoditas'
          : 'Pilihan hanya berlaku selama sesi ini',
      )
    }
    if (more !== undefined) {
      const panel = btn.closest('.panel')
      panel.dataset.limit = Number(panel.dataset.limit) + 60
      fillValues(panel, c)
    }
  })
  document.addEventListener('input', (e) => {
    if (!e.target.matches('.panel .qualitySearch')) return
    const panel = e.target.closest('.panel')
    panel.dataset.limit = '40'
    fillValues(panel, db.byCode.get(panel.closest('.dataRow').dataset.key))
  })
}
function supplements() {
  const n = people * times
  return [
    opened.water ? 'Air ' + decimal(opened.water * n) + ' ml' : '',
    opened.ice ? 'Es ' + decimal(opened.ice * n) + ' g' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
function formula() {
  return `${people} ART × ${times} kali = ${people * times} sajian per hari`
}
function copyList() {
  const lines = [
    opened.nama + ' — untuk ' + people + ' orang dewasa per hari',
    formula() + ' (' + opened.serving + ' per sajian)',
    '',
  ]
  for (const x of opened.items) {
    const { name, q, qty, hint, metricText, changed, total, opt } = ingredient(x)
    if (!total) continue
    lines.push(
      `${x.k + q}\t${name}\t${qty}${x.c.source === 'perkiraan' ? ' (satuan perkiraan)' : ''}${metricText ? ' · ' + metricText : ''}${hint ? ' ≈ ' + hint + ' (' + opt.label + ')' : ''}${x.main ? ' (utama)' : ''}${changed ? ' (diubah)' : ''}`,
    )
  }
  if (supplements()) lines.push('', 'Tambahan untuk memasak atau menyajikan · ' + supplements())
  const j = opened.ready
  if (j) lines.push('', 'Siap saji: ' + j.k + '\t' + j.name + ' (alternatif jika dibeli jadi)')
  lines.push(
    '',
    'Perkiraan resep. Sebagian padanan pasar mengacu pada Susenas Kepulauan Aru, Maret 2020. Utamakan hasil wawancara atau penimbangan.',
  )
  copy(lines.join('\n'), 'Daftar komoditas disalin')
}
function changePeople(value) {
  people = Math.max(1, Math.min(10, value))
  $('#people').value = people
  $('#less').disabled = people <= 1
  $('#more').disabled = people >= 10
  $('#times').value = times
  $('#lessTime').disabled = times <= 1
  $('#moreTime').disabled = times >= 10
  $('#report').textContent = formula()
  $('#additional').textContent = supplements()
  for (const x of opened.items) {
    $('.dataRow[data-key="' + x.k + '"] .sub', dialog).innerHTML = amount(x)
  }
  if (!save('art', people)) toast('Jumlah ART hanya disimpan selama sesi ini')
}
function step(label, symbol, id, minus, plus) {
  return `<div class="stepRow"><label for="${id}">${icon(symbol)}${label}</label>
        <div class="step"><button id="${minus}" aria-label="Kurangi ${label}">${icon('Minus')}</button>
          <select id="${id}" aria-label="${label}">${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select>
          <button id="${plus}" aria-label="Tambah ${label}">${icon('Plus')}</button></div></div>`
}
const closeButton = `<button class="close" aria-label="Tutup" autofocus>${icon('X')}</button>`
function showModal(markup, kind) {
  dialog.className = kind
  dialog.innerHTML = markup
  $('.close', dialog).onclick = closeDialog
  dialog.showModal()
  dialog.scrollTop = 0
}
export function closeDialog() {
  if ($('.toast', dialog)) document.body.append($('.toast', dialog))
  dialog.close()
  opened = null
  dialog.innerHTML = ''
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  closeDialog()
})
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return
  const rect = dialog.getBoundingClientRect()
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    closeDialog()
})
let startY = null
dialog.addEventListener(
  'touchstart',
  (e) => {
    startY = e.target.closest('.dialoghead') ? e.touches[0].clientY : null
  },
  { passive: true },
)
dialog.addEventListener(
  'touchend',
  (e) => {
    if (startY !== null && e.changedTouches[0].clientY - startY > 100) closeDialog()
    startY = null
  },
  { passive: true },
)
export function showRecipe(m) {
  opened = { ...m, items: [...m.items] }
  edits.clear()
  times = m.times
  const j = m.ready
  const items = [...m.items].sort((a, b) => b.main - a.main)
  showModal(
    `<div class="dialoghead">${artwork(m)}<div><h2 id="dialogTitle">${esc(m.nama)}</h2>
    <span class="cat">${esc(m.kat)}${m.ciri !== 'Umum' ? ' · ' + esc(m.ciri) : ''}</span></div>${closeButton}</div>
    <div class="dialogbody">
      <p class="description">${esc(m.desc)}</p>
      <div class="artbar">
        ${step('Jumlah ART dewasa', 'Users', 'people', 'less', 'more')}
        ${step('Sajian per ART sehari', 'Clock', 'times', 'lessTime', 'moreTime')}
        <p><b id="report" aria-live="polite"></b> · ${esc(m.serving)} per sajian</p>
      </div>
      <details class="how"><summary>${icon('CookingPot')} Cara menyiapkan & acuan ${icon('ChevronDown')}</summary>
        <p>${esc(m.method)}</p>
        ${m.compare ? `<p>${esc(m.compare.why)} <a href="${esc(m.compare.url)}" rel="noopener noreferrer" target="_blank">Resep pembanding · Masak Apa Hari Ini ↗</a></p>` : ''}
        <p>Takaran per sajian adalah perkiraan. Padanan pasar yang tersedia mengacu pada tabel Susenas Kepulauan Aru, Maret 2020 atau asumsi yang tertera di baris bahan. Utamakan hasil wawancara dan penimbangan.</p>
        <p>Jumlah bahan dihitung untuk seluruh ART dalam sehari. Air dan es untuk penyajian ditampilkan terpisah dari komoditas.</p>
      </details>
      <div class="ingtitle"><h3>Bahan sehari <span class="count">${m.items.length}</span></h3><button class="mutedbtn" id="copyAll">${icon('Copy')} Salin semua</button></div>
      <p class="legend">${icon('Star')} Bahan utama <span>·</span> ≈ Contoh ukuran pasar</p>
      <p class="legend">Pilih bahan untuk mengubah takaran atau kualitas.</p>
      <div class="table recipeTable">${items.map((x) => row(x.c, x)).join('')}</div>
      <p id="additional"></p>
      <details id="extra" class="adjust"><summary>Tambah bahan</summary>
        <p class="legend">Cari komoditas yang memiliki satuan, lalu isi takarannya. Bahan tambahan berlaku sampai resep ditutup.</p>
        <input class="qualitySearch" aria-label="Cari bahan tambahan" id="findExtra" type="search" placeholder="Nama bahan atau kode…" autocomplete="off">
        <div class="choices" id="extraList" hidden></div>
      </details>
      ${j ? `<h4>Jika dibeli siap saji</h4><div class="ready"><div class="rowtext"><strong>${esc(j.name)}</strong><span class="sub">Warung atau restoran · Kelompok 10</span></div>${codeButton(j.k)}</div>` : ''}
      <p class="legend note">Resep dan takaran merupakan perkiraan. Utamakan hasil wawancara atau penimbangan.</p>
    </div>`,
    'recipeDialog',
  )
  $('#less').onclick = () => changePeople(people - 1)
  $('#more').onclick = () => changePeople(people + 1)
  $('#people').onchange = (e) => changePeople(Number(e.target.value))
  const setTimes = (v) => {
    times = Math.max(1, Math.min(10, v))
    changePeople(people)
  }
  $('#times').onchange = (e) => setTimes(Number(e.target.value))
  $('#lessTime').onclick = () => setTimes(times - 1)
  $('#moreTime').onclick = () => setTimes(times + 1)
  $('#copyAll').onclick = copyList
  bindExtras()
  changePeople(people)
}
let promptEvent
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptEvent = event
})
window.addEventListener('appinstalled', () => {
  promptEvent = null
  $('#install').hidden = true
  if (dialog.classList.contains('installation')) closeDialog()
  toast('Aplikasi berhasil dipasang')
})
export async function showInstall() {
  if (promptEvent) {
    const prompt = promptEvent
    promptEvent = null
    try {
      await prompt.prompt()
      await prompt.userChoice
      return
    } catch {}
  }
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const apple = `<h3>${icon('Share')}iPhone atau iPad</h3><p>Di Safari, ketuk <b>Bagikan</b>, lalu pilih <b>Tambah ke Layar Utama</b>. Aktifkan <b>Buka sebagai App</b> jika tersedia, lalu ketuk <b>Tambah</b>.</p>`
  const android = `<h3>${icon('Smartphone')}Android</h3><p>Di Chrome, ketuk menu tiga titik. Pilih <b>Tambahkan ke layar utama</b> lalu <b>Instal</b>.</p>`
  showModal(
    `<div class="dialoghead"><img class="appicon" src="assets/icon-192.png" alt="">
    <div><h2 id="dialogTitle">Pasang SPKRT 2027</h2><span class="cat">Provinsi Maluku</span></div>${closeButton}</div>
    <div class="dialogbody">${ios ? apple + android : android + apple}
    <h3>${icon('Monitor')}Komputer</h3><p>Buka di Chrome atau Edge, lalu pilih ikon instal aplikasi di bilah alamat atau opsi instal di menu browser.</p>
    <p class="notice" id="cacheStatus"></p></div>`,
    'installation',
  )
  let msg = 'Buka tautan HTTPS di browser utama untuk memasang aplikasi dan menyimpan data offline.'
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration().catch(() => null)
    if (!reg?.active && reg?.installing) {
      navigator.serviceWorker.ready.then(() => {
        if ($('#cacheStatus'))
          $('#cacheStatus').textContent =
            'Aplikasi dan data referensi sudah tersimpan untuk penggunaan offline di browser ini.'
      })
    }
    msg = reg?.active
      ? 'Aplikasi dan data referensi sudah tersimpan untuk penggunaan offline di browser ini.'
      : 'Tunggu hingga pemuatan selesai sebelum menggunakan aplikasi secara offline.'
  }
  if ($('#cacheStatus')) $('#cacheStatus').textContent = msg
}
export function initInstall() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('#install').hidden = true
  $('#install').onclick = showInstall
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Penyimpanan offline belum tersedia.'))
  }
}
