const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const lines=[
'Pernah bertanya, mengapa benda yang dilepaskan jatuh ke arah Bumi? Itu karena gravitasi, yaitu gaya tarik-menarik yang dimiliki benda-benda bermassa.',
'Pertama, bedakan massa dan berat. Massa adalah jumlah materi pada benda dan satuannya kilogram. Berat adalah gaya gravitasi yang bekerja pada benda dan satuannya newton. Massa benda tetap, tetapi beratnya bisa berubah.',
'Untuk menghitung berat, gunakan rumus W sama dengan m dikali g. Contohnya, benda bermassa dua kilogram di permukaan Bumi. Dengan gravitasi sembilan koma delapan meter per sekon kuadrat, beratnya adalah dua dikali sembilan koma delapan, sama dengan sembilan belas koma enam newton.',
'Lalu, bagaimana menghitung percepatan gravitasi suatu planet? Gunakan rumus g sama dengan G dikali M dibagi r kuadrat. G adalah konstanta gravitasi universal, M massa planet, dan r jarak dari pusat planet ke benda. Jadi, nilai gravitasi bergantung pada massa dan ukuran planet.',
'Karena massa dan ukuran setiap benda langit berbeda, gravitasi permukaannya juga berbeda. Di Bumi sekitar sembilan koma delapan meter per sekon kuadrat. Di Bulan satu koma enam dua. Di Mars sekitar tiga koma tujuh satu.',
'Bayangkan benda bermassa dua kilogram. Di Bumi beratnya sembilan belas koma enam newton. Di Bulan sekitar tiga koma dua empat newton. Di Mars sekitar tujuh koma empat dua newton. Massanya tetap dua kilogram, tetapi beratnya berubah.',
'Hukum gravitasi Newton juga menjelaskan gaya tarik antara dua benda: F sama dengan G dikali m satu dikali m dua, dibagi r kuadrat. Jika jarak antara pusat kedua benda menjadi dua kali lipat, gaya gravitasinya menjadi seperempat dari semula.',
'Jadi, ingat tiga hal. Massa adalah jumlah materi. Berat adalah gaya gravitasi dan dihitung dengan W sama dengan m dikali g. Sedangkan percepatan gravitasi bergantung pada massa benda langit dan jarak dari pusatnya. Itulah sebabnya berat kita berbeda di Bumi, Bulan, dan Mars.'
];
const dir=path.join(process.cwd(),'public','audio');fs.mkdirSync(dir,{recursive:true});
const out=path.join(dir,'gravity-narration.mp3');
const exe=process.env.EDGE_TTS_BIN||path.join(process.cwd(),'.venv-tts',process.platform==='win32'?'Scripts/edge-tts.exe':'bin/edge-tts');
const run=(cmd,args)=>{
 for(let attempt=1;attempt<=3;attempt++){
  const r=spawnSync(cmd,args,{encoding:'utf8',timeout:120000});
  if(!r.error&&r.status===0)return r.stdout.trim();
  const detail=r.error?.message||r.stderr||cmd+' failed';
  const retryable=/NoAudioReceived|WebSocket|connection|timed out|timeout/i.test(detail);
  if(attempt===3||!retryable)throw new Error(detail);
  console.warn('Temporary TTS/connection failure; retry '+(attempt+1)+'/3');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500*attempt);
 }
 throw new Error(cmd+' failed after retries');
};
const segments=[],durations=[];
for(let i=0;i<lines.length;i++){
 const p=path.join(dir,'gravity-line-'+String(i+1).padStart(2,'0')+'.mp3');
 run(exe,['--voice',process.env.TTS_VOICE||'id-ID-ArdiNeural','--rate=-4%','--pitch=-2Hz','--text',lines[i],'--write-media',p,'--no-progress']);
 if(fs.statSync(p).size<2500)throw new Error('TTS segment '+(i+1)+' too small');
 const d=Number(run('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',p]));
 if(!Number.isFinite(d)||d<=0)throw new Error('Cannot measure segment '+(i+1));
 segments.push(p);durations.push(d);
}
const silence=path.join(dir,'gravity-pause.mp3');
run('ffmpeg',['-y','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t','0.35','-ar','24000','-ac','1','-b:a','64k',silence]);
const list=path.join(dir,'gravity-concat.txt'),ordered=[];
for(let i=0;i<segments.length;i++){ordered.push(segments[i]);if(i<segments.length-1)ordered.push(silence);}
fs.writeFileSync(list,ordered.map(p=>"file '"+p.replace(/'/g,"'\\''")+"'").join('\n')+'\n');
run('ffmpeg',['-y','-f','concat','-safe','0','-i',list,'-ar','24000','-ac','1','-b:a','96k',out]);
const total=Number(run('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',out]));
if(!Number.isFinite(total)||total<50||fs.statSync(out).size<30000)throw new Error('Narration validation failed');
const fps=30,gap=11;let cursor=0;
const starts=durations.map((d,i)=>{const s=cursor;cursor+=Math.ceil(d*fps);if(i<durations.length-1)cursor+=gap;return s;});
const frames=Math.ceil(total*fps)+45;
fs.writeFileSync(path.join(process.cwd(),'src/generated/gravity-timing.ts'),'// Generated from measured Indonesian narration durations.\nexport const GRAVITY_SCENE_STARTS = '+JSON.stringify(starts)+' as const;\nexport const GRAVITY_DURATION_FRAMES = '+frames+';\n');
for(const p of [...segments,silence])fs.unlinkSync(p);fs.unlinkSync(list);
console.log('Verified Indonesian narration: '+total.toFixed(2)+'s, '+lines.length+' segments.');
console.log('Scene starts: '+starts.join(', '));console.log('Duration: '+(frames/fps).toFixed(2)+'s');
