'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { boTuLuuBaiViet, hoanTacBaiViet, luuBaiViet, tuLuuBaiViet, xoaBaiViet, type DuLieuBaiViet } from '@/app/admin/tin-tuc/actions'
import { TaiAnh } from '@/components/admin/TaiTep'
import { TrinhSoan } from '@/components/admin/TrinhSoan'
import { chuThuan } from '@/lib/bai-viet-html'
import { NEWS_CATEGORIES } from '@/lib/ktd-data'
import type { MaChuyenMuc } from '@/lib/tin-tuc'
import { cx, slugify } from '@/lib/utils'

type Ngon = 'vi' | 'en'
const gio = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' })
const TU_LUU_MS = 20_000

function The({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-hairline bg-white p-4">
      <h2 className="mb-3 text-[12px] font-bold uppercase tracking-wider text-ink-500">{tieuDe}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

function Dem({ n, toiDa }: { n: number; toiDa: number }) {
  return <span className={cx('text-[11px]', n > toiDa ? 'text-red-700' : n > toiDa * 0.85 ? 'text-amber-700' : 'text-ink-500')}>{n}/{toiDa}</span>
}

/**
 * Màn hình soạn bài kiểu WordPress (team đề nghị 30/11/2026). Bên trái: tab
 * Tiếng Việt / Tiếng Anh với tiêu đề, tóm tắt, khung soạn thảo. Bên phải: đăng
 * bài, ảnh đại diện, SEO, đường dẫn. Tự lưu bản nháp 20 giây một lần.
 */
export function SoanBaiViet({
  slug,
  dau,
  soBanTruoc,
  banTuLuu,
  coCotMoi,
}: {
  slug: string
  dau: DuLieuBaiViet
  soBanTruoc: number
  /** Bản tự lưu mới hơn bản đã lưu — hỏi có khôi phục không. */
  banTuLuu: { luc: string; d: DuLieuBaiViet & { slugMoi?: string } } | null
  /** Đã chạy 0026 chưa. */
  coCotMoi: boolean
}) {
  // Đo chiều cao thanh Lưu/Đăng (dính trên cùng) để thanh công cụ của trình soạn
  // dính ngay bên dưới, không bị che — xem TrinhSoan.tsx.
  const thanhTren = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = thanhTren.current
    if (!el) return
    const goc = document.documentElement
    const dat = () => goc.style.setProperty('--cao-thanh-tren', `${el.offsetHeight}px`)
    dat()
    const ro = new ResizeObserver(dat)
    ro.observe(el)
    return () => {
      ro.disconnect()
      goc.style.removeProperty('--cao-thanh-tren')
    }
  }, [])
  const router = useRouter()
  const [d, setD] = useState<DuLieuBaiViet>(dau)
  const [slugMoi, setSlugMoi] = useState(slug)
  const [ngon, setNgon] = useState<Ngon>('vi')
  const [daSua, setDaSua] = useState(false)
  const [dangLuu, setDangLuu] = useState(false)
  const [thongBao, setThongBao] = useState<{ loai: 'ok' | 'loi'; chu: string } | null>(null)
  const [tuLuuLuc, setTuLuuLuc] = useState<string | null>(null)
  const [hoiKhoiPhuc, setHoiKhoiPhuc] = useState(Boolean(banTuLuu))
  const [xem, setXem] = useState<null | 'may-tinh' | 'dien-thoai'>(null)
  const [xemKhoa, setXemKhoa] = useState(0)
  const canTuLuu = useRef(false)

  const dat = (phan: Partial<DuLieuBaiViet>) => {
    setD((x) => ({ ...x, ...phan }))
    setDaSua(true)
    canTuLuu.current = true
  }
  const goi = (k: 'title' | 'excerpt' | 'noi_dung' | 'seo_title' | 'seo_desc') => (ngon === 'vi' ? (`${k}_vi` as const) : (`${k}_en` as const))

  // Tự lưu bản nháp — không đụng bài đang hiện trên web.
  const tuLuu = useCallback(async () => {
    if (!canTuLuu.current || !coCotMoi) return
    canTuLuu.current = false
    const r = await tuLuuBaiViet(slug, { ...d, slugMoi })
    if (r.ok && r.luc) setTuLuuLuc(r.luc)
  }, [d, slug, slugMoi, coCotMoi])
  useEffect(() => {
    const id = window.setInterval(() => { void tuLuu() }, TU_LUU_MS)
    return () => window.clearInterval(id)
  }, [tuLuu])

  // Cảnh báo khi rời trang còn thay đổi chưa lưu.
  useEffect(() => {
    const canh = (e: BeforeUnloadEvent) => { if (daSua) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', canh)
    return () => window.removeEventListener('beforeunload', canh)
  }, [daSua])

  const luu = useCallback(
    async (visible: boolean) => {
      setDangLuu(true)
      setThongBao(null)
      const r = await luuBaiViet(slug, { ...d, visible }, slugMoi)
      setDangLuu(false)
      if (!r.ok) return setThongBao({ loai: 'loi', chu: r.loi })
      setD((x) => ({ ...x, visible }))
      setDaSua(false)
      canTuLuu.current = false
      setThongBao({ loai: 'ok', chu: r.thongBao ?? 'Đã lưu.' })
      if (r.slug && r.slug !== slug) router.replace(`/admin/tin-tuc/${r.slug}`)
      else router.refresh()
    },
    [d, slug, slugMoi, router]
  )

  // Ctrl+S = lưu, giữ nguyên trạng thái đăng/nháp.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!dangLuu) void luu(d.visible) }
    }
    window.addEventListener('keydown', phim)
    return () => window.removeEventListener('keydown', phim)
  }, [luu, d.visible, dangLuu])

  const moXemTruoc = async (kieu: 'may-tinh' | 'dien-thoai') => {
    canTuLuu.current = true
    await tuLuu()
    setXemKhoa(Date.now())
    setXem(kieu)
  }

  const tieuDe = d[goi('title')] as string
  const tomTat = d[goi('excerpt')] as string
  const seoTitle = d[goi('seo_title')] as string
  const seoDesc = d[goi('seo_desc')] as string
  const soChu = chuThuan(d[goi('noi_dung')] as string).split(/\s+/).filter(Boolean).length

  return (
    <div className="mx-auto max-w-[1500px] px-3 py-4 md:px-4">
      {!coCotMoi && (
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          Cơ sở dữ liệu chưa có các cột của trình soạn thảo mới — nhờ anh Nam chạy file SQL <b>0026</b>. Trước khi chạy, bài chưa lưu được.
        </p>
      )}
      {hoiKhoiPhuc && banTuLuu && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-ktd-50 px-3 py-2 text-[13px] text-ktd-700">
          Có bản <b>tự lưu lúc {gio(banTuLuu.luc)}</b> chưa được lưu chính thức.
          <button type="button" className="btn-primary min-h-[32px] px-3 text-[13px]" onClick={() => { setD(banTuLuu.d); setSlugMoi(banTuLuu.d.slugMoi || slug); setDaSua(true); setHoiKhoiPhuc(false) }}>Khôi phục bản tự lưu</button>
          <button type="button" className="text-ink-600 hover:underline" onClick={() => { void boTuLuuBaiViet(slug); setHoiKhoiPhuc(false) }}>Bỏ, dùng bản đã lưu</button>
        </div>
      )}

      {/* Thanh trên: quay lại, trạng thái, các nút lưu / đăng */}
      <div ref={thanhTren} className="sticky top-12 z-30 -mx-3 mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline bg-surface/95 px-3 py-2 backdrop-blur md:-mx-4 md:px-4">
        <Link href="/admin/tin-tuc" className="text-[13px] font-semibold text-ktd-600 hover:underline">← Tin tức</Link>
        <span className={cx('rounded px-2 py-0.5 text-[12px] font-semibold', d.visible ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')}>
          {d.visible ? 'Đã đăng' : 'Nháp'}
        </span>
        <span className="text-[12px] text-ink-500">
          {dangLuu ? 'Đang lưu…' : daSua ? 'Có thay đổi chưa lưu' : 'Đã lưu'}
          {tuLuuLuc && ` · tự lưu lúc ${gio(tuLuuLuc)}`}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary min-h-[36px] px-3 text-[13px]" onClick={() => moXemTruoc('may-tinh')}>Xem trước</button>
          {soBanTruoc > 0 && (
            <button
              type="button"
              disabled={dangLuu}
              className="btn-secondary min-h-[36px] px-3 text-[13px]"
              onClick={async () => {
                if (!window.confirm('Quay về bản đã lưu trước đó?\nNội dung hiện tại của bài sẽ bị thay bằng bản cũ.')) return
                const r = await hoanTacBaiViet(slug)
                setThongBao(r.ok ? { loai: 'ok', chu: r.thongBao ?? 'Đã hoàn tác.' } : { loai: 'loi', chu: r.loi })
                if (r.ok) { setDaSua(false); router.refresh() }
              }}
            >
              ↶ Hoàn tác ({soBanTruoc})
            </button>
          )}
          {d.visible ? (
            <>
              <button type="button" disabled={dangLuu} className="btn-secondary min-h-[36px] px-3 text-[13px]" onClick={() => luu(false)}>Chuyển về nháp</button>
              <button type="button" disabled={dangLuu} className="btn-primary min-h-[36px] px-4 text-[13px]" onClick={() => luu(true)}>Cập nhật</button>
            </>
          ) : (
            <>
              <button type="button" disabled={dangLuu} className="btn-secondary min-h-[36px] px-3 text-[13px]" onClick={() => luu(false)}>Lưu nháp</button>
              <button type="button" disabled={dangLuu} className="btn-primary min-h-[36px] px-4 text-[13px]" onClick={() => luu(true)}>Đăng bài</button>
            </>
          )}
        </div>
        {thongBao && (
          <p className={cx('w-full rounded px-3 py-1.5 text-[13px]', thongBao.loai === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>{thongBao.chu}</p>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* Cột soạn */}
        <div className="min-w-0">
          <div className="mb-3 flex gap-1 border-b border-hairline" role="tablist">
            {(['vi', 'en'] as Ngon[]).map((n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={ngon === n}
                onClick={() => setNgon(n)}
                className={cx('-mb-px border-b-[3px] px-4 py-2 text-[14px] font-semibold', ngon === n ? 'border-ktd-600 text-ktd-600' : 'border-transparent text-ink-500 hover:text-ink-700')}
              >
                {n === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}
              </button>
            ))}
          </div>
          {ngon === 'en' && (
            <p className="mb-3 rounded-md bg-surface px-3 py-2 text-[12px] text-ink-600">Ô nào để trống thì web tiếng Anh hiện bản tiếng Việt. Dịch ở ngoài rồi dán vào đây.</p>
          )}
          <input
            className="mb-3 w-full rounded-lg border border-hairline bg-white px-4 py-3 font-display text-[22px] font-bold text-ink-900 placeholder:text-ink-300 focus:border-ktd-600 focus:outline-none md:text-[26px]"
            placeholder={ngon === 'vi' ? 'Tiêu đề bài viết' : 'Article title (English)'}
            value={tieuDe}
            onChange={(e) => dat({ [goi('title')]: e.target.value } as Partial<DuLieuBaiViet>)}
          />
          <label className="mb-3 block">
            <span className="mb-1 block text-[13px] font-medium text-ink-700">Tóm tắt (hiện trên thẻ bài và đầu bài)</span>
            <textarea className="o-nhap" rows={2} value={tomTat} onChange={(e) => dat({ [goi('excerpt')]: e.target.value } as Partial<DuLieuBaiViet>)} />
          </label>
          <TrinhSoan
            key={ngon}
            html={d[goi('noi_dung')] as string}
            thuMucAnh={`site/tin-tuc/${slug}`}
            goiY={ngon === 'vi' ? 'Viết nội dung bài… (dán được từ Word)' : 'Write the article in English… (paste from Word works)'}
            onDoi={(html) => dat({ [goi('noi_dung')]: html } as Partial<DuLieuBaiViet>)}
          />
          <p className="mt-1 text-right text-[12px] text-ink-500">{soChu} chữ</p>
        </div>

        {/* Cột phải */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28">
          <The tieuDe="Đăng bài">
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink-700">Chuyên mục</span>
              <select className="o-nhap" value={d.cat} onChange={(e) => dat({ cat: e.target.value as MaChuyenMuc })}>
                <option value="kien-thuc">{NEWS_CATEGORIES[0]}</option>
                <option value="tin-tuc">{NEWS_CATEGORIES[1]}</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink-700">Ngày đăng</span>
              <input type="date" className="o-nhap" value={d.ngay} onChange={(e) => dat({ ngay: e.target.value })} />
            </label>
            <button
              type="button"
              className="self-start text-[13px] text-ink-500 hover:text-red-700"
              onClick={async () => {
                if (!window.confirm(`Xóa bài "${d.title_vi}"?\nKhông hoàn tác được.`)) return
                const r = await xoaBaiViet(slug)
                if (r.ok) { setDaSua(false); router.push('/admin/tin-tuc') } else setThongBao({ loai: 'loi', chu: r.loi })
              }}
            >
              Xóa bài
            </button>
          </The>

          <The tieuDe="Ảnh đại diện">
            <TaiAnh nhan="Ảnh 16:9 (hiện trên thẻ và đầu bài)" thuMuc="site/tin-tuc" khung={{ rong: 1600, cao: 900, kieu: 'cover' }} giaTri={d.image} onDoi={(image) => dat({ image })} />
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink-700">Mô tả ảnh (ALT)</span>
              <input className="o-nhap" value={d.anh_alt} onChange={(e) => dat({ anh_alt: e.target.value })} placeholder="Ví dụ: Bộ mũi mài carbide Morrisflex" />
            </label>
          </The>

          <The tieuDe={`SEO — ${ngon === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}`}>
            <label className="block">
              <span className="mb-1 flex justify-between text-[13px] font-medium text-ink-700">Meta Title <Dem n={(seoTitle || tieuDe).length} toiDa={60} /></span>
              <input className="o-nhap" value={seoTitle} placeholder={tieuDe || 'Trống thì dùng tiêu đề bài'} onChange={(e) => dat({ [goi('seo_title')]: e.target.value } as Partial<DuLieuBaiViet>)} />
            </label>
            <label className="block">
              <span className="mb-1 flex justify-between text-[13px] font-medium text-ink-700">Meta Description <Dem n={(seoDesc || tomTat).length} toiDa={160} /></span>
              <textarea className="o-nhap" rows={3} value={seoDesc} placeholder={tomTat || 'Trống thì dùng tóm tắt'} onChange={(e) => dat({ [goi('seo_desc')]: e.target.value } as Partial<DuLieuBaiViet>)} />
            </label>
            <div className="rounded-md border border-hairline p-3">
              <p className="mb-1 text-[11px] uppercase tracking-wider text-ink-500">Trên Google sẽ hiện gần như:</p>
              <p className="truncate text-[16px] text-[#1a0dab]">{seoTitle || tieuDe || 'Tiêu đề bài'}</p>
              <p className="truncate text-[12px] text-[#006621]">www.kimthanhdong.com{ngon === 'en' ? '/en' : ''}/tin-tuc/{slugMoi}</p>
              <p className="line-clamp-2 text-[13px] text-ink-600">{seoDesc || tomTat}</p>
            </div>
          </The>

          <The tieuDe="Đường dẫn và từ khóa">
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink-700">Đường dẫn (URL Slug)</span>
              <div className="flex items-center rounded-md border border-hairline bg-white text-[13px]">
                <span className="pl-3 text-ink-500">/tin-tuc/</span>
                <input className="min-w-0 flex-1 bg-transparent px-1 py-2 focus:outline-none" value={slugMoi} onChange={(e) => { setSlugMoi(e.target.value); setDaSua(true) }} onBlur={() => setSlugMoi((s) => slugify(s).slice(0, 100) || slug)} />
              </div>
              {slugMoi !== slug && d.visible && <span className="mt-1 block text-[12px] text-amber-700">Bài đang hiện trên web: đổi đường dẫn thì link cũ (đã chia sẻ, Google) sẽ không mở được.</span>}
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink-700">Từ khóa SEO (ngăn bằng dấu phẩy)</span>
              <input className="o-nhap" value={d.seo_tu_khoa.join(', ')} onChange={(e) => dat({ seo_tu_khoa: e.target.value.split(',').map((k) => k.trimStart()) })} placeholder="mũi mài carbide, Morrisflex" />
            </label>
          </The>
        </aside>
      </div>

      {/* Xem trước: dựng đúng trang bài viết từ bản đang soạn (đã tự lưu) */}
      {xem && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-ink-900/70 p-3 md:p-6" role="dialog" aria-modal="true">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">Xem trước ({ngon === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}):</span>
            {(['may-tinh', 'dien-thoai'] as const).map((k) => (
              <button key={k} type="button" onClick={() => setXem(k)} className={cx('rounded px-3 py-1 text-[13px] font-semibold', xem === k ? 'bg-white text-ktd-600' : 'bg-white/20 text-white hover:bg-white/30')}>
                {k === 'may-tinh' ? 'Máy tính' : 'Điện thoại'}
              </button>
            ))}
            <button type="button" onClick={() => setXem(null)} className="ml-auto rounded bg-white px-3 py-1 text-[13px] font-semibold text-ink-900">Đóng ✕</button>
          </div>
          <div className="flex flex-1 justify-center overflow-auto">
            <iframe
              key={`${xem}-${xemKhoa}`}
              title="Xem trước bài viết"
              src={`/admin/tin-tuc/${slug}/xem-truoc?ngon=${ngon}&t=${xemKhoa}`}
              className={cx('h-full rounded-lg bg-white shadow-2xl', xem === 'dien-thoai' ? 'w-[390px] max-w-full' : 'w-full max-w-[1280px]')}
            />
          </div>
        </div>
      )}
    </div>
  )
}
