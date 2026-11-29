// Typing effect
const roles = ['Programmer', 'Digital Creator', 'Content Maker', 'Builder of Ideas'];
const typedEl = document.getElementById('typed');
let roleIdx = 0, charIdx = 0, deleting = false;

function tick() {
  const word = roles[roleIdx];
  typedEl.textContent = word.slice(0, charIdx);
  let delay = deleting ? 45 : 90;
  if (!deleting && charIdx === word.length) { delay = 1600; deleting = true; }
  else if (deleting && charIdx === 0) { deleting = false; roleIdx = (roleIdx + 1) % roles.length; delay = 400; }
  else { charIdx += deleting ? -1 : 1; }
  setTimeout(tick, delay);
}
tick();

// Reveal on scroll + animate skill bars
const observer = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visible');
    e.target.querySelectorAll('.bar i').forEach((bar) => {
      bar.style.width = bar.style.getPropertyValue('--w');
    });
    observer.unobserve(e.target);
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Mobile menu
const menuBtn = document.getElementById('menuBtn');
const menu = document.getElementById('menu');
menuBtn.addEventListener('click', () => menu.classList.toggle('open'));
menu.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => menu.classList.remove('open'))
);

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();
