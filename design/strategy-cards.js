(() => {
 const byId = id => document.getElementById(id);
 const grid = byId('deck-grid');
 const template = byId('deck-template').content.querySelector('article');
 const fields = {
   type:['Type',28], name:['Card name',48], locked:['Locked when',60],
   free:['Free when',60], description:['Description']
 };
 const factory = {id:'one-task', diagram:'drawing'};
 for (const key of Object.keys(fields)) {
   const node = template.querySelector('[data-field="' + key + '"]');
   factory[key] = key === 'description' ? Array.from(node.children,p => p.textContent).join('\n\n') : node.textContent;
 }
 const artwork = {
   drawing:['Hand-drawn phone boxes', 'assets/strategy-focus.svg?v=5d4a20d5ab87', template.querySelector('img').alt],
   timeline:['Locked → Free timeline', 'assets/strategy-timeline.svg?v=aabf57246c39', 'A hatched locked period leads to an unshaded free period.'],
   overnight:['Night and day', 'assets/strategy-overnight.svg?v=b5129000dda9', 'A closed lock under a crescent moon and an open lock beneath the morning sun. Curved arrows show the daily cycle.'],
   alternating15:['15 minutes locked / 15 minutes free', 'assets/strategy-alternating.svg?v=9f2b55ccf0e9', 'Two equal intervals repeat: locked for 15 minutes, then free for 15 minutes.'],
   newBreath:['A New Breath — daily cycle', 'assets/strategy-new-breath.png?v=097dea3d0891', 'Three arrows label the timeline. First shaded interval: I lock my phone for 15 minutes. Clear interval: I can check messages for the next 15 minutes. Next shaded interval: I repeat this cycle throughout the day.'],
   manualBreak:['One-time weekend break', 'assets/strategy-manual-break.svg?v=ded9179fd202', 'Choose to lock the phone for a weekend break and open it whenever you choose.'],
   rest:['Rest — From nerves to peace', 'assets/strategy-rest.png?v=44f54fd06ab2', 'From nerves to peace. A jagged line settles into gentle waves as a closed padlock marks the start of a rest and an open padlock marks its end. I lock my phone when I need a rest.']
 };
 const storageKey = 'smart-phone-lock.strategyCards.v1';
 const goodNightDescription = 'One last check of my phone before bed usually turns into 1–3 hours.\n\nBut if I lock my phone away, there’s no more “last check.”';
 const defaultSelection = '96b91b85-af54-4925-bf56-6d6cf0f39f66';
 const defaultCards = [
   {
     id:'5c8917cc-17a9-4455-a3da-11f27838619a', name:'Good Night', type:'Period', diagram:'overnight',
     locked:'9:00 PM – 6:00 AM', free:'6:00 AM – 9:00 PM',
     description:goodNightDescription, goodNightCopyUpdated:true,
     x:-546.46875, y:160
   },
   {
     id:'3c21b13d-8d5f-4ff2-a3bd-b20af674cffd', name:'A New Breath', type:'Period', diagram:'newBreath',
     locked:'First 15 minutes', free:'Next 15 minutes',
     description:'A new rhythm for life in a digital world.\n\nSpend less time on smartphone without losing much access to it.',
     newBreathPictureUpdated:true, x:-393, y:166
   },
   {
     id:defaultSelection, name:'Rest', type:'Act', diagram:'rest',
     locked:'On the weekend', free:'When you want',
     description:'I will lock my smartphone when I’m tired of notifications popping up or feel nervous waiting for a reply.\n\nA long break from my phone helps me ease the tension.',
     restPictureUpdated:true, x:-200.46875, y:167
   }
 ];
 // Update cards that still use the previous published positions, preserving custom layouts.
 const previousPositions = new Map([
   [defaultCards[0].id, [400.53125, 39]],
   [defaultCards[1].id, [-857, 184]],
   [defaultCards[2].id, [29.53125, -267]]
 ]);
 const defaultFont = 'sketch';
 const selectionKey = storageKey + '.selection';
 const fontKey = 'smart-phone-lock.strategyFont';
 const fontPicker = byId('deck-font');
 const tools = byId('deck-tools');
 const toolsToggle = tools.querySelector('summary');
 function notifyPosterCards() {
   window.dispatchEvent(new CustomEvent('poster-cards-changed'));
 }
 function applyFont(value) {
   fontPicker.value = Array.from(fontPicker.options).some(option => option.value === value) ? value : defaultFont;
   const previous = document.body.dataset.deckFont;
   document.body.dataset.deckFont = fontPicker.value;
   if (previous && previous !== fontPicker.value) notifyPosterCards();
 }
 try { applyFont(localStorage.getItem(fontKey)); } catch { applyFont(defaultFont); }
 fontPicker.addEventListener('change', () => {
   applyFont(fontPicker.value);
   try { localStorage.setItem(fontKey, fontPicker.value); } catch { /* Use the font for this visit. */ }
 });
 let cards = defaultCards;
 let selectedId = defaultSelection;
 let editing = null;
 let drag = null;
 let removalId;
 let memoryOnly = false;

 function cardTitle(item) {
   return item.name.trim().toLowerCase();
 }

 function readDeck() {
   const data = localStorage.getItem(storageKey);
   if (data === null) return defaultCards;
   const deck = JSON.parse(data);
   if (!Array.isArray(deck) || !deck.every(item => item && typeof item.id === 'string' &&
     Object.keys(factory).every(field => typeof item[field] === 'string'))) throw Error('Invalid deck');
   // Earlier decks identify these cards by their titles; card IDs are specific to each browser.
   return deck.map(item => {
     const previous = previousPositions.get(item.id);
     if (previous && item.x === previous[0] && item.y === previous[1]) {
       const updated = defaultCards.find(card => card.id === item.id);
       item = {...item, x:updated.x, y:updated.y};
     }
     if (cardTitle(item) === 'good night' && !item.goodNightCopyUpdated) {
       return {...item, description:goodNightDescription, goodNightCopyUpdated:true};
     }
     if (cardTitle(item) === 'rest' && !item.restPictureUpdated) return {...item, diagram:'rest', restPictureUpdated:true};
     if (cardTitle(item) === 'a new breath' && !item.newBreathPictureUpdated) {
       return {...item, diagram:'newBreath', newBreathPictureUpdated:true};
     }
     return item;
   });
 }
 try {
   cards = readDeck();
   selectedId = sessionStorage.getItem(selectionKey) || selectedId;
 } catch {
   byId('deck-status').textContent = 'Your saved deck could not be loaded in this browser.';
 }


 function commit(change, appearanceChanged = true) {
   let latest;
   try { latest = memoryOnly ? cards : readDeck(); } catch { latest = cards; }
   cards = change(latest);
   try { localStorage.setItem(storageKey, JSON.stringify(cards)); }
   catch {
     memoryOnly = true;
     byId('deck-status').textContent = 'Browser storage is unavailable. Changes last for this visit.';
   }
   if (appearanceChanged) notifyPosterCards();
 }

 function select(id) {
   selectedId = id || '';
   try { sessionStorage.setItem(selectionKey, selectedId); } catch { /* Available for this visit. */ }
   for (const node of grid.children) node.classList.toggle('selected', node.dataset.id === selectedId);
   byId('deck-edit').disabled = !selectedId;
   byId('deck-edit').textContent = editing ? 'Done' : 'Edit card';
   byId('deck-add').hidden = byId('deck-delete').hidden = !!editing;
   byId('deck-delete').disabled = !selectedId;
   byId('deck-cancel').hidden = !editing;
   byId('block-tools').hidden = !editing;
   if (tools.hasAttribute('data-editing') !== Boolean(editing)) {
     tools.toggleAttribute('data-editing', Boolean(editing));
     tools.open = Boolean(editing);
   }
 }

 function position(node, x, y) {
   if (!grid.clientWidth) return;
   const dx = Math.max(-node.offsetLeft, Math.min(grid.clientWidth - node.offsetLeft - node.offsetWidth, x));
   const dy = Math.max(-node.offsetTop, Math.min(grid.clientHeight - node.offsetTop - node.offsetHeight, y));
   node.style.translate = dx + 'px ' + dy + 'px';
   return {x:dx,y:dy};
 }

 function setPicture(img, value) {
   const [,src,alt] = artwork[value];
   img.src = src;
   img.alt = alt;
 }

 function buildCard(item, writable = editing?.id === item.id) {
   const node = template.cloneNode(true);
   node.dataset.id = item.id;
   node.setAttribute('aria-label',item.name || 'New card');
   node.classList.toggle('long-title',item.name.length > 23);
   node.classList.toggle('editing',writable);
   for (const [key,[label,limit]] of Object.entries(fields)) {
     const region = node.querySelector('[data-field="' + key + '"]');
     if (writable) {
       const input = document.createElement(key === 'description' ? 'textarea' : 'input');
       input.name = key;
       input.setAttribute('aria-label',label);
       input.placeholder = label;
       input.required = true;
       if (limit) input.maxLength = limit;
       input.value = item[key];
       region.replaceChildren(input);
     } else if (key === 'description') {
       region.replaceChildren(...item.description.split(/\n+/).map(text => {
         const p = document.createElement('p');
         p.textContent = text;
         return p;
       }));
     } else region.textContent = item[key];
   }
   if (['rest', 'a new breath'].includes(cardTitle(item))) node.querySelector('.focus-card-scene figcaption').remove();
   const img = node.querySelector('img');
   const picture = Object.hasOwn(artwork,item.diagram) ? item.diagram : 'drawing';
   setPicture(img,picture);
   if (writable) {
     node.removeAttribute('title');
     const diagram = document.createElement('select');
     diagram.name = 'diagram';
     diagram.setAttribute('aria-label','Diagram');
     for (const [value,[label]] of Object.entries(artwork)) diagram.add(new Option(label,value));
     diagram.value = picture;
     diagram.onchange = () => setPicture(img,diagram.value);
     img.before(diagram);
   }
   if (writable || Array.isArray(item.blocks)) {
     strategyBlocks.mount(node,writable ? editing.blocks : item.blocks,writable);
   }
   return node;
 }

 // The poster uses the same artwork, saved text and block layouts as the deck.
 window.posterCardFaces = () => defaultCards.map(original => {
   const saved = cards.find(card => card.id === original.id) ||
     cards.find(card => cardTitle(card) === cardTitle(original));
   return buildCard(saved || original, false);
 });

 // Keep the live editor in place when another tab updates a different card.
 function render() {
   const shown = editing?.isNew ? [...cards,editing.item] : cards;
   const active = document.activeElement;
   const oldEditor = grid.querySelector('.editing');
   const nodes = shown.map(item => oldEditor && item.id === editing?.id && oldEditor.dataset.id === item.id ? oldEditor : buildCard(item));
   for (let i = 0; i < nodes.length; i++) {
     if (nodes[i] !== grid.children[i]) grid.insertBefore(nodes[i],grid.children[i] || null);
   }
   for (const node of [...grid.children]) if (!nodes.includes(node)) node.remove();
   if (oldEditor?.contains(active) && active.isConnected && document.activeElement !== active) active.focus({preventScroll:true});
   byId('deck-empty').hidden = !!shown.length;
   select(shown.some(item => item.id === selectedId) ? selectedId : shown[0]?.id);
   layout();
 }

 function layout() {
   // On smaller screens the flex layout has already positioned the cards for the available width.
   // Applying desktop offsets there can collapse multiple cards onto the same edge.
   const canFitPublishedOffsets = [...grid.children].every(node => {
     const published = defaultCards.find(card => card.id === node.dataset.id);
     return !published || node.offsetLeft + published.x >= -1;
   });
   for (const node of grid.children) {
     const item = cards.find(item => item.id === node.dataset.id);
     const published = defaultCards.find(card => card.id === node.dataset.id);
     const useFlow = !canFitPublishedOffsets && published && item?.x === published.x && item?.y === published.y;
     if (node !== drag?.node) position(node, !useFlow && Number.isFinite(item?.x) ? item.x : 0, !useFlow && Number.isFinite(item?.y) ? item.y : 0);
     const desc = node.querySelector('.focus-card-description');
     if (desc) desc.classList.toggle('scrollable',desc.scrollHeight > desc.clientHeight + 1);
   }
 }
 new ResizeObserver(layout).observe(grid);
 function selectedNode() { return grid.querySelector('.selected'); }

 function startEdit(isNew) {
   const item = isNew ? {...factory,id:crypto.randomUUID(),name:'',description:'',restPictureUpdated:true,newBreathPictureUpdated:true} : cards.find(item => item.id === selectedId);
   if (!item) return;
   const initialBlocks = item.blocks || (isNew
     ? [{kind:'heading',y:0,h:24},{kind:'sticker',y:24,h:50},{kind:'description',y:74,h:26}]
       .map(b=>({...b,id:b.kind,x:0,w:100}))
     : strategyBlocks.initial(selectedNode()));
   editing = {id:item.id,item,isNew,previous:selectedId,initialBlocks,blocks:structuredClone(initialBlocks)};
   selectedId = item.id;
   render();
   selectedNode().scrollIntoView({block:'nearest'});
   const input = selectedNode().querySelector('[name=name]');
   (input || byId('block-add')).focus({preventScroll:true});
   input?.select();
 }
 function finishEdit(save) {
   if (!editing) return;
   const {id,isNew,previous} = editing;
   if (save) {
     const changes = {};
     for (const input of selectedNode().querySelectorAll('[name]')) {
       const value = input.value.trim();
       input.setCustomValidity(value ? '' : 'Enter some text.');
       if (!input.reportValidity()) return;
       if (isNew || value !== editing.item[input.name]) changes[input.name] = value;
     }
     if (isNew && !changes.name && !editing.item.name) changes.name = 'Untitled card';
     const {initialBlocks,blocks} = editing;
     const changed = blocks.filter(b=>JSON.stringify(b)!==JSON.stringify(initialBlocks.find(old=>old.id===b.id)));
     const removed = initialBlocks.filter(old=>!blocks.some(b=>b.id===old.id));
     function applyChanges(item) {
       const next = {...item,...changes};
       if (cardTitle(next) === 'good night') next.goodNightCopyUpdated = true;
       if (changed.length || removed.length) {
         const merged = new Map((item.blocks || initialBlocks).map(b=>[b.id,b]));
         for (const b of removed) merged.delete(b.id);
         for (const b of changed) merged.set(b.id,b);
         next.blocks = [...merged.values()];
       }
       return next;
     }
     commit(deck => isNew ? [...deck,applyChanges(editing.item)] : deck.map(item => item.id === id ? applyChanges(item) : item));
   } else if (isNew) selectedId = previous;
   editing = null;
   render();
   (selectedNode() || toolsToggle).focus({preventScroll:true});
 }
 byId('deck-add').onclick = () => startEdit(true);
 byId('deck-edit').onclick = () => editing ? finishEdit(true) : startEdit(false);
 byId('deck-cancel').onclick = () => finishEdit(false);

 const removal = byId('deck-removal');
 function dismissTools(event) {
   if (tools.open && !editing && !removal.open && !tools.contains(event.target)) tools.open = false;
 }
 document.addEventListener('pointerdown', dismissTools);
 document.addEventListener('focusin', dismissTools);
 tools.addEventListener('keydown', event => {
   if (event.key !== 'Escape' || !tools.open || editing) return;
   tools.open = false;
   toolsToggle.focus({preventScroll:true});
   event.preventDefault();
 });
 byId('deck-delete').onclick = () => {
   const item = cards.find(item => item.id === selectedId);
   if (!item) return;
   removalId = item.id;
   byId('deck-removal-card').textContent = 'Remove “' + item.name + '” from your deck?';
   removal.returnValue = 'cancel';
   removal.showModal();
 };
 removal.addEventListener('close', () => {
   if (removal.returnValue !== 'delete') return;
   const index = cards.findIndex(item => item.id === removalId);
   commit(deck => deck.filter(item => item.id !== removalId));
   selectedId = cards[Math.min(index,cards.length - 1)]?.id || '';
   render();
   tools.open = false;
   (selectedNode() || toolsToggle).focus({preventScroll:true});
 });

 window.addEventListener('storage', event => {
   if (event.key === fontKey || event.key === null) applyFont(event.newValue);
   if (event.key !== storageKey && event.key !== null) return;
   try { cards = readDeck(); } catch { return; }
   if (editing && !editing.isNew && !cards.some(item => item.id === editing.id)) {
     editing = null;
     byId('deck-status').textContent = 'The card being edited was deleted in another tab.';
   }
   render();
   notifyPosterCards();
 });

 grid.addEventListener('focusin', event => {
   const node = event.target.closest('.focus-card');
   if (node && !editing) select(node.dataset.id);
 });
 grid.addEventListener('pointerdown', event => {
   const node = event.target.closest('.focus-card');
   if (!node || editing || drag || !event.isPrimary || event.button !== 0) return;
   select(node.dataset.id);
   if (event.target.closest('.scrollable') || (event.pointerType === 'touch' && !event.target.closest('.focus-card-heading'))) return;
   event.preventDefault();
   node.focus({preventScroll:true});
   const rect = node.getBoundingClientRect();
   drag = {node,id:event.pointerId,px:event.clientX-rect.left,py:event.clientY-rect.top};
   node.setPointerCapture(event.pointerId);
   node.classList.add('dragging');
 });
 grid.addEventListener('pointermove', event => {
   if (event.pointerId !== drag?.id) return;
   const {node,px,py} = drag;
   const bounds = grid.getBoundingClientRect();
   drag.pos = position(node,event.clientX-px-bounds.left-node.offsetLeft,event.clientY-py-bounds.top-node.offsetTop);
 });
 function savePosition(id,pos) { commit(deck => deck.map(item => item.id === id ? {...item,...pos} : item), false); }
 grid.addEventListener('lostpointercapture', event => {
   if (event.pointerId !== drag?.id) return;
   drag.node.classList.remove('dragging');
   if (drag.pos) savePosition(drag.node.dataset.id,drag.pos);
   drag = null;
 });
 grid.addEventListener('keydown', event => {
   if (editing) {
     if (event.key === 'Escape') finishEdit(false);
     else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) finishEdit(true);
     else return;
   } else {
     const steps = {ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
     const node = event.target.closest('.focus-card');
     if (!node || (!steps[event.key] && event.key !== 'Home')) return;
     const [x,y] = (node.style.translate || '0px 0px').split(' ').map(parseFloat);
     const pos = event.key === 'Home' ? position(node,0,0) : position(node,x+steps[event.key][0],(y || 0)+steps[event.key][1]);
     if (pos) savePosition(node.dataset.id,pos);
   }
   event.preventDefault();
 });
 render();
})();
