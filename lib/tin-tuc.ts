/**
 * Bài viết (Tin tức & Kiến thức) — đọc từ bảng bai_viet (migration 0023).
 *
 * Chưa chạy 0023 thì lùi về ba bài mẫu trong lib/ktd-data.ts, nên đẩy mã
 * trước hay chạy SQL trước đều không làm web sập.
 */
import { fileUrl, restCoThe } from '@/lib/db'
import type { Locale } from '@/lib/i18n'
import { NEWS, NEWS_CATEGORIES, NEWS_CATEGORIES_EN } from '@/lib/ktd-data'

export type MaChuyenMuc = 'kien-thuc' | 'tin-tuc'
export const CHUYEN_MUC: MaChuyenMuc[] = ['kien-thuc', 'tin-tuc']

export interface BaiViet {
  slug: string
  /** Mã chuyên mục. */
  cat: MaChuyenMuc
  /** Tên chuyên mục theo ngôn ngữ. */
  catLabel: string
  /** dd/mm/yyyy */
  date: string
  /** yyyy-mm-dd, để sắp xếp và cho ô nhập ngày. */
  ngay: string
  title: string
  excerpt: string
  /** Thân bài theo đoạn; trống thì trang hiện câu giữ chỗ. */
  body: string[]
  /** URL ảnh 16:9. */
  image?: string
  /** Mô tả ảnh đại diện (ALT). */
  imageAlt?: string
  visible: boolean
  /** Thân bài HTML từ trình soạn thảo (đã lọc). Có thì web dùng thay `body`. */
  html?: string
  /** SEO: trống thì dùng tiêu đề / tóm tắt. */
  seoTitle?: string
  seoDesc?: string
  tuKhoa?: string[]
}

interface Dong {
  slug: string
  cat: MaChuyenMuc
  ngay: string
  title_vi: string
  title_en: string | null
  excerpt_vi: string
  excerpt_en: string | null
  body_vi: string[] | null
  body_en: string[] | null
  image: string | null
  visible: boolean
  noi_dung_vi?: string | null
  noi_dung_en?: string | null
  seo_title_vi?: string | null
  seo_title_en?: string | null
  seo_desc_vi?: string | null
  seo_desc_en?: string | null
  seo_tu_khoa?: string[] | null
  anh_alt?: string | null
}

export const tenChuyenMuc = (cat: MaChuyenMuc, lang: Locale) =>
  (lang === 'en' ? NEWS_CATEGORIES_EN : NEWS_CATEGORIES)[cat === 'kien-thuc' ? 0 : 1]

const ddmmyyyy = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** Ảnh trong thân bài ghi đường dẫn trong kho ("site/tin-tuc/…") → URL đầy đủ. */
const anhTrongBai = (dong: string) =>
  dong.replace(/^!\[([^\]]*)\]\((?!https?:)(\S+)\)$/, (_, alt: string, duong: string) => `![${alt}](${fileUrl(duong)})`)

const pick = <T>(en: T | null | undefined, vi: T, lang: Locale): T =>
  lang === 'en' && en !== null && en !== undefined && (!Array.isArray(en) || en.length > 0) ? en : vi

const tuDong = (r: Dong, lang: Locale): BaiViet => ({
  slug: r.slug,
  cat: r.cat,
  catLabel: tenChuyenMuc(r.cat, lang),
  date: ddmmyyyy(r.ngay),
  ngay: r.ngay.slice(0, 10),
  title: pick(r.title_en, r.title_vi, lang),
  excerpt: pick(r.excerpt_en, r.excerpt_vi, lang),
  body: pick(r.body_en, r.body_vi ?? [], lang).map(anhTrongBai),
  image: fileUrl(r.image),
  imageAlt: r.anh_alt || undefined,
  visible: r.visible,
  html: (lang === 'en' ? r.noi_dung_en || r.noi_dung_vi : r.noi_dung_vi) || undefined,
  seoTitle: (lang === 'en' ? r.seo_title_en || r.seo_title_vi : r.seo_title_vi) || undefined,
  seoDesc: (lang === 'en' ? r.seo_desc_en || r.seo_desc_vi : r.seo_desc_vi) || undefined,
  tuKhoa: r.seo_tu_khoa ?? [],
})

/** Ba bài mẫu trong mã, cùng khuôn với bảng. */
function baiMau(lang: Locale): BaiViet[] {
  return NEWS.map((n) => {
    const [d, m, y] = n.date.split('/')
    const cat: MaChuyenMuc = n.cat === NEWS_CATEGORIES[0] ? 'kien-thuc' : 'tin-tuc'
    return {
      slug: n.slug, cat, catLabel: tenChuyenMuc(cat, lang), date: n.date, ngay: `${y}-${m}-${d}`,
      title: lang === 'en' ? n.titleEn : n.title, excerpt: lang === 'en' ? n.excerptEn : n.excerpt,
      body: [], visible: true,
    }
  })
}

const COT = 'slug,cat,ngay,title_vi,title_en,excerpt_vi,excerpt_en,body_vi,body_en,image,visible'
/** Thêm các cột của trình soạn thảo (0026). Chưa chạy 0026 thì restCoThe đọc lại bằng COT. */
const COT_MOI = COT + ',noi_dung_vi,noi_dung_en,seo_title_vi,seo_title_en,seo_desc_vi,seo_desc_en,seo_tu_khoa,anh_alt'

/** Danh sách bài, mới nhất trước. `caAn` cho trang quản trị. */
export async function layBaiViet(lang: Locale, tuyChon: { moi?: boolean; caAn?: boolean } = {}): Promise<BaiViet[]> {
  try {
    const duoi = `${tuyChon.caAn ? '' : '&visible=eq.true'}&order=ngay.desc,created_at.desc`
    const rows = await restCoThe<Dong[]>(`bai_viet?select=${COT_MOI}${duoi}`, `bai_viet?select=${COT}${duoi}`, tuyChon.moi ? { revalidate: 0 } : undefined)
    return rows.map((r) => tuDong(r, lang))
  } catch {
    return baiMau(lang)
  }
}

export async function layBai(slug: string, lang: Locale, tuyChon: { moi?: boolean } = {}): Promise<BaiViet | undefined> {
  try {
    const duoi = `&slug=eq.${encodeURIComponent(slug)}&limit=1`
    const rows = await restCoThe<Dong[]>(`bai_viet?select=${COT_MOI}${duoi}`, `bai_viet?select=${COT}${duoi}`, tuyChon.moi ? { revalidate: 0 } : undefined)
    return rows[0] ? tuDong(rows[0], lang) : undefined
  } catch {
    return baiMau(lang).find((b) => b.slug === slug)
  }
}
