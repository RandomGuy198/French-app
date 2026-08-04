const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];

export function showConfetti(duration = 2000) {
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:10000';

  for (let i = 0; i < 50; i++) {
    const piece = document.createElement('div');
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const size = 6 + Math.random() * 6;
    const left = Math.random() * 100;
    const dx = (Math.random() - 0.5) * 200;
    const dy = 300 + Math.random() * 300;
    const rot = Math.random() * 720;
    const delay = Math.random() * 0.3;
    const dur = 0.6 + Math.random() * 0.6;

    piece.style.cssText = `
      position:absolute;left:${left}%;top:-10px;
      width:${size}px;height:${size}px;background:${color};
      border-radius:2px;
      --dx:${dx}px;--dy:${dy}px;--rot:${rot}deg;
      animation:confettiFall ${dur}s var(--ease-out) ${delay}s forwards;
    `;
    container.appendChild(piece);
  }

  document.body.appendChild(container);
  setTimeout(() => container.remove(), duration);
}

export function showLevelUp(newLevel) {
  showConfetti(3000);

  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position:fixed;top:0;left:0;width:100%;height:100%;
    display:flex;align-items:center;justify-content:center;
    background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);
    z-index:10001;
    animation:fadeIn 0.3s var(--ease-out);
    cursor:pointer;
  `;

  const content = document.createElement('div');
  content.style.cssText = `
    text-align:center;color:white;
    animation:scaleIn 0.5s var(--ease-spring);
  `;
  content.innerHTML = `
    <div style="font-size:4rem;margin-bottom:8px">🎉</div>
    <div style="font-size:2rem;font-weight:800;margin-bottom:8px">Level ${newLevel}!</div>
    <div style="font-size:1rem;opacity:0.8">Félicitations!</div>
  `;

  overlay.appendChild(content);
  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);

  setTimeout(() => overlay.remove(), 5000);
}
