import { describe, it, expect } from 'vitest'
import { soTienBangChu } from '../../../src/main/modules/numberToWords'

describe('soTienBangChu', () => {
  it('so 0', () => {
    expect(soTienBangChu(0)).toBe('Không đồng')
  })

  it('so don gian duoi 10', () => {
    expect(soTienBangChu(5)).toBe('Năm đồng chẵn')
  })

  it('hang chuc voi muoi/lam', () => {
    expect(soTienBangChu(15)).toBe('Mười lăm đồng chẵn')
    expect(soTienBangChu(21)).toBe('Hai mươi mốt đồng chẵn')
    expect(soTienBangChu(10)).toBe('Mười đồng chẵn')
  })

  it('hang tram voi linh', () => {
    expect(soTienBangChu(105)).toBe('Một trăm linh năm đồng chẵn')
    expect(soTienBangChu(100)).toBe('Một trăm đồng chẵn')
  })

  it('hang nghin', () => {
    expect(soTienBangChu(1000)).toBe('Một nghìn đồng chẵn')
    expect(soTienBangChu(1500000)).toBe('Một triệu năm trăm nghìn đồng chẵn')
  })

  it('luong 15 trieu', () => {
    expect(soTienBangChu(15000000)).toBe('Mười lăm triệu đồng chẵn')
  })

  it('luong 20 trieu', () => {
    expect(soTienBangChu(20000000)).toBe('Hai mươi triệu đồng chẵn')
  })

  it('so co nhom 0 o giua (nghin = 0)', () => {
    expect(soTienBangChu(1000000)).toBe('Một triệu đồng chẵn')
    expect(soTienBangChu(2000500)).toBe('Hai triệu năm trăm đồng chẵn')
  })

  it('nhom giua bat dau bang 0 hang tram phai doc khong tram', () => {
    expect(soTienBangChu(1067000)).toBe('Một triệu không trăm sáu mươi bảy nghìn đồng chẵn')
  })

  it('so lon hang ty', () => {
    expect(soTienBangChu(1234567890)).toBe(
      'Một tỷ hai trăm ba mươi bốn triệu năm trăm sáu mươi bảy nghìn tám trăm chín mươi đồng chẵn'
    )
  })
})
