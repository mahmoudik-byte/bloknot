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
  showModal('<div class="voice-editor"><h2>Надиктовать дела</h2><p>Нажми микрофон на клавиатуре iPhone. Между делами говори «следующий пункт».</p><textarea id="voice-input" rows="4" aria-label="Текст диктовки" placeholder="Купить хлеб. По работе отправить отчёт."></textarea><button class="btn" id="voice-preview">Разобрать</button><div id="voice-rows"></div><p id="voice-status" role="status"></p><button class="btn gray" onclick="closeModal()">Закрыть</button></div>');
  const input=overlay.querySelector('#voice-input'), panel=overlay.querySelector('#voice-rows'), status=overlay.querySelector('#voice-status');
  input.oninput=()=>{panel.replaceChildren();status.textContent='';};
  overlay.querySelector('#voice-preview').onclick=()=>{
    const plan=voicePlan(input.value,lists,notes);
    panel.replaceChildren();
    if(!plan.length){status.textContent='Сначала введи или надиктуй дела.';return;}
    status.textContent='';
    const names=[...new Set([...lists.map(l=>l.name),...plan.map(x=>x.destination)])];
    for(const row of plan){
      const duplicate=row.kind==='add' && notes.some(n=>!n.done&&voiceKey(n.title||n.text)===voiceKey(row.title)&&lists.find(l=>l.id===n.listId)?.name===row.destination);
      const missing=row.kind!=='add'&&!row.matches.length;
      const verb={add:'Добавить',move:'Перенести',done:'Выполнить'}[row.kind];
      const card=document.createElement('fieldset');
      const listOptions=names.map(n=>`<option ${n===row.destination?'selected':''} value="${esc(n)}">${esc(n)}${lists.some(l=>l.name===n)?'':' (создать)'}</option>`).join('');
      card.innerHTML=`<legend>${verb}</legend><label class="voice-option"><input type="checkbox" data-use ${!missing&&!duplicate?'checked':''} ${missing?'disabled':''}> Сохранить</label>
        <p class="voice-source">${esc(row.source)}</p>${missing?'<p>Открытое дело с таким названием не найдено.</p>':''}
        ${duplicate?'<p>Такое дело уже есть.</p>':''}
        ${row.kind==='add'?`<label class="voice-field">Название дела<textarea data-title rows="3">${esc(row.title)}</textarea></label>`:
          row.matches.length?voiceSelect('Какое дело','data-target',(row.matches.length>1?'<option value="">Выбери запись</option>':'')+
            row.matches.map(n=>`<option value="${esc(n.id)}">${esc(lists.find(l=>l.id===n.listId)?.name||'')} · ${esc(n.title||n.text)}</option>`).join('')):''}
        ${row.kind!=='done'?voiceSelect('Список','data-list',listOptions):''}
        ${row.kind==='add'?`<div class="voice-split">
          <label class="voice-field" data-split-choice hidden>Где разделить<span class="voice-select"><select data-boundary aria-label="Где разделить"></select></span></label>
          <button type="button" class="btn gray" data-split hidden>Разделить на два</button>
          <button type="button" class="btn gray" data-merge hidden>Оставить одним делом</button>
        </div><div data-second hidden><label class="voice-field">Название второго дела<textarea data-second-title rows="3"></textarea></label>
          ${voiceSelect('Список второго дела','data-second-list',listOptions)}</div>`:''}`;
      if(row.kind==='add') bindVoiceSplit(card);
      panel.append(card);
    }
    const save=document.createElement('button');save.className='btn';save.textContent='Сохранить выбранное';panel.append(save);
    save.onclick=async()=>{
      const edits=[...panel.querySelectorAll('fieldset')].flatMap((card,i)=>{
        if(!card.querySelector('[data-use]').checked)return [];
        const row=plan[i];
        const edit={...row,title:card.querySelector('[data-title]')?.value.trim()||'', target:card.querySelector('[data-target]')?.value, list:card.querySelector('[data-list]')?.value};
        const second=card.querySelector('[data-second]:not([hidden])');
        if(!second)return [edit];
        return [edit,{...edit,title:second.querySelector('[data-second-title]').value.trim(),list:second.querySelector('[data-second-list]').value}];
      });
      if(!edits.length || edits.some(r=>r.kind==='add'?!r.title:!r.target)){status.textContent='Проверь выбранные дела и названия.';return;}
      save.disabled=true;
      try{const changed=await applyVoicePlan(edits); syncSoon();closeModal();await render();toast(changed?'Сохранено: '+changed:'Эти дела уже есть');}
      catch(e){status.textContent=e.message||'Не удалось сохранить';save.disabled=false;}
    };
  };
}
function voiceSelect(label,attribute,options){
  return `<label class="voice-field">${label}<span class="voice-select"><select ${attribute} aria-label="${label}">${options}</select></span></label>`;
}
function bindVoiceSplit(card){
  const title=card.querySelector('[data-title]'), list=card.querySelector('[data-list]');
  const second=card.querySelector('[data-second]'), secondTitle=second.querySelector('[data-second-title]');
  const split=card.querySelector('[data-split]'), merge=card.querySelector('[data-merge]');
  const choose=card.querySelector('[data-split-choice]'), boundary=choose.querySelector('select');
  let points=[], joiner='';
  function refresh(){
    points=[...title.value.matchAll(/\s+и\s+/giu)].filter(m=>title.value.slice(0,m.index).trim()&&title.value.slice(m.index+m[0].length).trim());
    split.hidden=!second.hidden||!points.length;
    choose.hidden=split.hidden||points.length===1;
    if(choose.hidden)return;
    boundary.replaceChildren(...points.map((m,i)=>{
      const left=title.value.slice(0,m.index).slice(-32).trimStart();
      const right=title.value.slice(m.index+m[0].length).slice(0,32).trimEnd();
      return new Option(left+' | '+right,String(i));
    }));
  }
  title.addEventListener('input',refresh);
  split.onclick=()=>{
    const point=points[boundary.value]||points[0];
    if(!point)return;
    joiner=point[0];
    secondTitle.value=title.value.slice(point.index+joiner.length);
    title.value=title.value.slice(0,point.index);
    second.querySelector('[data-second-list]').value=list.value;
    second.hidden=false;
    merge.hidden=false;
    refresh();
    merge.focus();
  };
  merge.onclick=()=>{
    title.value+=joiner+secondTitle.value;
    second.hidden=true;
    merge.hidden=true;
    refresh();
    title.focus();
  };
  refresh();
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
