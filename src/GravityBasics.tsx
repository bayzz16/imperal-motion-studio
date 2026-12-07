import React from 'react';
import {Audio} from '@remotion/media';
import {AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {GRAVITY_SCENE_STARTS, GRAVITY_DURATION_FRAMES} from './generated/gravity-timing';

const scenes = [
  {tag:'FISIKA DASAR',title:'MENGAPA BENDA JATUH?',subtitle:'Kita sedang melihat pengaruh gravitasi.',accent:'#fbbf24',kind:'intro'},
  {tag:'KONSEP PENTING',title:'MASSA ≠ BERAT',subtitle:'Massa adalah jumlah materi. Berat adalah gaya gravitasi pada benda.',accent:'#67e8f9',kind:'mass'},
  {tag:'CARA MENGHITUNG BERAT',title:'W = m × g',subtitle:'Berat = massa × percepatan gravitasi.',accent:'#a7f3d0',kind:'weight'},
  {tag:'MENGHITUNG NILAI g',title:'g = G × M / r²',subtitle:'M adalah massa planet. r adalah jarak dari pusat planet.',accent:'#c4b5fd',kind:'g'},
  {tag:'SETIAP DUNIA BERBEDA',title:'GRAVITASI TIDAK SAMA',subtitle:'Nilai g bergantung pada massa dan jari-jari benda langit.',accent:'#fda4af',kind:'compare'},
  {tag:'CONTOH PERBANDINGAN',title:'MASSA 2 KILOGRAM',subtitle:'Beratnya berubah ketika tempatnya berbeda.',accent:'#fde68a',kind:'example'},
  {tag:'HUKUM NEWTON',title:'F = G × m₁ × m₂ / r²',subtitle:'Jarak dua kali lebih besar membuat gaya menjadi seperempat.',accent:'#93c5fd',kind:'universal'},
  {tag:'RANGKUMAN',title:'MASSA TETAP, BERAT BERUBAH',subtitle:'Karena kuat gravitasi di setiap tempat tidak sama.',accent:'#86efac',kind:'end'},
] as const;
const clamp={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const stars=Array.from({length:70},(_,i)=>({x:(i*181+47)%1920,y:(i*239+73)%1080,r:i%7===0?3:1.7,o:.22+(i%4)*.12}));
const Ball:React.FC<{frame:number;drop:boolean;mass?:string}> = ({frame,drop,mass='2 kg'})=>{
 const y=drop?interpolate(frame,[0,75],[340,690],{...clamp,easing:Easing.in(Easing.quad)}):520;
 return <g><line x1="960" y1="250" x2="960" y2="790" stroke="#ffffff30" strokeWidth="3" strokeDasharray="9 13"/><circle cx="960" cy={y} r="66" fill="#f59e0b" stroke="#fff2c6" strokeWidth="5"/><text x="960" y={y+9} fill="#1f2937" fontSize="28" fontWeight="900" textAnchor="middle">{mass}</text><path d={`M880 ${y+95} L960 ${y+130} L1040 ${y+95}`} stroke="#fbbf24" strokeWidth="5" fill="none"/></g>;
};
const Planet:React.FC<{x:number;y:number;r:number;color:string;label:string;g:string}> = ({x,y,r,color,label,g})=><g><circle cx={x} cy={y} r={r+17} fill={color} opacity=".12"/><circle cx={x} cy={y} r={r} fill={color} stroke="#ffffff99" strokeWidth="4"/><path d={`M${x-r*.72} ${y-r*.18} Q${x} ${y-r*.65} ${x+r*.7} ${y-r*.15} M${x-r*.65} ${y+r*.25} Q${x} ${y+r*.65} ${x+r*.7} ${y+r*.2}`} stroke="#ffffff55" strokeWidth="8" fill="none" strokeLinecap="round"/><text x={x} y={y+r+54} textAnchor="middle" fill="#fff" fontSize="29" fontWeight="800">{label}</text><text x={x} y={y+r+91} textAnchor="middle" fill="#dbeafe" fontSize="26">{g}</text></g>;
export const GravityBasics:React.FC=()=>{
 const frame=useCurrentFrame();
 const idx=Math.min(scenes.length-1,Math.max(0,GRAVITY_SCENE_STARTS.reduce<number>((a,s,i)=>frame>=s?i:a,0)));
 const start=GRAVITY_SCENE_STARTS[idx],local=frame-start,scene=scenes[idx];
 const fade=interpolate(local,[0,18],[0,1],clamp),rise=interpolate(local,[0,24],[25,0],{...clamp,easing:Easing.out(Easing.cubic)});
 const music=interpolate(frame,[0,60,GRAVITY_DURATION_FRAMES-90,GRAVITY_DURATION_FRAMES],[0,.10,.10,0],clamp);
 return <><Audio src={staticFile('audio/music-bed.wav')} volume={music}/><Audio src={staticFile('audio/gravity-narration.mp3')} volume={1}/>
 <AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 52%,#172b48 0%,#070d1c 78%)',color:'#f8fafc',fontFamily:'Arial,sans-serif',overflow:'hidden'}}>
 {stars.map((s,i)=><span key={i} style={{position:'absolute',left:s.x,top:s.y,width:s.r*2,height:s.r*2,borderRadius:'50%',background:'#fff',opacity:s.o}}/>)}
 <div style={{position:'absolute',top:42,left:70,right:70,display:'flex',justifyContent:'space-between',fontSize:17,letterSpacing:4,color:'#cbd5e1'}}><span>IMPERAL • FISIKA</span><span>{String(idx+1).padStart(2,'0')} / 08</span></div>
 <div style={{position:'absolute',top:125,left:100,right:100,textAlign:'center',opacity:fade,transform:`translateY(${rise}px)`,zIndex:3}}>
 <div style={{fontSize:19,letterSpacing:5,fontWeight:900,color:scene.accent,marginBottom:22}}>{scene.tag}</div>
 <div style={{fontSize:66,lineHeight:1.08,fontWeight:900,letterSpacing:-1}}>{scene.title}</div>
 <div style={{fontSize:29,lineHeight:1.4,color:'#dbe4f0',margin:'20px auto 0',maxWidth:1450}}>{scene.subtitle}</div></div>
 <svg viewBox="0 0 1920 1080" width="100%" height="100%" style={{position:'absolute',inset:0}}>
 {idx===0&&<><Planet x={960} y={835} r={230} color="#3285c6" label="BUMI" g=""/><Ball frame={local} drop/></>}
 {idx===1&&<><rect x="280" y="450" width="550" height="300" rx="34" fill="#0e7490" opacity=".35" stroke="#67e8f9" strokeWidth="4"/><rect x="1090" y="450" width="550" height="300" rx="34" fill="#92400e" opacity=".3" stroke="#fbbf24" strokeWidth="4"/><text x="555" y="555" textAnchor="middle" fill="#67e8f9" fontSize="38" fontWeight="800">MASSA</text><text x="555" y="650" textAnchor="middle" fill="#fff" fontSize="54" fontWeight="900">2 kg</text><text x="1365" y="555" textAnchor="middle" fill="#fbbf24" fontSize="38" fontWeight="800">BERAT DI BUMI</text><text x="1365" y="650" textAnchor="middle" fill="#fff" fontSize="54" fontWeight="900">19,6 N</text><text x="960" y="610" textAnchor="middle" fill="#fff" fontSize="70" fontWeight="900">≠</text></>}
 {idx===2&&<><text x="960" y="430" textAnchor="middle" fill="#a7f3d0" fontSize="82" fontWeight="900">W = m × g</text><text x="960" y="550" textAnchor="middle" fill="#fff" fontSize="54">2 kg × 9,8 m/s²</text><path d="M700 600 H1220" stroke="#a7f3d0" strokeWidth="5"/><text x="960" y="720" textAnchor="middle" fill="#fde68a" fontSize="78" fontWeight="900">19,6 N</text><text x="960" y="790" textAnchor="middle" fill="#cbd5e1" fontSize="26">N = newton, satuan gaya</text></>}
 {idx===3&&<><Planet x={960} y={690} r={205} color="#3285c6" label="PLANET" g="massa M"/><path d="M960 440 V470 M960 470 L945 450 M960 470 L975 450" stroke="#c4b5fd" strokeWidth="6" fill="none"/><text x="960" y="360" textAnchor="middle" fill="#c4b5fd" fontSize="76" fontWeight="900">g = G × M / r²</text><text x="960" y="975" textAnchor="middle" fill="#dbeafe" fontSize="27">r diukur dari pusat planet ke posisi benda</text></>}
 {idx===4&&<><Planet x={430} y={610} r={145} color="#3285c6" label="BUMI" g="9,8 m/s²"/><Planet x={960} y={650} r={90} color="#a3a3a3" label="BULAN" g="1,62 m/s²"/><Planet x={1490} y={610} r={125} color="#c65f48" label="MARS" g="3,71 m/s²"/></>}
 {idx===5&&<><text x="960" y="360" textAnchor="middle" fill="#fde68a" fontSize="43" fontWeight="800">BENDA DENGAN MASSA SAMA: 2 kg</text>{[['BUMI','19,6 N',430],['BULAN','3,24 N',960],['MARS','7,42 N',1490]].map(([name,val,x])=><g key={String(name)}><rect x={Number(x)-175} y="470" width="350" height="300" rx="28" fill="#ffffff0b" stroke="#ffffff44" strokeWidth="3"/><text x={x} y="550" textAnchor="middle" fill="#fff" fontSize="34" fontWeight="800">{name}</text><text x={x} y="675" textAnchor="middle" fill="#fde68a" fontSize="48" fontWeight="900">{val}</text></g>)}</>}
 {idx===6&&<><text x="960" y="420" textAnchor="middle" fill="#93c5fd" fontSize="68" fontWeight="900">F = G × m₁ × m₂ / r²</text><circle cx="650" cy="700" r="90" fill="#60a5fa"/><circle cx="1270" cy="700" r="90" fill="#f59e0b"/><path d="M760 700 H1160 M1140 680 L1160 700 L1140 720" stroke="#fff" strokeWidth="6" fill="none"/><text x="960" y="630" textAnchor="middle" fill="#fff" fontSize="30">jarak × 2</text><text x="960" y="865" textAnchor="middle" fill="#bfdbfe" fontSize="38" fontWeight="800">Gaya gravitasi menjadi ¼</text></>}
 {idx===7&&<><text x="960" y="500" textAnchor="middle" fill="#86efac" fontSize="54" fontWeight="900">MASSA TETAP</text><text x="960" y="590" textAnchor="middle" fill="#fff" fontSize="38">Berat = massa × gravitasi setempat</text><text x="960" y="720" textAnchor="middle" fill="#fde68a" fontSize="42" fontWeight="800">Bumi • Bulan • Mars</text><text x="960" y="790" textAnchor="middle" fill="#dbeafe" fontSize="28">Pahami rumus, pahami satuannya.</text></>}
 </svg>
 <div style={{position:'absolute',bottom:45,left:70,right:70}}><div style={{height:5,background:'#ffffff24',borderRadius:5}}><div style={{height:5,width:(frame/(GRAVITY_DURATION_FRAMES-1))*100+'%',background:scene.accent,borderRadius:5}}/></div><div style={{display:'flex',justifyContent:'space-between',marginTop:12,fontSize:14,letterSpacing:3,color:'#cbd5e1'}}><span>GRAVITASI • GAYA • PERCEPATAN</span><span>ILUSTRASI EDUKASI</span></div></div>
 </AbsoluteFill></>;
};
