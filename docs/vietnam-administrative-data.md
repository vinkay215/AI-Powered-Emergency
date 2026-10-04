# Dữ liệu hành chính Việt Nam

Dự án đóng gói local bộ dữ liệu từ [thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database), không tải dữ liệu ngoài khi người dùng mở form.

- File nguồn: `json/vn_only_simplified_json_generated_data_vn_units_minified.json`
- Phiên bản: `v5.2.0`
- Văn bản cập nhật mới nhất: `388/NQ-UBTVQH16`
- Thời điểm tạo: `2026-09-20T13:13:17Z`
- Phạm vi: 34 tỉnh/thành, 3.321 phường/xã
- SHA-256 của file dữ liệu: `1C2C0A3E2E204FC39B4624CF9C5C6AE116761385BFD2A092599400E7AC4C0EAA`

Ứng dụng dùng cấu trúc hành chính hai cấp `Tỉnh/Thành phố → Phường/Xã`. Cột quận/huyện trong database vẫn được giữ nullable để đọc hồ sơ cũ; bệnh nhân mới không ghi giá trị vào cột này.

## Giấy phép và ghi nguồn

MIT License

Copyright (c) 2021 Thang Le Quoc

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
