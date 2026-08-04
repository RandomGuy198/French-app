import { getAnalytics } from '../lib/progress.js';
import { icons } from '../lib/icons.js';

const HEATMAP_COLORS = ['var(--gray-100)', '#c6e48b', '#7bc96f', '#239a3b', '#196127'];

function getIntensityLevel(count) {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  return 4;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderHeatmap(container, studyDays) {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const days = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push({
      date: d.toISOString().split('T')[0],
      count: studyDays.get(d.toISOString().split('T')[0]) || 0,
    });
  }

  const startDay = days[0].date;
  const startDate = new Date(startDay + 'T00:00:00');
  const startDow = startDate.getDay();

  const weeks = [];
  let currentWeek = [];

  for (let i = 0; i < startDow; i++) {
    currentWeek.push(null);
  }

  for (const day of days) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  let heatmapHTML = '<div class="heatmap-container">';
  heatmapHTML += '<div class="heatmap-labels">';
  heatmapHTML += '<div class="heatmap-header-spacer"></div>';
  for (const label of dayLabels) {
    heatmapHTML += `<div class="heatmap-day-label">${label}</div>`;
  }
  heatmapHTML += '</div>';
  heatmapHTML += '<div class="heatmap-grid">';

  for (const week of weeks) {
    heatmapHTML += '<div class="heatmap-week">';
    for (const day of week) {
      if (day === null) {
        heatmapHTML += '<div class="heatmap-cell" style="background:transparent"></div>';
      } else {
        const level = getIntensityLevel(day.count);
        const color = HEATMAP_COLORS[level];
        const isToday = day.date === todayStr;
        const borderStyle = isToday ? 'border:2px solid var(--indigo);' : '';
        heatmapHTML += `<div class="heatmap-cell" style="background:${color};${borderStyle}" title="${formatDate(day.date)}: ${day.count} activities"></div>`;
      }
    }
    heatmapHTML += '</div>';
  }

  heatmapHTML += '</div>';

  heatmapHTML += '<div class="heatmap-legend">';
  heatmapHTML += '<span class="heatmap-legend-label">Less</span>';
  for (let i = 0; i < 5; i++) {
    heatmapHTML += `<div class="heatmap-cell" style="background:${HEATMAP_COLORS[i]};width:10px;height:10px"></div>`;
  }
  heatmapHTML += '<span class="heatmap-legend-label">More</span>';
  heatmapHTML += '</div>';

  heatmapHTML += '</div>';

  container.innerHTML = heatmapHTML;
}

function renderCEFRBars(cefrProgress) {
  const levels = ['A0', 'A1', 'A2', 'B1', 'B2'];
  const badgeColors = {
    A0: { bg: '#ecfdf5', text: '#059669' },
    A1: { bg: '#eef2ff', text: '#4f46e5' },
    A2: { bg: '#f5f3ff', text: '#7c3aed' },
    B1: { bg: '#fef3c7', text: '#d97706' },
    B2: { bg: '#fce7f3', text: '#db2777' },
  };

  let html = '<div class="cefr-section">';
  html += '<div class="cefr-title">CEFR Progress</div>';
  html += '<div class="cefr-bars stagger">';

  for (const level of levels) {
    const data = cefrProgress[level] || { studied: 0, mastered: 0 };
    const total = data.studied || 1;
    const masteredPct = Math.round((data.mastered / total) * 100);
    const colors = badgeColors[level];

    html += `
      <div class="cefr-row">
        <div class="cefr-label">
          <span class="cefr-badge" style="background:${colors.bg};color:${colors.text}">${level}</span>
          <span class="cefr-count">${data.mastered} / ${data.studied}</span>
        </div>
        <div class="cefr-bar-bg">
          <div class="cefr-bar-fill" style="width:${masteredPct}%;background:${colors.text}"></div>
        </div>
      </div>
    `;
  }

  html += '</div></div>';
  return html;
}

export async function renderAnalytics(container) {
  const analytics = await getAnalytics();

  let html = '<div class="anim-fade-up">';

  html += '<div class="card mb-16">';
  html += '<div class="card-body">';
  html += '<div class="section-header"><span class="section-icon">' + icons.clock + '</span><span class="font-bold">Study Activity</span></div>';
  html += '<div id="heatmap-container"></div>';
  html += '</div></div>';

  html += '<div class="card mb-16">';
  html += '<div class="card-body">';
  html += '<div class="section-header"><span class="section-icon">' + icons.target + '</span><span class="font-bold">Overall Stats</span></div>';
  html += '<div class="stats-grid stagger">';
  html += `<div class="stat-card"><div class="stat-card-icon">${icons.book}</div><div class="stat-card-value">${analytics.totalReviewed}</div><div class="stat-card-label">Words Studied</div></div>`;
  html += `<div class="stat-card"><div class="stat-card-icon">${icons.clock}</div><div class="stat-card-value">${analytics.totalStudyDays}</div><div class="stat-card-label">Study Days</div></div>`;
  html += `<div class="stat-card"><div class="stat-card-icon">${icons.target}</div><div class="stat-card-value">${analytics.accuracy}%</div><div class="stat-card-label">Accuracy</div></div>`;
  html += `<div class="stat-card"><div class="stat-card-icon">${icons.fire}</div><div class="stat-card-value">${analytics.bestStreak}</div><div class="stat-card-label">Best Streak</div></div>`;
  html += '</div></div></div>';

  html += '<div class="card mb-16">';
  html += '<div class="card-body">';
  html += renderCEFRBars(analytics.cefrProgress);
  html += '</div></div>';

  html += '</div>';

  container.innerHTML = html;

  const heatmapContainer = container.querySelector('#heatmap-container');
  if (heatmapContainer) {
    renderHeatmap(heatmapContainer, analytics.studyDays);
  }
}
