import { notFound } from 'next/navigation'
import { SoanBaiViet } from '@/components/admin/SoanBaiViet'
import { dongSangHtml } from '@/lib/bai-viet-html'
import { fileUrl } from '@/lib/db'
import { supabaseServer } from '@/lib/supabase/server'
import type { MaChuyenMuc } from '@/lib/tin-tuc'
import type { DuLieuBaiViet } from '../actions'
import { soBanTruoc } from '../../actions'

export const metadata = { title: 'Soạn bài viết' }

/** Soạn bài kiểu WordPress (01/12/2026). Bài cũ "mỗi dòng một đoạn" được chuyển sang HTML khi mở. */
export default async function AdminSoanBaiViet({ params }: { params: { slug: string } }) {
  const { data: dong } = await supabaseServer().from('bai_viet').select('*').eq('slug', params.slug).maybeSingle()
  if (!dong) notFound()
  const r = dong as Record<string, unknown>
  const s = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : '')
  const m = (k: string) => (Array.isArray(r[k]) ? (r[k] as string[]) : [])
  const anh = (duong: string) => fileUrl(duong) ?? duong

  const dau: DuLieuBaiViet = {
    cat: (s('cat') || 'tin-tuc') as MaChuyenMuc,
    ngay: s('ngay').slice(0, 10),
    title_vi: s('title_vi'),
    title_en: s('title_en'),
    excerpt_vi: s('excerpt_vi'),
    excerpt_en: s('excerpt_en'),
    noi_dung_vi: s('noi_dung_vi') || dongSangHtml(m('body_vi'), anh),
    noi_dung_en: s('noi_dung_en') || dongSangHtml(m('body_en'), anh),
    image: s('image'),
    anh_alt: s('anh_alt'),
    seo_title_vi: s('seo_title_vi'),
    seo_title_en: s('seo_title_en'),
    seo_desc_vi: s('seo_desc_vi'),
    seo_desc_en: s('seo_desc_en'),
    seo_tu_khoa: m('seo_tu_khoa'),
    visible: Boolean(r.visible),
  }
  const coCotMoi = 'noi_dung_vi' in r
  const nhapLuc = s('nhap_luc')
  const banTuLuu =
    r.ban_nhap && nhapLuc && new Date(nhapLuc) > new Date(s('updated_at') || 0)
      ? { luc: nhapLuc, d: { ...dau, ...(r.ban_nhap as Partial<DuLieuBaiViet>) } }
      : null

  return (
    <SoanBaiViet
      key={s('updated_at')}
      slug={params.slug}
      dau={dau}
      soBanTruoc={await soBanTruoc(`bai.${params.slug}`)}
      banTuLuu={banTuLuu}
      coCotMoi={coCotMoi}
    />
  )
}
