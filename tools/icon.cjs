const sharp = require('sharp')
async function draw(){
  const {suits} = await import('../docs/art.js')
  const svg = `<svg width="1024" height="1024" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="felt"><stop stop-color="#278263"/><stop offset="1" stop-color="#063d35"/></radialGradient></defs>
    <rect width="512" height="512" fill="url(#felt)"/>
    <circle cx="256" cy="256" r="215" fill="none" stroke="#e5b961" stroke-width="3"/>
    <circle cx="256" cy="256" r="206" fill="none" stroke="#e5b961" stroke-width="2" stroke-dasharray="3 7"/>
    <g transform="rotate(-19 255 327)"><rect x="125" y="121" width="179" height="252" rx="18" fill="#fffaea" stroke="#182638" stroke-width="6"/><path transform="translate(139 139) scale(.46)" fill="#c32132" d="${suits.H}"/></g>
    <g transform="rotate(9 255 327)"><rect x="190" y="106" width="179" height="256" rx="18" fill="#fff9e9" stroke="#182638" stroke-width="6"/><path transform="translate(207 123) scale(.38)" fill="#172531" d="${suits.S}"/><path transform="translate(220 171) scale(1.18)" fill="#172531" d="${suits.S}"/></g>
    <circle cx="194" cy="324" r="79" fill="#971728" stroke="#172531" stroke-width="5"/>
    <circle cx="194" cy="317" r="76" fill="#d93440"/><circle cx="194" cy="317" r="67" fill="none" stroke="#fff5d7" stroke-width="17" stroke-dasharray="22 30.62"/>
    <circle cx="194" cy="317" r="52" fill="#bf2433" stroke="#ffe3ad" stroke-width="4"/><path transform="translate(158 281) scale(.72)" fill="#fff5d7" d="${suits.star}"/>
  </svg>`
  for(const size of [180,192,512]) await sharp(Buffer.from(svg)).resize(size).png().toFile('docs/icon-'+size+'.png')
}
draw()
