import { notFound } from 'next/navigation'
import { LangProvider } from '@/components/LangProvider'
import { TrangBaiViet } from '@/components/news/TrangBaiViet'
import { StoreProvider } from '@/components/StoreProvider'
import { dongSangHtml } from '@/lib/bai-viet-html'
import { lamSachHtml } from '@/lib/bai-viet-lam-sach'
import { fileUrl, getFeaturedProducts } from '@/lib/db'
import { ghiDeCho, tuDien } from '@/lib/noi-dung'
import { supabaseServer } from '@/lib/supabase/server'
import { tenChuyenMuc, type BaiViet, type MaChuyenMuc } from '@/lib/tin-tuc'

export const metadata = { title: 'Xem trước bài viết', robots: { index: false } }

/**
 * Trang bài viết dựng từ bản ĐANG SOẠN (bản tự lưu nếu có), mở trong khung xem
 * trước của màn hình soạn — đúng giao diện web ở cả máy tính lẫn điện thoại.
 * Thanh quản trị tự ẩn ở đường dẫn này (ThanhAdmin).
 */
export default async function XemTruocBaiViet({ params, searchParams }: { params: { slug: string }; searchParams: { ngon?: string } }) {
  const lang = searchParams.ngon === 'en' ? 'en' : 'vi'
  const { data } = await supabaseServer().from('bai_viet').select('*').eq('slug', params.slug).maybeSingle()
  if (!data) notFound()
  const goc = data as Record<string, unknown>
  const r = { ...goc, ...((goc.ban_nhap as Record<string, unknown> | null) ?? {}) }
  const s = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : '')
  const chon = (k: string) => (lang === 'en' ? s(`${k}_en`) || s(`${k}_vi`) : s(`${k}_vi`))
  const ngay = s('ngay').slice(0, 10)
  const [y, mth, dd] = ngay.split('-')
  const htmlGoc = chon('noi_dung') || dongSangHtml((r[lang === 'en' && Array.isArray(r.body_en) && (r.body_en as string[]).length ? 'body_en' : 'body_vi'] as string[]) ?? [], (d) => fileUrl(d) ?? d)
  const cat = (s('cat') || 'tin-tuc') as MaChuyenMuc
  const bai: BaiViet = {
    slug: params.slug, cat, catLabel: tenChuyenMuc(cat, lang), date: `${dd}/${mth}/${y}`, ngay,
    title: chon('title') || '(Chưa có tiêu đề)', excerpt: chon('excerpt'), body: [],
    image: fileUrl(s('image') || null), imageAlt: s('anh_alt') || undefined, visible: true,
    html: lamSachHtml(htmlGoc),
  }
  const [t, ghiDe, related] = await Promise.all([tuDien(lang, true), ghiDeCho(lang, true), getFeaturedProducts(3, lang)])
  return (
    <LangProvider lang={lang} ghiDe={ghiDe}>
      <StoreProvider>
        <div className="min-h-screen bg-white">
          <TrangBaiViet bai={bai} related={related} lang={lang} t={t} />
        </div>
      </StoreProvider>
    </LangProvider>
  )
}
