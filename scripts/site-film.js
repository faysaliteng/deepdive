#!/usr/bin/env node
'use strict';
/**
 * Makes a recording ready for the website: small H.264 for every browser, smaller AV1 for those that can, and a poster picture, all in site/films/.
 *   node scripts/site-film.js <recording> <id> [--from 3] [--to 40] [--speed 2] [--width 1280] [--fps 24] [--poster 5] [--poster-width 1000] [--crf 27] [--av1 40] [--crop w:h:x:y] [--sound sound.m4a [--music]] [--mp4-only] [--hold 2] [--gap 12.5-20] [--cover 10-15:x:y:w:h,x:y:w:h;20-21:x:y:w:h]
 *   --hold: the last picture stands still for that many seconds, so that the result can be read
 *   --gap: these seconds of the recording are cut out (the caption has to say so)
 *   --cover: in these seconds of the recording, plain boxes stand over these places of its picture (a card number, for example); more seconds with their places after a semicolon
 * It prints what belongs into site/films.json. Needs an ffmpeg with libx264, libaom-av1 and libopus (FFMPEG=path) and cwebp for the poster.
 */
const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process');
const [file, id, ...rest] = process.argv.slice(2); const opt = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
if (!file || !/^[a-z0-9-]+$/.test(id || '')) { console.error('node scripts/site-film.js <recording> <id> [--from s] [--to s] [--speed n] …'); process.exit(2); }
const ffmpeg = process.env.FFMPEG || 'ffmpeg'; const dir = path.join(__dirname, '..', 'site', 'films'); fs.mkdirSync(dir, { recursive: true });
const run = (bin, args) => { const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) { console.error(String(r.stderr || r.error).split('\n').slice(-8).join('\n')); process.exit(1); } return r.stderr; };
const speed = Number(opt('speed', 1)); const from = opt('from', ''); const to = opt('to', ''); const sound = opt('sound', ''); const crop = opt('crop', '');
// A recording of a screen has a picture only when something moves. So it is read from a little earlier, the gaps are filled with the picture that stood there, and only then it is cut: to the second, at both ends.
const lead = Math.max(0, Number(from || 0) - 15); const cut = `trim=start=${Math.round((Number(from || 0) - lead) * 1000) / 1000}${to ? `:end=${Math.round((Number(to) - lead) * 1000) / 1000}` : ''}`;
const span = (s) => s.split('-').map((n) => Math.round((Number(n) - lead) * 1000) / 1000);
const boxes = opt('cover', '').split(';').filter(Boolean).flatMap((c) => { const [when, places] = c.split(/:(.*)/s); return places.split(',').map((b) => { const [x, y, w, h] = b.split(':'); return `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xC3CCD6:t=fill:enable='between(t,${span(when).join(',')})'`; }); });
const [g0, g1] = opt('gap', '') ? span(opt('gap', '')) : []; const gap = g1 ? [`select='lt(t,${g0})+gte(t,${g1})'`, `setpts='if(gte(T,${g1}),PTS-${Math.round((g1 - g0) * 1000) / 1000}/TB,PTS)'`] : [];
const look = ['fps=60:start_time=0', ...boxes, crop && `crop=${crop}`, cut, ...gap, 'setpts=PTS-STARTPTS', speed !== 1 && `setpts=PTS/${speed}`, `fps=${opt('fps', 24)}`, opt('hold') && `tpad=stop_mode=clone:stop_duration=${opt('hold')}`, `scale=${opt('width', 1280)}:-2:flags=lanczos`, 'format=yuv420p'].filter(Boolean).join(',');
const source = [...(lead ? ['-ss', String(lead)] : []), '-i', file]; const out = path.join(dir, id);
const ear = sound ? ['-i', sound, '-map', '0:v', '-map', '1:a', '-shortest'] : ['-an']; const small = (codec) => (sound ? ['-c:a', codec, ...(rest.includes('--music') ? ['-b:a', '128k'] : ['-ac', '1', '-b:a', '64k'])] : []); const quick = rest.includes('--mp4-only'); if (quick) fs.rmSync(`${out}.webm`, { force: true });
run(ffmpeg, ['-v', 'error', '-y', ...source, ...ear, '-vf', look, '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', opt('crf', '27'), '-g', '240', ...small('aac'), '-movflags', '+faststart', `${out}.mp4`]);
if (!quick) run(ffmpeg, ['-v', 'error', '-y', ...source, ...ear, '-vf', look, '-c:v', 'libaom-av1', '-crf', opt('av1', '40'), '-b:v', '0', '-cpu-used', '5', '-row-mt', '1', '-tiles', '2x1', '-g', '240', ...small('libopus'), `${out}.webm`]);
run(ffmpeg, ['-v', 'error', '-y', '-ss', opt('poster', '1'), '-i', `${out}.mp4`, '-frames:v', '1', '-vf', `scale='min(${opt('poster-width', 1000)},iw)':-2`, `${out}.png`]); run('cwebp', ['-quiet', '-q', '50', '-m', '6', '-sharp_yuv', `${out}.png`, '-o', `${out}.webp`]); fs.unlinkSync(`${out}.png`);
// The newer format is only worth it when it is smaller.
if (!quick && fs.statSync(`${out}.webm`).size >= fs.statSync(`${out}.mp4`).size) fs.unlinkSync(`${out}.webm`);
const told = spawnSync(ffmpeg, ['-hide_banner', '-i', `${out}.mp4`], { encoding: 'utf8' }).stderr; const [, h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(told); const [, w, t] = /(\d{3,4})x(\d{3,4})/.exec(told);
const kb = (e) => Math.round(fs.statSync(`${out}.${e}`).size / 1024);
console.log(JSON.stringify({ id, width: +w, height: +t, seconds: Math.round((+h * 3600 + +m * 60 + +s) * 10) / 10, ...(speed !== 1 ? { speed } : {}), ...(sound ? { sound: true } : {}), file: require('crypto').createHash('sha256').update(fs.readFileSync(`${out}.mp4`)).digest('hex').slice(0, 10) }), `mp4 ${kb('mp4')} KB, webm ${fs.existsSync(`${out}.webm`) ? `${kb('webm')} KB` : 'left out'}, poster ${kb('webp')} KB`);
