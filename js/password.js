/* The names that open the site. Add one per line, in quotes, with a comma.
   Capitals and extra spaces don't matter. Anyone can read this list in the
   site's code, so use first names only. */
const NAMES = [
  'flowers',
  'emilka',
  'kicka',
  'sara',
  'alaa',
  'khalid',
  'fahmi',
  'laymoon',
  'shadin',
  'robin',
  'bahar',
  'ruru',
  'shamma',
  'esther',
  'domi',
  'flag',
  'mina',
  'ali',
  'abood',
  'amoor',
  'yusuf',
  'moey',
  'baru',
  'yolan',
  'kiki',
  'amelie',
  'martina',
  'jawaher',
  'pia',
  'buraq',
  'luca',
  'hiba',
  'haya',
  'gen',
  'amir',
  'bushra',
];

(function () {
  const KEY = 'fahmi-flowers', tidy = s => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const allowed = name => name !== '' && NAMES.some(n => tidy(n) === name);
  const open = () => allowed(sessionStorage.getItem(KEY) || '');
  const form = document.querySelector('#gate');
  if (!form) { if (!open()) location.replace('index.html'); return; }
  if (open()) { location.replace('flowers.html'); return; }
  const box = form.querySelector('input'), says = form.querySelector('p');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = tidy(box.value);
    if (allowed(name)) {
      sessionStorage.setItem(KEY, name);
      location.href = 'flowers.html';
      return;
    }
    says.textContent = 'Wrong password. Try again.';
    box.value = ''; box.focus();
    form.classList.remove('no'); void form.offsetWidth; form.classList.add('no');
  });
  box.addEventListener('input', () => { says.textContent = ''; });
})();
