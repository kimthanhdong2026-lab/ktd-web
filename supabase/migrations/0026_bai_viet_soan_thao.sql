-- =============================================================================
-- Bài viết: trình soạn thảo kiểu WordPress (team đề nghị 30/11/2026)
--
--   noi_dung_vi/en   thân bài dạng HTML do trình soạn thảo tạo (đã lọc an toàn
--                    trên máy chủ). Trống thì web dùng body_vi/en cũ (mỗi dòng
--                    một đoạn) — 12 bài hiện có không mất gì.
--   seo_*            Meta Title / Meta Description riêng cho Google, từ khóa.
--                    Trống thì web dùng tiêu đề và tóm tắt.
--   anh_alt          mô tả ảnh đại diện (thẻ ALT).
--   ban_nhap         bản TỰ LƯU khi đang soạn (mọi ô của bài, dạng JSON) —
--                    không ảnh hưởng bài đang hiện trên web; mở lại bài thì
--   nhap_luc         trang quản trị hỏi có khôi phục không.
--
-- Chạy lại bao nhiêu lần cũng được.
-- =============================================================================

alter table bai_viet add column if not exists noi_dung_vi  text;
alter table bai_viet add column if not exists noi_dung_en  text;
alter table bai_viet add column if not exists seo_title_vi text;
alter table bai_viet add column if not exists seo_title_en text;
alter table bai_viet add column if not exists seo_desc_vi  text;
alter table bai_viet add column if not exists seo_desc_en  text;
alter table bai_viet add column if not exists seo_tu_khoa  text[] not null default '{}';
alter table bai_viet add column if not exists anh_alt      text;
alter table bai_viet add column if not exists ban_nhap     jsonb;
alter table bai_viet add column if not exists nhap_luc     timestamptz;

-- Kiểm nhanh — phải ra 10 dòng:
--   select column_name from information_schema.columns
--   where table_name = 'bai_viet'
--     and column_name in ('noi_dung_vi','noi_dung_en','seo_title_vi','seo_title_en','seo_desc_vi',
--                         'seo_desc_en','seo_tu_khoa','anh_alt','ban_nhap','nhap_luc');
