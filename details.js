import {
  $,
  $$,
  icon,
  esc,
  read,
  save,
  copy,
  toast,
  title,
  number,
  quantity,
  scale,
  words,
  norm,
  artwork,
  empty,
} from './common.js'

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
function ingredient(x) {
  const n = selection(x.k)
  const match = x.c.values.find(([q]) => n === q)
  const name = match ? x.c.name.split(' / ')[0] + ' — ' + title(match[1]) : x.c.name
  return { name, q: match ? n : '', qty: quantity(x, people), hint: scale(x.hint, people) }
}
function amount(x) {
  const { qty, hint } = ingredient(x)
  return (
    (qty
      ? `<b>${esc(qty)}</b>${x.c.source === 'perkiraan' ? ' (perkiraan)' : ''}${hint ? ' ≈ ' + esc(hint) : ''} · `
      : '') +
    x.c.values.length +
    ' kualitas'
  )
}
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
  panel.innerHTML = `<div class="panelhead"><strong>${opened ? 'Pilih kualitas' : 'Daftar kualitas'}</strong><small>${opened ? 'Kode 10 digit' : 'Pilih untuk menyalin kode'}</small></div>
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
export function bindRows(db) {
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
    if (pick !== undefined && opened) {
      const map = (picks[opened.id] ??= {})
      if (pick) map[k] = pick
      else delete map[k]
      const ok = save('picks', picks)
      const x = opened.items.find((x) => x.k === k)
      const parent = wrap.parentNode
      wrap.outerHTML = row(c, x)
      $('.dataRow[data-key="' + k + '"] .expand', parent).focus({ preventScroll: true })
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
    if (!e.target.matches('.qualitySearch')) return
    const panel = e.target.closest('.panel')
    panel.dataset.limit = '40'
    fillValues(panel, db.byCode.get(panel.closest('.dataRow').dataset.key))
  })
}
function copyList() {
  const lines = [opened.nama + ' — untuk ' + people + ' orang dewasa per hari', '']
  for (const x of opened.items) {
    const { name, q, qty, hint } = ingredient(x)
    lines.push(
      `${x.k + q}\t${name}${qty ? '\t' + qty : ''}${hint ? ' (≈ ' + hint + ')' : ''}${x.main ? ' (utama)' : ''}`,
    )
  }
  const j = opened.ready
  if (j) lines.push('', 'Siap saji: ' + j.k + '\t' + j.name)
  copy(lines.join('\n'), 'Daftar komoditas disalin')
}
function changePeople(value) {
  people = Math.max(1, Math.min(10, value))
  $('#people').value = people
  $('#less').disabled = people <= 1
  $('#more').disabled = people >= 10
  for (const x of opened.items) {
    $('.dataRow[data-key="' + x.k + '"] .sub', dialog).innerHTML = amount(x)
  }
  if (!save('art', people)) toast('Jumlah ART hanya disimpan selama sesi ini')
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
  opened = m
  const groups = new Map()
  m.items.forEach((x) => {
    const key = x.k.slice(0, 4)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(x)
  })
  const j = m.ready
  showModal(
    `<div class="dialoghead">${artwork(m)}<div><h2 id="dialogTitle">${esc(m.nama)}</h2>
    <span class="cat">${esc(m.kat)}${m.ciri !== 'Umum' ? ' · ' + esc(m.ciri) : ''}</span></div>${closeButton}</div>
    <div class="dialogbody">
      <p class="description">${esc(m.desc)}</p>
      ${m.note ? `<p class="frequency">${icon('Clock')}${esc(m.note)}</p>` : ''}
      <div class="artbar">
        <div><label for="people">${icon('Users')}Jumlah ART dewasa</label>
        <p>1 porsi untuk 1 orang dewasa per hari</p></div>
        <div class="step"><button id="less" aria-label="Kurangi ART">${icon('Minus')}</button>
          <select id="people" aria-label="Jumlah ART dewasa">${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select>
          <button id="more" aria-label="Tambah ART">${icon('Plus')}</button></div>
      </div>
      <div class="ingtitle"><h3>Bahan <span class="count">${m.items.length}</span></h3><button class="mutedbtn" id="copyAll">${icon('Copy')} Salin semua</button></div>
      <p class="legend">${icon('Star')} Bahan utama <span>·</span> ≈ Padanan di pasar</p>
      <p class="legend">Pilih bahan untuk menentukan kualitas. Ketuk kode untuk menyalin.</p>
      ${[...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
          ([, items]) => `<h4>${esc(items[0].c.category)}</h4>
        <div class="table">${items.map((x) => row(x.c, x)).join('')}</div>`,
        )
        .join('')}
      ${j ? `<h4>Jika dibeli siap saji</h4><div class="ready"><div class="rowtext"><strong>${esc(j.name)}</strong><span class="sub">Warung atau restoran · Kelompok 10</span></div>${codeButton(j.k)}</div>` : ''}
      <p class="legend note">Jenis dan takaran bahan merupakan perkiraan dan dapat berbeda antar rumah tangga.</p>
    </div>`,
    'recipeDialog',
  )
  $('#less').onclick = () => changePeople(people - 1)
  $('#more').onclick = () => changePeople(people + 1)
  $('#people').onchange = (e) => changePeople(Number(e.target.value))
  $('#copyAll').onclick = copyList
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
