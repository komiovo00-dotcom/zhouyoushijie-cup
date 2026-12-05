// Every match is derived from the opening draw and the confirmed decisions.
function nextMatch(draw, results) {
  const winners = results.map(r => r.winner);
  const losers = results.map(r => r.loser);
  const n = results.length;
  for (const [offset, size, label] of [[0, 16, '32 强'], [16, 8, '16 强'], [24, 4, '8 强']]) {
    if (n < offset + size) {
      const pool = offset === 0 ? draw : winners.slice(offset - size * 2, offset);
      const index = n - offset;
      return {pair: pool.slice(2 * index, 2 * index + 2), stage: label + ' · 第 ' + (index + 1) + ' / ' + size + ' 组'};
    }
  }
  const finals = [
    [winners[24], winners[25], '四强 · 胜者组第一场'],
    [winners[26], winners[27], '四强 · 胜者组第二场'],
    [losers[28], losers[29], '四强 · 败者组首轮'],
    [winners[28], winners[29], '四强 · 胜者组决赛'],
    [winners[30], losers[31], '四强 · 败者组决赛'],
    [winners[31], winners[32], '总决赛'],
    [winners[31], winners[32], '总决赛 · 加赛']
  ];
  if ((n === 34 && winners[33] === winners[31]) || n === 35) return {champion: winners[n - 1]};
  const [left, right, stage] = finals[n - 28];
  return {pair: [left, right], stage};
}

if (typeof module !== "undefined") module.exports = nextMatch;
