// Сторінка банки Rodionactive Art: 3D-перегляд і кнопка «Розмістити в сторіз».
import { mountCan, makeStory } from './art-can.js';

const data = JSON.parse(document.getElementById('art-data').textContent);
const stage = document.querySelector('[data-art-stage]');

// 3D замість статичної обкладинки (якщо WebGL недоступний — лишається картинка)
mountCan(stage, data.label, { accent: data.accent, dist: 9.6 })
  .then(() => stage.classList.add('is-3d'))
  .catch(err => console.warn('3D недоступне:', err));

// ---- сторіз ----
const btn = document.querySelector('[data-story]');
const dlg = document.querySelector('[data-story-dialog]');
const img = dlg.querySelector('img');
const share = dlg.querySelector('[data-share]');
const save = dlg.querySelector('[data-save]');
let file = null, url = null;

btn.addEventListener('click', async () => {
  btn.disabled = true;
  const label = btn.querySelector('b'); const was = label.textContent;
  label.textContent = 'Малюю картинку…';
  try {
    if (!file) {
      const canvas = await makeStory(data, data.label);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      file = new File([blob], `rodionactive-art-${data.slug}-story.png`, { type: 'image/png' });
      url = URL.createObjectURL(blob);
      img.src = url;
      save.href = url;
      save.download = file.name;
    }
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    share.hidden = !canShare;
    dlg.classList.toggle('no-share', !canShare);
    dlg.showModal();
  } catch (e) {
    console.error(e);
    alert('Не вдалося створити картинку. Спробуйте ще раз.');
  } finally {
    label.textContent = was; btn.disabled = false;
  }
});

// поділитися — окремим натисканням, бо браузери дозволяють share лише одразу після дії користувача
share.addEventListener('click', async () => {
  try {
    await navigator.share({ files: [file], title: `${data.name} — Rodionactive Art #${String(data.num).padStart(3, '0')}` });
    dlg.close();
  } catch (e) { /* користувач закрив меню — нічого страшного */ }
});
dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
