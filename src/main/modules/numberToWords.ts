const CHU_SO = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

function docBaChuSo(n: number, coTram: boolean): string {
  const tram = Math.floor(n / 100)
  const chuc = Math.floor((n % 100) / 10)
  const donVi = n % 10
  const parts: string[] = []

  if (coTram || tram > 0) {
    parts.push(CHU_SO[tram], 'trăm')
  }

  if (chuc === 0) {
    if (coTram || tram > 0) {
      if (donVi > 0) parts.push('linh')
    }
  } else if (chuc === 1) {
    parts.push('mười')
  } else {
    parts.push(CHU_SO[chuc], 'mươi')
  }

  if (donVi > 0) {
    if (chuc >= 2 && donVi === 1) {
      parts.push('mốt')
    } else if (chuc >= 1 && donVi === 5) {
      parts.push('lăm')
    } else {
      parts.push(CHU_SO[donVi])
    }
  }

  return parts.join(' ')
}

const DON_VI_NHOM = ['', 'nghìn', 'triệu', 'tỷ']

/** So tien bang chu tieng Viet, vi du 15000000 -> "Mười lăm triệu đồng chẵn". Chi ho tro so nguyen khong am. */
export function soTienBangChu(amount: number): string {
  const n = Math.round(Math.abs(amount))
  if (n === 0) return 'Không đồng'

  const groups: number[] = []
  let rest = n
  while (rest > 0) {
    groups.unshift(rest % 1000)
    rest = Math.floor(rest / 1000)
  }
  if (groups.length > DON_VI_NHOM.length) {
    throw new Error('Số tiền quá lớn để đọc bằng chữ')
  }

  const total = groups.length
  const words: string[] = []
  groups.forEach((group, i) => {
    if (group === 0) return
    const indexFromEnd = total - 1 - i
    const coTram = indexFromEnd < total - 1 // nhom khong phai nhom dau tien thi doc du "tram" ke ca 0xx
    words.push(docBaChuSo(group, coTram))
    if (DON_VI_NHOM[indexFromEnd]) words.push(DON_VI_NHOM[indexFromEnd])
  })

  const text = words.join(' ').replace(/\s+/g, ' ').trim()
  const capitalized = text.charAt(0).toUpperCase() + text.slice(1)
  return `${capitalized} đồng chẵn`
}
