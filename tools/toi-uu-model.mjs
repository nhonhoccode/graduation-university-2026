// Nén mô hình 3D: bỏ clip hoạt ảnh không dùng, gộp dữ liệu trùng, rồi lượng tử hoá toạ độ.
//
// Vì sao cần: sân trường tải về hơn 4 MB tệp .glb, mà toàn bộ là FLOAT32 thô — vị trí, pháp
// tuyến, trọng số khung xương đều 4 byte mỗi số. Lượng tử hoá hạ xuống 2 byte (hoặc 1) mà mắt
// không phân biệt được ở cỡ mô hình này.
//
// Chạy được ở trình duyệt mà KHÔNG cần thêm bộ giải: `KHR_mesh_quantization` là tiện ích chuẩn,
// GLTFLoader của dự án đọc sẵn (khác Draco/meshopt — hai cái đó cần tải thêm wasm).
//
//   node tools/toi-uu-model.mjs            # nén public/models/ tại chỗ
//   node tools/toi-uu-model.mjs --thu      # chỉ in ra sẽ tiết kiệm bao nhiêu, không ghi gì
//
// Bản gốc nằm ở assets/models-goc/ (ngoài public/ nên Vite không đóng gói). Script LUÔN đọc từ đó
// rồi ghi sang public/models/, nên chạy lại nhiều lần vẫn ra đúng một kết quả — nén chồng lên một
// tệp đã nén là mất dần độ chính xác.
import { readdirSync, statSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, quantize, weld } from '@gltf-transform/functions'

const GOC = 'assets/models-goc'
const RA = 'public/models'
const thu = process.argv.includes('--thu')

// Clip nào được giữ, theo đúng tên mà code tìm. Cắt nhầm là nhân vật đứng đơ, nên danh sách này
// phải khớp với:
//   src/san-truong/people.js dòng 65-71 : Idle · Walk · interact-right · emote-yes · emote-no · pick-up
//   src/san-truong/hall-e4.js (hàm actor): idle · sit · walk · interact-right · holding-both
//   src/san-truong/city.js dòng 712      : Walk  (chim bồ câu)
const GIU_CLIP = [
  [/people\/kenney\//, ['idle', 'walk', 'sit', 'interact-right', 'emote-yes', 'emote-no', 'pick-up', 'holding-both']],
  [/map\/pigeon\.glb$/, ['walk']],
]


// gltf-transform luôn NHÚNG ảnh vào tệp .glb khi ghi nhị phân — không giữ được đường dẫn ngoài.
// Với dự án này thế là tệ: 49 mẫu dùng chung đúng 4 tệp colormap.png, nhúng vào từng tệp là nhân
// bản 547 KB. Tệ hơn nữa sau khi bật nén: PNG vốn đã nén nên brotli không ép nhỏ thêm, phần trùng
// lặp đó sẽ chiếm tỉ trọng còn lớn hơn.
//
// May là gltf-transform luôn xếp dữ liệu ảnh ở CUỐI buffer (đã kiểm cả 54 tệp: không có bufferView
// nào nằm sau ảnh), nên cắt bỏ chỉ là cắt đuôi rồi đánh số lại chỉ mục bufferView.
function goAnhRaNgoai(buf, uri) {
  const JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942
  if (buf.readUInt32LE(0) !== 0x46546c67) return null
  const jsonLen = buf.readUInt32LE(12)
  if (buf.readUInt32LE(16) !== JSON_CHUNK) return null
  const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const binOff = 20 + jsonLen
  if (buf.readUInt32LE(binOff + 4) !== BIN_CHUNK) return null
  const binLen = buf.readUInt32LE(binOff)
  const bin = buf.subarray(binOff + 8, binOff + 8 + binLen)

  if ((g.images || []).length !== 1 || g.images[0].bufferView == null) return null
  const iBV = g.images[0].bufferView, bvs = g.bufferViews || []
  const cat = bvs[iBV].byteOffset || 0
  // Chắc chắn không còn dữ liệu nào nằm sau ảnh, nếu không cắt là mất hình học.
  for (let i = 0; i < bvs.length; i++) if (i !== iBV && (bvs[i].byteOffset || 0) >= cat) return null

  g.bufferViews = bvs.filter((_, i) => i !== iBV)
  const doi = i => (i > iBV ? i - 1 : i)
  for (const a of g.accessors || []) if (a.bufferView != null) a.bufferView = doi(a.bufferView)
  for (const m of g.meshes || []) for (const pr of m.primitives || []) {
    for (const e of Object.values(pr.extensions || {})) if (e.bufferView != null) e.bufferView = doi(e.bufferView)
  }
  g.images[0] = { name: g.images[0].name, mimeType: g.images[0].mimeType, uri }
  const binMoi = bin.subarray(0, cat)
  if (g.buffers?.[0]) g.buffers[0].byteLength = binMoi.length

  const jsonMoi = Buffer.from(JSON.stringify(g), 'utf8')
  const jsonPad = (4 - (jsonMoi.length % 4)) % 4
  const binPad = (4 - (binMoi.length % 4)) % 4
  const tong = 12 + 8 + jsonMoi.length + jsonPad + 8 + binMoi.length + binPad
  const ra = Buffer.alloc(tong)
  ra.writeUInt32LE(0x46546c67, 0); ra.writeUInt32LE(2, 4); ra.writeUInt32LE(tong, 8)
  ra.writeUInt32LE(jsonMoi.length + jsonPad, 12); ra.writeUInt32LE(JSON_CHUNK, 16)
  jsonMoi.copy(ra, 20); ra.fill(0x20, 20 + jsonMoi.length, 20 + jsonMoi.length + jsonPad)
  const b2 = 20 + jsonMoi.length + jsonPad
  ra.writeUInt32LE(binMoi.length + binPad, b2); ra.writeUInt32LE(BIN_CHUNK, b2 + 4)
  Buffer.from(binMoi).copy(ra, b2 + 8)
  return ra
}

function quetGlb(thuMuc, goc = thuMuc) {
  const ra = []
  for (const ten of readdirSync(thuMuc)) {
    const p = join(thuMuc, ten)
    if (statSync(p).isDirectory()) { ra.push(...quetGlb(p, goc)); continue }
    ra.push(relative(goc, p))
  }
  return ra
}

const io = new NodeIO().registerExtensions([KHRMeshQuantization])
let truoc = 0, sau = 0, soClipBo = 0, soGoAnh = 0
// Ghi lại đường dẫn ảnh ngoài của BẢN GỐC trước khi gltf-transform nuốt nó vào trong.
const uriGoc = new Map()

for (const ten of quetGlb(GOC).sort()) {
  const vao = join(GOC, ten), dich = join(RA, ten)
  mkdirSync(dirname(dich), { recursive: true })
  if (!ten.endsWith('.glb')) {
    // Bảng màu colormap.png và tệp giấy phép: chép nguyên.
    if (!thu) copyFileSync(vao, dich)
    continue
  }
  const cuBytes = statSync(vao).size
  truoc += cuBytes
  {
    const { readFileSync } = await import('node:fs')
    const b = readFileSync(vao)
    const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'))
    if ((g.images || []).length === 1 && g.images[0].uri) uriGoc.set(ten, g.images[0].uri)
  }

  const doc = await io.read(vao)
  const giu = GIU_CLIP.find(([re]) => re.test(ten.replace(/\\/g, '/')))?.[1]
  if (giu) {
    for (const anim of doc.getRoot().listAnimations()) {
      if (giu.some(k => k.toLowerCase() === anim.getName().toLowerCase())) continue
      anim.dispose(); soClipBo++
    }
  }
  await doc.transform(
    // prune trước: bỏ clip rồi thì sampler, accessor, bufferView của chúng thành rác.
    prune({ keepAttributes: false, keepLeaves: false }),
    dedup(),
    // weld gộp đỉnh trùng — mẫu Kenney nhiều mặt phẳng nên ăn khá.
    weld(),
    // 14 bit cho vị trí là thừa sức ở cỡ mô hình này; pháp tuyến và UV 10-12 bit mắt không thấy khác.
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8, quantizeColor: 8 }),
  )
  let raBytes = Buffer.from(await io.writeBinary(doc))
  // Trả ảnh về đường dẫn ngoài nếu mẫu gốc vốn trỏ ra ngoài.
  if (uriGoc.get(ten)) {
    const gon = goAnhRaNgoai(raBytes, uriGoc.get(ten))
    if (gon) { raBytes = gon; soGoAnh++ }
  }
  sau += raBytes.byteLength
  if (!thu) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(dich, raBytes)
  }
  const bot = cuBytes - raBytes.byteLength
  if (bot > 20000 || cuBytes > 100000) {
    console.log(`  ${ten.padEnd(40)} ${(cuBytes / 1024).toFixed(0).padStart(5)}KB → ${(raBytes.byteLength / 1024).toFixed(0).padStart(5)}KB  (−${(bot / cuBytes * 100).toFixed(0)}%)`)
  }
}

console.log(`\n  ${thu ? '[chỉ thử]' : '[đã ghi]'} tổng ${(truoc / 1048576).toFixed(2)} MB → ${(sau / 1048576).toFixed(2)} MB  (−${((truoc - sau) / truoc * 100).toFixed(0)}%)`)
console.log(`  bỏ ${soClipBo} clip hoạt ảnh không dùng tới`)
if (!existsSync(GOC)) console.error(`  LỖI: không thấy ${GOC}`)
