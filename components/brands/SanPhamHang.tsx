'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { ProductCard } from '@/components/ProductCard'
import { BrandGroupFilter, type Nhom } from '@/components/brands/BrandGroupFilter'
import type { Product } from '@/lib/ktd-data'
import { normalizeVi } from '@/lib/utils'

/**
 * Số giả để lấy mẫu câu "Hiển thị N sản phẩm" từ từ điển (hàm không gửi xuống
 * trình duyệt được). TrangHang (máy chủ) gọi showing(987654321) — phải ghi
 * thẳng số ở đó: hằng số nhập từ tệp 'use client' sang máy chủ không còn là số.
 */
const SO_MAU = 987654321

export interface NhanSanPhamHang {
  placeholder: string
  nhom: string
  tatCa: string
  tim: string
  /** Mẫu câu có SO_MAU ở chỗ con số. */
  hienThiMau: string
  xoa: string
  khongKhop: string
  nhomTrong: string
  trong: string
}

interface Props {
  nhoms: Nhom[]
  items: Product[]
  nhan: NhanSanPhamHang
}

/**
 * Lọc sản phẩm của hãng ngay trong trình duyệt (07/12/2026).
 *
 * Trước đây trang hãng đọc ?q=&nhom= ở máy chủ nên MỖI lượt xem đều phải dựng
 * lại trang trên Vercel — tốn CPU, góp phần làm gói Hobby bị khoá. Giờ trang
 * hãng là trang tĩnh chứa toàn bộ sản phẩm của hãng (tối đa 200), việc lọc
 * diễn ra ở đây. Địa chỉ ?q=&nhom= vẫn giữ nguyên để gửi link cho nhau.
 */
export function SanPhamHang(p: Props) {
  // Bản HTML tĩnh (cho Google và lúc trang mới mở) là danh sách đầy đủ.
  return (
    <Suspense fallback={<Luoi {...p} tuKhoa="" dangChon={undefined} />}>
      <TheoDiaChi {...p} />
    </Suspense>
  )
}

function TheoDiaChi(p: Props) {
  const sp = useSearchParams()
  const nhom = sp.get('nhom') ?? ''
  const dangChon = nhom && p.nhoms.some((n) => n.slug === nhom) ? nhom : undefined
  const tuKhoa = (sp.get('q') ?? '').trim().slice(0, 100)
  return <Luoi {...p} tuKhoa={tuKhoa} dangChon={dangChon} />
}

function Luoi({ nhoms, items, nhan, tuKhoa, dangChon }: Props & { tuKhoa: string; dangChon?: string }) {
  const cha = new Map(nhoms.map((n) => [n.slug, n.parent]))
  const q = normalizeVi(tuKhoa)
  const hien = items.filter((sp) => {
    if (dangChon && sp.category !== dangChon && cha.get(sp.category) !== dangChon) return false
    if (!q) return true
    return normalizeVi([sp.part, sp.name, sp.series, sp.sub, sp.brandLabel, sp.categoryLabel, sp.desc].join(' ')).includes(q)
  })

  return (
    <>
      <BrandGroupFilter
        nhoms={nhoms}
        dangChon={dangChon}
        tuKhoa={tuKhoa}
        nhan={{
          placeholder: nhan.placeholder,
          nhom: nhan.nhom,
          tatCa: nhan.tatCa,
          tim: nhan.tim,
          hienThi: nhan.hienThiMau.replace(String(SO_MAU), String(hien.length)),
          xoa: nhan.xoa,
        }}
      />
      {hien.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {hien.map((sp) => (
            <ProductCard key={sp.part} product={sp} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-hairline bg-white px-5 py-16 text-center text-[16px] text-ink-600">
          {/* Nhóm trống là chuyện bình thường: ô chọn liệt kê đủ nhóm hãng
              phân phối, kể cả nhóm chưa đưa sản phẩm lên web. */}
          {tuKhoa ? nhan.khongKhop : dangChon ? nhan.nhomTrong : nhan.trong}
        </p>
      )}
    </>
  )
}
