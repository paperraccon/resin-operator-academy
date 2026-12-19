const steps = [
  { id: 'R-101', title: 'Осмотреть реактор R-101', hint: 'Найди реактор с маркировкой R-101 и открой его карточку.' },
  { id: 'P-301', title: 'Найти насос P-301', hint: 'Осмотри насосный агрегат с маркировкой P-301.' },
  { id: 'HV-11', title: 'Осмотреть клапан HV-11', hint: 'Найди клапан HV-11 и открой его карточку.' }
];

const style = document.createElement('style');
style.textContent = `
#mission-hud{position:absolute;z-index:4;top:94px;left:26px;width:min(330px,calc(100vw - 52px));padding:16px 18px;background:rgba(12,22,28,.92);border:1px solid #d6a35f88;border-top:2px solid #d6a35f;box-shadow:0 12px 35px #0006;pointer-events:none;display:none}
#mission-hud .mh-kicker{font:9px 'IBM Plex Mono';letter-spacing:1.5px;color:#d7aa6a}
#mission-hud h3{font:700 15px Manrope,Arial;margin:8px 0;color:#eef3f4}
#mission-hud p{font:11px/1.6 Manrope,Arial;color:#aebdc0;margin:0 0 12px}
#mission-hud .mh-count{font:10px 'IBM Plex Mono';color:#d7aa6a;margin-bottom:8px}
#mission-hud .mh-track{height:4px;background:#ffffff20;overflow:hidden}
#mission-hud .mh-fill{height:100%;width:0;background:#d6a35f;transition:width .25s}
#mission-hud .mh-toast{font:10px 'IBM Plex Mono';color:#e8c48d;margin-top:10px;min-height:14px}
#mission-hud.done{border-color:#79b98c}
#mission-hud.done .mh-kicker,#mission-hud.done .mh-count{color:#8ed0a1}
@media(max-width:700px){#mission-hud{top:76px;left:50%;transform:translateX(-50%);width:min(310px,calc(100vw - 28px));padding:12px 14px}#mission-hud h3{font-size:13px}#mission-hud p{font-size:10px}}
`;
document.head.append(style);

const hud = document.createElement('section');
hud.id = 'mission-hud';
hud.innerHTML = `
  <div class="mh-kicker">УЧЕБНАЯ МИССИЯ · 01</div>
  <h3>Знакомство с оборудованием</h3>
  <p class="mh-description"></p>
  <div class="mh-count"></div>
  <div class="mh-track"><div class="mh-fill"></div></div>
  <div class="mh-toast" aria-live="polite"></div>
`;
document.querySelector('#app').append(hud);

let active = false;
let current = 0;
let lastId = '';

const description = hud.querySelector('.mh-description');
const count = hud.querySelector('.mh-count');
const fill = hud.querySelector('.mh-fill');
const toast = hud.querySelector('.mh-toast');

function render(message = '') {
  const complete = current >= steps.length;
  hud.classList.toggle('done', complete);
  description.textContent = complete
    ? 'Миссия выполнена. Ты осмотрел три ключевых объекта реакторного цеха.'
    : steps[current].hint;
  count.textContent = complete ? '3 ИЗ 3 · ВЫПОЛНЕНО' : `${current} ИЗ ${steps.length} · ЦЕЛЕЙ ВЫПОЛНЕНО`;
  fill.style.width = `${(current / steps.length) * 100}%`;
  toast.textContent = message || (complete ? 'ОТЛИЧНАЯ РАБОТА · МИССИЯ ЗАВЕРШЕНА' : 'Найди объект и нажми «Осмотреть» или E.');
}

function start() {
  active = true;
  lastId = '';
  hud.style.display = 'block';
  render('Миссия началась. Найди первый объект.');
}

function stop() {
  active = false;
  hud.style.display = 'none';
}

document.querySelector('#enter')?.addEventListener('click', start);
document.querySelector('#back-menu')?.addEventListener('click', stop);

const idNode = document.querySelector('#item-id');
if (idNode) {
  new MutationObserver(() => {
    if (!active || current >= steps.length) return;
    const id = idNode.textContent.trim();
    if (!id || id === lastId) return;
    lastId = id;
    if (id === steps[current].id) {
      current += 1;
      window.dispatchEvent(new Event('roa-progress-change'));
      render(current >= steps.length
        ? 'Все цели выполнены!'
        : `Цель выполнена: ${steps[current - 1].id}. Следующая цель открыта.`);
    } else {
      toast.textContent = `Объект ${id} осмотрен. Текущая цель: ${steps[current].id}.`;
    }
  }).observe(idNode, { childList: true, characterData: true, subtree: true });
}

export function getMissionProgress() { return { current }; }
export function setMissionProgress(value = {}) {
  const next = Number(value.current);
  current = Number.isInteger(next) ? Math.max(0, Math.min(steps.length, next)) : 0;
  render();
}
