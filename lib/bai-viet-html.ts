/**
 * Chuyển thân bài kiểu cũ (mỗi phần tử một dòng, ký hiệu "## ", "### ", "- ",
 * "| ô | ô |", "![](ảnh)", **đậm**) sang HTML cho trình soạn thảo mới.
 * Dùng khi mở một bài chưa có noi_dung_vi/en. File thuần — dùng cả hai phía.
 */

const thoat = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** **đậm** → <strong>; phần còn lại thoát ký tự HTML. */
const dongChu = (s: string) =>
  thoat(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

export function dongSangHtml(dong: string[], anhUrl: (duong: string) => string = (d) => d): string {
  const ra: string[] = []
  let ds: string[] | null = null
  let bang: string[][] | null = null
  const dongKhoi = () => {
    if (ds) { ra.push(`<ul>${ds.map((d) => `<li><p>${dongChu(d)}</p></li>`).join('')}</ul>`); ds = null }
    if (bang) {
      const [dau, ...than] = bang
      ra.push(
        `<table><tbody><tr>${dau.map((o) => `<th><p>${dongChu(o)}</p></th>`).join('')}</tr>` +
          than.map((h) => `<tr>${h.map((o) => `<td><p>${dongChu(o)}</p></td>`).join('')}</tr>`).join('') +
          '</tbody></table>'
      )
      bang = null
    }
  }
  for (const goc of dong) {
    const d = goc.trim()
    if (!d) continue
    const anh = d.match(/^!\[([^\]]*)\]\((\S+)\)$/)
    if (d.startsWith('- ')) {
      if (bang) dongKhoi()
      ;(ds ??= []).push(d.slice(2))
      continue
    }
    if (d.startsWith('|') && d.endsWith('|') && d.length > 2) {
      if (ds) dongKhoi()
      ;(bang ??= []).push(d.slice(1, -1).split('|').map((x) => x.trim()))
      continue
    }
    dongKhoi()
    if (anh) {
      const src = /^https?:/.test(anh[2]) ? anh[2] : anhUrl(anh[2])
      ra.push(`<figure class="hinh hinh-lon hinh-giua"><img src="${thoat(src)}" alt="${thoat(anh[1])}"><figcaption></figcaption></figure>`)
    } else if (d.startsWith('### ')) ra.push(`<h3>${dongChu(d.slice(4))}</h3>`)
    else if (d.startsWith('## ')) ra.push(`<h2>${dongChu(d.slice(3))}</h2>`)
    else ra.push(`<p>${dongChu(d)}</p>`)
  }
  dongKhoi()
  return ra.join('')
}

/** Rút chữ thuần từ HTML (đếm chữ, dựng mô tả mặc định). */
export const chuThuan = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
