import sharp from 'sharp'
// Original expression atlas. The model's first texture is the unmodified studio parts sheet.
export async function atlas(teacher){
 const ink='#512636',line=(d,width=7,c=ink)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linecap="round"/>'
 const ellipse=(x,y,rx,ry,fill,stroke='none',thickness=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+thickness+'"/>'
 let s='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#201a3c"/><stop offset=".4" stop-color="#333550"/><stop offset=".65" stop-color="#1b8189"/><stop offset="1" stop-color="#58f2d4"/></linearGradient><linearGradient id="cloth" x2="0" y2="1"><stop stop-color="#16202c"/><stop offset="1" stop-color="#385564"/></linearGradient></defs>'
 function at(x,y,content){s+='<g transform="translate('+x+' '+y+')">'+content+'</g>'}
 at(128,128,ellipse(0,0,82,79,'#fffcf4','#b87361',4)+
  '<path d="M-85 -10 C-78 -84 -12 -102 49 -79 Q82 -65 98 -95 Q100 -72 86 -61 L106 -65 Q99 -42 83 -42 L86 7 Q65 -61 6 -63 Q-61 -68 -85 -10Z" fill="'+ink+'"/>'+
  line('M-77 37 Q-67 63 -44 70',4,'#bc735e'))
 at(372,120,ellipse(0,0,58,71,'url(#sea)',ink,6)+ellipse(0,-11,32,51,'#211d39')+
  '<path d="M-45 30 Q0 79 47 23 Q36 56 12 61 Q-24 69 -45 30Z" fill="#9bfde1"/>'+
  ellipse(-25,-34,20,17,'white')+ellipse(29,30,9,7,'white')+ellipse(-31,32,5,6,'#fff9ca')+ellipse(24,-10,5,5,'#fff'))
 at(580,120,'<path d="M0 -53 Q4 -10 50 0 Q6 8 0 53 Q-8 10 -49 0 Q-6 -11 0 -53Z" fill="#ffd049" stroke="white" stroke-width="7"/>')
 at(815,60,line('M-53 9 Q-7 -18 46 1',8,teacher?'#633131':'#9f4524'))
 at(812,164,'<path d="M-73 -13 Q0 32 68 -15 L92 -19 Q88 -7 72 -5 L95 0 Q85 9 67 6 Q-14 52 -73 -13Z" fill="'+ink+'"/>')
 at(133,323,line('M-43 -5 Q-20 23 0 -5 Q20 23 43 -5',8))
 at(350,323,'<path d="M-54 -39 Q0 -26 54 -39 Q38 51 0 48 Q-38 51 -54 -39Z" fill="#873645" stroke="'+ink+'" stroke-width="8"/><path d="M-29 21 Q0 5 29 21 Q0 65 -29 21Z" fill="#ff8190"/><path d="M15 -31 L32 -29 L26 -15Z" fill="white"/>')
 at(518,323,ellipse(0,0,36,42,'#a6414d',ink,8)+ellipse(0,23,18,10,'#ed787c'))
 at(722,322,line('M-30 6 Q0 -16 30 6',8))
 at(285,575,ellipse(-143,0,108,96,'#d1f7ff12','#51343a',10)+ellipse(143,0,108,96,'#d1f7ff12','#51343a',10)+line('M-35 2 Q0 -13 35 2',8,'#51343a')+line('M-222 -41 Q-207 -62 -177 -72 M66 -41 Q81 -62 111 -72',6,'#fff8ef'))
 at(800,572,'<path d="M-150 -88H150L202 184H-202Z" fill="url(#cloth)" stroke="#342737" stroke-width="6"/>'+Array.from({length:7},(_,i)=>'<path d="M'+((i-3)*42)+' -68l'+((i-3)*14-16)+' 249h28Z" fill="#1e3042"/>').join(''))
 at(163,848,'<path d="M-40 10Q0 -34 45 10 L69 -2Q68 16 50 18Q18 -11 -40 10Z" fill="'+ink+'"/>')
 at(352,852,line('M-26 0H26',8))
 return sharp(Buffer.from(s+'</svg>')).png().toBuffer()
}
