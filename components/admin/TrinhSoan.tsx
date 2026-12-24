'use client'

import { mergeAttributes, Node } from '@tiptap/core'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Table from '@tiptap/extension-table'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TableRow from '@tiptap/extension-table-row'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef, useState } from 'react'
import { xuLyAnh } from '@/app/admin/actions'
import { taiLenKho, tenTam } from '@/lib/supabase/browser'
import { urlAnh } from '@/lib/noi-dung/anh'
import { cx } from '@/lib/utils'

/**
 * Trình soạn bài viết kiểu WordPress (team đề nghị 30/11/2026): một khung soạn
 * lớn + thanh công cụ. Ảnh là khối <figure> có ALT, chú thích, kích thước và vị
 * trí — HTML lưu xuống được lọc lại ở máy chủ (lib/bai-viet-lam-sach.ts).
 */

type Co = 'nho' | 'vua' | 'lon'
type ViTri = 'trai' | 'giua' | 'phai'

const HinhAnh = Node.create({
  name: 'hinhAnh',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      chuThich: { default: '' },
      co: { default: 'lon' as Co },
      viTri: { default: 'giua' as ViTri },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'figure',
        getAttrs: (el) => {
          const f = el as HTMLElement
          const img = f.querySelector('img')
          if (!img) return false
          const lop = f.className
          return {
            src: img.getAttribute('src') ?? '',
            alt: img.getAttribute('alt') ?? '',
            chuThich: f.querySelector('figcaption')?.textContent ?? '',
            co: (lop.match(/hinh-(nho|vua|lon)/)?.[1] ?? 'lon') as Co,
            viTri: (lop.match(/hinh-(trai|giua|phai)/)?.[1] ?? 'giua') as ViTri,
          }
        },
      },
      // Ảnh dán rời (từ web khác, từ Word đã có link https) cũng thành khối ảnh.
      { tag: 'img[src]', getAttrs: (el) => ({ src: (el as HTMLElement).getAttribute('src'), alt: (el as HTMLElement).getAttribute('alt') ?? '' }) },
    ]
  },
  renderHTML({ HTMLAttributes: a }) {
    return [
      'figure',
      { class: `hinh hinh-${a.co} hinh-${a.viTri}` },
      ['img', mergeAttributes({ src: a.src, alt: a.alt })],
      ['figcaption', {}, a.chuThich ?? ''],
    ]
  },
})

/** Dọn HTML dán từ Word trước khi trình soạn thảo đọc. */
function donWord(html: string): string {
  return html
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<o:p>[\s\S]*?<\/o:p>/gi, '')
    .replace(/<\/?(o|w|v|m):[^>]*>/gi, '')
    .replace(/\sclass="?Mso[^"\s>]*"?/gi, '')
    .replace(/<img[^>]+src="?file:[^>]*>/gi, '')
}

function Nut({ bat, onClick, tieuDe, children, tat }: { bat?: boolean; onClick: () => void; tieuDe: string; children: React.ReactNode; tat?: boolean }) {
  return (
    <button
      type="button"
      title={tieuDe}
      aria-label={tieuDe}
      disabled={tat}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-[13px] font-semibold transition-colors disabled:opacity-30',
        bat ? 'bg-ktd-600 text-white' : 'text-ink-700 hover:bg-surface'
      )}
    >
      {children}
    </button>
  )
}

const Vach = () => <span className="mx-1 h-6 w-px bg-hairline" aria-hidden="true" />

function ThanhCongCu({ ed, thuMucAnh }: { ed: Editor; thuMucAnh: string }) {
  const tep = useRef<HTMLInputElement>(null)
  const [dangTai, setDangTai] = useState('')
  const c = () => ed.chain().focus()
  const kieu = ed.isActive('heading', { level: 2 }) ? 'h2' : ed.isActive('heading', { level: 3 }) ? 'h3' : 'p'

  const chenAnh = async (files: FileList | null) => {
    if (!files?.length) return
    for (const f of Array.from(files)) {
      setDangTai(`Đang tải ${f.name}…`)
      const tam = await taiLenKho(f, tenTam(f))
      if (!tam.ok) { alert(tam.loi); break }
      // Ảnh trong bài: giữ tỉ lệ, cạnh dài tối đa 1600 px, webp.
      const r = await xuLyAnh(tam.duong, thuMucAnh, null)
      if (!r.ok) { alert(r.loi); break }
      ed.chain().focus().insertContent({ type: 'hinhAnh', attrs: { src: urlAnh(r.duong), alt: '', chuThich: '', co: 'lon', viTri: 'giua' } }).run()
    }
    setDangTai('')
    if (tep.current) tep.current.value = ''
  }

  const lienKet = () => {
    const cu = ed.getAttributes('link').href as string | undefined
    const url = window.prompt('Dán đường dẫn (để trống để bỏ liên kết):', cu ?? 'https://')
    if (url === null) return
    if (!url.trim() || url.trim() === 'https://') c().extendMarkRange('link').unsetLink().run()
    else c().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-t-lg border border-b-0 border-hairline bg-white px-2 py-1.5">
      <select
        value={kieu}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'p') c().setParagraph().run()
          else c().toggleHeading({ level: v === 'h2' ? 2 : 3 }).run()
        }}
        className="mr-1 h-8 rounded border border-hairline bg-white px-2 text-[13px]"
        aria-label="Kiểu đoạn"
      >
        <option value="p">Đoạn văn</option>
        <option value="h2">Tiêu đề mục (H2)</option>
        <option value="h3">Tiêu đề nhỏ (H3)</option>
      </select>
      <Nut tieuDe="In đậm (Ctrl+B)" bat={ed.isActive('bold')} onClick={() => c().toggleBold().run()}><b>B</b></Nut>
      <Nut tieuDe="In nghiêng (Ctrl+I)" bat={ed.isActive('italic')} onClick={() => c().toggleItalic().run()}><i>I</i></Nut>
      <Nut tieuDe="Gạch chân (Ctrl+U)" bat={ed.isActive('underline')} onClick={() => c().toggleUnderline().run()}><u>U</u></Nut>
      <Nut tieuDe="Gạch ngang" bat={ed.isActive('strike')} onClick={() => c().toggleStrike().run()}><s>S</s></Nut>
      <Vach />
      <Nut tieuDe="Căn trái" bat={ed.isActive({ textAlign: 'left' })} onClick={() => c().setTextAlign('left').run()}>⇤</Nut>
      <Nut tieuDe="Căn giữa" bat={ed.isActive({ textAlign: 'center' })} onClick={() => c().setTextAlign('center').run()}>↔</Nut>
      <Nut tieuDe="Căn phải" bat={ed.isActive({ textAlign: 'right' })} onClick={() => c().setTextAlign('right').run()}>⇥</Nut>
      <Nut tieuDe="Căn đều hai bên" bat={ed.isActive({ textAlign: 'justify' })} onClick={() => c().setTextAlign('justify').run()}>☰</Nut>
      <Vach />
      <Nut tieuDe="Danh sách gạch đầu dòng" bat={ed.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}>• —</Nut>
      <Nut tieuDe="Danh sách đánh số" bat={ed.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}>1.</Nut>
      <Nut tieuDe="Trích dẫn" bat={ed.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}>❝</Nut>
      <Nut tieuDe="Đường kẻ ngang" onClick={() => c().setHorizontalRule().run()}>―</Nut>
      <Vach />
      <Nut tieuDe="Chèn / sửa liên kết" bat={ed.isActive('link')} onClick={lienKet}>🔗</Nut>
      <Nut tieuDe="Chèn ảnh từ máy" onClick={() => tep.current?.click()} tat={!!dangTai}>🖼 Ảnh</Nut>
      <input ref={tep} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => chenAnh(e.target.files)} />
      <Nut tieuDe="Chèn bảng 3×3" onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>▦ Bảng</Nut>
      {ed.isActive('table') && (
        <>
          <Nut tieuDe="Thêm hàng bên dưới" onClick={() => c().addRowAfter().run()}>+Hàng</Nut>
          <Nut tieuDe="Thêm cột bên phải" onClick={() => c().addColumnAfter().run()}>+Cột</Nut>
          <Nut tieuDe="Xóa hàng" onClick={() => c().deleteRow().run()}>−Hàng</Nut>
          <Nut tieuDe="Xóa cột" onClick={() => c().deleteColumn().run()}>−Cột</Nut>
          <Nut tieuDe="Xóa bảng" onClick={() => c().deleteTable().run()}>✕Bảng</Nut>
        </>
      )}
      <Vach />
      <Nut tieuDe="Xóa định dạng" onClick={() => c().unsetAllMarks().clearNodes().run()}>T̸</Nut>
      <Nut tieuDe="Hoàn tác (Ctrl+Z)" tat={!ed.can().undo()} onClick={() => c().undo().run()}>↶</Nut>
      <Nut tieuDe="Làm lại (Ctrl+Y)" tat={!ed.can().redo()} onClick={() => c().redo().run()}>↷</Nut>
      {dangTai && <span className="ml-2 text-[12px] text-ink-500">{dangTai}</span>}
    </div>
  )
}

/** Ô thuộc tính của ảnh đang chọn: ALT, chú thích, kích thước, vị trí. */
function ThuocTinhAnh({ ed }: { ed: Editor }) {
  if (!ed.isActive('hinhAnh')) return null
  const a = ed.getAttributes('hinhAnh') as { alt: string; chuThich: string; co: Co; viTri: ViTri }
  const dat = (attrs: Partial<typeof a>) => ed.chain().updateAttributes('hinhAnh', attrs).run()
  const nut = (bat: boolean) => cx('rounded border px-2 py-1 text-[12px]', bat ? 'border-ktd-600 bg-ktd-600 text-white' : 'border-hairline bg-white hover:bg-surface')
  return (
    <div className="flex flex-wrap items-end gap-3 border border-b-0 border-hairline bg-ktd-50 px-3 py-2 text-[13px]">
      <span className="font-semibold text-ktd-700">Ảnh đang chọn:</span>
      <label className="flex flex-col">
        <span className="text-[11px] text-ink-500">Mô tả ảnh (ALT — cho Google)</span>
        <input className="o-nhap h-8 w-56 py-1" value={a.alt} onChange={(e) => dat({ alt: e.target.value })} placeholder="Ví dụ: Mũi mài carbide Morrisflex" />
      </label>
      <label className="flex flex-col">
        <span className="text-[11px] text-ink-500">Chú thích (hiện dưới ảnh)</span>
        <input className="o-nhap h-8 w-56 py-1" value={a.chuThich} onChange={(e) => dat({ chuThich: e.target.value })} />
      </label>
      <span className="flex items-center gap-1">
        {(['nho', 'vua', 'lon'] as Co[]).map((k) => (
          <button key={k} type="button" className={nut(a.co === k)} onClick={() => dat({ co: k })}>{{ nho: 'Nhỏ', vua: 'Vừa', lon: 'Lớn' }[k]}</button>
        ))}
      </span>
      <span className="flex items-center gap-1">
        {(['trai', 'giua', 'phai'] as ViTri[]).map((k) => (
          <button key={k} type="button" className={nut(a.viTri === k)} onClick={() => dat({ viTri: k })}>{{ trai: 'Trái', giua: 'Giữa', phai: 'Phải' }[k]}</button>
        ))}
      </span>
      <button type="button" className="rounded px-2 py-1 text-[12px] text-red-700 hover:bg-red-50" onClick={() => ed.chain().focus().deleteSelection().run()}>Xóa ảnh</button>
    </div>
  )
}

export function TrinhSoan({
  html,
  onDoi,
  thuMucAnh,
  goiY = 'Viết nội dung bài… (dán được từ Word)',
}: {
  html: string
  onDoi: (html: string) => void
  thuMucAnh: string
  goiY?: string
}) {
  const [, buocVe] = useState(0)
  const ed = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      HinhAnh,
      Placeholder.configure({ placeholder: goiY }),
    ],
    content: html,
    editorProps: {
      attributes: { class: 'bai-noi-dung trinh-soan min-h-[420px] rounded-b-lg border border-hairline bg-white px-5 py-4 focus:outline-none md:px-8 md:py-6' },
      transformPastedHTML: donWord,
    },
    onUpdate: ({ editor }) => onDoi(editor.getHTML()),
    onSelectionUpdate: () => buocVe((n) => n + 1),
    onTransaction: () => buocVe((n) => n + 1),
  })

  // Đổi tab ngôn ngữ / khôi phục bản tự lưu: nạp lại nội dung khi html bên ngoài khác hẳn.
  useEffect(() => {
    if (ed && html !== ed.getHTML()) ed.commands.setContent(html, false)
  }, [html, ed])

  if (!ed) return <div className="min-h-[480px] rounded-lg border border-hairline bg-white" />
  return (
    <div>
      {/* Thanh công cụ + ô thuộc tính ảnh dính ngay DƯỚI thanh Lưu/Đăng của trang
          soạn (cũng dính) — trước 24/12/2026 hai thanh cùng top-12 nên thanh
          Lưu/Đăng che mất thanh công cụ khi cuộn. --cao-thanh-tren do
          SoanBaiViet đo; 48px là thanh Quản trị. */}
      <div className="sticky z-20 shadow-[0_6px_8px_-8px_rgba(0,0,0,0.25)]" style={{ top: 'calc(48px + var(--cao-thanh-tren, 0px))' }}>
        <ThanhCongCu ed={ed} thuMucAnh={thuMucAnh} />
        <ThuocTinhAnh ed={ed} />
      </div>
      <EditorContent editor={ed} />
    </div>
  )
}
