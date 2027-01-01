// Mở Chromium cho QA.
//
// Tìm theo thứ tự, lấy cái đầu tiên có thật:
//   1. ~/.local/bin/archify-chrome — wrapper trên máy dev thiếu lib hệ thống
//   2. Chrome/Chromium của hệ thống
//   3. Chromium do Playwright tải về (executablePath: undefined)
//
// Vì sao phải có bước 2: `playwright` trong node_modules được cập nhật theo lockfile, nhưng bản
// trình duyệt đã tải về nằm ở ~/.cache/ms-playwright và KHÔNG tự cập nhật theo. Lệch một bản là
// `launch()` chết với "Executable doesn't exist at …chromium_headless_shell-<số>", trong khi máy
// vẫn có Chrome dùng được. Không có bước này thì mọi script QA đứng im sau mỗi lần `npm install`.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'

const DUONG = [
  `${homedir()}/.local/bin/archify-chrome`,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

export const timChrome = () => DUONG.find(existsSync)

export const launch = (them = {}) => chromium.launch({
  executablePath: timChrome(),
  // SwiftShader: máy này không có GPU cho trình duyệt headless, mà sân trường 3D cần WebGL.
  // Khung hình đo được vì vậy LUÔN thấp hơn máy thật — dùng để so sánh trước/sau, không phải để
  // kết luận máy khách chạy bao nhiêu fps.
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  ...them,
})
