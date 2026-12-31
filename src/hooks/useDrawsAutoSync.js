import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useOnline } from '../utils/connection';

// The last list the server sent, to open the app without internet.
const DRAWS_KEY = 'pbts-draws';
const rememberDraws = (draws) => { try { localStorage.setItem(DRAWS_KEY, JSON.stringify(draws)); } catch { /* only a copy */ } };
const rememberedDraws = () => { try { return JSON.parse(localStorage.getItem(DRAWS_KEY)) || []; } catch { return []; } };

const normalizeAuthToken = (raw) => {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s || s === 'null' || s === 'undefined') return null;
  const t = /^bearer\s+/i.test(s) ? s.replace(/^bearer\s+/i, '').trim() : s;
  if (!t || t === 'null' || t === 'undefined') return null;
  if (t.split('.').length !== 3) return null;
  return t;
};

const buildDrawSignature = (draws) => {
  if (!Array.isArray(draws)) return '';

  // Keep signature focused on visibility/identity metadata.
  // Excludes remainingMs to avoid periodic re-renders without status changes.
  return draws
    .map((d) => [
      d?._id || '',
      d?.isActive ? '1' : '0',
      d?.isExpired ? '1' : '0',
      d?.draw_date || '',
      d?.closesAt || '',
      d?.isReopened ? '1' : '0',
      d?.ownReopenUntil || '',
      d?.updatedAt || '',
      d?.title || '',
      d?.category || '',
      d?.serialNo || '',
      d?.drawNo || '',
      d?.serialNoDisplay || '',
      d?.city || '',
    ].join('|'))
    .sort()
    .join('~');
};

export const useDrawsAutoSync = ({
  tokenCandidates = [],
  filterFn = null,
  pollMs = 30000,
  enabled = true,
}) => {
  const [draws, setDraws] = useState([]);
  const [loadingDraws, setLoadingDraws] = useState(false);

  const signatureRef = useRef('');
  const initializedRef = useRef(false);
  const online = useOnline();
  const tokenCandidatesRef = useRef(tokenCandidates);

  const tokenKey = (tokenCandidates || [])
    .map((x) => String(x ?? ''))
    .join('||');

  useEffect(() => {
    tokenCandidatesRef.current = tokenCandidates;
  }, [tokenKey]);

  const fetchDraws = useCallback(async ({ silent = true } = {}) => {
    if (!enabled) return;

    const authToken = (tokenCandidatesRef.current || []).map(normalizeAuthToken).find(Boolean);
    if (!authToken) {
      if (signatureRef.current !== '__NO_TOKEN__') {
        signatureRef.current = '__NO_TOKEN__';
        setDraws([]);
      }
      return;
    }

    if (!silent && !initializedRef.current) {
      setLoadingDraws(true);
    }

    const show = (allDraws) => {
      const filtered = typeof filterFn === 'function' ? allDraws.filter(filterFn) : allDraws;
      const nextSignature = buildDrawSignature(filtered);
      if (nextSignature !== signatureRef.current) {
        signatureRef.current = nextSignature;
        setDraws(filtered);
      }
    };

    try {
      const res = await axios.get('/api/v1/draws', {
        headers: { Authorization: `Bearer ${authToken}` },
        timeout: rememberedDraws().length ? 10000 : 0,
      });

      const allDraws = res.data.draws || res.data || [];
      rememberDraws(allDraws);
      show(allDraws);

      initializedRef.current = true;
    } catch (err) {
      // A slow or failed poll must not empty the draw list (that would drop the
      // selected draw mid-entry). Only clear it before the first successful load.
      if (!initializedRef.current && !err.response && rememberedDraws().length) {
        show(rememberedDraws());
      } else if (!initializedRef.current && signatureRef.current !== '__FETCH_ERROR__') {
        signatureRef.current = '__FETCH_ERROR__';
        setDraws([]);
      }
    } finally {
      setLoadingDraws(false);
    }
  }, [enabled, filterFn]);

  useEffect(() => {
    if (!enabled) return undefined;

    fetchDraws({ silent: false });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchDraws({ silent: true });
      }
    }, Math.max(3000, pollMs));

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchDraws({ silent: true });
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, fetchDraws, pollMs, tokenKey]);

  const wasOnlineRef = useRef(online);
  useEffect(() => {
    if (online && !wasOnlineRef.current) fetchDraws({ silent: true });
    wasOnlineRef.current = online;
  }, [online]);

  return {
    draws,
    loadingDraws,
    refetchDraws: fetchDraws,
  };
};
