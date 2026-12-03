#!/usr/bin/env bash

# ============================================================
#  VINKAY LOADER - PREMIUM PROJECT CLEANER
#  Author : Vinkay
#  Zalo   : 0888695679
# ============================================================

set -uo pipefail

# ====================== COLORS ======================

RED="\033[38;5;203m"
GREEN="\033[38;5;120m"
YELLOW="\033[38;5;221m"
CYAN="\033[38;5;81m"
PURPLE="\033[38;5;141m"
GRAY="\033[38;5;245m"
WHITE="\033[38;5;255m"

BOLD="\033[1m"
DIM="\033[2m"
RESET="\033[0m"

# ====================== CONFIG ======================

BAR_WIDTH=30

# 9 build/cache
# 2 IDE
# 4 temporary
# 4 archive
# 3 package
# 1 image
TOTAL_STEPS=23
CURRENT_STEP=0

DELETED_ITEMS=0
SKIPPED_ITEMS=0
ERROR_ITEMS=0

INITIAL_SIZE_BYTES=0
FINAL_SIZE_BYTES=0

START_TIME=$(date +%s)

CURRENT_CATEGORY="Đang chuẩn bị"
CURRENT_TASK="Phân tích project"

LAST_STATUS="waiting"
LAST_MESSAGE="Đang kiểm tra dữ liệu..."

LIVE_UI_STARTED=false
LIVE_UI_LINES=9

# ====================== TERMINAL ======================

hide_cursor() {
  printf "\033[?25l"
}

show_cursor() {
  printf "\033[?25h"
}

restore_terminal() {
  show_cursor
  printf "${RESET}"
}

trap restore_terminal EXIT INT TERM

clear_current_line() {
  printf "\r\033[2K"
}

move_cursor_up() {
  local lines="${1:-1}"
  printf "\033[%dA" "$lines"
}

# ====================== HELPERS ======================

repeat_char() {
  local character="$1"
  local count="$2"
  local output=""
  local index

  for ((index = 0; index < count; index++)); do
    output+="$character"
  done

  printf "%s" "$output"
}

get_size_bytes() {
  local target="${1:-.}"

  if [[ ! -e "$target" && ! -L "$target" ]]; then
    printf "0"
    return
  fi

  du -sk "$target" 2>/dev/null |
    awk '{printf "%.0f", $1 * 1024}'
}

format_bytes() {
  local bytes="${1:-0}"

  awk -v bytes="$bytes" '
    BEGIN {
      split("B KB MB GB TB", units, " ")

      size = bytes
      unit = 1

      while (size >= 1024 && unit < 5) {
        size /= 1024
        unit++
      }

      if (unit == 1) {
        printf "%.0f %s", size, units[unit]
      } else {
        printf "%.2f %s", size, units[unit]
      }
    }
  '
}

get_elapsed_seconds() {
  local current_time
  current_time=$(date +%s)

  printf "%d" "$((current_time - START_TIME))"
}

format_duration() {
  local total_seconds="${1:-0}"
  local hours=$((total_seconds / 3600))
  local minutes=$(((total_seconds % 3600) / 60))
  local seconds=$((total_seconds % 60))

  if (( hours > 0 )); then
    printf "%dh %02dm %02ds" "$hours" "$minutes" "$seconds"
  elif (( minutes > 0 )); then
    printf "%dm %02ds" "$minutes" "$seconds"
  else
    printf "%ds" "$seconds"
  fi
}

print_separator() {
  printf "  ${GRAY}"
  repeat_char "─" 54
  printf "${RESET}\n"
}

# ====================== SAFETY ======================

validate_directory() {
  if [[ "$PWD" == "/" ]]; then
    printf "${RED}${BOLD}Lỗi: Không được chạy script tại thư mục gốc /.${RESET}\n"
    exit 1
  fi

  if [[ "$PWD" == "$HOME" ]]; then
    printf "${RED}${BOLD}Lỗi: Không được chạy trực tiếp tại thư mục HOME.${RESET}\n"
    exit 1
  fi
}

# ====================== BANNER ======================

print_banner() {
  clear

  printf "${PURPLE}${BOLD}"

  cat <<'EOF'
╭────────────────────────────────────────────────────────╮
│                                                        │
│                    VINKAY LOADER                       │
│               PREMIUM PROJECT CLEANER                  │
│                                                        │
╰────────────────────────────────────────────────────────╯
EOF

  printf "${RESET}\n"
}

print_project_info() {
  local project_name
  project_name=$(basename "$PWD")

  printf "  ${GRAY}Project${RESET}     ${WHITE}${BOLD}%s${RESET}\n" \
    "$project_name"

  printf "  ${GRAY}Directory${RESET}   ${WHITE}%s${RESET}\n" \
    "$PWD"

  printf "  ${GRAY}Started${RESET}     ${WHITE}%s${RESET}\n" \
    "$(date '+%d/%m/%Y • %H:%M:%S')"

  echo
  print_separator
}

# ====================== LIVE PROGRESS ======================

render_progress_bar() {
  local percent=0
  local filled=0
  local empty=0

  if (( TOTAL_STEPS > 0 )); then
    percent=$((CURRENT_STEP * 100 / TOTAL_STEPS))
    filled=$((CURRENT_STEP * BAR_WIDTH / TOTAL_STEPS))
  fi

  if (( percent > 100 )); then
    percent=100
  fi

  if (( filled > BAR_WIDTH )); then
    filled=$BAR_WIDTH
  fi

  empty=$((BAR_WIDTH - filled))

  printf "  ${GRAY}[${RESET}"

  printf "${GREEN}"
  repeat_char "█" "$filled"

  printf "${GRAY}"
  repeat_char "░" "$empty"

  printf "${GRAY}]${RESET} "
  printf "${GREEN}${BOLD}%3d%%${RESET}" "$percent"
}

render_status() {
  case "$LAST_STATUS" in
    deleted)
      printf "  ${GREEN}✓${RESET} ${WHITE}%-52s${RESET}" \
        "$LAST_MESSAGE"
      ;;

    skipped)
      printf "  ${GRAY}○ %-52s${RESET}" \
        "$LAST_MESSAGE"
      ;;

    error)
      printf "  ${RED}✕ %-52s${RESET}" \
        "$LAST_MESSAGE"
      ;;

    *)
      printf "  ${CYAN}•${RESET} ${GRAY}%-52s${RESET}" \
        "$LAST_MESSAGE"
      ;;
  esac
}

start_live_ui() {
  echo
  printf "  ${WHITE}${BOLD}CLEANING PROJECT${RESET}\n"
  echo

  # Tạo sẵn vùng cố định gồm 9 dòng.
  local index

  for ((index = 0; index < LIVE_UI_LINES; index++)); do
    echo
  done

  LIVE_UI_STARTED=true
}

render_live_ui() {
  local elapsed

  if [[ "$LIVE_UI_STARTED" != true ]]; then
    start_live_ui
  fi

  elapsed=$(get_elapsed_seconds)

  # Quay lên đầu vùng giao diện cố định.
  move_cursor_up "$LIVE_UI_LINES"

  # Dòng 1: thanh tiến trình
  clear_current_line
  render_progress_bar
  printf "\n"

  # Dòng 2: khoảng trống
  clear_current_line
  printf "\n"

  # Dòng 3: nhóm đang xử lý
  clear_current_line
  printf "  ${GRAY}Đang xử lý${RESET}   "
  printf "${PURPLE}${BOLD}%-32s${RESET}\n" \
    "$CURRENT_CATEGORY"

  # Dòng 4: tác vụ hiện tại
  clear_current_line
  printf "  ${GRAY}Tác vụ${RESET}       "
  printf "${WHITE}%-32s${RESET}\n" \
    "$CURRENT_TASK"

  # Dòng 5: số tác vụ
  clear_current_line
  printf "  ${GRAY}Tiến độ${RESET}      "
  printf "${WHITE}${BOLD}%02d / %02d${RESET}\n" \
    "$CURRENT_STEP" "$TOTAL_STEPS"

  # Dòng 6: thời gian
  clear_current_line
  printf "  ${GRAY}Thời gian${RESET}    "
  printf "${WHITE}%-32s${RESET}\n" \
    "$(format_duration "$elapsed")"

  # Dòng 7: khoảng trống
  clear_current_line
  printf "\n"

  # Dòng 8: trạng thái
  clear_current_line
  render_status
  printf "\n"

  # Dòng 9: khoảng trống
  clear_current_line
  printf "\n"
}

complete_step() {
  local category="$1"
  local task="$2"

  CURRENT_CATEGORY="$category"
  CURRENT_TASK="$task"

  CURRENT_STEP=$((CURRENT_STEP + 1))

  if (( CURRENT_STEP > TOTAL_STEPS )); then
    CURRENT_STEP=$TOTAL_STEPS
  fi

  render_live_ui
  sleep 0.06
}

# ====================== STATUS ======================

set_deleted_status() {
  local message="$1"

  DELETED_ITEMS=$((DELETED_ITEMS + 1))
  LAST_STATUS="deleted"
  LAST_MESSAGE="$message"
}

set_skipped_status() {
  local message="$1"

  SKIPPED_ITEMS=$((SKIPPED_ITEMS + 1))
  LAST_STATUS="skipped"
  LAST_MESSAGE="$message"
}

set_error_status() {
  local message="$1"

  ERROR_ITEMS=$((ERROR_ITEMS + 1))
  LAST_STATUS="error"
  LAST_MESSAGE="$message"
}

# ====================== DELETE DIRECTORY ======================

delete_path() {
  local path="$1"
  local category="$2"
  local label="$3"

  local item_size

  if [[ ! -e "$path" && ! -L "$path" ]]; then
    set_skipped_status "$path không tồn tại"
    complete_step "$category" "$label"
    return 0
  fi

  item_size=$(get_size_bytes "$path")

  if rm -rf -- "$path" >/dev/null 2>&1; then
    set_deleted_status \
      "Đã xoá $path · $(format_bytes "$item_size")"
  else
    set_error_status "Không thể xoá $path"
  fi

  complete_step "$category" "$label"
}

# ====================== DELETE FILE ======================

delete_file() {
  local file="$1"
  local category="$2"
  local label="$3"

  local item_size

  if [[ ! -f "$file" && ! -L "$file" ]]; then
    set_skipped_status "$file không tồn tại"
    complete_step "$category" "$label"
    return 0
  fi

  item_size=$(get_size_bytes "$file")

  if rm -f -- "$file" >/dev/null 2>&1; then
    set_deleted_status \
      "Đã xoá $file · $(format_bytes "$item_size")"
  else
    set_error_status "Không thể xoá $file"
  fi

  complete_step "$category" "$label"
}

# ====================== DELETE PATTERN ======================

delete_pattern() {
  local pattern="$1"
  local category="$2"
  local label="$3"

  local files=()
  local total_size=0
  local file
  local file_size
  local deleted_count=0
  local failed_count=0

  while IFS= read -r -d '' file; do
    files+=("$file")

    file_size=$(get_size_bytes "$file")
    total_size=$((total_size + file_size))
  done < <(
    find . \
      -maxdepth 1 \
      -type f \
      -name "$pattern" \
      -print0 2>/dev/null
  )

  if (( ${#files[@]} == 0 )); then
    set_skipped_status "Không tìm thấy file $pattern"
    complete_step "$category" "$label"
    return 0
  fi

  for file in "${files[@]}"; do
    if rm -f -- "$file" >/dev/null 2>&1; then
      deleted_count=$((deleted_count + 1))
    else
      failed_count=$((failed_count + 1))
    fi
  done

  if (( deleted_count > 0 )); then
    set_deleted_status \
      "Đã xoá $deleted_count file $pattern · $(format_bytes "$total_size")"
  else
    set_error_status "Không thể xoá file $pattern"
  fi

  if (( failed_count > 0 )); then
    ERROR_ITEMS=$((ERROR_ITEMS + failed_count))
  fi

  complete_step "$category" "$label"
}

# ====================== LARGE IMAGES ======================

delete_large_images() {
  local category="Large images"
  local label="Ảnh PNG trên 500 KB"
  local image_directory="public/images"

  local files=()
  local total_size=0
  local file
  local file_size
  local deleted_count=0
  local failed_count=0

  if [[ ! -d "$image_directory" ]]; then
    set_skipped_status "$image_directory không tồn tại"
    complete_step "$category" "$label"
    return 0
  fi

  while IFS= read -r -d '' file; do
    files+=("$file")

    file_size=$(get_size_bytes "$file")
    total_size=$((total_size + file_size))
  done < <(
    find "$image_directory" \
      -type f \
      -iname "*.png" \
      -size +500k \
      ! -iname "*logo*" \
      ! -iname "*icon*" \
      -print0 2>/dev/null
  )

  if (( ${#files[@]} == 0 )); then
    set_skipped_status "Không có ảnh PNG trên 500 KB"
    complete_step "$category" "$label"
    return 0
  fi

  for file in "${files[@]}"; do
    if rm -f -- "$file" >/dev/null 2>&1; then
      deleted_count=$((deleted_count + 1))
    else
      failed_count=$((failed_count + 1))
    fi
  done

  if (( deleted_count > 0 )); then
    set_deleted_status \
      "Đã xoá $deleted_count ảnh · $(format_bytes "$total_size")"
  else
    set_error_status "Không thể xoá ảnh dung lượng lớn"
  fi

  if (( failed_count > 0 )); then
    ERROR_ITEMS=$((ERROR_ITEMS + failed_count))
  fi

  complete_step "$category" "$label"
}

# ====================== FINAL SUMMARY ======================

print_summary() {
  local elapsed
  local released_bytes

  elapsed=$(get_elapsed_seconds)
  released_bytes=$((INITIAL_SIZE_BYTES - FINAL_SIZE_BYTES))

  if (( released_bytes < 0 )); then
    released_bytes=0
  fi

  echo
  print_separator
  echo

  printf "  ${GREEN}${BOLD}CLEANING COMPLETED${RESET}\n"
  printf "  ${GRAY}Project đã được dọn dẹp hoàn tất.${RESET}\n\n"

  printf "  ${GREEN}✓${RESET} ${GRAY}Đã xử lý${RESET}"
  printf "       ${WHITE}${BOLD}%s mục${RESET}\n" \
    "$DELETED_ITEMS"

  printf "  ${GRAY}○ Đã bỏ qua${RESET}"
  printf "      ${WHITE}${BOLD}%s mục${RESET}\n" \
    "$SKIPPED_ITEMS"

  printf "  ${RED}✕${RESET} ${GRAY}Lỗi${RESET}"
  printf "            ${WHITE}${BOLD}%s mục${RESET}\n" \
    "$ERROR_ITEMS"

  echo

  printf "  ${GRAY}Ban đầu${RESET}"
  printf "          ${WHITE}${BOLD}%s${RESET}\n" \
    "$(format_bytes "$INITIAL_SIZE_BYTES")"

  printf "  ${GRAY}Sau dọn dẹp${RESET}"
  printf "      ${WHITE}${BOLD}%s${RESET}\n" \
    "$(format_bytes "$FINAL_SIZE_BYTES")"

  printf "  ${GRAY}Đã giải phóng${RESET}"
  printf "    ${GREEN}${BOLD}%s${RESET}\n" \
    "$(format_bytes "$released_bytes")"

  printf "  ${GRAY}Thời gian${RESET}"
  printf "        ${CYAN}${BOLD}%s${RESET}\n" \
    "$(format_duration "$elapsed")"

  echo
  print_separator
  echo

  printf "  ${PURPLE}${BOLD}VINKAY LOADER${RESET}"
  printf "  ${GRAY}• Zalo: 0888695679${RESET}\n\n"
}

# ====================== MAIN ======================

main() {
  validate_directory
  hide_cursor
  print_banner
  print_project_info

  INITIAL_SIZE_BYTES=$(get_size_bytes ".")

  echo
  printf "  ${GRAY}Kích thước hiện tại${RESET}  "
  printf "${CYAN}${BOLD}%s${RESET}\n" \
    "$(format_bytes "$INITIAL_SIZE_BYTES")"

  start_live_ui
  render_live_ui

  # ================= BUILD & CACHE =================

  delete_path \
    "node_modules" \
    "Build & cache" \
    "Node modules"

  delete_path \
    ".next" \
    "Build & cache" \
    "Next.js cache"

  delete_path \
    ".vercel" \
    "Build & cache" \
    "Vercel cache"

  delete_path \
    ".pnpm-store" \
    "Build & cache" \
    "PNPM store"

  delete_path \
    ".cache" \
    "Build & cache" \
    "Application cache"

  delete_path \
    ".parcel-cache" \
    "Build & cache" \
    "Parcel cache"

  delete_path \
    "logs" \
    "Build & cache" \
    "Log directory"

  delete_path \
    "tmp" \
    "Build & cache" \
    "Temporary directory"

  delete_path \
    "temp" \
    "Build & cache" \
    "Temp directory"

  # ================= IDE & EDITOR =================

  delete_path \
    ".vscode" \
    "IDE & editor" \
    "VS Code settings"

  delete_path \
    ".idea" \
    "IDE & editor" \
    "JetBrains settings"

  # ================= TEMPORARY FILES =================

  delete_pattern \
    "*.swp" \
    "Temporary files" \
    "Vim swap files"

  delete_pattern \
    "*.swo" \
    "Temporary files" \
    "Vim temporary files"

  delete_file \
    ".DS_Store" \
    "Temporary files" \
    "macOS metadata"

  delete_file \
    "Thumbs.db" \
    "Temporary files" \
    "Windows metadata"

  # ================= ARCHIVES =================

  delete_pattern \
    "*.zip" \
    "Archives" \
    "ZIP archives"

  delete_pattern \
    "*.tar.gz" \
    "Archives" \
    "TAR.GZ archives"

  delete_pattern \
    "*.rar" \
    "Archives" \
    "RAR archives"

  delete_pattern \
    "*.7z" \
    "Archives" \
    "7-Zip archives"

  # ================= PACKAGE FILES =================
  #
  # Các file này thường nên được giữ trong Git.
  # Xóa ba lệnh bên dưới nếu bạn muốn giữ lock file.

  delete_file \
    "package-lock.json" \
    "Package files" \
    "NPM lock file"

  delete_file \
    "pnpm-lock.yaml" \
    "Package files" \
    "PNPM lock file"

  delete_file \
    "pnpm-workspace.yaml" \
    "Package files" \
    "PNPM workspace"

  # ================= LARGE IMAGES =================

  delete_large_images

  # ================= COMPLETED =================

  CURRENT_STEP=$TOTAL_STEPS
  CURRENT_CATEGORY="Completed"
  CURRENT_TASK="Hoàn tất dọn dẹp"

  LAST_STATUS="deleted"
  LAST_MESSAGE="Project đã được dọn dẹp hoàn tất"

  render_live_ui

  FINAL_SIZE_BYTES=$(get_size_bytes ".")

  print_summary
}

main "$@"