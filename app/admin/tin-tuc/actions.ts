'use server'

/** Bài viết: thêm, sửa, ẩn/hiện, xóa, Hoàn tác — bảng bai_viet (migration 0023). */
import { revalidatePath, revalidateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { THE_DU_LIEU } from '@/lib/db'
import { nguoiDung, supabaseServer } from '@/lib/supabase/server'
import { CHUYEN_MUC, type MaChuyenMuc } from '@/lib/tin-tuc'
import { chuThuan } from '@/lib/bai-viet-html'
import { lamSachHtml } from '@/lib/bai-viet-lam-sach'
import { homNayVN, slugify } from '@/lib/utils'

export type KetQua = { ok: true; thongBao?: string } | { ok: false; loi: string }
const loiCua = (e: unknown) => (e instanceof Error ? e.message : String(e))

async function batBuocDangNhap() {
  const u = await nguoiDung()
  if (!u) throw new Error('Chưa đăng nhập')
}
function lamTuoi() {
  revalidateTag(THE_DU_LIEU)
  revalidatePath('/', 'layout')
}
const gioVN = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

export interface DuLieuBaiViet {
  cat: MaChuyenMuc
  /** yyyy-mm-dd */
  ngay: string
  title_vi: string
  title_en: string
  excerpt_vi: string
  excerpt_en: string
  /** Thân bài HTML từ trình soạn thảo (01/12/2026). */
  noi_dung_vi: string
  noi_dung_en: string
  image: string
  anh_alt: string
  seo_title_vi: string
  seo_title_en: string
  seo_desc_vi: string
  seo_desc_en: string
  seo_tu_khoa: string[]
  visible: boolean
}

/** Các cột cất vào lịch sử để Hoàn tác. */
const COT = 'cat,ngay,title_vi,title_en,excerpt_vi,excerpt_en,body_vi,body_en,image,visible'
const COT_MOI = COT + ',noi_dung_vi,noi_dung_en,seo_title_vi,seo_title_en,seo_desc_vi,seo_desc_en,seo_tu_khoa,anh_alt'

const CHUA_CHAY_0026 = 'Chưa tạo các cột của trình soạn thảo — nhờ anh Nam chạy file SQL 0026 trong Supabase.'
const loiCot = (m: string) => (/column|42703|schema cache/i.test(m) ? CHUA_CHAY_0026 : m)

/** HTML chỉ có thẻ rỗng (trình soạn thảo trống) coi như không có nội dung. */
const coNoiDung = (html: string) => Boolean(chuThuan(html) || /<img\s/i.test(html))

/**
 * Lưu bài. `slugMoi` khác slug cũ thì đổi đường dẫn (kiểm trùng). Trả về slug
 * hiện hành để trang soạn chuyển sang địa chỉ mới.
 */
export async function luuBaiViet(slug: string, d: DuLieuBaiViet, slugMoi?: string): Promise<KetQua & { slug?: string }> {
  try {
    await batBuocDangNhap()
    if (!d.title_vi.trim()) return { ok: false, loi: 'Cần tiêu đề tiếng Việt.' }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.ngay)) return { ok: false, loi: 'Ngày không hợp lệ.' }
    const sb = supabaseServer()

    let slugDung = slug
    const muon = slugify(slugMoi ?? '').slice(0, 100)
    if (muon && muon !== slug) {
      const { data: trung } = await sb.from('bai_viet').select('slug').eq('slug', muon).maybeSingle()
      if (trung) return { ok: false, loi: `Đường dẫn "${muon}" đã có bài khác dùng — chọn đường dẫn khác.` }
      slugDung = muon
    }

    const { data: cu, error: loiDoc } = await sb.from('bai_viet').select(COT_MOI).eq('slug', slug).maybeSingle()
    if (loiDoc) return { ok: false, loi: loiCot(loiDoc.message) }
    if (cu) await sb.from('noi_dung_lich_su').insert({ khoa: `bai.${slug}`, du_lieu: cu })

    const vi = lamSachHtml(d.noi_dung_vi)
    const en = lamSachHtml(d.noi_dung_en)
    const { error } = await sb
      .from('bai_viet')
      .update({
        slug: slugDung,
        cat: CHUYEN_MUC.includes(d.cat) ? d.cat : 'tin-tuc',
        ngay: d.ngay,
        title_vi: d.title_vi.trim(),
        title_en: d.title_en.trim() || null,
        excerpt_vi: d.excerpt_vi.trim(),
        excerpt_en: d.excerpt_en.trim() || null,
        noi_dung_vi: coNoiDung(vi) ? vi : null,
        noi_dung_en: coNoiDung(en) ? en : null,
        image: d.image.trim() || null,
        anh_alt: d.anh_alt.trim() || null,
        seo_title_vi: d.seo_title_vi.trim() || null,
        seo_title_en: d.seo_title_en.trim() || null,
        seo_desc_vi: d.seo_desc_vi.trim() || null,
        seo_desc_en: d.seo_desc_en.trim() || null,
        seo_tu_khoa: d.seo_tu_khoa.map((k) => k.trim()).filter(Boolean),
        visible: d.visible,
        ban_nhap: null,
        nhap_luc: null,
        updated_at: new Date().toISOString(),
      })
      .eq('slug', slug)
    if (error) return { ok: false, loi: loiCot(error.message) }
    if (slugDung !== slug) await sb.from('noi_dung_lich_su').update({ khoa: `bai.${slugDung}` }).eq('khoa', `bai.${slug}`)
    lamTuoi()
    return {
      ok: true,
      slug: slugDung,
      thongBao: d.visible ? 'Đã lưu — bài đang hiện trên web.' : 'Đã lưu nháp — bài chưa hiện trên web.',
    }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}

/** Tự lưu khi đang soạn: cất mọi ô vào ban_nhap, KHÔNG đụng bài đang hiện trên web. */
export async function tuLuuBaiViet(slug: string, banNhap: DuLieuBaiViet & { slugMoi?: string }): Promise<KetQua & { luc?: string }> {
  try {
    await batBuocDangNhap()
    const luc = new Date().toISOString()
    const { error } = await supabaseServer().from('bai_viet').update({ ban_nhap: banNhap, nhap_luc: luc }).eq('slug', slug)
    if (error) return { ok: false, loi: loiCot(error.message) }
    return { ok: true, luc }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}

/** Bỏ bản tự lưu (người dùng chọn không khôi phục). */
export async function boTuLuuBaiViet(slug: string): Promise<KetQua> {
  try {
    await batBuocDangNhap()
    const { error } = await supabaseServer().from('bai_viet').update({ ban_nhap: null, nhap_luc: null }).eq('slug', slug)
    if (error) return { ok: false, loi: loiCot(error.message) }
    return { ok: true }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}

export async function hoanTacBaiViet(slug: string): Promise<KetQua> {
  try {
    await batBuocDangNhap()
    const sb = supabaseServer()
    const { data: truoc } = await sb
      .from('noi_dung_lich_su')
      .select('id,du_lieu,luu_luc')
      .eq('khoa', `bai.${slug}`)
      .order('luu_luc', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (!truoc) return { ok: false, loi: 'Không còn bản trước để quay về.' }
    const { error } = await sb.from('bai_viet').update({ ...truoc.du_lieu, updated_at: new Date().toISOString() }).eq('slug', slug)
    if (error) return { ok: false, loi: error.message }
    await sb.from('noi_dung_lich_su').delete().eq('id', truoc.id)
    lamTuoi()
    return { ok: true, thongBao: `Đã quay về bản lưu lúc ${gioVN(truoc.luu_luc)}.` }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}

/** Thêm bài: tiêu đề, chuyên mục, ngày. Tạo xong vào trang sửa; bài mới ở trạng thái ẨN. */
export async function themBaiViet(_: unknown, formData: FormData): Promise<{ loi?: string }> {
  try {
    await batBuocDangNhap()
    const title = String(formData.get('title') ?? '').trim()
    const cat = String(formData.get('cat') ?? 'tin-tuc')
    const ngay = String(formData.get('ngay') ?? '').trim() || homNayVN()
    if (!title) return { loi: 'Cần tiêu đề.' }
    const sb = supabaseServer()
    let slug = slugify(title).slice(0, 80)
    const { data: trung } = await sb.from('bai_viet').select('slug').eq('slug', slug).maybeSingle()
    if (trung) slug = `${slug}-${Date.now().toString(36)}`
    const { error } = await sb.from('bai_viet').insert({ slug, cat: CHUYEN_MUC.includes(cat as MaChuyenMuc) ? cat : 'tin-tuc', ngay, title_vi: title, visible: false })
    if (error) return { loi: error.message.includes('does not exist') ? 'Chưa tạo bảng bài viết — chạy file SQL 0023 trước.' : error.message }
    lamTuoi()
    redirect(`/admin/tin-tuc/${slug}`)
  } catch (e) {
    if (e && typeof e === 'object' && 'digest' in e) throw e
    return { loi: loiCua(e) }
  }
}

export async function xoaBaiViet(slug: string): Promise<KetQua> {
  try {
    await batBuocDangNhap()
    const sb = supabaseServer()
    const { error } = await sb.from('bai_viet').delete().eq('slug', slug)
    if (error) return { ok: false, loi: error.message }
    await sb.from('noi_dung_lich_su').delete().eq('khoa', `bai.${slug}`)
    lamTuoi()
    return { ok: true }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}

export async function anHienBaiViet(slug: string, visible: boolean): Promise<KetQua> {
  try {
    await batBuocDangNhap()
    const { error } = await supabaseServer().from('bai_viet').update({ visible }).eq('slug', slug)
    if (error) return { ok: false, loi: error.message }
    lamTuoi()
    return { ok: true }
  } catch (e) {
    return { ok: false, loi: loiCua(e) }
  }
}
