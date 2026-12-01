import Link from 'next/link'
import { TaiAnhHangLoat, type SanPhamGon } from '@/components/admin/TaiAnhHangLoat'
import { supabaseServer } from '@/lib/supabase/server'

export const metadata = { title: 'Tải ảnh hàng loạt' }

/** Tải ảnh nhiều sản phẩm một lần, tên file = mã hàng (team đề nghị 30/11/2026). */
export default async function AdminAnhHangLoat() {
  const { data } = await supabaseServer()
    .from('products')
    .select('part,name_vi,brand_slug,slug,images,visible')
    .order('part')
    .range(0, 4999)
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6">
      <div className="mb-4">
        <Link href="/admin/san-pham" className="text-[13px] font-semibold text-ktd-600 hover:underline">← Sản phẩm</Link>
        <h1 className="mt-1 font-display text-[22px] font-bold text-ktd-600">Tải ảnh hàng loạt</h1>
        <p className="text-[13px] text-ink-600">Chọn nhiều ảnh một lần, web tự gắn vào đúng sản phẩm theo tên file.</p>
      </div>
      <TaiAnhHangLoat sanPham={(data ?? []) as SanPhamGon[]} />
    </main>
  )
}
