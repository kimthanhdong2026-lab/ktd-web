import Link from 'next/link'
import { BangYeuCau } from '@/components/admin/BangYeuCau'
import { COT_YEU_CAU, type YeuCauBaoGia } from '@/lib/admin/bao-gia'
import { supabaseServer } from '@/lib/supabase/server'
import { cx } from '@/lib/utils'

export const metadata = { title: 'Yêu cầu báo giá' }

const MOI_TRANG = 50
type Loc = 'moi' | 'da-xu-ly' | 'tat-ca'

export default async function AdminBaoGia({ searchParams }: { searchParams: { loc?: string; q?: string; trang?: string } }) {
  const sb = supabaseServer()
  // Mặc định Tất cả (team 12/12/2026) — cột Trạng thái xử lý cho biết dòng nào chưa làm.
  const loc: Loc = searchParams.loc === 'da-xu-ly' || searchParams.loc === 'moi' ? searchParams.loc : 'tat-ca'
  const q = (searchParams.q ?? '').trim().slice(0, 80)
  const trang = Math.max(1, Number(searchParams.trang) || 1)
  const off = (trang - 1) * MOI_TRANG

  let truyVan = sb.from('yeu_cau_bao_gia').select(COT_YEU_CAU, { count: 'exact' })
  if (loc !== 'tat-ca') truyVan = truyVan.eq('trang_thai', loc)
  if (q) {
    const sach = q.replace(/[,()*%]/g, ' ').trim()
    truyVan = truyVan.or(`ma.ilike.%${sach}%,ten.ilike.%${sach}%,cong_ty.ilike.%${sach}%,dien_thoai.ilike.%${sach}%,email.ilike.%${sach}%`)
  }
  const [{ data, count, error }, { count: soMoi }] = await Promise.all([
    truyVan.order('tao_luc', { ascending: false }).range(off, off + MOI_TRANG - 1),
    sb.from('yeu_cau_bao_gia').select('ma', { count: 'exact', head: true }).eq('trang_thai', 'moi'),
  ])
  const coBang = !error || !/does not exist|42P01/.test(error.message)
  const ds = (data ?? []) as YeuCauBaoGia[]
  const tong = count ?? 0
  const soTrang = Math.max(1, Math.ceil(tong / MOI_TRANG))
  const link = (l: Loc, t = 1) => `/admin/bao-gia?loc=${l}&q=${encodeURIComponent(q)}&trang=${t}`
  // Kiểm cấu hình thật của máy chủ, không suy từ các yêu cầu cũ.
  const chuaBatEmail = !process.env.RESEND_API_KEY
  const hopThu = process.env.RFQ_INBOX || 'info@kimthanhdong.com'

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-bold text-ktd-600">Yêu cầu báo giá</h1>
          <p className="text-[13px] text-ink-600">
            Mọi yêu cầu khách gửi từ nút "Báo giá" và "Gửi yêu cầu tìm hàng" trên web đều nằm ở đây. {soMoi ? <b className="text-quote">{soMoi} yêu cầu chưa xử lý</b> : 'Không còn yêu cầu chưa xử lý.'}
          </p>
        </div>
      </div>

      {!coBang && (
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          Bảng yêu cầu báo giá chưa được tạo trong cơ sở dữ liệu (file SQL 0024). Chạy file đó rồi tải lại trang.
        </p>
      )}
      {chuaBatEmail && (
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          Web chưa bật gửi email (chưa có tài khoản Resend) nên yêu cầu mới <b>chỉ hiện ở trang này</b>, không có email báo. Nhớ vào xem mỗi ngày.
        </p>
      )}
      {!chuaBatEmail && (
        <p className="mb-3 rounded-md bg-green-50 px-3 py-2 text-[13px] text-green-700">
          Mỗi yêu cầu mới được gửi email báo về <b>{hopThu}</b>, và khách nhận thư xác nhận kèm mã yêu cầu.
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-hairline bg-white p-4">
        <div className="flex gap-1 rounded-md bg-surface p-1 text-[13px] font-semibold">
          {([['tat-ca', 'Tất cả'], ['moi', 'Chưa xử lý'], ['da-xu-ly', 'Đã xử lý']] as [Loc, string][]).map(([l, ten]) => (
            <Link key={l} href={link(l)} className={cx('rounded px-3 py-1.5', loc === l ? 'bg-white text-ktd-600 shadow-sm' : 'text-ink-600 hover:text-ink-900')}>
              {ten}
            </Link>
          ))}
        </div>
        <form method="get" className="flex flex-1 items-end gap-3">
          <input type="hidden" name="loc" value={loc} />
          <label className="block min-w-[260px] flex-1">
            <span className="mb-1 block text-[13px] font-medium text-ink-700">Tìm theo mã, tên, công ty, điện thoại, email</span>
            <input name="q" defaultValue={q} className="o-nhap" placeholder="Ví dụ: RFQ-2611 hoặc 0914" />
          </label>
          <button type="submit" className="btn-primary min-h-[40px] px-5">Tìm</button>
          {q && <Link href={link(loc)} className="text-[13px] text-ink-500 hover:underline">Xóa lọc</Link>}
        </form>
      </div>

      <p className="mb-2 text-[13px] text-ink-600">{tong} yêu cầu{q ? ' phù hợp' : ''} · trang {trang}/{soTrang}</p>
      <BangYeuCau
        ds={ds}
        chuTrong={loc === 'moi' ? 'Không còn yêu cầu chưa xử lý.' : loc === 'da-xu-ly' ? 'Chưa có yêu cầu nào đã xử lý.' : 'Chưa có yêu cầu nào.'}
      />
      {soTrang > 1 && (
        <p className="mt-3 flex gap-3 text-[13px]">
          {trang > 1 && <Link href={link(loc, trang - 1)} className="font-semibold text-ktd-600 hover:underline">← Trang trước</Link>}
          {trang < soTrang && <Link href={link(loc, trang + 1)} className="font-semibold text-ktd-600 hover:underline">Trang sau →</Link>}
        </p>
      )}
    </main>
  )
}
