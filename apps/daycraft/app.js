const $ = selector => document.querySelector(selector)
const storageKey = 'proteus.illustrated'
const today = () => new Date().toLocaleDateString('sv-SE')
const dialog = $('dialog')
let day = today(), deck, current, memory = {}
function read(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') }
  catch { return {} }
}
function records(){ return {...read(storageKey),...memory} }
function add(parent,tag,text){
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}
function modal(title, zoom=false){
  dialog.classList.toggle('zoom',zoom)
  $('#heading').textContent = title
  $('#info').replaceChildren()
  dialog.showModal()
  return $('#info')
}
$('#guide').onclick = () => {
  const body = modal('Field guide')
  add(body,'p','Proteus could change his shape at will. Each file offers a different way to approach the day.')
  add(body,'p','Tap the card to reveal it. Tap again to see the full artwork. Your file stays open until midnight in your time zone.')
  add(body,'p','Your archive lives in this browser. When only one card is available, it returns each day.')
}
$('#archive').onclick = () => {
  const body = modal('Archive')
  const archive = {...read('daycraft.spreads'),...read('daycraft.threeDecks')}
  for (const [d,item] of Object.entries(records())) archive[d] = [item,...(archive[d] || [])]
  for (const d of Object.keys(archive).sort().reverse()) {
    add(body,'time',d)
    for(const card of archive[d]){
      add(body,'b',[card.number || card.role,card.name].filter(Boolean).join(' · '))
      add(body,'p',card.line)
    }
  }
  if (!body.children.length) add(body,'p','Your first file will appear here after you draw.')
}
for (let i=0;i<120;i++){
  const line = document.createElementNS('http://www.w3.org/2000/svg','path')
  line.setAttribute('d','M0 134v-'+(i%5 ? 5 : 14))
  line.setAttribute('transform','rotate('+i*3+')')
  $('#ticks').append(line)
}
function reveal(card){
  current = card
  document.body.classList.add('open')
  $('.back').hidden=true
  const art=$('#art')
  art.alt=[card.number,card.name,card.line,card.lore].filter(Boolean).join(' · ')
  art.onerror=()=>{
    $('#card').hidden=true
    $('.primary').hidden=true
    for(const el of [$('h1'),$('#intro'),$('blockquote')])el.style.display='block'
  }
  art.src=card.image
  art.hidden=false
  $('#card').setAttribute('aria-label','Enlarge '+card.name)
  $('h1').textContent=card.name
  $('#intro').textContent=card.line
  $('blockquote').textContent=card.lore
  $('blockquote').hidden=!card.lore
  $('#status').textContent=card.number || 'File open'
  $('.primary span').textContent='View artwork'
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    art.animate([{transform:'perspective(900px) rotateY(80deg)'},{transform:'none'}],{duration:380})
}
function openFile(){
  if(day!==today()) return location.reload()
  if(current){
    const body=modal(current.name,true)
    body.append($('#art').cloneNode())
    return
  }
  const history=records()
  if(history[day]) return reveal(history[day])
  const previous=history[Object.keys(history).sort().pop()]
  const pool=deck.length>1 ? deck.filter(c=>c.number!==previous?.number) : deck
  const card=pool[Math.floor(Math.random()*pool.length)]
  memory[day]=card
  try { localStorage.setItem(storageKey,JSON.stringify({...history,[day]:card})) }
  catch { /* In-memory draw for browsers with storage disabled. */ }
  reveal(card)
}
$('time').dateTime=day
$('time').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',year:'numeric'})
$('#card').onclick=$('.primary').onclick=openFile
fetch('files.json',{cache:'no-cache'}).then(r=>r.json()).then(cards=>{
  if(!cards.length)throw Error()
  deck=cards
  const saved=records()[day]
  if(saved)reveal(deck.find(c=>c.number===saved.number) || saved)
  $('#card').disabled=$('.primary').disabled=false
}).catch(()=>{
  $('#intro').textContent='The file could not be loaded. Please try again.'
  $('.primary span').textContent='Retry'
  $('.primary').disabled=false
  $('.primary').onclick=()=>location.reload()
})
window.addEventListener('storage',e=>{if(e.key===storageKey && !current && records()[day]) reveal(records()[day])})
setInterval(()=>{if(day!==today())location.reload()},1000)
