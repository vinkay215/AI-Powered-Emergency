-- 001_ed_seed.sql — dữ liệu mẫu Khoa Cấp cứu

INSERT INTO roles (code, name, description) VALUES
  ('admin', 'Admin', 'Quản trị hệ thống Khoa Cấp cứu'),
  ('nurse', 'Điều dưỡng', 'Tiếp nhận và triage tại ED'),
  ('doctor', 'Bác sĩ', 'Xác nhận ESI và quyết định lâm sàng'),
  ('manager', 'Quản lý khoa Cấp cứu', 'Giám sát queue và giường ED');

-- Giường ED G01–G20
INSERT INTO beds (bed_code, zone, status) VALUES
  ('G01', 'Resus', 'available'),
  ('G02', 'Resus', 'available'),
  ('G03', 'Resus', 'available'),
  ('G04', 'Resus', 'available'),
  ('G05', 'Acute', 'available'),
  ('G06', 'Acute', 'available'),
  ('G07', 'Acute', 'available'),
  ('G08', 'Acute', 'available'),
  ('G09', 'Acute', 'available'),
  ('G10', 'Acute', 'available'),
  ('G11', 'Acute', 'available'),
  ('G12', 'Acute', 'available'),
  ('G13', 'Acute', 'available'),
  ('G14', 'Acute', 'available'),
  ('G15', 'Observation', 'available'),
  ('G16', 'Observation', 'available'),
  ('G17', 'Observation', 'available'),
  ('G18', 'Observation', 'available'),
  ('G19', 'Observation', 'available'),
  ('G20', 'Observation', 'available');
