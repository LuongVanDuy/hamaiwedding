import { say } from './guest';

const box = document.querySelector<HTMLElement>('[data-countdown]');

if (box) {
  const target = Date.parse(box.dataset.countdown ?? '');
  const label = box.querySelector<HTMLElement>('[data-countdown-label]')!;
  const units = {
    days: box.querySelector<HTMLElement>('[data-unit="days"]')!,
    hours: box.querySelector<HTMLElement>('[data-unit="hours"]')!,
    minutes: box.querySelector<HTMLElement>('[data-unit="minutes"]')!,
    seconds: box.querySelector<HTMLElement>('[data-unit="seconds"]')!,
  };
  const pad = (value: number) => String(value).padStart(2, '0');
  let timer = 0;

  const tick = () => {
    const left = Math.max(0, target - Date.now());
    const seconds = Math.floor(left / 1000);
    units.days.textContent = pad(Math.floor(seconds / 86400));
    units.hours.textContent = pad(Math.floor((seconds % 86400) / 3600));
    units.minutes.textContent = pad(Math.floor((seconds % 3600) / 60));
    units.seconds.textContent = pad(seconds % 60);
    if (left === 0) {
      label.textContent = say('Ngày vui đã đến — cảm ơn {guest} đã chung vui[!| ạ!]');
      window.clearInterval(timer);
    }
  };

  if (Number.isFinite(target)) {
    timer = window.setInterval(tick, 1000);
    tick();
  }
}

export {};
