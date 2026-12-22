// Shared by every page

// Theme: light by day, dark from 7 pm to 6 am on the visitor's clock
const root = document.documentElement;
const metaTheme = document.querySelector('meta[name="theme-color"]');
function applyTheme(theme) {
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
    dispatchEvent(new Event('themechange'));
  }
  metaTheme.content = theme === 'dark' ? '#0e1117' : '#f3f4f7';
}
const byClock = () => { const h = new Date().getHours(); return h >= 19 || h < 6 ? 'dark' : 'light'; };
applyTheme(byClock());
setInterval(() => applyTheme(byClock()), 60000);
const body = document.body;
const motion = document.documentElement.classList.contains('motion');

// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
function setMenu(open) {
  body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open);
}
menuBtn.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
});
matchMedia('(min-width:1101px)').addEventListener('change', () => setMenu(false));
addEventListener('pageshow', () => setMenu(false));

// Header gets a background once you scroll
const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('stuck', scrollY > 20);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

if (motion) {
  // Stagger the entrance of everything visible when the page opens
  document.querySelectorAll('.in').forEach((el, i) => el.style.setProperty('--i', i));

  // Reveal the rest while scrolling
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('show'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.r').forEach(el => seen.observe(el));

  // Numbers count up
  document.querySelectorAll('[data-count]').forEach(el => {
    const end = +el.dataset.count, digits = (el.dataset.count.split('.')[1] || '').length, start = performance.now() + 350;
    (function tick(now) {
      const k = Math.min(1, Math.max(0, (now - start) / 1100));
      el.textContent = (end * (1 - (1 - k) ** 3)).toFixed(digits);
      if (k < 1) requestAnimationFrame(tick);
    })(performance.now());
  });

  // Project tiles tilt towards the mouse
  if (matchMedia('(hover: hover)').matches) document.querySelectorAll('.project').forEach(card => {
    card.addEventListener('pointermove', e => {
      const b = card.getBoundingClientRect();
      card.style.setProperty('--rx', ((0.5 - (e.clientY - b.top) / b.height) * 7).toFixed(2) + 'deg');
      card.style.setProperty('--ry', (((e.clientX - b.left) / b.width - 0.5) * 9).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  });

  // Typed job titles on the home page
  const typed = document.getElementById('typed');
  if (typed) {
    const words = ['Full Stack Developer', 'Game Developer', 'Gameplay Programmer', 'Full Stack & Game Developer'];
    let w = 0, n = 0, dir = 1;
    typed.textContent = '';
    (function type() {
      if (body.classList.contains('paused')) return setTimeout(type, 300);
      n += dir;
      typed.textContent = words[w].slice(0, n);
      let wait = dir > 0 ? 65 : 30;
      if (dir > 0 && n === words[w].length) { dir = -1; wait = 1900; }
      else if (dir < 0 && n === 0) { dir = 1; w = (w + 1) % words.length; wait = 300; }
      setTimeout(type, wait);
    })();
  }
}

// Copy email on the contact page
const copy = document.getElementById('copy');
copy?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.email);
    copy.textContent = 'Email copied';
  } catch {
    copy.textContent = 'Couldn’t copy';
  }
  setTimeout(() => { copy.textContent = 'Copy email'; }, 2000);
});

// Contact form: sent to FormSubmit (formsubmit.co) through a hidden frame, so the page never waits
// on their slow reply. FormSubmit emails the message to me.
const form = document.getElementById('mail-form');
if (form) {
  const status = document.getElementById('form-status');
  const send = document.getElementById('send');
  const frame = document.querySelector('.send-frame');
  let sending = false, timer;

  function done() {
    if (!sending) return;
    sending = false;
    clearTimeout(timer);
    form.reset();
    send.disabled = false;
    send.textContent = 'Submit';
    status.textContent = 'Thank you! Your message has been sent.';
    status.className = 'ok';
  }

  form.addEventListener('submit', () => {
    form._next.value = location.origin + location.pathname + '?sent=1';
    form._subject.value = `Portfolio: ${form.topic.value} from ${form.name.value}`;
    // FormSubmit stamps emails with its own UTC clock, so add the time in India as well
    form.elements['Sent at (India time)'].value = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
    }) + ' IST';
    sending = true;
    send.disabled = true;
    send.textContent = 'Sending…';
    status.textContent = '';
    status.className = '';
    timer = setTimeout(done, 3000); // the message is already on its way; don't keep the visitor waiting
  });
  frame.addEventListener('load', done);
}

// Red "Let's Talk" band: the highlighted word keeps changing
const swap = document.querySelector('.cta .swap');
if (swap && motion) {
  const words = ['a web app', 'a game', 'an AI idea', 'a prototype'];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    swap.classList.add('out');
    setTimeout(() => {
      swap.textContent = words[i = (i + 1) % words.length];
      swap.classList.remove('out');
    }, 280);
  }, 2400);
}

// Contact page: a topic chosen in the red band arrives already selected
const topicField = document.querySelector('#mail-form select[name="topic"]');
const askedTopic = new URLSearchParams(location.search).get('topic');
if (topicField && askedTopic && [...topicField.options].some(o => o.value === askedTopic)) {
  topicField.value = askedTopic;
  topicField.classList.add('picked');
}

// About page: the timeline line fills in as you scroll, and each step lights up when reached
const timeline = document.querySelector('.timeline');
if (timeline) {
  const steps = [...timeline.querySelectorAll('.step')];
  const update = () => {
    const box = timeline.getBoundingClientRect(), mark = innerHeight * 0.6;
    const p = Math.min(1, Math.max(0, (mark - box.top) / box.height));
    timeline.style.setProperty('--p', p.toFixed(3));
    steps.forEach(s => s.classList.toggle('lit', s.getBoundingClientRect().top + 24 < mark));
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}
