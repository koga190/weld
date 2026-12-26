'use strict'

// 画面部品の取得。例：$("pass") は第〇パス目の表示欄。
const $=id=>document.getElementById(id)
// パスの初期値。電流 a と電圧 v だけを引き継ぐ。b は開始温度、e は終了温度。
const blank=(p={})=>({a:p.a||'',v:p.v||'',b:'',e:'',slag:false})

// 試験体の初期値。t は板厚、l は溶接長さ（いずれも mm）。
const sample=(l='',p)=>({t:'',l,rows:[blank(p)]})
// i は試験体、j は表示パス。どちらも 0 から数える。
let data = [sample()]
let i = 0
let j = 0
let origin = null   // 第1パスの開始時刻
let view = false    // 記録の閲覧中だけ true
let backup          // 閲覧前に退避した入力内容

let key = 't'       // 最初の入力欄は板厚
let buf = ''        // 確定前の入力
let dirty = false   // 入力に変更があれば true

// 表示している行 row と、計時対象の最終行 last を区別する。
const sheet = () => data[i]
const row = () => sheet().rows[j]
const last = () => sheet().rows.at(-1)
const running=()=>last().s!=null && last().f==null
const target=k=>'tl'.includes(k)?sheet():row()

// 第1パス開始からの累積秒。ミリ秒を秒に直し、小数部を切り捨てる。
const elapsed=()=>origin===null?0:Math.floor((Date.now()-origin)/1000)

// 合計秒を「分:秒」に変換する。未計測と0秒を区別する。
function fmt(n){
  if(n == null) return '—'

  const minutes = String(Math.floor(n / 60)).padStart(2, '0')
  const seconds = String(n % 60).padStart(2, '0')

  return minutes + ':' + seconds
}
// 記録用紙 D22、E22 と同じ順序で丸める
function result(d,p){
  if(p.f==null)return ['','']

  // 溶接速度を小数第1位に丸めてから入熱量を計算する。
  const round=x=>(Math.round(x*10+1e-9)/10).toFixed(1)
  const speed=round(d.l*6/(p.f-p.s))
  return [speed,p.a&&p.v&&+speed?round(60*p.a*p.v/speed/1000):'']
}
// 黒枠の時計を更新。完了後は最終パスの終了秒 f で固定する。
function tick(){
  if(sheet().done&&!view){
    $('status').textContent='試験体 '+(i+1)+'　完了'
    $('clock').textContent='経過 '+fmt(last().f)
    return
  }
  const n=view?row().f:elapsed()
  let status = '　溶接待機中'

  if(view){
    status = '　閲覧専用'
  }else if(running()){
    status = '　第' + sheet().rows.length + 'パス目溶接中'
  }

  $('status').textContent = '試験体 ' + (i + 1) + status

  if(view){
    $('clock').textContent = '中断 ' + fmt(row().wait)
    return
  }

  const wait = last().f == null ? null : n - last().f
  const lap = running()
    ? '溶接 ' + fmt(n - last().s)
    : '待機 ' + fmt(wait)

  $('clock').textContent = '経過 ' + fmt(n) + '　' + lap
}
// 選択中のパスを表示し、操作できるボタンを切り替える。
function draw(){
  // 保存記録の閲覧時のみ、テンキーを案内文に置き換える。
  $("keypad").hidden = view
  $("notice").hidden = !view

  // 入力中の欄だけ、確定前の文字列を表示する。
  const p=row(), d=sheet()
  tick()
  for(const b of document.querySelectorAll('[data-k]')){
    const k=b.dataset.k
    b.disabled=view
    b.classList.toggle('sel',key===k&&!view)
    b.textContent=(key===k&&dirty?buf:target(k)[k])||'—'
  }
  const done=sheet().done
  // 第1パス開始時の経過秒は0。未開始の場合だけ非表示にする。
  $("finish").hidden = view || d.rows[0].s == null
  $('finish').textContent=done?'完了解除':'試験体'+(i+1)+'完了'
  $('finish').disabled=running()||!d.rows[0].f
  $('start').disabled=view||running()||!!done
  $('end').disabled=view||!running()
  $('next').disabled=$('save').disabled=view||running()
  $('read').disabled=running()
  $('read').textContent=view?'閲覧終了':'記録読込'
  $('pass').textContent='第'+(j+1)+'パス目'+(p.s==null?'（準備）':'')
  $('prev').disabled=!j&&(!view||!i)
  $('forward').disabled=j===d.rows.length-1&&(view?i===data.length-1:(!p.f||!!done))
  $('slag').disabled=view
  $('slag').textContent=(p.slag?'◉':'○')+' スラグ除去 '+(p.slag?'有':'無')
  const duration = p.f == null ? null : p.f - p.s

  $('times').textContent = '開始 ' + fmt(p.s)
    + '　終了 ' + fmt(p.f)
    + '　溶接 ' + fmt(duration)
  const [v,h]=result(d,p)
  $('speed').textContent=(v||'—')+' cm/分'
  $('heat').textContent=(h||'—')+' kJ/cm'
  for(const b of document.querySelectorAll('nav button'))b.disabled=view
}
// 編集中の数値を検査してから記録に反映する。
function commit(){
  if(!dirty)return true
  if(buf&&(!Number.isFinite(+buf)||('be'.includes(key)?+buf>550:+buf<=0))){
    alert('温度は0～550℃、その他は0より大きな数値です。')
    return false
  }
  if(!buf&&'tl'.includes(key)&&sheet().rows[0].s!=null){
    alert('計測後は寸法が必要です')
    return false
  }
  target(key)[key]=buf?String(+buf):''
  dirty=false
  return true
}

// 数値欄を押したら直前の入力を確定し、新しい欄へ移る。
for(const b of document.querySelectorAll('[data-k]'))b.onclick=()=>{
  if(commit()){
    key=b.dataset.k
    draw()
  }
}
// 画面と物理テンキーで共通の入力処理。
function press(x){
  if(view||$('exportBox').open)return
  if(x==='Ent'){
    if(commit()){
      key=({t:'l',l:'a',a:'v',v:'b',b:'e',e:'a'})[key]
      draw()
    }
    return
  }
  if(!dirty)buf=x==='≪'?target(key)[key]:''
  dirty=true
  if(x==='C')buf=''
  else if(x==='≪')buf=buf.slice(0,-1)
  else if(x==='.'||x===','){if(!buf.includes('.'))buf=(buf||'0')+'.'}
  else if(buf.length<7)buf+=x
  draw()
}

// テンキーを左上から順番に作る。Ent の縦幅は CSS で指定。
for(const x of [...'789≪456C1230.,','Ent']){
  const b=document.createElement('button')
  b.textContent=x
  b.onclick=()=>press(x)
  document.querySelector('nav').append(b)
}

// PCのキーボードも画面のテンキーと同じ関数に渡す。
document.onkeydown=e=>{
  const x=({Enter:'Ent',Backspace:'≪',Delete:'C',c:'C'})[e.key]||e.key
  if(!e.ctrlKey&&!e.metaKey&&/^(Ent|≪|[0-9C.,])$/.test(x)){
    e.preventDefault()
    press(x)
  }
}

// スラグ除去の有無を反転する。
$('slag').onclick=()=>{
  row().slag=!row().slag
  draw()
}
// 準備済みの行があればその行を使う。
function advance(){
  if(last().f!=null)sheet().rows.push(blank(last()))
  j=sheet().rows.length-1
}

// 前のパス。閲覧中は前の試験体にも戻れる。
$('prev').onclick=()=>{
  if(!commit())return
  if(j)j--
  else{
    i--
    j=sheet().rows.length-1
  }
  key='b'
  draw()
}

// 次のパス。計測時は必要に応じて準備行を作る。
$('forward').onclick=()=>{
  if(!commit())return
  if(j+1<sheet().rows.length)j++
  else if(view){
    i++
    j=0
  }
  else advance()
  key='b'
  draw()
}
// 計測対象は表示中のパスから独立
$('start').onclick=()=>{
  const now=Date.now()
  if(!commit())return
  if(!sheet().t||!sheet().l)return alert('板厚と溶接長さを入力してください')
  if(origin===null)origin=now
  const s=Math.floor((now-origin)/1000)
  advance()
  if(j)sheet().rows[j-1].wait=s-sheet().rows[j-1].f
  last().s=s
  key='b'
  draw()
}
// 溶接終了。表示中の行に関係なく最新パスの終了秒を記録する。
$('end').onclick=()=>{
  const f=elapsed()
  if(f<=last().s)return alert('計測が1秒未満です。再度終了を押してください')
  last().f=f
  if(commit()){
    j=sheet().rows.length-1
    key='e'
  }
  draw()
}
// ＞ で次のパスを準備した場合だけ削除の注意を表示する
function checkSpecimen(next){
  const question=next
    ? '試験体'+(i+2)+'の入力に進みますか？'
    : '試験体'+(i+1)+'の計測を完了しますか？'
  let note=next
    ? '計測済みの記録は残ります。'
    : '最後のパス終了時刻で計時を止めます。'
  if(last().s==null){
    note+='\nまだ開始していない第'+sheet().rows.length+'パスの入力は消えます。'
  }
  return confirm(question+'\n'+note)
}

// 試験体完了と完了解除を同じボタンで切り替える。
$('finish').onclick=()=>{
  if(!commit())return
  if(sheet().done){
    if(confirm('完了を解除しますか？ 続けると休止中の時間も中断時間に含まれます。'))sheet().done=false
  }else{
    if(!checkSpecimen(false))return
    if(!last().f)sheet().rows.pop()
    j=sheet().rows.length-1
    sheet().done=true
  }
  draw()
}
// 試験体を追加し、計時の基準をリセットする。
$('next').onclick=()=>{
  if(!commit()||!sheet().rows[0].f)return alert('最初のパスを完了してください')
  if(!checkSpecimen(true))return
  const previous=last().f?last():sheet().rows.at(-2)
  if(!last().f)sheet().rows.pop()
  data.push(sample(sheet().l,previous))
  i++
  j=0
  origin=null
  key='t'
  draw()
}
// Excel向け UTF-8 BOM付きCSV。時間は記録用紙と同じ分・秒の別列
const head = [
  '試験体,板厚mm,溶接長さmm,パス',
  '電流A,電圧V,速度cm/分,入熱量kJ/cm',
  '開始温度℃,直後温度℃,開始分,開始秒',
  '終了分,終了秒,溶接分,溶接秒',
  '中断分,中断秒,スラグ除去'
].join(',')

// 累積秒を記録用紙の分・秒の2列に分ける。
const pair=n=>n==null?['','']:[Math.floor(n/60),n%60]

// 全試験体について、終了済みのパスだけを書き出す。
$('save').onclick=()=>{
  if(!commit())return
  draw()
  const lines=[head]
  let missing=false
  data.forEach((d,m)=>d.rows.forEach((p,n)=>{
    if(p.f==null)return
    if(!p.a||!p.v||!p.b||!p.e)missing=true
    // 配列の順序は見出しとExcel側の列番号に合わせる。
    lines.push([
      m+1, d.t, d.l, n+1,
      p.a, p.v,
      ...result(d,p),
      p.b, p.e,
      ...pair(p.s),
      ...pair(p.f),
      ...pair(p.f-p.s),
      ...pair(p.wait),
      p.slag ? '有' : '無'
    ].join(','))
  }))
  if(lines.length===1)return alert('終了したパスがありません')
  const date=new Date()
  const pad=x=>String(x).padStart(2,'0')
  // 端末の現地時刻で年月日と時分を作る
  const name = String(date.getFullYear()).slice(-2)
    + pad(date.getMonth()+1)
    + pad(date.getDate())
    + '_'
    + pad(date.getHours())
    + pad(date.getMinutes())
    + '_溶接試験体.csv'
  const file=new File(['\uFEFF'+lines.join('\r\n')],name,{type:'text/csv'})
  $('summary').textContent='終了済み '+(lines.length-1)+' パス'+(missing?'（未入力あり）':'')
  $('filename').textContent=name
  // OSの共有画面にCSV本体を渡す。
  const payload={files:[file]}
  const ok=!!navigator.canShare?.(payload)
  $('share').disabled=!ok
  $('hint').textContent = ok
    ? '「ファイルに保存」でUSBメモリを選べます。メールも利用できます。'
    : '保存したCSVはUSBメモリなどでPCへ移せます。'

  // 端末へ保存。ダウンロード開始後に一時URLを解放する。
  $('download').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file)
    a.download=name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }

  // 共有画面で利用者がキャンセルした場合は警告しない。
  $('share').onclick=async()=>{
    try{
      await navigator.share(payload)
    }
    catch(e){
      if(e.name !== 'AbortError'){
        alert('CSVを保存してメールに添付してください')
      }
    }
  }
  $('closeBox').onclick=()=>$('exportBox').close()
  $('exportBox').showModal()
}
// 閲覧を終えると、読み込む前の入力状態に戻す。
$('read').onclick=()=>{
  if(!view){
    $('file').value=''
    $('file').click()
    return
  }
  ;[data,i,j,origin,key,dirty,buf]=backup
  view=false
  draw()
}
// 読込前に全行を検査する。1行目の見出しも行番号に含める。
function parseCSV(text){
  const lines = text.trimEnd().split(/\r\n|\n|\r/)
  const names = head.split(',')
  const list = []
  if(lines[0] !== head){
    throw Error('CSV 1行目：見出しが違います。列の順序とUTF-8形式をご確認ください。')
  }
  if(lines.length === 1){
    throw Error('CSV 2行目：測定データがありません。')
  }
  for(let r=1; r<lines.length; r++){
    const c = lines[r].split(',')
    const fail = reason => {
      throw Error('CSV '+(r+1)+'行目：'+reason)
    }
    if(c.length !== 19){
      fail('列数が'+c.length+'列です。A～Sの19列が必要です。')
    }
    // 未測定の温度、電流、電圧、入熱量、中断時間は空欄でよい。
    for(let k=0; k<18; k++){
      const label = String.fromCharCode(65+k)+'列（'+names[k]+'）'
      if(!c[k]){
        if([4,5,7,8,9,16,17].includes(k)) continue
        fail(label+'が空欄です。')
      }
      if(!/^\d+(\.\d+)?$/.test(c[k]) || !Number.isFinite(+c[k])){
        fail(label+'には数値を入力してください。')
      }
    }
    // S列の空欄は「無」。元のファイルには書き込まない。
    const slag = c[18].trim() || '無'
    if(!['有','無'].includes(slag)){
      fail('S列（スラグ除去）は「有」「無」または空欄にしてください。')
    }
    const id = +c[0]
    if(id === list.length+1){
      list.push({t:c[1], l:c[2], rows:[]})
    }
    if(!list.length || id !== list.length){
      fail('A列（試験体番号）は1から順に付け、同じ試験体では同じ番号にしてください。')
    }
    const d = list.at(-1)
    const expected = d.rows.length+1
    if(+c[3] !== expected){
      fail('試験体'+id+'のD列（パス）は'+expected+'のところが'+c[3]+'です。A列の試験体番号も確認してください。')
    }
    if(d.t !== c[1] || d.l !== c[2]){
      fail('同じ試験体の板厚または溶接長さが変わっています。')
    }
    // 分と秒を合算し、画面で使う秒数に戻す。
    const time = k => 60*c[k]+Number(c[k+1])
    d.rows.push({
      a:c[4],
      v:c[5],
      b:c[8],
      e:c[9],
      s:time(10),
      f:time(12),
      wait:c[16]==='' ? null : time(16),
      slag:slag==='有'
    })
  }
  return list
}

// CSVの解析に成功してから、現在の入力状態を退避する。
$('file').onchange = async()=>{
  const file = $('file').files[0]
  if(!file) return
  try{
    const list = parseCSV(await file.text())
    backup = [data,i,j,origin,key,dirty,buf]
    data = list
    i = 0
    j = 0
    view = true
    dirty = false
    draw()
  }catch(error){
    alert(error.message)
  }
}

// 起動処理。表示は0.2秒ごとに更新し、時間は端末の時計から求める。
draw()
setInterval(tick,200)

// PCでファイルを直接開いた場合はオフライン登録を省略する。
if(location.protocol !== 'file:' && 'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js')
}
