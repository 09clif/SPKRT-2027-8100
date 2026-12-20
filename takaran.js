// Semua perkalian memakai nilai penuh. Pembulatan hanya saat ditampilkan.
export function decimal(n, digits = 3) {
  if (n > 0 && n < 10 ** -digits)
    return '<' + (10 ** -digits).toLocaleString('id-ID', { maximumFractionDigits: digits })
  return n.toLocaleString('id-ID', { maximumFractionDigits: digits })
}
export function fraction(n) {
  for (let den = 1; den <= 16; den++) {
    const num = Math.round(n * den)
    if (num && Math.abs(num / den - n) < 1e-9) {
      if (den === 1) return decimal(num)
      return (num >= den ? Math.floor(num / den) + ' ' : '') + (num % den) + '/' + den
    }
  }
  return decimal(n)
}
export function parseAmount(raw) {
  const s = raw.trim().replace(',', '.')
  const match = s.match(/^(?:(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)|(\d*\.?\d+))$/)
  if (!match) return null
  const n = match[4] != null ? Number(match[4]) : Number(match[1] || 0) + Number(match[2]) / Number(match[3])
  return Number.isFinite(n) && n >= 0 && n <= 1000000 ? n : null
}
export const lk = (c) => (c.unit === 'Kilogram' ? 'kg' : c.unit.toLowerCase())
export const kitchen = (c) =>
  ({
    Kilogram: 'g',
    Ons: 'g',
    Gram: 'g',
    'Bungkus (150 gram)': 'g',
    'Bungkus (400 gram)': 'g',
    Liter: 'ml',
    Ml: 'ml',
    'Botol (140 ml)': 'ml',
    'Kaleng (397 gram)': 'g',
  })[c.unit] || lk(c)
export function equivalence(opt, u) {
  if (opt.factor < 1) return `1 ${u} ≈ ${decimal(1 / opt.factor)} ${opt.unit}`
  return `1 ${opt.unit} ≈ ${decimal(opt.factor)} ${u}`
}
export function measure(x, q, servings, correction) {
  const {
    c,
    metric: [base, u, factor, fromMarket],
  } = x
  const isDry = c.k === '0117165' && (x.menu === 'M323' || ['005', '006', '009', '013'].includes(q))
  const isKomu = c.k === '0113053' && !fromMarket
  const samples = isDry || isKomu ? [] : c.market
  const exact = samples.find((s) => s.q.includes(q))
  // Ukuran dan kemasan di pasar adalah contoh fisik. Kualitas yang berbeda tidak mengubah massa resep.
  const pack = fromMarket && factor === 1 && samples[0]?.factor < 1
  const opt = exact || (!q || pack || !samples.some((s) => s.q.length) ? samples[0] : undefined)
  // Untuk teh gunakan satu sdt bubuk atau satu kantong sesuai kemasan, untuk sirop pertahankan volume.
  const per = correction ?? (pack && exact ? (base / samples[0].factor) * exact.factor : base)
  const total = per * servings
  const qty = decimal(total / factor, 6) + ' ' + lk(c)
  const metricText = factor !== 1 || u !== lk(c) ? decimal(total) + ' ' + u : ''
  const hint = opt ? fraction(total / opt.factor) + ' ' + opt.unit : ''
  return {
    u,
    factor,
    per,
    total,
    qty,
    metricText,
    opt,
    hint,
    changed: correction != null,
    uncertain: !!q && !exact && !!samples.length,
  }
}
