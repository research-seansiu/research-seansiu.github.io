'use strict';
const comparison = document.querySelector('.images');
const slider = comparison.querySelector('input');
function updateSplit() {
  const value = Number(slider.value);
  comparison.style.setProperty('--split', value + '%');
  comparison.querySelector('.left').hidden = value < 29;
  comparison.querySelector('.right').hidden = value > 73;
  slider.setAttribute('aria-valuetext', value + '% reference, ' + (100 - value) + '% reconstruction');
}
slider.addEventListener('input', updateSplit);
updateSplit();
