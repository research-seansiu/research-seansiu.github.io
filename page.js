const filters = document.querySelector('#filters');
const buttons = [...filters.querySelectorAll('[data-filter]')];
const list = document.querySelector('#projects');
const entries = [...list.querySelectorAll('article')];
const showAll = document.querySelector('#show-all');

function matches(entry, view) {
  if (view === 'selected') return entry.hasAttribute('data-selected');
  return view === 'all' || entry.dataset.topic === view;
}

function filterProjects(view) {
  list.dataset.view = view;
  for (const entry of entries) entry.hidden = !matches(entry, view);
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === view));
  }
  filters.querySelector('.note').hidden = view !== 'selected';
  const count = entries.filter(entry => !entry.hidden).length;
  filters.querySelector('[role="status"]').textContent = count + ' projects shown';
}

for (const button of buttons) {
  const view = button.dataset.filter;
  const count = entries.filter(entry => matches(entry, view)).length;
  button.textContent += ' (' + count + ')';
  button.addEventListener('click', () => filterProjects(view));
}
showAll.textContent = 'See all ' + entries.length + ' projects';
showAll.addEventListener('click', () => {
  filterProjects('all');
  filters.querySelector('[data-filter="all"]').focus({preventScroll: true});
});
filterProjects('selected');
filters.hidden = false;
