/* Dictated text is previewed locally. Changes are committed together in IndexedDB. */
const voiceKey = text => String(text || '').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[«»"“”]/g,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
function voiceList(text) {
  const t = voiceKey(text).replace(/^срочно[\s,:—-]+/iu,'');
  if (/^(?:по работе|работа|рабочая задача)[\s,:—-]|(?:клиент|поставщик|накладн|отч[её]т)/iu.test(t)) return 'Работа';
  if (/^(?:идея|есть идея|запиши мысль|мысль)(?:\s|[:,—-]|$)/iu.test(t)) return 'Мысли и идеи';
  if (/купить|покупк|купи\s|за хлебом|в магазин/iu.test(t)) return /на будущее|потом|когда-нибудь|в будущем/iu.test(t) ? 'Покупки' : 'Список покупок';
  return 'Дела';
}
function voicePlan(raw, lists, notes) {
  const chunks=raw.replace(/(?:следующ(?:ее дело|ая задача)|следующий пункт)\s*[:,—-]?\s*/giu,'\n').trim().split(/(?:[;\n!?]+|\.(?:\s+|$)|(?:,\s*(?:и\s+)?|\s+и\s+)(?=(?:а\s+)?(?:ещ[её]\s+|затем\s+|потом\s+)?(?:по работе\s|идея[\s:,]|перенеси\s|отметь\s|купить\s|позвонить\s))|\s+(?:и\s+)?(?:следующ(?:ее дело|ая задача)|следующий пункт)\s*[:,—-]?\s*)/iu);
  return chunks.map(x=>x.replace(/^[\s,.:—-]+|[\s,.:—-]+$/g,'').replace(/^(?:а\s+)?(?:ещ[её]|затем)\s+/iu,'')).filter(Boolean).map(source=>{
    let title=source, kind='add', destination=voiceList(source);
    const move=source.match(/^перенеси\s+(.+?)\s+в\s+(.+)$/iu);
    const done=source.match(/^отметь\s+(.+?)\s+(?:как\s+)?(?:выполненн(?:ым|ой|ое)|сделанн(?:ым|ой|ое))$/iu);
    const urgent=/^срочно[\s,:—-]+/iu.test(title);
    if(move){kind='move';title=move[1];destination=move[2].replace(/[«»"]/g,'').trim();}
    else if(done){kind='done';title=done[1];}
    else {
      title=title.replace(/^срочно[\s,:—-]+/iu,'').replace(/^(?:по работе|работа|идея|мысль)[\s,:—-]+/iu,'').trim()||source;
    }
    const matches=notes.filter(n=>!n.done && voiceKey(n.title||n.text)===voiceKey(title));
    const dest=lists.find(l=>voiceKey(l.name)===voiceKey(destination));
    return {kind,title,urgent,destination:dest?.name||destination,matches,source};
  });
}
async function openVoiceCapture(){
  const [lists,notes]=await Promise.all([dbAll('lists'),dbAll('notes')]);
  showModal('<h2>Надиктовать дела</h2><p>Нажми микрофон на клавиатуре iPhone. Между делами говори «следующий пункт».</p><textarea id="voice-input" rows="4" aria-label="Текст диктовки" placeholder="Купить хлеб. По работе отправить отчёт."></textarea><button class="btn" id="voice-preview">Разобрать</button><div id="voice-rows"></div><p id="voice-status" role="status"></p><button class="btn gray" onclick="closeModal()">Закрыть</button>');
  const input=overlay.querySelector('#voice-input'), panel=overlay.querySelector('#voice-rows'), status=overlay.querySelector('#voice-status');
  input.oninput=()=>{panel.replaceChildren();status.textContent='';};
  overlay.querySelector('#voice-preview').onclick=()=>{
    const plan=voicePlan(input.value,lists,notes);
    panel.replaceChildren();
    if(!plan.length){status.textContent='Сначала введи или надиктуй дела.';return;}
    status.textContent='';
    const names=[...new Set([...lists.map(l=>l.name),...plan.map(x=>x.destination)])];
    for(const [i,row] of plan.entries()){
      const duplicate=row.kind==='add' && notes.some(n=>!n.done&&voiceKey(n.title||n.text)===voiceKey(row.title)&&lists.find(l=>l.id===n.listId)?.name===row.destination);
      const missing=row.kind!=='add'&&!row.matches.length;
      const verb={add:'Добавить',move:'Перенести',done:'Выполнить'}[row.kind];
      const card=document.createElement('fieldset');
      card.innerHTML=`<label><input type="checkbox" data-use ${!missing&&!duplicate?'checked':''} ${missing?'disabled':''}> ${verb}</label>
        <p>${esc(row.source)}</p>${missing?'<p>Открытое дело с таким названием не найдено.</p>':''}
        ${duplicate&&row.kind==='add'?'<p>Такое дело уже есть.</p>':''}
        ${row.kind==='add'?`<input data-title aria-label="Название дела" value="${esc(row.title)}">`:
          row.matches.length?`<select data-target aria-label="Какое дело">${row.matches.length>1?'<option value="">Выбери запись</option>':''}${row.matches.map(n=>`<option value="${esc(n.id)}">${esc(lists.find(l=>l.id===n.listId)?.name||'')} · ${esc(n.title||n.text)}</option>`).join('')}</select>`:''}
        ${row.kind!=='done'?`<select data-list aria-label="Список">${names.map(n=>`<option ${n===row.destination?'selected':''} value="${esc(n)}">${esc(n)}${lists.some(l=>l.name===n)?'':' (создать)'}</option>`).join('')}</select>`:''}`;
      panel.append(card);
    }
    const save=document.createElement('button');save.className='btn';save.textContent='Сохранить выбранное';panel.append(save);
    save.onclick=async()=>{
      const edits=[...panel.querySelectorAll('fieldset')].flatMap((card,i)=>{
        if(!card.querySelector('[data-use]').checked)return [];
        const row=plan[i];return [{...row,title:card.querySelector('[data-title]')?.value.trim()||'', target:card.querySelector('[data-target]')?.value, list:card.querySelector('[data-list]')?.value}];
      });
      if(!edits.length || edits.some(r=>r.kind==='add'?!r.title:!r.target)){status.textContent='Проверь выбранные дела и названия.';return;}
      save.disabled=true;
      try{const changed=await applyVoicePlan(edits); syncSoon();closeModal();await render();toast(changed?'Сохранено: '+changed:'Эти дела уже есть');}
      catch(e){status.textContent=e.message||'Не удалось сохранить';save.disabled=false;}
    };
  };
}
function applyVoicePlan(edits){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['lists','notes'],'readwrite'), ls=tx.objectStore('lists'), ns=tx.objectStore('notes');
    const lr=ls.getAll(), nr=ns.getAll();let count=0, failure='';
    nr.onsuccess=()=>{
      try{
        const all=lr.result, notes=nr.result, now=Date.now();
        for(const row of edits){
          let n;
          if(row.kind!=='add'){
            n=notes.find(x=>x.id===row.target);
            const old=row.matches.find(x=>x.id===row.target);
            if(!n||!old||n.done||n.updatedAt!==old.updatedAt)throw Error('Дело изменилось. Нажми «Закрыть» и открой разбор заново.');
          }
          if(row.kind!=='done'){
            let list=all.find(l=>voiceKey(l.name)===voiceKey(row.list));
            if(!list){list={id:uid(),name:row.list,type:'check',icon:'',categories:[],order:Math.max(-1,...all.map(l=>l.order||0))+1,createdAt:now,updatedAt:now};ls.add(list);all.push(list);}
            if(row.kind==='add'){
              if(notes.some(x=>!x.done&&x.listId===list.id&&voiceKey(x.title||x.text)===voiceKey(row.title)))continue;
              n={id:uid(),title:row.title,text:'',category:'',done:false,urgent:row.urgent,photos:[],remindAt:null,createdAt:now};notes.push(n);
            }else if(n.listId!==list.id){n.category='';}
            n.listId=list.id;
          }else{n.done=true;}
          n.updatedAt=Math.max(now,(n.updatedAt||0)+1);ns.put(n);count++;
        }
      }catch(e){failure=e.message;tx.abort();}
    };
    tx.oncomplete=()=>resolve(count);
    tx.onabort=()=>reject(Error(failure||'Не удалось сохранить дела'));
  });
}
