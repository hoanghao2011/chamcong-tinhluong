// Stub rong cho '@aws-sdk/client-s3'. Du an khong dung tinh nang doc file zip
// tu S3 cua 'unzipper' (chi dung de doc file .xlsx cuc bo qua exceljs), nhung
// unzipper co 1 nhanh code (Open.s3_v3) require goi nay ngay trong than ham.
// Rollup hoist require() do len scope module khi bundle (CJS->ESM interop),
// khien no chay ngay luc khoi dong app du khong bao gio duoc goi toi. Stub nay
// thay the de bundle thanh cong; neu code thuc su goi .s3()/.s3_v3() no se bao
// loi ro rang thay vi crash ca ung dung luc khoi dong.
function notSupported(): never {
  throw new Error('Tinh nang doc file zip tu AWS S3 khong duoc ho tro trong ung dung nay')
}

export class GetObjectCommand {
  constructor() {
    notSupported()
  }
}

export class HeadObjectCommand {
  constructor() {
    notSupported()
  }
}
