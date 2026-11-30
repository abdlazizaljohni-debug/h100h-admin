// ══════════════════════════════════════════════════════════════
//  h100h — جرس تنبيهات الإدارة · 2026-11-30 · إضافة
//  يظهر للمدير فقط: دفعة فيها مشكلة، طلب معلّق جديد، ضغط غير طبيعي، أخطاء كثيرة، فشل النسخ.
//  يتحدث كل دقيقة، ويطلع إشعار متصفح للتنبيهات الجديدة إذا سمحت بالإشعارات.
// ══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconButton, Badge, Popover, Box, Typography, Button, Divider, Chip, Tooltip } from '@mui/material';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import { supabase } from '../supabaseClient';
import { useAccess } from '../access';

type A = { id: number; kind: string; severity: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null };
const ICO: Record<string, string> = { payment: '💳', pending: '⏳', traffic: '📈', errors: '🐞', backup: '🗄️' };
const COLOR: Record<string, 'error' | 'warning' | 'info'> = { error: 'error', warning: 'warning', info: 'info' };
const ago = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  return m < 1 ? 'الآن' : m < 60 ? `قبل ${m} د` : m < 1440 ? `قبل ${Math.round(m / 60)} س` : `قبل ${Math.round(m / 1440)} يوم`;
};

export const AlertsBell = () => {
  const { isAdmin } = useAccess();
  const nav = useNavigate();
  const [rows, setRows] = useState<A[]>([]);
  const [unread, setUnread] = useState(0);
  const [off, setOff] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const seen = useRef<Set<number> | null>(null);

  const load = async () => {
    const { data, error } = await supabase.rpc('admin_alerts_list', { p_limit: 30 });
    if (error) { if (error.code === 'PGRST202' || /could not find/i.test(error.message)) setOff(true); return; }
    const list = ((data as any)?.rows || []) as A[];
    setRows(list); setUnread(Number((data as any)?.unread || 0));
    // إشعار متصفح للتنبيهات الجديدة فقط (ليس عند أول تحميل)
    const ids = new Set(list.map((a) => a.id));
    if (seen.current && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      list.filter((a) => !a.read_at && !seen.current!.has(a.id)).slice(0, 3)
        .forEach((a) => { try { new Notification(`${ICO[a.kind] || '🔔'} ${a.title}`, { body: a.body || '', tag: `h100h-${a.id}` }); } catch { /* */ } });
    }
    seen.current = ids;
  };
  useEffect(() => {
    if (!isAdmin) return;
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isAdmin || off) return null;
  const markAll = async () => { await supabase.rpc('admin_alerts_read', { p_id: null }); load(); };
  const open = async (a: A) => {
    if (!a.read_at) await supabase.rpc('admin_alerts_read', { p_id: a.id });
    setAnchor(null); load();
    if (a.link) nav(a.link);
  };
  const askNotif = () => { try { Notification.requestPermission(); } catch { /* */ } };
  return (
    <>
      <Tooltip title="التنبيهات">
        <IconButton color="inherit" onClick={(e) => setAnchor(e.currentTarget)} aria-label="التنبيهات">
          <Badge badgeContent={unread} color="error" max={99}><NotificationsActiveIcon /></Badge>
        </IconButton>
      </Tooltip>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { width: 380, maxWidth: 'calc(100vw - 24px)', maxHeight: 520, direction: 'rtl' } } }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" px={2} py={1.2}>
          <Typography fontWeight={800}>التنبيهات</Typography>
          <Box>
            {typeof Notification !== 'undefined' && Notification.permission === 'default' &&
              <Button size="small" onClick={askNotif}>فعّل إشعارات المتصفح</Button>}
            {unread > 0 && <Button size="small" onClick={markAll}>تعليم الكل كمقروء</Button>}
          </Box>
        </Box>
        <Divider />
        {rows.length === 0 && <Typography color="text.secondary" p={3} textAlign="center">لا توجد تنبيهات 👌</Typography>}
        {rows.map((a) => (
          <Box key={a.id} onClick={() => open(a)} sx={{ px: 2, py: 1.2, cursor: 'pointer', borderBottom: 1, borderColor: 'divider',
            bgcolor: a.read_at ? 'transparent' : 'action.hover', '&:hover': { bgcolor: 'action.selected' } }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography fontWeight={a.read_at ? 600 : 800} fontSize={14}>{ICO[a.kind] || '🔔'} {a.title}</Typography>
              <Chip size="small" variant="outlined" color={COLOR[a.severity] || 'default'} label={ago(a.created_at)} />
            </Box>
            {a.body && <Typography variant="body2" color="text.secondary" mt={0.3}>{a.body}</Typography>}
          </Box>
        ))}
      </Popover>
    </>
  );
};
