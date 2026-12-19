(() => {
'use strict';
const issues=window.MES_ARCHIVE||[],byId=new Map(issues.map(x=>[x.id,x]));
const $=s=>document.querySelector(s),reader=$('#reader'),zoomDialog=$('#zoom-dialog');
let period='all',current=null,flip=null,focusBefore=null,zoom=1,zoomPage=0,zoomMode=2,largeFlip=null,zoomFromDesk=false,pendingZoom=null,resizeTimer,downloadInProgress=false;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pagePath=(id,n)=>byId.get(id)?.pages[n-1]||'';
function desk(){
 const entries=[
  {id:'issue-20',cls:'desk-cover',label:'№20 · Май 2016',pages:[0]},
  {id:'issue-23',cls:'desk-spread one',label:'№23 · Май 2018',pages:[11,12]},
  {id:'issue-19-a',cls:'desk-spread two',label:'№19 · Май 2015',pages:[3,4]}
 ];
 $('#editorial-desk').innerHTML=entries.map(e=>{
  const x=byId.get(e.id);
  return `<button class="desk-book ${e.cls}" data-issue="${x.id}" data-open-large="true" data-start-page="${e.pages[0]+1}" type="button" aria-label="Увеличить MES Magazine ${esc(e.label)}"><span class="book-object">${e.pages.map((p,i)=>`<img src="${x.pages[p]}?v=sharp-5" data-start-page="${p+1}" alt="${i?'Правая страница разворота':'Оригинальные страницы MES Magazine'}" width="800" height="1132" fetchpriority="${e.cls==='desk-cover'?'high':'auto'}">`).join('')}</span><span class="desk-label">${esc(e.label)}</span><span class="desk-action">Увеличить страницы</span></button>`;
 }).join('');
}
function catalogue(){const q=$('#search').value.toLocaleLowerCase('ru').replace(/№/g,'').trim();const selected=issues.filter(x=>{const y=period==='all'||(x.year>=Number(period.split('-')[0])&&x.year<=Number(period.split('-')[1]));return y&&`${x.number} ${x.year} ${x.date} ${x.title} ${x.description}`.toLocaleLowerCase('ru').includes(q);});$('#issue-grid').innerHTML=selected.map((x,i)=>`<article class="issue-card"><button class="cover-link" data-issue="${x.id}" type="button" aria-label="${x.format==='docx'?'Открыть документ':'Листать выпуск'} №${esc(x.number)}, ${esc(x.date)}"><img src="${x.cover}" alt="Обложка MES Magazine №${esc(x.number)}" style="--tilt:${[-1.4,.8,-.4,1.3][i%4]}deg" loading="lazy" width="480" height="679"></button><div class="issue-meta"><h3>№${esc(x.number)}</h3><time>${esc(x.date)}</time></div><p class="issue-title">${esc(x.title)}</p><p class="issue-description">${esc(x.description)}</p>${x.status==='word'?'<span class="badge">Оригинал Word</span>':x.status==='partial'?'<span class="badge">Без задней обложки</span>':x.number.startsWith('19')?'<span class="badge">Две редакции</span>':''}<br><a class="read-label" href="#issue=${x.id}" data-issue="${x.id}">${x.format==='docx'?'Открыть документ':'Листать выпуск'}</a></article>`).join('');$('#catalog-count').textContent=`В коллекции: ${selected.length} ${selected.length===1?'редакция':selected.length>=2&&selected.length<=4?'редакции':'редакций'}`;$('#empty-state').hidden=selected.length>0;}
function nearPages(n){if(!current?.pages)return;const all=$('#book').querySelectorAll('img[data-src]');for(const im of all){const p=Number(im.dataset.page);if(Math.abs(p-n)<=6){im.src=im.dataset.src;delete im.dataset.src;}}}
function activePage(){return flip?flip.getCurrentPageIndex():0;}
function visibleIndices(){if(!flip||!current)return [];const n=activePage();return flip.getOrientation()==='landscape'&&n>0&&n<current.count-1?[n,n+1].filter(i=>i<current.count):[n];}
function updatePosition(n){if(!current||!flip)return;nearPages(n);$('#page-number').value=String(n+1);$('#previous').disabled=n===0;$('#next').disabled=n>=current.count-1;for(const b of $('#thumb-drawer').querySelectorAll('button'))b.classList.toggle('selected',Number(b.dataset.page)===n);history.replaceState(null,'',zoomDialog.open?`#issue=${current.id}&page=${zoomPage+1}&view=large&pages=${zoomMode}`:`#issue=${current.id}&page=${n+1}`);}
function buildBook(start=0){if(!current||current.format!=='pdf')return;if(flip){flip.destroy();flip=null;}let book=$('#book');if(!book){book=document.createElement('div');book.id='book';$('#book-stage').append(book);}book.innerHTML='';const stage=$('#book-stage'),height=Math.max(150,stage.clientHeight-32),width=stage.clientWidth;const pw=Math.floor(Math.min(height/1.414,Math.max(145,(width-48)/2),510));const usePortrait=width<610;const actualW=usePortrait?Math.min(width-32,height/1.414):pw;const actualH=actualW*1.414;
for(let i=0;i<current.pages.length;i++){const p=document.createElement('div');p.className='archive-page';const im=document.createElement('img');im.alt=`MES Magazine №${current.number}, страница ${i+1}`;im.dataset.page=String(i);im.decoding='async';if(Math.abs(i-start)<=6)im.src=current.pages[i];else im.dataset.src=current.pages[i];p.append(im);book.append(p);}
try{flip=new St.PageFlip(book,{width:Math.round(actualW),height:Math.round(actualH),size:'fixed',showCover:true,usePortrait:true,autoSize:true,drawShadow:true,maxShadowOpacity:.3,flippingTime:matchMedia('(prefers-reduced-motion: reduce)').matches?1:850,mobileScrollSupport:true,startPage:Math.min(start,current.count-1),useMouseEvents:true,showPageCorners:true});flip.on('flip',e=>updatePosition(e.data));flip.on('init',()=>updatePosition(activePage()));flip.loadFromHTML(book.querySelectorAll('.archive-page'));updatePosition(activePage());if(pendingZoom!==null){const page=pendingZoom;pendingZoom=null;showZoom(page);}}catch(e){book.innerHTML='<p>Не удалось открыть журнал. Попробуй обновить страницу.</p>';console.error(e);}}
function makeThumbs(){const drawer=$('#thumb-drawer');drawer.innerHTML=current.pages.map((src,i)=>`<button type="button" data-page="${i}" aria-label="Открыть страницу ${i+1}"><img src="${src}" alt="" loading="lazy"><span>${i+1}</span></button>`).join('');}
function openIssue(id,page=1,enlarge=false){const x=byId.get(id);if(!x)return;if(current?.id===id&&reader.open){const target=Math.max(0,Math.min(x.count-1,page-1));nearPages(target);if(flip){flip.turnToPage(target);if(enlarge){zoomFromDesk=true;showZoom(target);}else{if(zoomDialog.open)zoomDialog.close();zoomFromDesk=false;updatePosition(activePage());}}return;}focusBefore=document.activeElement;current=x;pendingZoom=enlarge?Math.max(0,Math.min(x.count-1,page-1)):null;zoomFromDesk=enlarge;$('#reader-title').textContent=`MES Magazine · №${x.number}`;$('#reader-subtitle').textContent=x.date;$('#reader-note').textContent=x.note;$('#reader-note').hidden=!x.note;$('#thumb-drawer').hidden=true;$('#toggle-thumbs').setAttribute('aria-pressed','false');$('#thumb-drawer').innerHTML='';$('#page-number').max=String(x.count);$('#page-total').textContent=`из ${x.count}`;$('#word-info').hidden=x.format!=='docx';$('#book-stage').hidden=x.format==='docx';$('.reader-footer').hidden=x.format==='docx';$('.reader-hint').hidden=x.format==='docx';$('.reader-actions').hidden=x.format==='docx';if(!reader.open)reader.showModal();document.body.classList.add('locked');history.replaceState(null,'',`#issue=${x.id}&page=${page}`);if(x.format==='docx'){$('#word-download').href=location.protocol==='file:'?'../../MES Magazine — архив/Требуют проверки — №17 и №18/'+encodeURIComponent(x.sourceName):(x.download||'#');$('#word-download').textContent='Скачать оригинал DOCX';if(flip){flip.destroy();flip=null;}}else{makeThumbs();requestAnimationFrame(()=>buildBook(Math.max(0,Math.min(x.count-1,page-1))));}}
function closeReader(){destroyLargeBook();if(zoomDialog.open)zoomDialog.close();if(reader.open)reader.close();if(flip){flip.destroy();flip=null;}current=null;pendingZoom=null;zoomFromDesk=false;document.body.classList.remove('locked');history.replaceState(null,'','#archive');focusBefore?.focus({preventScroll:true});}
function navigate(direction){if(!flip)return;nearPages(Math.max(0,Math.min(current.count-1,activePage()+direction*2)));if(direction>0)flip.flipNext('bottom');else flip.flipPrev('bottom');}
function destroyLargeBook(){if(largeFlip){largeFlip.destroy();largeFlip=null;}}
function largeIndices(){
 if(zoomMode===1||zoomPage===0)return [zoomPage];
 const left=zoomPage%2===0?zoomPage-1:zoomPage;
 return [left,left+1].filter(n=>n<current.count);
}
function largePosition(n){
 if(!current)return;zoomPage=n;
 const indices=largeIndices();
 $('#zoom-title').textContent=`MES Magazine · №${current.number}`;
 $('#zoom-level').textContent=`${Math.round(zoom*100)}%`;
 $('#zoom-caption').textContent=indices.length===2?`Страницы ${indices[0]+1}–${indices[1]+1} из ${current.count}`:`Страница ${indices[0]+1} из ${current.count}`;
 $('#zoom-prev').disabled=indices[0]===0;$('#zoom-next').disabled=indices.at(-1)>=current.count-1;
 for(const button of document.querySelectorAll('[data-page-mode]'))button.setAttribute('aria-pressed',String(Number(button.dataset.pageMode)===zoomMode));
 history.replaceState(null,'',`#issue=${current.id}&page=${zoomPage+1}&view=large&pages=${zoomMode}`);
}
function showZoom(page=activePage()){
 if(!flip||!current)return;zoomPage=Math.max(0,Math.min(current.count-1,page));zoom=1;
 if(!zoomDialog.open)zoomDialog.showModal();
 requestAnimationFrame(()=>{renderZoom();$('#zoom-scroll').scrollTo(0,0);});
}
function renderZoom(){
 if(!current||!zoomDialog.open)return;
 const start=zoomPage;destroyLargeBook();
 const stage=$('#zoom-scroll'),pageWidth=Math.max(100,Math.floor(Math.min((stage.clientWidth-48)/zoomMode,(stage.clientHeight-48)/1.414)*zoom));
 const pageHeight=Math.round(pageWidth*1.414),wrap=document.createElement('div'),book=document.createElement('div');
 wrap.className='large-book-wrap';wrap.style.width=(pageWidth*zoomMode)+'px';wrap.style.height=pageHeight+'px';book.id='large-book';wrap.append(book);$('#zoom-pages').replaceChildren(wrap);
 for(let i=0;i<current.count;i++){
  const page=document.createElement('div');page.className='archive-page';
  const image=document.createElement('img');image.src=current.pages[i];image.alt=`MES Magazine №${current.number}, страница ${i+1}`;image.draggable=false;page.append(image);book.append(page);
 }
 const instance=new St.PageFlip(book,{width:pageWidth,height:pageHeight,size:'fixed',showCover:true,usePortrait:zoomMode===1,autoSize:true,drawShadow:true,maxShadowOpacity:.22,flippingTime:matchMedia('(prefers-reduced-motion: reduce)').matches?1:750,mobileScrollSupport:true,startPage:start,useMouseEvents:zoom===1,showPageCorners:true});
 largeFlip=instance;
 instance.on('flip',e=>{if(largeFlip===instance)largePosition(e.data);});
 instance.on('init',()=>{if(largeFlip===instance)largePosition(instance.getCurrentPageIndex());});
 instance.loadFromHTML(book.querySelectorAll('.archive-page'));largePosition(instance.getCurrentPageIndex());
}
function zoomNavigate(d){
 if(!largeFlip||largeFlip.getState()!=='read')return;
 d>0?largeFlip.flipNext('bottom'):largeFlip.flipPrev('bottom');
}
function closeZoom(){
 destroyLargeBook();
 if(zoomFromDesk)closeReader();else{zoomDialog.close();if(flip){flip.turnToPage(zoomPage);updatePosition(activePage());}}
}
async function downloadWord(e){if(!current?.chunks||location.protocol==='file:')return;e.preventDefault();if(downloadInProgress)return;downloadInProgress=true;const issue=current;const a=$('#word-download');try{let received=0;const buffers=[];for(let i=0;i<issue.chunks.length;i++){a.textContent=`Подготовка оригинала… ${Math.round(i/issue.chunks.length*100)}%`;const r=await fetch(issue.chunks[i]);if(!r.ok)throw Error('download');const data=await r.arrayBuffer();received+=data.byteLength;buffers.push(data);}if(issue.bytes&&received!==issue.bytes)throw Error('size');const url=URL.createObjectURL(new Blob(buffers,{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));const link=document.createElement('a');link.href=url;link.download=issue.sourceName;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);a.textContent='Скачать оригинал ещё раз';}catch{a.textContent='Загрузка не удалась. Попробовать ещё раз';}finally{downloadInProgress=false;}}
$('#word-download').addEventListener('click',downloadWord);
document.addEventListener('click',e=>{const link=e.target.closest('[data-issue]');if(link){e.preventDefault();const pageElement=e.target.closest('[data-start-page]');const page=Number(pageElement?.dataset.startPage||link.dataset.startPage)||1;openIssue(link.dataset.issue,page,link.dataset.openLarge==='true');}});
for(const b of document.querySelectorAll('[data-period]'))b.addEventListener('click',()=>{period=b.dataset.period;for(const x of document.querySelectorAll('[data-period]')){x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));}catalogue();});
$('#search').addEventListener('input',catalogue);$('#close-reader').addEventListener('click',closeReader);reader.addEventListener('cancel',e=>{e.preventDefault();closeReader();});$('#previous').addEventListener('click',()=>navigate(-1));$('#next').addEventListener('click',()=>navigate(1));$('#page-form').addEventListener('submit',e=>{e.preventDefault();if(!flip)return;const n=Number($('#page-number').value)-1;if(Number.isInteger(n)&&n>=0&&n<current.count){nearPages(n);flip.turnToPage(n);updatePosition(activePage());}});$('#toggle-thumbs').addEventListener('click',()=>{const drawer=$('#thumb-drawer');drawer.hidden=!drawer.hidden;$('#toggle-thumbs').setAttribute('aria-pressed',String(!drawer.hidden));requestAnimationFrame(()=>buildBook(activePage()));});$('#thumb-drawer').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b&&flip){nearPages(Number(b.dataset.page));flip.turnToPage(Number(b.dataset.page));updatePosition(activePage());}});$('#zoom-button').addEventListener('click',()=>{zoomFromDesk=false;showZoom();});$('#close-zoom').addEventListener('click',closeZoom);zoomDialog.addEventListener('cancel',e=>{e.preventDefault();closeZoom();});$('#zoom-in').addEventListener('click',()=>{zoom=Math.min(3,zoom+.25);renderZoom();});$('#zoom-out').addEventListener('click',()=>{zoom=Math.max(.75,zoom-.25);renderZoom();});$('#zoom-prev').addEventListener('click',()=>zoomNavigate(-1));$('#zoom-next').addEventListener('click',()=>zoomNavigate(1));$('#fullscreen-button').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('.reader-shell').requestFullscreen();}catch{}requestAnimationFrame(()=>buildBook(activePage()));});document.addEventListener('keydown',e=>{if(!reader.open||e.target.matches('input'))return;if(e.key==='ArrowRight'){e.preventDefault();zoomDialog.open?zoomNavigate(1):navigate(1);}if(e.key==='ArrowLeft'){e.preventDefault();zoomDialog.open?zoomNavigate(-1):navigate(-1);}});addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(reader.open&&flip)buildBook(activePage());if(zoomDialog.open)renderZoom();},160);});
for(const button of document.querySelectorAll('[data-page-mode]'))button.addEventListener('click',()=>{zoomMode=Number(button.dataset.pageMode);renderZoom();$('#zoom-scroll').scrollTo(0,0);});
function route(){const hash=location.hash;if(hash.startsWith('#issue=')){const p=new URLSearchParams(hash.slice(1));if(p.get('pages')==='1'||p.get('pages')==='2')zoomMode=Number(p.get('pages'));openIssue(p.get('issue'),Number(p.get('page'))||1,p.get('view')==='large');}}
addEventListener('hashchange',route);desk();catalogue();route();
})();
