// Leaves of every building step only what differs from the unbuilt court, so steps lie over the court without a seam. node tools/keepcut.mjs base arrow4 ...
import { execFile } from 'child_process';
import { readFileSync } from 'fs';
const cells = JSON.parse(readFileSync('src/ui/keep.json', 'utf8')), W = 2400, H = 1800;
const ff = a => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', ...a], (e, o, se) => e ? no(new Error(se)) : ok()));
await Promise.all(process.argv.slice(2).map(a => {
  if (a === 'base') return ff(['-i', 'art/out/keep_tall.png', '-c:v', 'libwebp', '-quality', '86', 'public/ui/keep.webp']);
  const [x0, , , y1] = cells[a.slice(0, -1)], x = Math.round(x0 * W / 100), y = Math.round((100 - y1) * H / 100);
  return ff(['-i', `art/out/keep_${a}.png`, '-i', 'art/out/keep.png', '-filter_complex',
    `[0]format=gbrp,split=3[i][j][s];[1]format=gbrp[f];[f][s]scale2ref=w=iw*0+${W}:h=ih*0+${H}[g][s2];[s2]nullsink;[g]crop=${Math.round((cells[a.slice(0, -1)][1] - x0) * W / 100)}:${Math.round((y1 - cells[a.slice(0, -1)][2]) * H / 100)}:${x}:${y}[b];` +
    `[i][b]blend=all_mode=difference,gblur=1.2,colorchannelmixer=rr=1:rg=1:rb=1:gr=1:gg=1:gb=1:br=1:bg=1:bb=1,format=gray,lut=y='clip((val-14)*14,0,255)',median=radius=3,dilation,dilation,dilation,gblur=2.5,geq=lum='lum(X,Y)*clip(min(min(X,W-1-X),min(Y,H-1-Y))/60,0,1)'[m];[j][m]alphamerge,format=yuva420p`,
    '-c:v', 'libwebp', '-quality', '86', `public/ui/keep/${a}.webp`]);
}));
