'use strict';

function mountPartMaterials(getParts, partLabel) {
  const make = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const title = document.getElementById('detailTitle');
  const heading = make('div');
  heading.className = 'material-heading';
  const open = make('button', 'Part materials');
  open.type = 'button';
  open.setAttribute('aria-haspopup', 'dialog');
  const choice = make('span');
  choice.className = 'material-choice';
  choice.hidden = true;
  title.before(heading);
  heading.append(title, open, choice);

  const dialog = make('dialog');
  dialog.className = 'part-material-dialog';
  const label = make('h2', 'Part materials');
  label.id = 'part-materials-title';
  dialog.setAttribute('aria-labelledby', label.id);
  const close = make('button', 'Close');
  close.type = 'button';
  close.autofocus = true;
  close.onclick = () => dialog.close();
  const bar = make('div');
  bar.className = 'material-dialog-heading';
  bar.append(label, close);
  const search = make('input');
  search.type = 'search';
  search.placeholder = 'Find a part or material';
  search.setAttribute('aria-label', search.placeholder);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  const table = make('table');
  const head = table.createTHead().insertRow();
  for (const name of ['Part', 'Suggested material', 'Source']) {
    const cell = make('th', name);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  const empty = make('p', 'No matching parts.');
  const list = make('div');
  list.className = 'material-table-scroll';
  list.append(table, empty);
  dialog.append(bar, search, list);
  document.body.append(dialog);
  let selectedPart;

  function filter() {
    const term = search.value.toLowerCase().trim();
    let matches = 0;
    for (const row of body.rows) {
      row.hidden = !row.dataset.search.includes(term);
      if (!row.hidden) matches++;
    }
    empty.hidden = matches > 0;
  }
  search.addEventListener('input', filter);
  open.onclick = () => {
    body.replaceChildren();
    let currentRow;
    for (const part of getParts()) {
      const suggestion = suggestPartMaterial(part);
      if (!suggestion) continue;
      const row = body.insertRow();
      const cells = [partLabel(part), suggestion.material, suggestion.kind];
      row.dataset.search = cells.join(' ').toLowerCase();
      for (const value of cells) row.insertCell().textContent = value;
      if (part === selectedPart) {
        row.setAttribute('aria-current', 'true');
        currentRow = row;
      }
    }
    search.value = '';
    filter();
    dialog.showModal();
    list.scrollTop = 0;
    currentRow?.scrollIntoView({block: 'nearest'});
  };
  return (part, visible = true) => {
    selectedPart = part;
    open.hidden = !visible;
    const suggestion = part && suggestPartMaterial(part);
    choice.textContent = suggestion ? 'Suggested material · ' + suggestion.material : '';
    choice.hidden = !visible || !suggestion;
  };
}
