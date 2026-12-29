const paths={
 pin:'M12 22C5 14 4 12 4 9a8 8 0 1 1 16 0c0 3-1 5-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 desk:'M3 14v-3a9 9 0 0 1 18 0v6q0 4-5 4h-4M3 12h4v6H5q-2 0-2-2zM21 12h-4v6h4',
 menu:'M12 20V5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 1',
 reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',close:'M5 5l14 14M5 19 19 5',
 send:'M21 3 3 10l8 3 3 8zM11 13l10-10',
 bag:'M5 7h14l2 14H3zM9 10V6a3 3 0 0 1 6 0v4',
 delivery:'M2 17h2m4 0h8m4 0h2v-6l-4-5h-4v10M2 4h12v4M2 8h7M1 12h5M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 group:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2q0-5 7-5t7 5v2M16 4q6 3 0 8M18 15q4 1 4 6',
 wallet:'M21 10V7H5a2 2 0 0 1 0-4h13v4M3 5v14q0 2 3 2h15V10M21 12h-6v4h6',
 spark:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6M16 5h6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',check:'M1 12l5 5L17 6M11 16l2 2L23 8',
 shop:'M4 11v10h16V11M3 4h18l1 6q-2 4-5 0-2 4-5 0-2 4-5 0-2 4-5 0zM10 21v-6h4v6'
}
export const icon=(id,n=19)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
export const chef='<svg width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#ff7143"/><g stroke="#5c2b17" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 58q14-17 32 0Q32 68 16 58" fill="white"/><path d="M13 33C6 31 7 43 15 42Q16 53 32 54T49 42C57 43 58 31 51 33V22H13Z" fill="#ffd7aa"/><path d="M15 32Q4 29 9 18q3-7 12-6 11-15 22 0 12-2 13 9 1 8-8 10-17-4-33 1Z" fill="white"/><path d="m22 20 2 6m16-7-2 6M25 37v2m14-2v2m-12 5q5 6 10 0" fill="none"/></g><g fill="#f18a69"><ellipse cx="20" cy="42" rx="4" ry="2.5"/><ellipse cx="44" cy="42" rx="4" ry="2.5"/></g></svg>'
export const basket='<svg viewBox="0 0 168 145"><circle cx="84" cy="73" r="63" fill="#fff4e9"/><ellipse cx="83" cy="129" rx="49" ry="5" fill="#fbe4d3"/><g stroke-linecap="round" stroke-linejoin="round" stroke-width="3"><path d="M25 67L39 114Q40 122 50 122H118Q127 122 129 114L142 67" fill="#ffb17c" stroke="#b84a20"/><path d="M54 84l5 21m25-21v21m30-21-5 21" stroke="#fff4df" stroke-width="7"/><rect x="20" y="56" width="128" height="17" rx="8" fill="#ff8151" stroke="#b84a20"/><path d="M52 60l22-35m42 35L94 25" stroke="#b84a20" stroke-width="11"/><path d="M52 60l22-35m42 35L94 25" stroke="#ffe3b4" stroke-width="5"/><path d="M14 30h14m-7-7v14m119-14h9m-4-5v10m1 73h11m-5-6v12" fill="none" stroke="#f5a14a"/></g></svg>'
const doodles=['M2 10h23q-2 12-11 12T2 10ZM9 6q3-2 0-5m6 5q3-2 0-5m6 5q3-2 0-5','M3 11Q6 1 14 2t11 9ZM3 15q4-4 8 0t8 0 6 0M3 19h22q0 5-5 5H8q-5 0-5-5','M13 26 2 5q11-7 23 0ZM4 9q9-5 19 0M12 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 16h1','M6 4v8q4 5 8 0V4M10 4v20M21 24V3q-6 4-4 13h4','M4 8h16v12q-8 7-16 0zM20 11q11 2 0 7M8 4V1M14 4V1','M12 25Q-3 10 6 5q5-3 8 3 6-7 10-1 4 6-12 18Z']
export function wallpaper(){
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="310" height="230"><g fill="none" stroke="#ceb79e" stroke-width="1.5" opacity=".29" stroke-linejoin="round" stroke-linecap="round">'
 for(let i=0;i<12;i++)svg+='<g transform="translate('+(8+(i%4)*78+Math.floor(i/4)%2*32)+' '+(12+Math.floor(i/4)*76)+') rotate('+(i%3*28-25)+' 13 13)"><path d="'+doodles[(i+Math.floor(i/4))%6]+'"/><path d="M37 44h6m-3-3v6M2 48h1"/></g>'
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg+'</g></svg>')+'")'
}
