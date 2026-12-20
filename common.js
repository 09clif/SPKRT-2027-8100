export const $ = (q, root = document) => root.querySelector(q)
export const $$ = (q, root = document) => [...root.querySelectorAll(q)]
export const esc = (s = '') =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`
export const norm = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export const words = (s) => norm(s).split(' ').filter(Boolean)
export const number = (n) => n.toLocaleString('id-ID')
export const pressed = (el, on) => el.setAttribute('aria-pressed', String(on))
export const group = (k) => (/^(01|10)/.test(k) ? 'hr' : 'bl')
export const title = (text) =>
  text.toLowerCase().replace(/[a-z0-9]+/g, (w, i) => {
    if (
      /^(stmj|skt|skm|spm|sp|uht|ii|iii|iv|lpg|bbm|pln|pdam|tv|ac|hp|spklu|spbklu|bpjs|sd|smp|sma|smk|bpkb|sim|stnk|atm|bri|tgl|pt|dvd|cd|usb|led|lcd|wifi|pbb|paud|tk|lrt|mrt)$/.test(
        w,
      )
    )
      return w.toUpperCase()
    if (i && /^(dan|atau|dalam|untuk|yang|dengan|di|ke|dari|pada)$/.test(w)) return w
    return w[0].toUpperCase() + w.slice(1)
  })
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('spkrt_' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function save(key, value) {
  try {
    localStorage.setItem('spkrt_' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
let timer
export function toast(message) {
  const el = $('.toast')
  const parent = $('#detail').open ? $('#detail') : document.body
  if (el.parentNode !== parent) parent.append(el)
  el.textContent = message
  el.classList.add('visible')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('visible'), 2200)
}
export async function copy(text, message = 'Kode disalin') {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.createElement('textarea')
    area.className = 'clip'
    area.readOnly = true
    area.value = text
    ;($('#detail').open ? $('#detail') : document.body).append(area)
    area.select()
    area.setSelectionRange(0, area.value.length)
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    area.remove()
    if (!ok) return toast('Gagal menyalin. Izinkan akses papan klip di browser.')
  }
  toast(message)
}
export function empty(heading, body, reset = true) {
  return `<div class="empty">${icon('SearchX')}<b>${heading}</b>${body}
      ${reset ? '<button class="mutedbtn" data-reset>Atur ulang filter</button>' : ''}</div>`
}

// Kode dan takaran tetap menggunakan satuan pada lembar kerja sumber.
export function quantity(item, people) {
  if (item.qty == null || !item.c.unit) return ''
  const n = Math.round(item.qty * people * 10000) / 10000
  const unit = item.c.unit === 'Kilogram' ? 'kg' : item.c.unit.toLowerCase()
  return (
    n.toLocaleString('id-ID', { maximumFractionDigits: 4, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }) +
    ' ' +
    unit
  )
}
function gcd(a, b) {
  return b ? gcd(b, a % b) : a
}
export function scale(hint, people) {
  if (!hint || /^0\s/.test(hint)) return ''
  const match = hint.match(/^(?:(\d+)\s+)?(?:(\d+)\/(\d+)\s+)?(.+)$/)
  if (!match || (!match[1] && !match[2])) return hint
  const [, whole = '0', num = '0', den = '1', unit] = match
  const total = (Number(whole) * Number(den) + Number(num)) * people
  const rem = total % den
  const div = gcd(rem, +den)
  const parts = [Math.floor(total / den) || '', rem ? `${rem / div}/${den / div}` : '', unit]
  return parts.filter(Boolean).join(' ')
}

// Vinyet sebagai penanda visual resep atau kelompok hidangan sejenis.
// Koordinat menggunakan nomor urut pada kedua lembar ilustrasi.
const tileByMenu = [
  7, 2, 18, 18, 19, 9, 19, 18, 20, 19, 9, 19, 44, 44, 45, 24, 1, 1, 24, 7, 11, 11, 11, 11, 25, 14, 14, 51, 50, 50,
  60, 50, 3, 13, 17, 58, 3, 58, 3, 3, 13, 17, 58, 3, 58, 3, 17, 13, 3, 58, 17, 13, 3, 3, 58, 17, 13, 3, 3, 13, 17,
  3, 58, 3, 17, 13, 3, 3, 13, 3, 3, 17, 17, 13, 3, 58, 17, 13, 3, 17, 13, 58, 17, 13, 17, 13, 17, 17, 13, 17, 13,
  17, 58, 3, 59, 59, 17, 17, 17, 58, 25, 48, 47, 54, 54, 54, 54, 55, 55, 55, 56, 56, 57, 57, 54, 4, 4, 53, 53, 53,
  52, 8, 8, 60, 16, 60, 16, 16, 16, 16, 16, 47, 47, 16, 21, 21, 46, 46, 22, 22, 22, 22, 5, 5, 5, 5, 5, 5, 12, 5, 5,
  5, 5, 12, 12, 58, 51, 51, 51, 51, 51, 52, 52, 52, 52, 52, 52, 52, 12, 12, 12, 12, 12, 12, 23, 23, 23, 23, 23, 23,
  23, 9, 9, 47, 47, 47, 47, 47, 48, 48, 48, 49, 49, 49, 42, 43, 48, 45, 61, 61, 42, 42, 42, 42, 42, 42, 42, 42, 42,
  61, 10, 33, 10, 10, 32, 33, 33, 34, 26, 6, 15, 15, 35, 35, 35, 35, 36, 36, 35, 37, 31, 28, 27, 28, 6, 29, 30, 28,
  27, 28, 30, 33, 30, 27, 34, 33, 34, 35, 33, 34, 34, 38, 39, 39, 38, 37, 26, 31, 30, 28, 40, 40, 41, 40,
]
export function artwork(m) {
  const tile = tileByMenu[Number(m.id.slice(1)) - 1] || (m.jenis === 'Minuman' ? 32 : 7)
  const extra = tile > 25,
    pos = extra ? tile - 26 : tile - 1,
    cols = extra ? 6 : 5
  const row = Math.floor(pos / cols),
    col = pos % cols
  const y = extra ? [0, 228, 458, 699, 880, 1062, 1254] : [0, col === 1 ? 262 : 253, 506, 757, 999, 1254]
  const x = extra ? [0, 217, 416, 614, 818, 1035, 1254] : [0, 256, 499, 752, 1003, 1254]
  const w = x[col + 1] - x[col] - 5,
    h = y[row + 1] - y[row] - 5
  const size = Math.max(w, h)
  return `<span aria-hidden="true" class="art${extra ? ' extra' : ''}"><span style="width:${(100 * w) / size}%;height:${(100 * h) / size}%;background-size:${125400 / w}% ${125400 / h}%;background-position:${(100 * (x[col] + 2.5)) / (1254 - w)}% ${(100 * (y[row] + 2.5)) / (1254 - h)}%"></span></span>`
}
