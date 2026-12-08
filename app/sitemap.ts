import type { MetadataRoute } from 'next'
import { layBaiViet } from '@/lib/tin-tuc'
import { DEFAULT_LOCALE } from '@/lib/i18n/config'
import { getAllProductSlugs, getBrandPages } from '@/lib/db'
import { LOCALES, href } from '@/lib/i18n'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.kimthanhdong.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  // Mỗi trang liệt kê một lần cho mỗi ngôn ngữ; thiếu bản tiếng Anh thì Google
  // không biết nó tồn tại.
  const staticPages: MetadataRoute.Sitemap = LOCALES.flatMap((lang) => [
    { url: `${SITE_URL}${href('/', lang)}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 1 },
    { url: `${SITE_URL}${href('/san-pham', lang)}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${SITE_URL}${href('/thuong-hieu', lang)}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${SITE_URL}${href('/gioi-thieu', lang)}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${SITE_URL}${href('/tin-tuc', lang)}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 },
    { url: `${SITE_URL}${href('/lien-he', lang)}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.6 },
  ])

  const slugs = await getAllProductSlugs()
  const products: MetadataRoute.Sitemap = LOCALES.flatMap((lang) =>
    slugs.map((slug) => ({
      url: `${SITE_URL}${href(`/san-pham/${slug}`, lang)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }))
  )

  // 19 trang thương hiệu. Thiếu chúng ở đây thì Google không biết, VÀ script
  // npm run i18n:check cũng không biết — nó lấy danh sách trang cần dò từ chính
  // sitemap này, nên trang vắng mặt ở đây sẽ không bao giờ bị kiểm tiếng Việt sót.
  const brands = await getBrandPages()
  const brandPages: MetadataRoute.Sitemap = LOCALES.flatMap((lang) =>
    brands.map((b) => ({
      url: `${SITE_URL}${href(`/thuong-hieu/${b.slug}`, lang)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }))
  )

  // Bài đang hiện, lấy từ bảng bai_viet (trước 08/12/2026 lấy nhầm 3 bài mẫu
  // trong mã nên Google không thấy các bài thật).
  const bai = await layBaiViet(DEFAULT_LOCALE)
  const articles: MetadataRoute.Sitemap = LOCALES.flatMap((lang) =>
    bai.map((n) => ({
      url: `${SITE_URL}${href(`/tin-tuc/${n.slug}`, lang)}`,
      lastModified: new Date(`${n.ngay}T00:00:00+07:00`),
      changeFrequency: 'yearly' as const,
      priority: 0.5,
    }))
  )

  return [...staticPages, ...brandPages, ...products, ...articles]
}
