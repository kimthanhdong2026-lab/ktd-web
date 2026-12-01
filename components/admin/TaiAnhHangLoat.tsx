'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ganAnhSanPham, xuLyAnh } from '@/app/admin/actions'
import { taiLenKho, tenTam } from '@/lib/supabase/browser'
import { cx } from '@/lib/utils'

export interface SanPhamGon {
  part: string
  name_vi: string
  brand_slug: string
  slug: string
  images: string[]
  visible: boolean
}

/** So mã bỏ dấu chấm, gạch, cách, gạch chéo và hoa/thường: "TE1600/RS232" ~ "te1600-rs232". */
const chuan = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

interface DongFile {
  file: File
  url: string
  sp: SanPhamGon | null
  thuTu: number
  ghiChu: string
}

/**
 * Đọc tên file → mã hàng + thứ tự. Thử cả tên trước ("KA61225-6.jpg" là mã
 * KA61225-6), không khớp mới tách số cuối ("43037.02-2.jpg" → 43037.02, ảnh 2).
 */
function doc(file: File, bang: Map<string, SanPhamGon[]>): Omit<DongFile, 'url'> {
  const goc = file.name.replace(/\.[a-z0-9]+$/i, '').trim()
  const thu = (ma: string) => bang.get(chuan(ma)) ?? []
  let ds = thu(goc)
  let thuTu = 1
  if (!ds.length) {
    const m = goc.match(/^(.*?)\s*(?:[-_ ]|\()\s*(\d{1,2})\)?$/)
    if (m) {
      ds = thu(m[1])
      thuTu = Number(m[2])
    }
  }
  if (ds.length > 1) return { file, sp: null, thuTu, ghiChu: `Trùng nhiều mã: ${ds.map((d) => d.part).join(', ')}` }
  if (!ds.length) return { file, sp: null, thuTu, ghiChu: 'Không tìm thấy mã hàng khớp tên file' }
  return { file, sp: ds[0], thuTu, ghiChu: '' }
}

export function TaiAnhHangLoat({ sanPham }: { sanPham: SanPhamGon[] }) {
  const bang = useMemo(() => {
    const m = new Map<string, SanPhamGon[]>()
    for (const sp of sanPham) m.set(chuan(sp.part), [...(m.get(chuan(sp.part)) ?? []), sp])
    return m
  }, [sanPham])

  const [dong, setDong] = useState<DongFile[]>([])
  const [cheDo, setCheDo] = useState<'thay' | 'them'>('thay')
  const [batHien, setBatHien] = useState(true)
  const [dang, setDang] = useState(false)
  const [tienDo, setTienDo] = useState('')
  const [ketQua, setKetQua] = useState<{ sp: SanPhamGon; ok: boolean; chu: string }[]>([])

  const chon = (files: FileList | null) => {
    if (!files) return
    dong.forEach((d) => URL.revokeObjectURL(d.url))
    const ra = Array.from(files)
      .filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name))
      .map((f) => ({ ...doc(f, bang), url: URL.createObjectURL(f) }))
    setDong(ra)
    setKetQua([])
    setTienDo('')
  }

  // Gom theo sản phẩm, xếp theo số thứ tự rồi theo tên file; tối đa 5 ảnh.
  const nhom = useMemo(() => {
    const m = new Map<string, { sp: SanPhamGon; files: DongFile[] }>()
    for (const d of dong) if (d.sp) m.set(d.sp.part, { sp: d.sp, files: [...(m.get(d.sp.part)?.files ?? []), d] })
    return [...m.values()].map((g) => ({
      ...g,
      files: g.files.sort((a, b) => a.thuTu - b.thuTu || a.file.name.localeCompare(b.file.name)),
    }))
  }, [dong])
  const soKhop = nhom.reduce((n, g) => n + Math.min(g.files.length, 5), 0)
  const soLoi = dong.filter((d) => !d.sp).length

  const taiLen = async () => {
    setDang(true)
    setKetQua([])
    const kq: typeof ketQua = []
    let i = 0
    for (const g of nhom) {
      const duong: string[] = []
      let loi = ''
      for (const d of g.files.slice(0, 5)) {
        i++
        setTienDo(`Đang xử lý ảnh ${i}/${soKhop} — ${d.file.name}`)
        const tam = await taiLenKho(d.file, tenTam(d.file))
        if (!tam.ok) { loi = `${d.file.name}: ${tam.loi}`; break }
        const r = await xuLyAnh(tam.duong, `products/${g.sp.brand_slug}`, { rong: 1000, cao: 750, kieu: 'contain' })
        if (!r.ok) { loi = `${d.file.name}: ${r.loi}`; break }
        duong.push(r.duong)
      }
      if (loi) { kq.push({ sp: g.sp, ok: false, chu: loi }); setKetQua([...kq]); continue }
      const r = await ganAnhSanPham(g.sp.part, duong, cheDo, batHien)
      kq.push({ sp: g.sp, ok: r.ok, chu: r.ok ? `Đã gắn ${duong.length} ảnh${batHien && !g.sp.visible ? ', đã bật hiện trên web' : ''}` : r.loi })
      setKetQua([...kq])
    }
    setTienDo(`Xong: ${kq.filter((k) => k.ok).length}/${nhom.length} sản phẩm.`)
    setDang(false)
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-xl border border-hairline bg-white p-5">
        <h2 className="mb-1 font-display text-[16px] font-bold text-ink-900">1. Chọn ảnh</h2>
        <p className="mb-3 text-[13px] text-ink-600">
          Đặt <b>tên file = mã hàng</b>, nhiều ảnh thì thêm số thứ tự: <code className="rounded bg-surface px-1">43037.02.jpg</code>,{' '}
          <code className="rounded bg-surface px-1">43037.02-2.jpg</code>, <code className="rounded bg-surface px-1">43037.02-3.jpg</code>. Ảnh số nhỏ nhất là ảnh đại diện.
          Mã có dấu "/" (như TE1600/RS232) thì thay "/" bằng "-". Chọn một lần được nhiều ảnh của nhiều sản phẩm. JPG, PNG, WebP; web tự thu về khung 1000×750 nền trắng.
        </p>
        <label className="btn-secondary min-h-[40px] cursor-pointer px-4 text-[14px]">
          Chọn ảnh…
          <input type="file" accept="image/*" multiple className="sr-only" disabled={dang} onChange={(e) => chon(e.target.files)} />
        </label>
      </section>

      {dong.length > 0 && (
        <section className="rounded-xl border border-hairline bg-white p-5">
          <h2 className="mb-1 font-display text-[16px] font-bold text-ink-900">2. Kiểm tra</h2>
          <p className="mb-3 text-[13px] text-ink-600">
            {dong.length} ảnh · <b className="text-green-700">{soKhop} ảnh khớp {nhom.length} sản phẩm</b>
            {soLoi > 0 && <> · <b className="text-red-700">{soLoi} ảnh không khớp mã — sẽ bỏ qua</b> (sửa tên file rồi chọn lại)</>}
          </p>
          <div className="max-h-[420px] overflow-y-auto rounded-lg border border-hairline">
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-[12px] uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-3 py-2">Ảnh</th>
                  <th className="px-3 py-2">Tên file</th>
                  <th className="px-3 py-2">Sản phẩm</th>
                  <th className="px-3 py-2">Thứ tự</th>
                </tr>
              </thead>
              <tbody>
                {dong.map((d, i) => (
                  <tr key={i} className={cx('border-t border-hairline', !d.sp && 'bg-red-50')}>
                    <td className="px-3 py-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.url} alt="" className="h-10 w-14 rounded object-contain" />
                    </td>
                    <td className="px-3 py-1.5 font-mono">{d.file.name}</td>
                    <td className="px-3 py-1.5">
                      {d.sp ? (
                        <>
                          <b className="part-no">{d.sp.part}</b> · {d.sp.name_vi}
                          {!d.sp.visible && <span className="ml-1 rounded bg-amber-100 px-1.5 text-[11px] text-amber-800">đang ẩn</span>}
                          {d.sp.images.length > 0 && <span className="ml-1 text-ink-500">({d.sp.images.length} ảnh cũ)</span>}
                        </>
                      ) : (
                        <span className="text-red-700">{d.ghiChu}</span>
                      )}
                    </td>
                    <td className="px-3 py-1.5">{d.sp ? d.thuTu : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-hairline pt-4 text-[14px]">
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="cheDo" className="accent-ktd-600" checked={cheDo === 'thay'} onChange={() => setCheDo('thay')} />
              Thay toàn bộ ảnh cũ của sản phẩm bằng ảnh mới
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="cheDo" className="accent-ktd-600" checked={cheDo === 'them'} onChange={() => setCheDo('them')} />
              Thêm ảnh mới vào sau ảnh đang có (tối đa 5 ảnh mỗi sản phẩm)
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-ktd-600" checked={batHien} onChange={(e) => setBatHien(e.target.checked)} />
              Bật "Hiện trên web" cho sản phẩm đang ẩn khi đã có ảnh
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" onClick={taiLen} disabled={dang || !soKhop} className="btn-primary min-h-[40px] px-5">
                {dang ? 'Đang tải…' : `3. Tải ${soKhop} ảnh cho ${nhom.length} sản phẩm — lên web ngay`}
              </button>
              {tienDo && <span className="text-[13px] text-ink-600">{tienDo}</span>}
            </div>
            <p className="text-[12px] text-ink-500">Bản ảnh cũ được cất lại — mở trang sửa sản phẩm, bấm Hoàn tác nếu cần quay về.</p>
          </div>
        </section>
      )}

      {ketQua.length > 0 && (
        <section className="rounded-xl border border-hairline bg-white p-5">
          <h2 className="mb-2 font-display text-[16px] font-bold text-ink-900">Kết quả</h2>
          <ul className="flex flex-col gap-1 text-[14px]">
            {ketQua.map((k) => (
              <li key={k.sp.part} className={k.ok ? 'text-green-700' : 'text-red-700'}>
                {k.ok ? '✓' : '✕'} <b className="part-no">{k.sp.part}</b> — {k.chu} ·{' '}
                <Link href={`/admin/san-pham/${k.sp.slug}`} className="text-ktd-600 hover:underline">mở sản phẩm</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
