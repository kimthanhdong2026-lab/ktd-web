import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.kimthanhdong.com'

/** Spec D4 — index everything except the search and quote endpoints. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      // Trang danh sách có lọc (?q=, ?sort=, ?trang=, ?nhom=, nhiều bộ lọc…) dựng
      // mới ở máy chủ cho MỖI địa chỉ — máy tìm kiếm bò hết các tổ hợp là tốn
      // CPU Vercel vô ích (07/12/2026). Chỉ cho bò trang lọc theo một nhóm.
      // /_next/: từ khi lên Pro, Vercel gắn ?dpl=… vào CSS/JS — phải cho Google
      // tải, không thì Google không vẽ được trang (hại SEO).
      allow: ['/', '/_next/', '/san-pham?category=', '/en/san-pham?category='],
      disallow: ['/tim-kiem', '/bao-gia', '/admin', '/*?'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
