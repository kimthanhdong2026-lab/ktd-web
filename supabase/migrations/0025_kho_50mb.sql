-- =============================================================================
-- Kho file "ktd": nâng giới hạn mỗi file từ 10 MB lên 50 MB (01/12/2026)
--
-- Catalogue PDF của hãng thường 10–40 MB; trang quản trị báo "tới 50 MB" nhưng
-- kho chặn ở 10 MB nên admin gặp lỗi "The object exceeded the maximum allowed
-- size". 50 MB là mức tối đa mỗi file của gói Supabase miễn phí.
--
-- ĐÃ ÁP DỤNG trực tiếp qua Storage API ngày 01/12/2026; file này để lưu vết và
-- để dựng lại dự án. Chạy lại bao nhiêu lần cũng được.
-- =============================================================================

update storage.buckets
set file_size_limit = 52428800  -- 50 MB
where id = 'ktd';

-- Kiểm: select id, file_size_limit from storage.buckets where id = 'ktd';  -- 52428800
