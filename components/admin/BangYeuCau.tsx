'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { doiTrangThaiNhieu, type TrangThaiYeuCau } from '@/app/admin/bao-gia/actions'
import { gioVN, tenLoai, tomTat, type YeuCauBaoGia } from '@/lib/admin/bao-gia'
import { cx } from '@/lib/utils'

/**
 * Bảng danh sách yêu cầu báo giá có ô chọn (team đề nghị 12/12/2026): chọn từng
 * dòng hoặc chọn hết trang, rồi đánh dấu "Đã xử lý" / chuyển lại "Chưa xử lý"
 * hàng loạt. Trạng thái lưu ở cột trang_thai trong cơ sở dữ liệu.
 */
export function BangYeuCau({ ds, chuTrong }: { ds: YeuCauBaoGia[]; chuTrong: string }) {
  const router = useRouter()
  const [chon, setChon] = useState<Set<string>>(new Set())
  const [dangLuu, batDau] = useTransition()
  const [thongBao, setThongBao] = useState<{ loai: 'ok' | 'loi'; chu: string } | null>(null)

  // Đổi bộ lọc / trang thì danh sách khác — bỏ những ô đã chọn không còn hiện.
  const khoaDs = ds.map((y) => y.ma).join(',')
  useEffect(() => {
    setChon((cu) => new Set(Array.from(cu).filter((m) => ds.some((y) => y.ma === m))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khoaDs])

  const tatCa = ds.length > 0 && ds.every((y) => chon.has(y.ma))
  const motPhan = !tatCa && ds.some((y) => chon.has(y.ma))
  const dao = (ma: string) =>
    setChon((cu) => {
      const moi = new Set(cu)
      if (moi.has(ma)) moi.delete(ma)
      else moi.add(ma)
      return moi
    })

  const doi = (tt: TrangThaiYeuCau) =>
    batDau(async () => {
      const r = await doiTrangThaiNhieu(Array.from(chon), tt)
      setThongBao(r.ok ? { loai: 'ok', chu: r.thongBao ?? 'Xong.' } : { loai: 'loi', chu: r.loi })
      if (r.ok) {
        setChon(new Set())
        router.refresh()
      }
    })

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-hairline bg-white px-3 py-2 text-[13px]">
        <span className="mr-1 text-ink-700">{chon.size ? <b>Đã chọn {chon.size} yêu cầu</b> : 'Tích ô ở đầu dòng để chọn yêu cầu'}</span>
        <button type="button" disabled={!chon.size || dangLuu} onClick={() => doi('da-xu-ly')} className="btn-primary min-h-[34px] px-3 text-[13px] disabled:opacity-40">
          ✓ Đánh dấu đã xử lý
        </button>
        <button type="button" disabled={!chon.size || dangLuu} onClick={() => doi('moi')} className="btn-secondary min-h-[34px] px-3 text-[13px] disabled:opacity-40">
          ↺ Chuyển lại Chưa xử lý
        </button>
        {chon.size > 0 && (
          <button type="button" onClick={() => setChon(new Set())} className="text-ink-500 hover:underline">
            Bỏ chọn
          </button>
        )}
        {dangLuu && <span className="text-ink-500">Đang lưu…</span>}
        {thongBao && !dangLuu && (
          <span className={cx('rounded px-2 py-1', thongBao.loai === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>{thongBao.chu}</span>
        )}
      </div>

      <table className="w-full border-collapse overflow-hidden rounded-xl border border-hairline bg-white text-[14px]">
        <thead>
          <tr className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-500">
            <th className="w-10 px-3 py-2.5">
              <input
                type="checkbox"
                aria-label="Chọn tất cả yêu cầu trong trang"
                title="Chọn tất cả yêu cầu trong trang"
                checked={tatCa}
                ref={(el) => {
                  if (el) el.indeterminate = motPhan
                }}
                onChange={() => setChon(tatCa ? new Set() : new Set(ds.map((y) => y.ma)))}
                className="h-4 w-4 cursor-pointer accent-ktd-600"
              />
            </th>
            <th className="px-3 py-2.5 font-semibold">Lúc gửi</th>
            <th className="px-3 py-2.5 font-semibold">Mã</th>
            <th className="px-3 py-2.5 font-semibold">Loại</th>
            <th className="px-3 py-2.5 font-semibold">Khách</th>
            <th className="px-3 py-2.5 font-semibold">Liên hệ</th>
            <th className="px-3 py-2.5 font-semibold">Nội dung</th>
            <th className="px-3 py-2.5 font-semibold">Trạng thái xử lý</th>
            <th className="px-3 py-2.5 font-semibold">Email báo</th>
            <th className="px-3 py-2.5"></th>
          </tr>
        </thead>
        <tbody>
          {ds.map((y, i) => {
            const daXuLy = y.trang_thai === 'da-xu-ly'
            return (
              <tr
                key={y.ma}
                className={cx(chon.has(y.ma) ? 'bg-ktd-50' : i % 2 ? 'bg-surface/50' : '', !daXuLy && 'font-medium')}
              >
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${y.ma}`}
                    checked={chon.has(y.ma)}
                    onChange={() => dao(y.ma)}
                    className="h-4 w-4 cursor-pointer accent-ktd-600"
                  />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-ink-700">{gioVN(y.tao_luc)}</td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-[13px] text-ink-700">{y.ma}</td>
                <td className="px-3 py-2">
                  <span className={cx('whitespace-nowrap rounded px-2 py-0.5 text-[12px] font-semibold', y.loai === 'find' ? 'bg-amber-100 text-amber-800' : 'bg-ktd-50 text-ktd-600')}>
                    {tenLoai(y.loai)}
                  </span>
                </td>
                <td className="px-3 py-2 text-ink-900">
                  {y.ten}
                  <span className="block text-[13px] font-normal text-ink-600">{y.cong_ty}</span>
                </td>
                <td className="px-3 py-2 text-[13px] font-normal text-ink-700">
                  {y.dien_thoai}
                  <span className="block">{y.email}</span>
                </td>
                {/* break-all: ghi chú khách gõ liền một chuỗi dài không làm vỡ bảng */}
                <td className="max-w-[260px] break-all px-3 py-2 text-[13px] font-normal text-ink-700">{tomTat(y)}</td>
                <td className="px-3 py-2">
                  <span
                    className={cx('whitespace-nowrap rounded px-2 py-0.5 text-[12px] font-semibold', daXuLy ? 'bg-green-50 text-green-700' : 'bg-amber-100 text-amber-800')}
                    title={daXuLy && y.xu_ly_luc ? `Xử lý lúc ${gioVN(y.xu_ly_luc)}` : undefined}
                  >
                    {daXuLy ? 'Đã xử lý' : 'Chưa xử lý'}
                  </span>
                </td>
                <td className="px-3 py-2 text-[13px] font-normal">
                  {y.email_da_gui ? <span className="text-green-700">Đã gửi</span> : <span className="text-ink-500" title={y.email_loi ?? ''}>Chưa</span>}
                </td>
                <td className="px-3 py-2 text-right">
                  <Link href={`/admin/bao-gia/${y.ma}`} className="whitespace-nowrap font-semibold text-ktd-600 hover:underline">
                    Xem →
                  </Link>
                </td>
              </tr>
            )
          })}
          {!ds.length && (
            <tr>
              <td colSpan={10} className="px-3 py-8 text-center text-ink-500">
                {chuTrong}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  )
}
