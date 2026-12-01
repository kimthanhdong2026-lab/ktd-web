// Chỉ dùng ở máy chủ (server action) — sanitize-html không đưa xuống trình duyệt.
import sanitizeHtml from 'sanitize-html'

/**
 * Lọc HTML thân bài trước khi lưu: chỉ giữ thẻ trình soạn thảo tạo ra, bỏ
 * script/style/thuộc tính lạ (rác của Word, mã độc). Web hiện HTML này thẳng
 * bằng dangerouslySetInnerHTML nên mọi bài PHẢI đi qua hàm này khi lưu.
 */
const CAN_LE = [/^left$/, /^center$/, /^right$/, /^justify$/]

export function lamSachHtml(html: string): string {
  return sanitizeHtml(html ?? '', {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col', 'figure', 'figcaption', 'img', 'span',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'title'],
      figure: ['class', 'data-co', 'data-vi-tri'],
      th: ['colspan', 'rowspan', 'style'],
      td: ['colspan', 'rowspan', 'style'],
      col: ['style'],
      p: ['style'], h2: ['style'], h3: ['style'], h4: ['style'],
    },
    allowedClasses: { figure: ['hinh', 'hinh-nho', 'hinh-vua', 'hinh-lon', 'hinh-trai', 'hinh-giua', 'hinh-phai'] },
    allowedStyles: {
      '*': { 'text-align': CAN_LE },
      col: { width: [/^\d+(px|%)$/], 'min-width': [/^\d+px$/] },
      td: { 'text-align': CAN_LE }, th: { 'text-align': CAN_LE },
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      // Link ra ngoài mở tab mới, không chuyền "uy tín" của trang cho link lạ.
      a: (tag, goc) => {
        const href = goc.href ?? ''
        const ngoai = /^https?:\/\//.test(href) && !/kimthanhdong\.com/.test(href)
        const attribs: Record<string, string> = ngoai ? { href, target: '_blank', rel: 'noopener noreferrer nofollow' } : { href }
        return { tagName: 'a', attribs }
      },
      b: 'strong',
      i: 'em',
    },
    exclusiveFilter: (frame) =>
      // Bỏ ảnh dán từ Word trỏ vào máy người soạn (file:///…) và đoạn trống thừa.
      (frame.tag === 'img' && !/^https:/.test(frame.attribs.src ?? '')) ||
      (frame.tag === 'span' && !frame.text.trim()),
  }).trim()
}
