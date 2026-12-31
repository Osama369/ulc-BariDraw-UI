// When the draw stops taking entries. An admin can reopen a closed draw until
// a later time; the server sends that as closesAt.
export const getDrawClosesAt = (draw) => {
  if (!draw) return null;
  const raw = draw.closesAt || draw.draw_date;
  const t = raw ? new Date(raw).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

export const isDrawExpired = (draw) => {
  if (!draw) return false;

  if (draw.isExpired === true) return true;

  if (typeof draw.remainingMs === 'number' && draw.remainingMs <= 0) return true;

  // The list may be hours old when there is no internet, so the clock decides too.
  const closesAt = getDrawClosesAt(draw);
  return closesAt != null && closesAt <= Date.now();
};

// Every draw dropdown: only draws that are open now. A closed draw comes back while it
// is reopened, by the admin or by the distributor on its Draws page.
export const isDrawOpen = (draw) => {
  return !!draw && (!!draw.isActive || !!draw.ownReopenUntil) && !isDrawExpired(draw);
};

// The draw the Sell screen starts with: the open one with the earliest date. A reopened
// old draw comes last, so new sale does not land in it by mistake.
export const firstOpenDraw = (draws) => {
  const time = (d) => new Date(d.draw_date).getTime();
  return draws.filter(isDrawOpen)
    .sort((a, b) => Number(!!a.isReopened) - Number(!!b.isReopened) || time(a) - time(b))[0] || null;
};

// The distributor's Draws page: open and closed draws.
// This hides only deactivated non-expired draws.
export const isDrawVisibleForHistory = (draw) => {
  return !!draw && (isDrawExpired(draw) || isDrawOpen(draw));
};

export const formatDrawOptionLabel = (draw, { includeStatus = true } = {}) => {
  if (!draw) return '';

  const title = (draw.title || 'Draw').trim();
  const isPakistan = String(draw.category || '').toUpperCase() === 'PAKISTAN';
  const serialNo = draw.serialNoDisplay || (draw.serialNo ? `0${draw.serialNo}`.slice(-2) : '');
  const drawNo = isPakistan && draw.drawNo ? String(draw.drawNo) : '';
  const city = (draw.city || '').trim();
  const dateText = draw.draw_date ? new Date(draw.draw_date).toLocaleDateString() : '';

  const idChunk = [
    serialNo ? `S#${serialNo}` : '',
    drawNo ? `D#${drawNo}` : '',
  ].filter(Boolean).join(' / ');

  const core = [
    idChunk ? `${title} (${idChunk})` : title,
    city,
    dateText,
  ].filter(Boolean).join(' - ');

  if (!includeStatus) return core;

  const statusText = isDrawExpired(draw)
    ? 'Closed'
    : (draw.isReopened ? 'Reopened' : (draw.isActive ? 'Active' : 'Inactive'));

  return `${core} (${statusText})`;
};
