import {
  $,
  $$,
  esc,
  icon,
  number,
  read,
  save,
  norm,
  words,
  pressed,
  group,
  title,
  artwork,
  toast,
  copy,
  empty,
} from './common.js'
import { renderCodes, bindRows, showRecipe, closeDialog, initInstall } from './details.js'

$$('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)))
initInstall()
const pages = ['resep', 'hr', 'bl', 'poin']
const codeState = () => ({ query: '', category: '', limit: 40, qlimit: 40 })
const recipe = { query: '', type: '', category: '', regional: false, saved: false, sort: '', limit: 30 }
const point = { query: '', section: '' }
const states = { resep: recipe, hr: codeState(), bl: codeState(), poin: point }
const saved = new Set(read('saved', []))
let page, db
let view = read('view', 'grid') === 'rows' ? 'rows' : 'grid'
const sections = {
  Pelatihan: 'Penutupan Pelatihan Instruktur Nasional SPKRT 2027',
  Metodologi: 'Metodologi SPKRT 2027',
}
const first = [
  17, 2, 33, 325, 143, 337, 265, 116, 283, 318, 322, 343, 220, 1, 122, 182, 211, 21, 169, 34, 27, 175, 221, 125,
  19, 3, 23, 219, 135, 35, 5, 233, 25, 184, 215, 13, 206,
]
const rank = new Map(first.map((id, i) => ['M' + String(id).padStart(3, '0'), i]))

function prepare(data) {
  const codes = data.komoditas.map(([k, name, category, count, unit, source]) => ({
    k,
    name: title(name),
    category: title(category),
    unit,
    source,
    group: group(k),
    n: norm(name + ' ' + k),
    values: data.kualitas[k] || [],
    market: data.market?.[k] || [],
    issue: data.issues?.[k] || '',
  }))
  const byCode = new Map(codes.map((c) => [c.k, c]))
  const allValues = []
  for (const c of codes) {
    for (const [q, name] of c.values) allValues.push({ c, q, name, n: norm(name + ' ' + c.k + q) })
  }
  const recipes = data.menu.map((m) => {
    const items = m.bahan.map(([k, main, qty, hint]) => ({
      k,
      main,
      qty,
      hint,
      c: byCode.get(k),
      metric: m.metric?.[k],
      menu: m.id,
    }))
    return {
      ...m,
      items,
      ready: byCode.get(m.jadi),
      n: norm(m.nama),
      haystack: norm([m.nama, m.kat, m.ciri, m.jenis, ...items.map((x) => x.c.n)].join(' ')),
    }
  })
  const points = data.poin.map((x, i) => ({
    ...x,
    i,
    tn: norm(x.judul),
    section: sections[x.bagian] || x.bagian,
    n: norm([x.no, x.judul, x.bagian, x.isi, sections[x.bagian]].join(' ')),
  }))
  return { codes, byCode, recipes, points, allValues }
}
function stats() {
  $('#stats').innerHTML = [
    ['CookingPot', db.recipes.length, 'Resep'],
    ['Package', db.codes.length, 'Komoditas'],
    ['Tags', db.allValues.length, 'Kualitas'],
  ]
    .map(([name, n, label]) => `<span>${icon(name)}<strong>${number(n)}</strong> ${label}</span>`)
    .join('')
}
function closeMenus() {
  $$('.dropdown.open').forEach((el) => {
    el.classList.remove('open')
    $('button', el).setAttribute('aria-expanded', 'false')
    $('.options', el).hidden = true
  })
}
function dropdown(id, values, current, label, symbol, callback) {
  const el = $(id)
  const selected = values.find(([k]) => current === k) || values[0]
  const sort = id === '#sort'
  el.innerHTML = `<button class="${sort ? 'flat' : 'boxbutton'}" aria-expanded="false" aria-label="${esc(label)} · ${esc(selected[1])}" data-active="${!!current}">${icon(symbol)}<span>${esc(selected[1])}</span>${icon('ChevronDown')}</button>
    <div class="options" hidden>${values.map(([k, text], i) => `<button data-option="${i}" aria-pressed="${k === current}"><span>${esc(text)}</span>${k === current ? icon('Check') : ''}</button>`).join('')}</div>`
  const handle = $('button', el),
    list = $('.options', el)
  handle.onclick = () => {
    const open = list.hidden
    closeMenus()
    if (open) {
      el.classList.add('open')
      list.hidden = false
      handle.setAttribute('aria-expanded', 'true')
      const chosen = $('[aria-pressed="true"]', list)
      if (chosen) list.scrollTop = chosen.offsetTop - 50
    }
  }
  list.onclick = (e) => {
    const btn = e.target.closest('[data-option]')
    if (!btn) return
    closeMenus()
    callback(values[Number(btn.dataset.option)][0])
    $('button', el).focus({ preventScroll: true })
  }
  el.onkeydown = (e) => {
    if (e.key === 'Escape') {
      closeMenus()
      handle.focus()
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    if (list.hidden) handle.click()
    const buttons = $$('button', list),
      idx = buttons.indexOf(document.activeElement)
    buttons[(idx + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus()
  }
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown')) closeMenus()
})
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('.dropdown.open')) closeMenus()
})

function filters() {
  const cats = [...new Set(db.recipes.filter((m) => !recipe.type || m.jenis === recipe.type).map((m) => m.kat))]
  if (!cats.includes(recipe.category)) recipe.category = ''
  dropdown(
    '#category',
    [['', 'Kategori'], ...cats.map((k) => [k, k])],
    recipe.category,
    'Kategori resep',
    'SlidersHorizontal',
    (val) => {
      recipe.category = val
      filters()
      update()
    },
  )
  dropdown(
    '#sort',
    [
      ['', 'Pilihan'],
      ['az', 'A – Z'],
      ['za', 'Z – A'],
      ['few', 'Bahan tersedikit'],
      ['many', 'Bahan terbanyak'],
    ],
    recipe.sort,
    'Urutan resep',
    'ArrowUpDown',
    (val) => {
      recipe.sort = val
      filters()
      update()
    },
  )
  $$('[data-type]').forEach((b) => pressed(b, b.dataset.type === recipe.type))
  pressed($('#khas'), recipe.regional)
  pressed($('#saved'), recipe.saved)
  setView()
}
function setView() {
  $('#recipes').classList.toggle('rows', view === 'rows')
  $$('[data-view]').forEach((b) => pressed(b, b.dataset.view === view))
}
function score(m, tokens) {
  if (!tokens.length) return 1
  if (tokens.every((t) => m.n.includes(t))) return m.n.startsWith(tokens[0]) ? 5 : 4
  if (!tokens.every((t) => m.haystack.includes(t))) return 0
  return m.items.some((x) => x.main && tokens.some((t) => x.c.n.includes(t))) ? 3 : 2
}
function recipes() {
  const r = recipe,
    tokens = words(r.query)
  const matches = db.recipes
    .filter(
      (m) =>
        (!r.type || r.type === m.jenis) &&
        (!r.regional || m.ciri === 'Khas Maluku') &&
        (!r.category || m.kat === r.category) &&
        (!r.saved || saved.has(m.id)),
    )
    .map((m) => ({ m, score: score(m, tokens) }))
    .filter((hit) => hit.score)
  const compare = (a, b) => {
    if (r.sort === 'az' || r.sort === 'za') return a.nama.localeCompare(b.nama, 'id') * (r.sort === 'az' ? 1 : -1)
    if (r.sort === 'few' || r.sort === 'many')
      return (a.items.length - b.items.length) * (r.sort === 'many' ? -1 : 1)
    return (rank.get(a.id) ?? 100) - (rank.get(b.id) ?? 100) || a.nama.localeCompare(b.nama, 'id')
  }
  matches.sort((a, b) => b.score - a.score || compare(a.m, b.m))
  $('#rcount').textContent = number(matches.length)
  $('#moreRecipes').hidden = matches.length <= r.limit
  $('#recipes').innerHTML =
    matches
      .slice(0, r.limit)
      .map(({ m, score: s }) => {
        const via = s === 2 || s === 3 ? m.items.find((x) => tokens.some((t) => x.c.n.includes(t))) : null
        const isSaved = saved.has(m.id)
        const regional =
          m.ciri === 'Khas Maluku'
            ? `<span class="badge">${icon('Star')}Khas Maluku</span>`
            : m.ciri === 'Populer di Maluku'
              ? '<span class="badge popular">Populer di Maluku</span>'
              : ''
        return `<article class="recipe"><button class="dish" data-recipe="${m.id}">
      ${artwork(m)}
      <span class="caption"><strong>${esc(m.nama)}</strong>
      <span class="cat">${via ? 'Bahan: ' + esc(via.c.name.split(' / ')[0]) : esc(m.kat)}</span>
      <span class="meta"><span>${icon('Layers')}${m.items.length} bahan</span>${regional}</span></span>
      </button><button class="bookmark" data-save="${m.id}" aria-pressed="${isSaved}" aria-label="Simpan ${esc(m.nama)}" title="${isSaved ? 'Hapus dari tersimpan' : 'Simpan resep'}">${icon('Bookmark')}</button></article>`
      })
      .join('') ||
    (r.saved && !saved.size
      ? empty('Belum ada resep tersimpan', 'Pilih ikon penanda di kartu resep untuk menyimpannya.')
      : empty('Resep tidak ditemukan', 'Coba kata kunci lain atau ubah filter.'))
}
function codeFilters() {
  const choices = new Map()
  db.codes.filter((x) => x.group === page).forEach((c) => choices.set(c.k.slice(0, 4), c.category))
  const values = [
    ['', 'Semua kelas'],
    ...[...choices].map(([k, v]) => [k, k.slice(0, 2) + '.' + k[2] + '.' + k[3] + ' · ' + v]),
  ]
  dropdown('#classes', values, states[page].category, 'Kelas komoditas', 'ListFilter', (val) => {
    states[page].category = val
    codeFilters()
    update()
  })
  $('#codeTitle').textContent = 'Komoditas ' + page.toUpperCase()
}
function sectionsFilter() {
  const options = ['', ...new Set(db.points.map((x) => x.bagian))]
  $('#sections').innerHTML = options
    .map(
      (x) =>
        `<button data-section="${esc(x)}" aria-pressed="${x === point.section}">${esc(x || 'Semua')}</button>`,
    )
    .join('')
}
function points() {
  const tokens = words(point.query)
  const marked = tokens.length ? new RegExp('(' + tokens.join('|') + ')', 'gi') : null
  const hl = (s) =>
    marked
      ? String(s)
          .split(marked)
          .map((part, i) => (i % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part)))
          .join('')
      : esc(s)
  const weight = (x) => tokens.reduce((n, t) => n + Number(x.tn.includes(t)) + 2 * Number(x.no === t), 0)
  const list = db.points
    .filter((x) => (!point.section || point.section === x.bagian) && tokens.every((t) => x.n.includes(t)))
    .sort((a, b) => weight(b) - weight(a))
  $('#pcount').textContent = number(list.length)
  $('#points').innerHTML =
    list
      .map(
        (x) => `<article class="point">
    <div class="pointhead"><span class="pno">${esc(x.no)}</span>
    <div><h3>${hl(x.judul || x.bagian + ' · Poin ' + x.no)}</h3><small>${hl(x.section)}</small></div>
    <button class="flat" aria-label="Salin poin ${esc(x.no)}" data-point="${x.i}">${icon('Copy')}<span>Salin</span></button></div>
    <div class="pointbody">${x.isi
      .split('\n')
      .map((line) => `<p class="${/^\s*- /.test(line) ? 'bullet' : ''}">${hl(line.replace(/^\s*- /, ''))}</p>`)
      .join('')}</div>
    </article>`,
      )
      .join('') || empty('Poin tidak ditemukan', 'Coba kata kunci lain atau ubah bagian.')
}
function update(reset = true) {
  const s = states[page]
  if (page === 'resep') {
    if (reset) s.limit = 30
    recipes()
  } else if (page === 'poin') points()
  else {
    if (reset) s.limit = s.qlimit = 40
    renderCodes(db, page, s)
  }
}
function navigate() {
  const route = location.hash.slice(1)
  page = pages.includes(route) ? route : 'resep'
  if ($('#detail').open) closeDialog()
  $$('nav a').forEach((a) =>
    a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
  )
  const panel = ['hr', 'bl'].includes(page) ? 'codes' : page
  $$('.page').forEach((el) => (el.hidden = el.id !== panel))
  $('.page:not([hidden]) .search input').value = states[page].query
  if (page === 'resep') filters()
  else if (page === 'poin') sectionsFilter()
  else codeFilters()
  update(false)
  window.scrollTo(0, 0)
}
function bind() {
  window.addEventListener('hashchange', navigate)
  $$('nav a,.brand').forEach((link) =>
    link.addEventListener('click', () => {
      if (link.hash === '#' + page) window.scrollTo({ top: 0, behavior: 'smooth' })
    }),
  )
  let pending
  $$('.search').forEach((wrapper) => {
    const input = $('input', wrapper)
    input.addEventListener('input', () => {
      states[page].query = input.value
      clearTimeout(pending)
      pending = setTimeout(update, 70)
    })
    $('.clear', wrapper).onclick = () => {
      states[page].query = input.value = ''
      update()
      input.focus()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !$('#detail').open &&
      !e.target.matches('input,textarea')
    ) {
      e.preventDefault()
      $('.page:not([hidden]) .search input').focus()
    }
  })
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const data = b.dataset
    if ('reset' in data) {
      Object.assign(states[page], {
        query: '',
        category: '',
        type: '',
        section: '',
        regional: false,
        saved: false,
      })
      states[page].limit = page === 'resep' ? 30 : 40
      states[page].qlimit = 40
      navigate()
    } else if ('type' in data) {
      recipe.type = data.type
      filters()
      update()
    } else if ('view' in data) {
      view = data.view
      save('view', view)
      setView()
    } else if (data.recipe) showRecipe(db.recipes.find((x) => x.id === data.recipe))
    else if (data.save) {
      const id = data.save,
        remove = saved.has(id)
      if (remove) saved.delete(id)
      else saved.add(id)
      const persisted = save('saved', [...saved])
      toast(
        persisted
          ? remove
            ? 'Resep dihapus dari tersimpan'
            : 'Resep disimpan'
          : 'Perubahan hanya berlaku selama sesi ini',
      )
      if (recipe.saved) recipes()
      else {
        pressed(b, !remove)
        b.title = remove ? 'Simpan resep' : 'Hapus dari tersimpan'
      }
    } else if ('section' in data) {
      point.section = data.section
      sectionsFilter()
      points()
    } else if ('point' in data) {
      const x = db.points[Number(data.point)]
      copy(x.no + '. ' + (x.judul || x.bagian) + '\n' + x.isi, 'Poin penegasan disalin')
    }
  })
  $('#khas').onclick = () => {
    recipe.regional = !recipe.regional
    pressed($('#khas'), recipe.regional)
    update()
  }
  $('#saved').onclick = () => {
    recipe.saved = !recipe.saved
    pressed($('#saved'), recipe.saved)
    update()
  }
  $('#moreRecipes').onclick = () => {
    recipe.limit += 30
    recipes()
  }
  $('#moreCodes').onclick = () => {
    states[page].limit += 60
    update(false)
  }
  $('#moreQuality').onclick = () => {
    states[page].qlimit += 60
    update(false)
  }
  bindRows(db)
  $('.top').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' })
  window.addEventListener(
    'scroll',
    () => {
      $('.top').hidden = window.scrollY < 620
    },
    { passive: true },
  )
  const network = () => {
    $('#offline').hidden = navigator.onLine
  }
  window.addEventListener('online', network)
  window.addEventListener('offline', network)
  network()
}
async function boot() {
  try {
    const res = await fetch('data/spkrt.json')
    if (!res.ok) throw Error('Data ' + res.status)
    db = prepare(await res.json())
    stats()
    bind()
    navigate()
    $('#loading').hidden = true
  } catch (error) {
    console.error(error)
    $('#loading').innerHTML =
      '<strong>Data belum dapat dimuat.</strong>Periksa koneksi dan coba lagi.<button class="primary">Muat ulang</button>'
    $('#loading button').onclick = () => location.reload()
  }
}
boot()
