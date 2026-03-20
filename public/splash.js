import { requestExpandedMode } from '@devvit/web/client';

var list = document.getElementById('leaderboard-list');
var playBtn = document.getElementById('play-btn');

// Fetch and render leaderboard
async function loadLeaderboard() {
  try {
    var res = await fetch('/api/leaderboard');
    if (!res.ok) return;
    var data = await res.json();

    if (!data.entries || data.entries.length === 0) {
      list.innerHTML = '<li class="empty">No scores yet. Be the first!</li>';
      return;
    }

    list.innerHTML = data.entries
      .map(function (e, i) {
        return '<li>' +
          '<span class="rank">' + (i + 1) + '.</span>' +
          '<span class="name">' + escapeHtml(e.username) + '</span>' +
          '<span class="score-val">' + formatScore(e.score) + 's</span>' +
          '</li>';
      })
      .join('');
  } catch (err) {
    list.innerHTML = '<li class="empty">Could not load leaderboard</li>';
  }
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatScore(seconds) {
  return seconds.toFixed(2);
}

// Navigate to game entrypoint using Devvit SDK (requires trusted click event)
playBtn.addEventListener('click', function (e) {
  requestExpandedMode(e, 'game');
});

loadLeaderboard();
