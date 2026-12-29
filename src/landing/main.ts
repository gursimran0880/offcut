/** The landing page's working example: choose a caption, change it, and see it on the picture. */
import './landing.css';

const demo = document.querySelector<HTMLElement>('.demo')!;
const lines = [...demo.querySelectorAll('button')];
const pictures = [...demo.querySelectorAll('img')];
const input = demo.querySelector('input')!;
const burned = demo.querySelector('.burned')!;
const words = (line: HTMLElement) => line.querySelector('span')!;
let chosen = lines.length - 1;

function choose(index: number) {
  chosen = index;
  lines.forEach((line, i) => line.setAttribute('aria-pressed', String(i === index)));
  pictures.forEach((picture, i) => (picture.hidden = i !== index));
  input.value = burned.textContent = words(lines[index]!).textContent;
}

lines.forEach((line, i) => line.addEventListener('click', () => choose(i)));
input.addEventListener('input', () => {
  words(lines[chosen]!).textContent = burned.textContent = input.value;
});
// A browser may put back what was typed before a refresh, so start from the page's own words.
choose(chosen);
