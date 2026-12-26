// Lays out the photo wall: rows of two and three on wide screens, one then two then two on phones, never a lonely photo at the end.
export function rows(n) {
  const wide = [], phone = []; let left = n, flip = false;
  while (left > 0) {
    if (left === 1) { wide.push('w12'); left = 0; } else if (left === 3) { wide.push('w4', 'w4', 'w4'); left = 0; } else {
      wide.push(...(flip ? ['w5', 'w7'] : ['w7', 'w5'])); flip = !flip; left -= 2;
      if (left === 3 || left > 4) { wide.push('w4', 'w4', 'w4'); left -= 3; }
    }
  }
  for (let i = 0; i < n; i++) phone.push(i % 5 === 0 || (i === n - 1 && i % 5 % 2 === 1) ? 'm2' : 'm1');
  return wide.map((w, i) => `${w} ${phone[i]}`);
}
