import type { Standing, TournamentConfig } from '../types/tournament';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportWinnerPosterPng(
  config: TournamentConfig,
  standings: Standing[]
): Promise<void> {
  const width = 1600;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // White marble base
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FCFBF8');
  bgGrad.addColorStop(0.5, '#F6F4EF');
  bgGrad.addColorStop(1, '#EFECE4');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold marble veins
  ctx.strokeStyle = 'rgba(196, 154, 62, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 300 - 80, 0);
    ctx.bezierCurveTo(i * 280 + 120, 280, i * 320 - 120, 620, i * 260 + 180, height);
    ctx.stroke();
  }

  // Top magenta broadcast bar
  ctx.fillStyle = '#E6007E';
  ctx.fillRect(0, 0, width, 10);

  // Logos
  const [ceLogo, siesLogo] = await Promise.all([
    loadImage('/assets/aistudio/CEWHITE_cf95a697.png'),
    loadImage('/assets/aistudio/siess_0707fa31.jpeg'),
  ]);

  if (ceLogo) {
    ctx.drawImage(ceLogo, 64, 34, 130, 82);
  }
  if (siesLogo) {
    ctx.drawImage(siesLogo, 214, 36, 145, 78);
  }

  // Header text
  ctx.fillStyle = '#141416';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DEPARTMENT OF INFORMATION TECHNOLOGY PRESENTS', 390, 62);

  ctx.fillStyle = '#E6007E';
  ctx.font = 'bold 44px "Orbitron", sans-serif';
  ctx.fillText('COLLEGE CARNIVAL 2026', 390, 106);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B8860B';
  ctx.font = 'bold 28px "Rajdhani", sans-serif';
  ctx.fillText(`PRIZE POOL: ${config.prizePool}`, width - 64, 72);
  ctx.fillStyle = '#4B5563';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${config.eventDate}  ·  ${config.venue}`, width - 64, 104);
  ctx.textAlign = 'left';

  // Divider
  ctx.fillStyle = 'rgba(20, 20, 22, 0.12)';
  ctx.fillRect(64, 134, width - 128, 2);

  // Event Title
  ctx.fillStyle = '#141416';
  ctx.font = 'bold 48px "Bebas Neue", sans-serif';
  ctx.fillText(`${config.name.toUpperCase()} — FINAL STANDINGS`, 64, 194);

  // Podium top 3 cards
  const podium = standings.slice(0, 3);
  const podiumColors = [
    { border: '#D4AF37', badge: '#B8860B', label: 'CHAMPION #1' },
    { border: '#94A3B8', badge: '#64748B', label: 'RUNNER UP #2' },
    { border: '#CD7F32', badge: '#9A5B1F', label: '3RD PLACE #3' },
  ];

  podium.forEach((team, idx) => {
    const x = 64 + idx * 498;
    const y = 222;
    const w = 474;
    const h = 152;
    const style = podiumColors[idx];

    ctx.fillStyle = idx === 0 ? '#18181B' : '#FFFFFF';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = style.border;
    ctx.lineWidth = idx === 0 ? 4 : 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = style.badge;
    ctx.font = 'bold 16px "Rajdhani", sans-serif';
    ctx.fillText(style.label, x + 22, y + 32);

    ctx.fillStyle = idx === 0 ? '#FFFFFF' : '#111827';
    ctx.font = 'bold 30px "Rajdhani", sans-serif';
    ctx.fillText(`[${team.teamTag}] ${team.teamName}`, x + 22, y + 74);

    ctx.fillStyle = idx === 0 ? '#F472B6' : '#E6007E';
    ctx.font = 'bold 36px "JetBrains Mono", monospace';
    ctx.fillText(`${team.totalPoints} PTS`, x + 22, y + 124);

    ctx.fillStyle = idx === 0 ? '#D1D5DB' : '#4B5563';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `WWCD: ${team.chickenDinners}  |  KILLS: ${team.totalKills}`,
      x + 210,
      y + 122
    );
  });

  // Remaining standings (Ranks 4..18) in two crisp columns
  const rest = standings.slice(3, 18);
  const colWidth = 720;
  rest.forEach((team, i) => {
    const col = i < 8 ? 0 : 1;
    const row = i < 8 ? i : i - 8;
    const x = 64 + col * (colWidth + 32);
    const y = 406 + row * 54;

    ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(244,244,245,0.88)';
    ctx.fillRect(x, y, colWidth, 46);
    ctx.strokeStyle = 'rgba(20,20,22,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, colWidth, 46);

    ctx.fillStyle = '#E6007E';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText(`#${String(team.rank).padStart(2, '0')}`, x + 16, y + 30);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`[${team.teamTag}] ${team.teamName}`, x + 84, y + 30);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(
      `PL:${team.placementPoints}  KP:${team.killPoints}  `,
      x + colWidth - 110,
      y + 30
    );

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText(`${team.totalPoints} PTS`, x + colWidth - 16, y + 30);
    ctx.textAlign = 'left';
  });

  // Footer
  ctx.fillStyle = '#6B7280';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('POWERED BY COREEGIN  ·  SIES (NERUL) COLLEGE CARNIVAL 2026', 64, height - 26);

  const link = document.createElement('a');
  link.download = `BGMI_Carnival_2026_Standings.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
