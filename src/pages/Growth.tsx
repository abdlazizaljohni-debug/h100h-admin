// ══════════════════════════════════════════════════════════════
//  h100h — النمو والمالية · 2026-11-30 · إضافة فقط
//  · عروض التجديد التلقائية (تبويب في التسويق)
//  · برنامج الدعوة (تبويب في التسويق)
//  · التقرير المالي الشهري + تصدير Excel (صفحة /finance)
//  · «انسخ الآن» في تبويب النسخ الاحتياطية
//  كلها تعتمد على 22-growth-pack.sql — قبل تشغيله تظهر رسالة توضيحية بدل الخطأ.
// ══════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { Title, useNotify } from 'react-admin';
import {
  Box, Card, CardContent, Typography, Grid, TextField, Button, Switch, FormControlLabel, Alert, Chip,
  Table, TableHead, TableRow, TableCell, TableBody, LinearProgress, Skeleton, MenuItem, Select, Stack, Divider,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import RefreshIcon from '@mui/icons-material/Refresh';
import { supabase } from '../supabaseClient';
import { statsRpc, MissingRpc } from '../adminStats';

const fmt = (n: unknown) => Number(n || 0).toLocaleString('ar-SA');
const sar = (n: unknown) => `${Number(n || 0).toLocaleString('ar-SA', { maximumFractionDigits: 2 })} ر.س`;
const dt = (s?: string | null) => (s ? new Date(s).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const PLAN_AR: Record<string, string> = { monthly: 'شهري', quarter: 'ربع سنوي', semi: 'نصف سنوي', annual: 'سنوي', referral: 'هدية دعوة' };
const CAT_AR: Record<string, string> = { student: 'طلاب', university: 'جامعيين', employee: 'موظفين' };
const STATUS_AR: Record<string, string> = { activated: 'مفعّلة', underpaid: 'أقل من السعر', needs_review: 'تحتاج مراجعة', error: 'خطأ', not_paid: 'غير مدفوعة' };
const NEED_SQL = 'شغّل ملف 22-growth-pack.sql في Supabase أولاً (SQL Editor) — بعدها تشتغل هذه الصفحة.';
const errMsg = (e: unknown) => (e instanceof MissingRpc ? NEED_SQL : e instanceof Error ? e.message : String(e));

/* ══════ عروض التجديد التلقائية ══════ */
type RenewCfg = { enabled: boolean; percent: number; before_days: number; after_days: number; valid_days: number; before_msg: string; after_msg: string };
const DEF_CFG: RenewCfg = { enabled: false, percent: 20, before_days: 3, after_days: 3, valid_days: 7, before_msg: '', after_msg: '' };

export const RenewalOffers = () => {
  const notify = useNotify();
  const [cfg, setCfg] = useState<RenewCfg | null>(null);
  const [exists, setExists] = useState(false);
  const [log, setLog] = useState<any | null>(null);
  const [preview, setPreview] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    (async () => {
      setErr(null);
      const { data } = await supabase.from('app_settings').select('value').eq('key', 'renewal_offers').maybeSingle();
      setExists(!!data);
      try { setCfg({ ...DEF_CFG, ...(data?.value ? JSON.parse(String(data.value)) : {}) }); } catch { setCfg(DEF_CFG); }
      try { setLog(await statsRpc('admin_renewal_log', { p_limit: 100 })); } catch (e) { setErr(errMsg(e)); }
    })();
  }, [tick]);

  const save = async (next: RenewCfg) => {
    setBusy('save');
    const value = JSON.stringify(next);
    const { error } = exists
      ? await supabase.from('app_settings').update({ value, updated_at: new Date().toISOString() }).eq('key', 'renewal_offers')
      : await supabase.from('app_settings').insert({ key: 'renewal_offers', value });
    setBusy('');
    if (error) { notify(error.message, { type: 'error' }); return false; }
    setCfg(next); setExists(true); notify('تم الحفظ ✅', { type: 'success' }); return true;
  };
  const runPreview = async () => {
    setBusy('preview');
    try { setPreview(await statsRpc('h100h_renewal_offers_run', { p_dry: true, p_force: false })); } catch (e) { notify(errMsg(e), { type: 'error' }); }
    setBusy('');
  };
  const runNow = async () => {
    if (!window.confirm('إرسال العروض الآن لكل من تنطبق عليه الشروط اليوم؟ (لا يُرسل لنفس الطالب مرتين)')) return;
    setBusy('run');
    try {
      const r: any = await statsRpc('h100h_renewal_offers_run', { p_dry: false, p_force: true });
      notify(`تم الإرسال: ${fmt(r.before)} قبل الانتهاء · ${fmt(r.after)} بعد الانتهاء`, { type: 'success' });
      setPreview(null); setTick((t) => t + 1);
    } catch (e) { notify(errMsg(e), { type: 'error' }); }
    setBusy('');
  };

  if (!cfg) return <LinearProgress />;
  const set = (k: keyof RenewCfg, v: any) => setCfg({ ...cfg, [k]: v });
  const num = (k: keyof RenewCfg, label: string, min: number, max: number) => (
    <TextField size="small" type="number" label={label} value={cfg[k] as number} inputProps={{ min, max, dir: 'ltr' }}
      onChange={(e) => set(k, Math.max(min, Math.min(max, Number(e.target.value) || min)))} sx={{ width: 150 }} />
  );
  return (
    <Grid container spacing={2}>
      <Grid item xs={12} md={7}>
        <Card><CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <Typography variant="h6" fontWeight={800}>عروض التجديد التلقائية</Typography>
            <FormControlLabel control={<Switch checked={cfg.enabled} disabled={!!busy} onChange={(e) => save({ ...cfg, enabled: e.target.checked })} />}
              label={cfg.enabled ? 'مفعّلة' : 'متوقفة'} />
          </Box>
          <Typography variant="body2" color="text.secondary" mb={2}>
            كل يوم الساعة 9:17 صباحاً: كل طالب ينتهي اشتراكه بعد عدد الأيام المحدد، أو انتهى قبلها، يوصله في «صندوق الرسائل» كود خصم شخصي لمرة واحدة.
            لا يُرسل لنفس الطالب مرتين لنفس الاشتراك، ولا يُرسل «بعد الانتهاء» لمن جدّد.
          </Typography>
          {err && <Alert severity="warning" sx={{ mb: 2 }}>{err}</Alert>}
          <Stack direction="row" gap={1.5} flexWrap="wrap" mb={2}>
            {num('percent', 'نسبة الخصم ٪', 1, 90)}
            {num('before_days', 'قبل الانتهاء بـ (أيام)', 1, 30)}
            {num('after_days', 'بعد الانتهاء بـ (أيام)', 1, 60)}
            {num('valid_days', 'صلاحية الكود (أيام)', 1, 60)}
          </Stack>
          <TextField fullWidth multiline minRows={4} size="small" label="رسالة «قبل الانتهاء»" value={cfg.before_msg} onChange={(e) => set('before_msg', e.target.value)} sx={{ mb: 1.5 }} />
          <TextField fullWidth multiline minRows={4} size="small" label="رسالة «بعد الانتهاء»" value={cfg.after_msg} onChange={(e) => set('after_msg', e.target.value)} />
          <Typography variant="caption" color="text.secondary" display="block" mt={1}>
            المتغيرات: {'{name}'} الاسم · {'{code}'} الكود · {'{percent}'} النسبة · {'{expiry}'} صلاحية الكود · {'{date}'} تاريخ انتهاء الاشتراك · {'{days}'} الأيام المتبقية · {'{link}'} رابط الاشتراك مع الكود
          </Typography>
          <Stack direction="row" gap={1} mt={2} flexWrap="wrap">
            <Button variant="contained" disabled={!!busy} onClick={() => save(cfg)}>{busy === 'save' ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}</Button>
            <Button variant="outlined" disabled={!!busy} onClick={runPreview}>{busy === 'preview' ? '…' : 'معاينة: كم طالب اليوم؟'}</Button>
            <Button color="warning" variant="outlined" disabled={!!busy} onClick={runNow}>{busy === 'run' ? 'جارٍ الإرسال…' : 'أرسل الآن'}</Button>
          </Stack>
          {preview && (
            <Alert severity="info" sx={{ mt: 2 }}>
              اليوم: <b>{fmt(preview.before)}</b> قبل الانتهاء · <b>{fmt(preview.after)}</b> بعد الانتهاء
              {(preview.sample || []).length > 0 && <> — مثل: {(preview.sample as any[]).slice(0, 5).map((s) => s.name || s.mob).join('، ')}</>}
            </Alert>
          )}
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} md={5}>
        <Card><CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <Typography variant="h6" fontWeight={800}>آخر العروض المرسلة</Typography>
            <Button size="small" startIcon={<RefreshIcon />} onClick={() => setTick((t) => t + 1)}>تحديث</Button>
          </Box>
          {log ? (
            <>
              <Stack direction="row" gap={1} mb={1.5}>
                <Chip label={`أُرسل: ${fmt(log.sent)}`} />
                <Chip color="success" label={`استُخدم: ${fmt(log.used)}${log.sent ? ` (${Math.round((log.used / log.sent) * 100)}٪)` : ''}`} />
              </Stack>
              <Box sx={{ maxHeight: 520, overflow: 'auto' }}>
                <Table size="small">
                  <TableHead><TableRow><TableCell>الطالب</TableCell><TableCell>النوع</TableCell><TableCell>الكود</TableCell><TableCell>استُخدم</TableCell></TableRow></TableHead>
                  <TableBody>
                    {(log.rows || []).map((r: any, i: number) => (
                      <TableRow key={i}>
                        <TableCell><div>{r.name || '—'}</div><Typography variant="caption" dir="ltr">{r.mob}</Typography></TableCell>
                        <TableCell><Chip size="small" variant="outlined" color={r.kind === 'before' ? 'primary' : 'secondary'} label={r.kind === 'before' ? 'قبل' : 'بعد'} /></TableCell>
                        <TableCell dir="ltr">{r.code}</TableCell>
                        <TableCell>{r.used ? '✅' : '—'}</TableCell>
                      </TableRow>
                    ))}
                    {!(log.rows || []).length && <TableRow><TableCell colSpan={4} align="center">لا توجد عروض مرسلة بعد</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </Box>
            </>
          ) : !err && <Skeleton height={120} />}
        </CardContent></Card>
      </Grid>
    </Grid>
  );
};

/* ══════ برنامج الدعوة ══════ */
export const Referrals = () => {
  const [d, setD] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [days, setDays] = useState<string>('7');
  const [daysExists, setDaysExists] = useState(false);
  const notify = useNotify();
  useEffect(() => {
    statsRpc('admin_referrals', { p_limit: 300 }).then(setD, (e) => setErr(errMsg(e)));
    supabase.from('app_settings').select('value').eq('key', 'referral_days').maybeSingle()
      .then(({ data }) => { if (data) { setDays(String(data.value)); setDaysExists(true); } });
  }, []);
  const saveDays = async () => {
    const n = Math.max(1, Math.min(60, Number(days) || 7));
    const { error } = daysExists
      ? await supabase.from('app_settings').update({ value: String(n), updated_at: new Date().toISOString() }).eq('key', 'referral_days')
      : await supabase.from('app_settings').insert({ key: 'referral_days', value: String(n) });
    if (error) notify(error.message, { type: 'error' }); else { setDays(String(n)); setDaysExists(true); notify('تم الحفظ ✅', { type: 'success' }); }
  };
  if (err) return <Alert severity="warning">{err}</Alert>;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12} md={4}>
        <Card><CardContent>
          <Typography variant="h6" fontWeight={800} mb={1}>برنامج الدعوة</Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            كل طالب عنده رابط دعوة في بوابته. لما يشترك زميله (بالدفع أو بتفعيل الإدارة) تُضاف أيام مجانية للداعي تلقائياً، ويوصله إشعار في صندوق الرسائل.
            الدعوة تُقبل للحسابات الجديدة فقط (أقل من 30 يوماً)، ومرة واحدة لكل طالب.
          </Typography>
          <Stack direction="row" gap={1} alignItems="center">
            <TextField size="small" type="number" label="أيام المكافأة" value={days} onChange={(e) => setDays(e.target.value)} inputProps={{ min: 1, max: 60, dir: 'ltr' }} sx={{ width: 140 }} />
            <Button variant="contained" onClick={saveDays}>حفظ</Button>
          </Stack>
          <Divider sx={{ my: 2 }} />
          {d ? (
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip label={`دعوات: ${fmt(d.total)}`} /><Chip color="success" label={`اشتركوا: ${fmt(d.rewarded)}`} />
              {d.total > 0 && <Chip variant="outlined" label={`التحويل: ${Math.round((d.rewarded / d.total) * 100)}٪`} />}
            </Stack>
          ) : <Skeleton />}
          {d && (d.top || []).length > 0 && (
            <>
              <Typography fontWeight={800} mt={2} mb={1}>🏆 أكثر الطلاب دعوة</Typography>
              {(d.top as any[]).map((t, i) => (
                <Box key={t.mob} display="flex" justifyContent="space-between" py={0.5}>
                  <span>{i + 1}. {t.name || t.mob}</span><b>{fmt(t.rewarded)} / {fmt(t.invited)}</b>
                </Box>
              ))}
            </>
          )}
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} md={8}>
        <Card><CardContent>
          <Typography variant="h6" fontWeight={800} mb={1}>سجل الدعوات</Typography>
          {!d ? <LinearProgress /> : (
            <Box sx={{ maxHeight: 600, overflow: 'auto' }}>
              <Table size="small">
                <TableHead><TableRow><TableCell>التاريخ</TableCell><TableCell>الداعي</TableCell><TableCell>الزميل</TableCell><TableCell>المكافأة</TableCell></TableRow></TableHead>
                <TableBody>
                  {(d.rows || []).map((r: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{dt(r.created_at)}</TableCell>
                      <TableCell><div>{r.referrer_name || '—'}</div><Typography variant="caption" dir="ltr">{r.referrer_mob}</Typography></TableCell>
                      <TableCell><div>{r.referred_name || '—'}</div><Typography variant="caption" dir="ltr">{r.referred_mob}</Typography></TableCell>
                      <TableCell>{r.rewarded_at ? <Chip size="small" color="success" label={`+${r.reward_days} يوم`} /> : <Chip size="small" variant="outlined" label="بانتظار اشتراكه" />}</TableCell>
                    </TableRow>
                  ))}
                  {!(d.rows || []).length && <TableRow><TableCell colSpan={4} align="center">لا توجد دعوات بعد</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent></Card>
      </Grid>
    </Grid>
  );
};

/* ══════ التقرير المالي ══════ */
const monthStart = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}-01`;
const monthEnd = (y: number, m: number) => { const d = new Date(Date.UTC(y, m + 1, 0)); return d.toISOString().slice(0, 10); };
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

async function exportExcel(r: any, label: string) {
  const summary = [
    ['التقرير المالي — ركز وحل', label],
    ['من', r.from], ['إلى', r.to],
    ['الإيرادات (ر.س)', Number(r.revenue)], ['عدد الاشتراكات', Number(r.count)], ['باستخدام كوبون', Number(r.with_coupon)], ['دفعات فيها مشكلة', Number(r.problems)],
  ];
  const matrix = [['الفئة', 'الباقة', 'العدد', 'الإيراد (ر.س)'],
    ...(r.matrix || []).map((x: any) => [CAT_AR[x.cat] || x.cat, PLAN_AR[x.plan] || x.plan, Number(x.n), Number(x.total)])];
  const rows = [['التاريخ', 'رقم العملية', 'الجوال', 'الاسم', 'الصف', 'الفئة', 'الباقة', 'المبلغ (ر.س)', 'الكوبون', 'الحالة'],
    ...(r.rows || []).map((x: any) => [x.ts, x.id, x.mob, x.name || '', x.grade ?? '', CAT_AR[x.cat] || x.cat, PLAN_AR[x.plan] || x.plan || '', Number(x.amount), x.coupon || '', STATUS_AR[x.status] || x.status])];
  const months = [['الشهر', 'العدد', 'الإيراد (ر.س)'], ...(r.months || []).map((x: any) => [x.m, Number(x.n), Number(x.total)])];
  const name = `h100h-finance-${r.from}_${r.to}`;
  try {
    const XLSX_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
    const XLSX: any = await import(/* @vite-ignore */ XLSX_URL);
    const wb = XLSX.utils.book_new();
    const add = (aoa: any[][], title: string, widths: number[]) => {
      const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = widths.map((w) => ({ wch: w })); ws['!views'] = [{ RTL: true }];
      XLSX.utils.book_append_sheet(wb, ws, title);
    };
    add(summary, 'الملخص', [26, 22]);
    add(matrix, 'الفئات والباقات', [14, 14, 10, 14]);
    add(rows, 'العمليات', [17, 26, 13, 22, 6, 10, 11, 12, 12, 13]);
    add(months, 'آخر 12 شهر', [10, 10, 14]);
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.writeFile(wb, `${name}.xlsx`);
  } catch {
    // احتياط: CSV يفتح في Excel مباشرة
    const csv = '﻿' + rows.map((r2: any[]) => r2.map((c: any) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `${name}.csv`; a.click();
  }
}

export const FinancePage = () => {
  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${now.getMonth()}`);
  const [r, setR] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const options = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { v: `${d.getFullYear()}-${d.getMonth()}`, l: `${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}` };
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [y, m] = ym.split('-').map(Number);
  const label = `${MONTHS_AR[m]} ${y}`;
  useEffect(() => {
    setLoading(true); setErr(null);
    statsRpc('admin_finance_report', { p_from: monthStart(y, m), p_to: monthEnd(y, m) })
      .then(setR, (e) => setErr(errMsg(e))).finally(() => setLoading(false));
  }, [ym]); // eslint-disable-line react-hooks/exhaustive-deps

  const cats = ['student', 'university', 'employee'];
  const plans = Array.from(new Set(['monthly', 'quarter', 'semi', 'annual', ...((r?.matrix || []) as any[]).map((x) => x.plan)]));
  const cell = (c: string, p: string) => (r?.matrix || []).find((x: any) => x.cat === c && x.plan === p);
  const maxMonth = Math.max(1, ...((r?.months || []) as any[]).map((x) => Number(x.total)));
  return (
    <Box p={{ xs: 1.5, md: 3 }}>
      <Title title="التقرير المالي" />
      <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mb={2}>
        <Typography variant="h5" fontWeight={800}>التقرير المالي</Typography>
        <Stack direction="row" gap={1}>
          <Select size="small" value={ym} onChange={(e) => setYm(String(e.target.value))}>
            {options.map((o) => <MenuItem key={o.v} value={o.v}>{o.l}</MenuItem>)}
          </Select>
          <Button variant="contained" color="success" startIcon={<DownloadIcon />} disabled={!r || exporting}
            onClick={async () => { setExporting(true); await exportExcel(r, label); setExporting(false); }}>
            {exporting ? 'جارٍ التصدير…' : 'تصدير Excel'}
          </Button>
        </Stack>
      </Box>
      {err && <Alert severity="warning" sx={{ mb: 2 }}>{err}</Alert>}
      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {r && (
        <>
          <Grid container spacing={2} mb={2}>
            {[
              { t: 'الإيرادات', v: sar(r.revenue), c: '#047857' },
              { t: 'اشتراكات مدفوعة', v: fmt(r.count), c: '#4338CA' },
              { t: 'متوسط العملية', v: sar(r.count ? Number(r.revenue) / Number(r.count) : 0), c: '#7C3AED' },
              { t: 'بكوبون خصم', v: fmt(r.with_coupon), c: '#D97706' },
              { t: 'دفعات فيها مشكلة', v: fmt(r.problems), c: '#DC2626' },
            ].map((k) => (
              <Grid item xs={6} md key={k.t}>
                <Card><CardContent>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>{k.t}</Typography>
                  <Typography variant="h5" fontWeight={900} sx={{ color: k.c }}>{k.v}</Typography>
                </CardContent></Card>
              </Grid>
            ))}
          </Grid>
          <Grid container spacing={2}>
            <Grid item xs={12} md={7}>
              <Card><CardContent>
                <Typography variant="h6" fontWeight={800} mb={1}>الإيراد حسب الفئة والباقة — {label}</Typography>
                <Table size="small">
                  <TableHead><TableRow><TableCell>الباقة</TableCell>{cats.map((c) => <TableCell key={c} align="center">{CAT_AR[c]}</TableCell>)}<TableCell align="center">المجموع</TableCell></TableRow></TableHead>
                  <TableBody>
                    {plans.map((p) => {
                      const tot = cats.reduce((a, c) => a + Number(cell(c, p)?.total || 0), 0);
                      const n = cats.reduce((a, c) => a + Number(cell(c, p)?.n || 0), 0);
                      return (
                        <TableRow key={p}>
                          <TableCell sx={{ fontWeight: 700 }}>{PLAN_AR[p] || p}</TableCell>
                          {cats.map((c) => { const x = cell(c, p); return <TableCell key={c} align="center">{x ? <><b>{sar(x.total)}</b><br /><Typography variant="caption" color="text.secondary">{fmt(x.n)} اشتراك</Typography></> : '—'}</TableCell>; })}
                          <TableCell align="center"><b>{sar(tot)}</b><br /><Typography variant="caption" color="text.secondary">{fmt(n)}</Typography></TableCell>
                        </TableRow>
                      );
                    })}
                    <TableRow sx={{ '& td': { fontWeight: 900, borderTop: 2, borderColor: 'divider' } }}>
                      <TableCell>المجموع</TableCell>
                      {cats.map((c) => { const x = (r.by_cat || []).find((z: any) => z.cat === c); return <TableCell key={c} align="center">{sar(x?.total || 0)}</TableCell>; })}
                      <TableCell align="center">{sar(r.revenue)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
                {(r.coupons || []).length > 0 && (
                  <>
                    <Typography fontWeight={800} mt={2} mb={1}>الكوبونات المستخدمة</Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                      {(r.coupons as any[]).map((c) => <Chip key={c.coupon} variant="outlined" label={`${c.coupon}: ${fmt(c.n)} · ${sar(c.total)}`} />)}
                    </Stack>
                  </>
                )}
              </CardContent></Card>
            </Grid>
            <Grid item xs={12} md={5}>
              <Card><CardContent>
                <Typography variant="h6" fontWeight={800} mb={1.5}>آخر 12 شهر</Typography>
                {((r.months || []) as any[]).map((x) => (
                  <Box key={x.m} mb={1.2}>
                    <Box display="flex" justifyContent="space-between"><Typography variant="body2" fontWeight={700}>{MONTHS_AR[Number(x.m.slice(5)) - 1]} {x.m.slice(0, 4)}</Typography>
                      <Typography variant="body2"><b>{sar(x.total)}</b> · {fmt(x.n)}</Typography></Box>
                    <LinearProgress variant="determinate" value={(Number(x.total) / maxMonth) * 100} sx={{ height: 8, borderRadius: 4 }} />
                  </Box>
                ))}
                {!(r.months || []).length && <Typography color="text.secondary">لا توجد مدفوعات بعد</Typography>}
                <Divider sx={{ my: 1.5 }} />
                <Typography fontWeight={800} mb={1}>حالات الدفعات هذا الشهر</Typography>
                <Stack direction="row" gap={1} flexWrap="wrap">
                  {((r.by_status || []) as any[]).map((s) => <Chip key={s.status} size="small" color={s.status === 'activated' ? 'success' : ['underpaid', 'needs_review', 'error'].includes(s.status) ? 'error' : 'default'}
                    label={`${STATUS_AR[s.status] || s.status}: ${fmt(s.n)}`} />)}
                </Stack>
              </CardContent></Card>
            </Grid>
            <Grid item xs={12}>
              <Card><CardContent>
                <Typography variant="h6" fontWeight={800} mb={1}>العمليات ({fmt((r.rows || []).length)})</Typography>
                <Box sx={{ maxHeight: 520, overflow: 'auto' }}>
                  <Table size="small" stickyHeader>
                    <TableHead><TableRow><TableCell>التاريخ</TableCell><TableCell>الطالب</TableCell><TableCell>الفئة</TableCell><TableCell>الباقة</TableCell><TableCell>المبلغ</TableCell><TableCell>الكوبون</TableCell><TableCell>الحالة</TableCell></TableRow></TableHead>
                    <TableBody>
                      {((r.rows || []) as any[]).slice(0, 500).map((x) => (
                        <TableRow key={x.id}>
                          <TableCell sx={{ whiteSpace: 'nowrap' }} dir="ltr">{x.ts}</TableCell>
                          <TableCell><div>{x.name || '—'}</div><Typography variant="caption" dir="ltr">{x.mob}</Typography></TableCell>
                          <TableCell>{CAT_AR[x.cat] || x.cat}</TableCell>
                          <TableCell>{PLAN_AR[x.plan] || x.plan || '—'}</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>{sar(x.amount)}</TableCell>
                          <TableCell dir="ltr">{x.coupon || '—'}</TableCell>
                          <TableCell><Chip size="small" variant="outlined" color={x.status === 'activated' ? 'success' : ['underpaid', 'needs_review', 'error'].includes(x.status) ? 'error' : 'default'} label={STATUS_AR[x.status] || x.status} /></TableCell>
                        </TableRow>
                      ))}
                      {!(r.rows || []).length && <TableRow><TableCell colSpan={7} align="center">لا توجد عمليات في هذا الشهر</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </Box>
                {(r.rows || []).length > 500 && <Typography variant="caption" color="text.secondary">يظهر أول 500 — ملف Excel فيه الكل.</Typography>}
              </CardContent></Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

/* ══════ «انسخ الآن» في تبويب النسخ الاحتياطية ══════ */
export const BackupNow = ({ onDone }: { onDone?: () => void }) => {
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r: any = await statsRpc('h100h_run_backup', { p_keep_days: 3 });
      notify(`تم أخذ نسخة: ${fmt(r.rows)} صف من ${Object.keys(r.tables || {}).length} جدول (${r.seconds} ثانية)`, { type: 'success' });
      onDone?.();
    } catch (e) { notify(errMsg(e), { type: 'error' }); }
    setBusy(false);
  };
  return (
    <Alert severity="info" sx={{ mb: 2 }} action={<Button size="small" variant="contained" disabled={busy} onClick={go}>{busy ? 'جارٍ النسخ…' : 'انسخ الآن'}</Button>}>
      النسخ تُؤخذ تلقائياً كل يوم الساعة 3 فجراً داخل قاعدة البيانات، وتُحفظ آخر 3 أيام.
    </Alert>
  );
};

/* ══════ عرض محتوى النسخة الاحتياطية بشكل مرتب (2026-12-02) ══════ */
const TBL_AR: Record<string, string> = {
  students: 'الطلاب', questions: 'الأسئلة', curriculum_questions: 'أسئلة المنهج', exam_results: 'نتائج الاختبارات',
  payments: 'المدفوعات', pending_subs: 'الطلبات المعلقة', coupons: 'الكوبونات', plan_prices: 'الأسعار',
  app_settings: 'الإعدادات', subscription_keys: 'مفاتيح الاشتراك', staff_members: 'فريق العمل', admin_roles: 'المدراء',
  subjects: 'المواد', chat_messages: 'الرسائل', student_coach: 'المدرب الشخصي', referral_codes: 'أكواد الدعوة',
  referrals: 'الدعوات', renewal_offers: 'عروض التجديد', parent_codes: 'أكواد الأهل', subscriptions: 'الاشتراكات',
};
export const BackupStats = ({ stats }: { stats: Record<string, unknown> | null }) => {
  if (!stats) return <>-</>;
  const s = stats as any;
  if (s.error) return <Typography variant="caption" color="error">{String(s.error).slice(0, 160)}</Typography>;
  // الصيغة الجديدة {tables:{...}, rows, seconds, storage_mb} — والقديمة {students: 54, ...}
  const tables: Record<string, number> = s.tables && typeof s.tables === 'object' ? s.tables
    : Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === 'number')) as Record<string, number>;
  const list = Object.entries(tables).sort((a, b) => Number(b[1]) - Number(a[1]));
  const total = s.rows ?? list.reduce((a, [, v]) => a + Number(v || 0), 0);
  return (
    <Box sx={{ direction: 'rtl', textAlign: 'right' }}>
      <Typography variant="caption" fontWeight={800} color="text.primary" display="block" mb={0.5}>
        {fmt(total)} صف في {fmt(list.length)} جدول
        {s.seconds != null && <>، خلال {Number(s.seconds).toLocaleString('ar-SA')} ثانية</>}
        {s.storage_mb != null && <>، حجم كل النسخ المحفوظة {Number(s.storage_mb).toLocaleString('ar-SA')} ميجا</>}
      </Typography>
      <Box display="flex" flexWrap="wrap" gap={0.5}>
        {list.map(([k, v]) => (
          <Chip key={k} size="small" variant="outlined" sx={{ height: 22, fontSize: '0.72rem', opacity: Number(v) ? 1 : 0.55 }}
            label={`${TBL_AR[k] || k}: ${fmt(v)}`} />
        ))}
      </Box>
    </Box>
  );
};
