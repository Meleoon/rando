// Generates the app icons (PNG) from the pixel-art backpack: node scripts/make-icons.ts
import { writeFileSync } from 'node:fs'
import { deflateSync, crc32 } from 'node:zlib'
import { ICONS, iconSvg } from '../src/icons.ts'

const pal = Object.fromEntries([...iconSvg('sac').matchAll(/fill="(#\w+)" d="M(\d+) (\d+)/g)].map(m => [ICONS.sac[+m[3]][+m[2]], m[1]]))
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))

function png(size: number) {
  const cell = Math.floor(size / 16), off = Math.floor((size - cell * 12) / 2) // 2-cell margin keeps it maskable-safe
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = Math.floor((x - off) / cell), gy = Math.floor((y - off) / cell)
    const ch = ICONS.sac[gy]?.[gx]
    const [r, g, b] = hex(ch && ch !== '.' ? pal[ch] : '#b9b4a8')
    raw.set([r, g, b], y * (size * 3 + 1) + 1 + x * 3)
  }
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4)
    len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(t)); return Buffer.concat([len, t, crc])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
for (const s of [192, 512]) writeFileSync(`public/icon-${s}.png`, png(s))
