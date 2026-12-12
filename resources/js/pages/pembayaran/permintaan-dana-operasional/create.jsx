import { MenuAction } from '@/components/menu-action';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    FileText,
    Info,
    Loader2,
    Plus,
    Receipt,
    Save,
    Search,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';

const breadcrumbs = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Pembayaran', href: '/pembayaran/permintaan-dana-operasional' },
    {
        title: 'Permintaan Dana Operasional',
        href: '/pembayaran/permintaan-dana-operasional',
    },
    {
        title: 'Buat PDO',
        href: '/pembayaran/permintaan-dana-operasional/create',
    },
];

const todayDotted = () => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
};

const dottedToISO = (dotted) => {
    const raw = String(dotted ?? '').trim();
    const m = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (!m) return '';
    return `${m[3]}-${m[2]}-${m[1]}`;
};

const isoToDotted = (iso) => {
    const raw = String(iso ?? '').trim();
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    return `${m[3]}.${m[2]}.${m[1]}`;
};

const isValidDottedDate = (dotted) =>
    /^(\d{2})\.(\d{2})\.(\d{4})$/.test(String(dotted ?? '').trim());

const toNumber = (value) => {
    if (value === null || value === undefined || value === '') return 0;
    const normalized = String(value).replace(/,/g, '').trim();
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
};

const formatRupiah = (value) => {
    const n = toNumber(value);
    return `Rp. ${new Intl.NumberFormat('id-ID').format(n)}`;
};

function toastWarn(message) {
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'warning',
        title: message,
        showConfirmButton: false,
        timer: 2800,
        timerProgressBar: true,
    });
}

function toastError(message) {
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'error',
        title: message,
        showConfirmButton: false,
        timer: 3500,
        timerProgressBar: true,
    });
}

function DataPickerModal({ open, onOpenChange, onPickRow }) {
    const [loading, setLoading] = useState(false);
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [pageSize, setPageSize] = useState(5);
    const [page, setPage] = useState(1);

    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 450);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, pageSize]);

    const totalPages = useMemo(() => {
        if (pageSize === 'all') return 1;
        const size = Number(pageSize) || 5;
        return Math.max(1, Math.ceil(total / size));
    }, [pageSize, total]);

    const load = async () => {
        if (!open) return;
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('search', debouncedSearch);
            params.set('page', String(page));
            params.set(
                'pageSize',
                pageSize === 'all' ? 'all' : String(pageSize),
            );
            const res = await fetch(
                `/pembayaran/permintaan-dana-operasional/fi-rows?${params.toString()}`,
                { headers: { Accept: 'application/json' } },
            );
            if (!res.ok) throw new Error('Gagal memuat data FI.');
            const data = await res.json();
            setRows(Array.isArray(data?.rows) ? data.rows : []);
            setTotal(Number(data?.total ?? 0));
        } catch (e) {
            setRows([]);
            setTotal(0);
            toastError(e?.message || 'Gagal memuat data FI.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!open) return;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, debouncedSearch, pageSize, page]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[96vw] overflow-hidden rounded-3xl border border-sidebar-border/70 bg-card p-0 shadow-2xl sm:max-w-6xl">
                <DialogHeader className="border-b border-sidebar-border/60 bg-gradient-to-r from-emerald-500/10 via-card to-cyan-500/10 px-5 py-4">
                    <DialogTitle className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <Search className="h-5 w-5" />
                            </div>
                            <div className="text-left">
                                <div className="text-base font-black tracking-tight text-foreground">
                                    Cari Data FI (Faktur Invoice)
                                </div>
                                <p className="text-xs font-normal text-muted-foreground">
                                    Klik salah satu baris untuk mengisi form PDO secara otomatis
                                </p>
                            </div>
                        </div>
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-4 p-5">
                    <div className="flex flex-col gap-3 rounded-2xl border border-sidebar-border/60 bg-muted/30 p-3 md:flex-row md:items-center md:justify-between">
                        <div className="relative w-full md:max-w-md">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari No Doc, Ref PO, atau Vendor..."
                                className="rounded-xl border-sidebar-border/70 bg-background pl-9 pr-8 text-sm"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                    aria-label="Hapus pencarian"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-muted-foreground">
                                Tampilkan
                            </span>
                            <Select
                                value={String(pageSize)}
                                onValueChange={(val) =>
                                    setPageSize(
                                        val === 'all' ? 'all' : Number(val),
                                    )
                                }
                            >
                                <SelectTrigger className="h-9 w-24 rounded-xl border-sidebar-border/70 bg-background text-xs font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="5">5</SelectItem>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="25">25</SelectItem>
                                    <SelectItem value="50">50</SelectItem>
                                    <SelectItem value="all">Semua</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="relative overflow-hidden rounded-2xl border border-sidebar-border/70 bg-background">
                        {loading && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/65 backdrop-blur-xs">
                                <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/25 bg-card px-4 py-2.5 text-xs font-bold text-foreground shadow-lg">
                                    <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
                                    Memuat data FI...
                                </div>
                            </div>
                        )}
                        <div className="max-h-[60vh] overflow-auto">
                            <table className="min-w-full text-left text-sm">
                                <thead className="sticky top-0 z-10 bg-muted/90 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                    <tr className="border-b border-slate-300 dark:border-slate-700">
                                        <th className="px-3.5 py-3">No FI</th>
                                        <th className="px-3.5 py-3">No Inv</th>
                                        <th className="px-3.5 py-3">Inv Date</th>
                                        <th className="px-3.5 py-3">Ref PO</th>
                                        <th className="px-3.5 py-3">Vendor</th>
                                        <th className="px-3.5 py-3 text-right">
                                            Total
                                        </th>
                                        <th className="px-3.5 py-3 text-right">
                                            Bayar
                                        </th>
                                        <th className="px-3.5 py-3 text-right">
                                            Sisa
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.length === 0 && !loading && (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-4 py-10 text-center text-sm text-muted-foreground"
                                            >
                                                Tidak ada data FI yang tersedia.
                                            </td>
                                        </tr>
                                    )}
                                    {rows.map((r, idx) => (
                                        <tr
                                            key={`${r?.no_doc ?? 'fi'}-${idx}`}
                                            className="cursor-pointer border-b border-slate-200 dark:border-slate-800 transition-colors hover:bg-emerald-500/10"
                                            onClick={() => {
                                                onPickRow(r);
                                                onOpenChange(false);
                                            }}
                                        >
                                            <td className="px-3.5 py-2.5">
                                                <span className="inline-flex items-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                    {r?.no_doc ?? '-'}
                                                </span>
                                            </td>
                                            <td className="px-3.5 py-2.5 text-xs font-medium">
                                                {r?.t_doc ?? '-'}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-xs text-muted-foreground tabular-nums">
                                                {r?.inv_d ?? '-'}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-xs">
                                                {r?.ref_po ?? '-'}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-xs font-semibold text-foreground">
                                                {r?.nm_vdr ?? '-'}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right text-xs font-semibold tabular-nums">
                                                {formatRupiah(r?.total ?? 0)}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                {formatRupiah(
                                                    r?.pembayaran ?? 0,
                                                )}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                                                {formatRupiah(
                                                    r?.sisa_bayar ?? 0,
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex flex-col items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
                        <span className="font-medium">
                            Total data:{' '}
                            <strong className="text-foreground">
                                {new Intl.NumberFormat('id-ID').format(total)}
                            </strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 rounded-xl px-2.5 text-xs font-bold"
                                disabled={page === 1 || loading}
                                onClick={() =>
                                    setPage((p) => Math.max(1, p - 1))
                                }
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                                Sebelumnya
                            </Button>
                            <span className="rounded-xl border border-sidebar-border/60 bg-muted/40 px-3 py-1.5 text-xs font-bold text-foreground tabular-nums">
                                {page} / {totalPages}
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 rounded-xl px-2.5 text-xs font-bold"
                                disabled={page >= totalPages || loading}
                                onClick={() =>
                                    setPage((p) => Math.min(totalPages, p + 1))
                                }
                            >
                                Berikutnya
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function PermintaanDanaOperasionalCreate() {
    const [fiModalOpen, setFiModalOpen] = useState(false);
    const [fiLoading, setFiLoading] = useState(false);
    const [lastPdo, setLastPdo] = useState(0);
    const [pdoNowDirty, setPdoNowDirty] = useState(false);

    const [form, setForm] = useState({
        no_fi: '',
        no_inv: '',
        inv_date: '',
        ref_po: '',
        vendor: '',
        jumlah_inv: 0,
        jumlah_bayar: 0,
        // tgl bayar default hari ini, user bisa ubah (disimpan dd.mm.yyyy)
        tgl_bayar: todayDotted(),
        remark: '',
        pdo_now: 0,
    });

    const [items, setItems] = useState([]);
    const [saving, setSaving] = useState(false);

    const lastEndPdo = useMemo(() => {
        const pdoNow = toNumber(form.pdo_now);
        const paid = toNumber(form.jumlah_bayar);
        return pdoNow + paid;
    }, [form.jumlah_bayar, form.pdo_now]);

    const totals = useMemo(() => {
        const totalPdo = items.reduce(
            (acc, it) => acc + toNumber(it.jumlah_inv),
            0,
        );
        // Total Transfer = jumlah bayar (sum)
        const totalTransfer = items.reduce(
            (acc, it) => acc + toNumber(it.jumlah_bayar),
            0,
        );
        // Total PDO Now = sisa pdo (sum)
        const totalPdoNow = items.reduce(
            (acc, it) => acc + toNumber(it.pdo_now),
            0,
        );
        return { totalPdo, totalTransfer, totalPdoNow };
    }, [items]);

    useEffect(() => {
        // Auto-calc PDO Now when user edits "Jumlah Bayar", unless user overrides PDO Now manually.
        if (pdoNowDirty) return;
        const computed = Math.max(
            0,
            toNumber(form.jumlah_inv) - toNumber(form.jumlah_bayar),
        );
        setForm((p) => ({ ...p, pdo_now: computed }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.jumlah_inv, form.jumlah_bayar, pdoNowDirty]);

    const pickFiRow = async (row) => {
        const noDoc = row?.no_doc;
        if (!noDoc) return;
        setFiLoading(true);
        try {
            const res = await fetch(
                `/pembayaran/permintaan-dana-operasional/fi/${encodeURIComponent(noDoc)}`,
                { headers: { Accept: 'application/json' } },
            );
            if (!res.ok) throw new Error('Gagal memuat detail FI.');
            const data = await res.json();
            const header = data?.header ?? row;
            const lp = toNumber(data?.last_pdo ?? 0);
            setLastPdo(lp);

            const totalInv = toNumber(header?.total);
            const bayar = toNumber(header?.pembayaran);
            const pdoNow = Math.max(0, totalInv - bayar);

            setForm((prev) => ({
                ...prev,
                no_fi: header?.no_doc ?? noDoc,
                no_inv: header?.t_doc ?? '',
                inv_date: header?.inv_d ?? '',
                ref_po: header?.ref_po ?? '',
                vendor: header?.nm_vdr ?? '',
                jumlah_inv: totalInv,
                jumlah_bayar: bayar,
                pdo_now: pdoNow,
            }));
            setPdoNowDirty(false);
        } catch (e) {
            toastError(e?.message || 'Gagal memuat detail FI.');
        } finally {
            setFiLoading(false);
        }
    };

    const addRow = () => {
        if (!form.no_fi) {
            toastWarn('Pilih No Doc FI dulu.');
            return;
        }
        const bayar = toNumber(form.jumlah_bayar);
        // Jika jumlah bayar = 0, tgl bayar harus disimpan spasi (kolom DB tidak boleh NULL).
        // Validasi format tanggal tidak diperlukan.
        const tglBayar = bayar === 0 ? ' ' : String(form.tgl_bayar ?? '');
        if (bayar !== 0 && !isValidDottedDate(tglBayar)) {
            toastWarn('Pay Date wajib format dd.mm.yyyy.');
            return;
        }
        const pdoNow = toNumber(form.pdo_now);
        if (pdoNow < 0) {
            toastWarn('PDO Now tidak boleh minus.');
            return;
        }
        const next = {
            no_fi: String(form.no_fi),
            no_inv: String(form.no_inv ?? ''),
            inv_date: String(form.inv_date ?? ''),
            ref_po: String(form.ref_po ?? ''),
            vendor: String(form.vendor ?? ''),
            jumlah_inv: toNumber(form.jumlah_inv),
            jumlah_bayar: bayar,
            tgl_bayar: tglBayar,
            remark: String(form.remark ?? ''),
            last_pdo: toNumber(lastPdo),
            pdo_now: pdoNow,
            lastend_pdo: toNumber(lastEndPdo),
        };

        setItems((prev) => [...prev, next]);

        // Clear FI-specific fields
        setForm((prev) => ({
            ...prev,
            no_fi: '',
            no_inv: '',
            inv_date: '',
            ref_po: '',
            vendor: '',
            jumlah_inv: 0,
            jumlah_bayar: 0,
            remark: '',
            pdo_now: 0,
        }));
        setLastPdo(0);
        setPdoNowDirty(false);
    };

    const removeRow = (idx) => {
        setItems((prev) => prev.filter((_, i) => i !== idx));
    };

    const save = () => {
        if (items.length === 0) {
            toastWarn('Data PDO masih kosong.');
            return;
        }
        // Sanitasi payload: pastikan tgl_bayar selalu ada.
        // Rule: jika jumlah_bayar = 0 -> tgl_bayar = ' '.
        // Selain itu, tgl_bayar wajib dd.mm.yyyy (fallback: hari ini).
        const cleanedItems = items.map((it) => {
            const bayar = toNumber(it.jumlah_bayar);
            if (bayar === 0) {
                return { ...it, tgl_bayar: ' ' };
            }
            const tgl = String(it.tgl_bayar ?? '').trim();
            return {
                ...it,
                tgl_bayar: isValidDottedDate(tgl) ? tgl : todayDotted(),
            };
        });

        setSaving(true);
        router.post(
            '/pembayaran/permintaan-dana-operasional',
            {
                items: cleanedItems,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <>
            <Head title="Tambah Permintaan Dana Operasional" />

            {/* ── Main Workspace (Dashboard + Login Motion Aesthetic, Win7 Safe) ── */}
            <div className="relative min-w-0 flex-1 space-y-6 p-4 sm:p-6 lg:p-8 overflow-x-clip bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.04)_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.05)_1px,transparent_0)] [background-size:24px_24px]">
                {/* Ambient Soft Aurora Orbs */}
                <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    aria-hidden="true"
                >
                    <div className="absolute -top-28 -left-20 h-[440px] w-[440px] rounded-full bg-emerald-500/10 blur-[120px]" />
                    <div className="absolute top-1/4 -right-24 h-[400px] w-[400px] rounded-full bg-cyan-500/10 blur-[120px]" />
                    <div className="absolute bottom-10 left-1/3 h-[340px] w-[340px] rounded-full bg-indigo-500/10 blur-[110px]" />
                </div>

                {/* ── 1. Executive Hero Header ──────────────────────────────── */}
                <motion.div
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="relative z-10 flex flex-col gap-5 rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6 xl:flex-row xl:items-center xl:justify-between overflow-hidden before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-emerald-500/40 before:to-transparent"
                >
                    <div className="flex items-start gap-4 sm:items-center">
                        <motion.div
                            whileHover={{ rotate: 6, scale: 1.06 }}
                            transition={{
                                type: 'spring',
                                stiffness: 400,
                                damping: 20,
                            }}
                            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/20 via-teal-500/15 to-cyan-500/10 shadow-md shadow-emerald-500/10"
                        >
                            <Wallet className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                        </motion.div>

                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Pembayaran • Buat PDO
                                </span>
                                <span className="text-muted-foreground/40">•</span>
                                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                                    {items.length} item dalam daftar
                                </span>
                            </div>
                            <h1 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                                Permintaan{' '}
                                <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 bg-clip-text text-transparent">
                                    Dana Operasional
                                </span>
                            </h1>
                            <p className="text-xs text-muted-foreground">
                                Pilih FI → atur Pay Date &amp; PDO Now → masukkan ke daftar → Simpan PDO.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="hidden sm:flex items-center gap-1.5 rounded-2xl border border-sidebar-border/60 bg-muted/40 px-3 py-2 text-[11px] font-semibold text-muted-foreground">
                            <span
                                className={
                                    form.no_fi
                                        ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                        : ''
                                }
                            >
                                1. Pilih FI
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                            <span
                                className={
                                    items.length > 0
                                        ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                        : ''
                                }
                            >
                                2. Daftar ({items.length})
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                            <span>3. Simpan</span>
                        </div>

                        <motion.div
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            <Link
                                href="/pembayaran/permintaan-dana-operasional"
                                className="inline-flex items-center gap-2 rounded-2xl border border-sidebar-border/70 bg-background px-4 py-2.5 text-xs font-bold text-foreground shadow-xs transition-colors hover:border-emerald-500/40 hover:bg-muted/50"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Kembali
                            </Link>
                        </motion.div>
                    </div>
                </motion.div>

                {/* ── 2. Main Split Grid: Input PDO + Sticky Ringkasan ──────── */}
                <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_380px]">
                    {/* Left: Input PDO Bento Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.4,
                            delay: 0.05,
                            ease: [0.16, 1, 0.3, 1],
                        }}
                        className="relative overflow-hidden rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-emerald-500/35 before:to-transparent"
                    >
                        <div className="flex items-center gap-2.5 border-b border-sidebar-border/50 pb-4">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <Receipt className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold tracking-tight text-foreground">
                                    Input Detail PDO
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Pilih Faktur Invoice (FI) untuk mengisi rincian transaksi
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 space-y-5">
                            {/* Top Row: FI Picker & Invoice Info */}
                            <div className="grid gap-4 lg:grid-cols-2">
                                {/* FI Selector Box */}
                                <div className="space-y-4 rounded-2xl border border-sidebar-border/70 bg-muted/25 p-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                                No. Doc FI
                                            </div>
                                            <div className="mt-1">
                                                {form.no_fi ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-sm font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                        {form.no_fi}
                                                    </span>
                                                ) : (
                                                    <span className="text-sm font-medium text-muted-foreground">
                                                        Belum dipilih
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <motion.button
                                            type="button"
                                            onClick={() => setFiModalOpen(true)}
                                            disabled={fiLoading}
                                            whileHover={{ scale: 1.03 }}
                                            whileTap={{ scale: 0.96 }}
                                            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/25 transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
                                        >
                                            {fiLoading ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Search className="h-4 w-4" />
                                            )}
                                            Cari FI
                                        </motion.button>
                                    </div>

                                    <div className="space-y-3">
                                        <div>
                                            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                                <Building2 className="h-3 w-3 text-teal-500" />
                                                Vendor
                                            </div>
                                            <div className="mt-1 rounded-xl border border-sidebar-border/60 bg-background px-3 py-2 text-sm font-semibold text-foreground break-words">
                                                {form.vendor ? form.vendor : '-'}
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                                <Calendar className="h-3 w-3 text-sky-500" />
                                                Pay Date
                                            </div>
                                            <Input
                                                className="mt-1 rounded-xl border-sidebar-border/70 bg-background"
                                                type="date"
                                                value={dottedToISO(
                                                    form.tgl_bayar,
                                                )}
                                                onChange={(e) =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        tgl_bayar:
                                                            isoToDotted(
                                                                e.target.value,
                                                            ) || todayDotted(),
                                                    }))
                                                }
                                            />
                                            <div className="mt-1 text-[11px] text-muted-foreground">
                                                Format tersimpan:{' '}
                                                <span className="font-semibold text-foreground">
                                                    dd.mm.yyyy
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Invoice Meta Box */}
                                <div className="space-y-3 rounded-2xl border border-sidebar-border/70 bg-muted/25 p-4">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                        <FileText className="h-3 w-3 text-indigo-500" />
                                        Informasi Faktur
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <div className="text-[11px] font-semibold text-muted-foreground">
                                                No. Invoice
                                            </div>
                                            <Input
                                                className="mt-1 rounded-xl border-sidebar-border/60 bg-background/70 text-sm font-medium"
                                                value={form.no_inv}
                                                readOnly
                                                placeholder="-"
                                            />
                                        </div>
                                        <div>
                                            <div className="text-[11px] font-semibold text-muted-foreground">
                                                Inv. Date
                                            </div>
                                            <Input
                                                className="mt-1 rounded-xl border-sidebar-border/60 bg-background/70 text-sm font-medium tabular-nums"
                                                value={form.inv_date}
                                                readOnly
                                                placeholder="-"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <div className="text-[11px] font-semibold text-muted-foreground">
                                                Ref. PO
                                            </div>
                                            <Input
                                                className="mt-1 rounded-xl border-sidebar-border/60 bg-background/70 text-sm font-medium"
                                                value={form.ref_po}
                                                readOnly
                                                placeholder="-"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Financial 4-Tile Strip */}
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <div className="rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3.5 transition-colors hover:border-emerald-500/30">
                                    <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                        Total Inv
                                    </div>
                                    <div className="mt-1.5 text-sm font-black text-foreground tabular-nums">
                                        {formatRupiah(form.jumlah_inv)}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-3.5">
                                    <div className="text-[10px] font-bold tracking-wider text-sky-700 uppercase dark:text-sky-400">
                                        Jumlah Bayar
                                    </div>
                                    <Input
                                        className="mt-1.5 h-9 rounded-xl border-sky-500/30 bg-background text-right text-sm font-bold tabular-nums"
                                        value={String(form.jumlah_bayar)}
                                        onChange={(e) => {
                                            setPdoNowDirty(false);
                                            setForm((p) => ({
                                                ...p,
                                                jumlah_bayar: e.target.value,
                                            }));
                                        }}
                                        inputMode="numeric"
                                    />
                                    <div className="mt-1 text-[10px] text-muted-foreground">
                                        Editable (angka)
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3.5 transition-colors hover:border-indigo-500/30">
                                    <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                        Last PDO
                                    </div>
                                    <div className="mt-1.5 text-sm font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                                        {formatRupiah(lastPdo)}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3.5 transition-colors hover:border-teal-500/30">
                                    <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                        Last End PDO
                                    </div>
                                    <div className="mt-1.5 text-sm font-black text-teal-600 dark:text-teal-400 tabular-nums">
                                        {formatRupiah(lastEndPdo)}
                                    </div>
                                </div>
                            </div>

                            {/* Remark + PDO Now Action Box */}
                            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                        Remark / Catatan
                                    </div>
                                    <Textarea
                                        className="min-h-[148px] rounded-2xl border-sidebar-border/70 bg-background text-sm"
                                        value={form.remark}
                                        onChange={(e) =>
                                            setForm((p) => ({
                                                ...p,
                                                remark: e.target.value,
                                            }))
                                        }
                                        placeholder="Tambahkan catatan operasional bila diperlukan..."
                                    />
                                </div>

                                <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5 p-4">
                                    <div>
                                        <div className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                                            PDO Now
                                        </div>
                                        <Input
                                            className="mt-1.5 h-11 rounded-xl border-emerald-500/30 bg-background text-right text-base font-black text-foreground tabular-nums"
                                            value={String(form.pdo_now)}
                                            onChange={(e) => {
                                                setPdoNowDirty(true);
                                                setForm((p) => ({
                                                    ...p,
                                                    pdo_now: e.target.value,
                                                }));
                                            }}
                                            inputMode="numeric"
                                        />
                                        <div className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                                            Default: Total Inv - Jumlah Bayar.
                                            <br />
                                            Nilai tidak boleh minus.
                                        </div>
                                    </div>

                                    <motion.button
                                        type="button"
                                        onClick={addRow}
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition-all hover:brightness-110 cursor-pointer"
                                    >
                                        <Plus className="h-4 w-4" />
                                        Masuk ke Daftar
                                    </motion.button>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Right: Sticky Ringkasan Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.4,
                            delay: 0.1,
                            ease: [0.16, 1, 0.3, 1],
                        }}
                        className="relative overflow-hidden rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6 lg:sticky lg:top-20 lg:self-start before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-cyan-500/40 before:to-transparent"
                    >
                        <div className="flex items-center justify-between border-b border-sidebar-border/50 pb-4">
                            <h2 className="text-base font-bold tracking-tight text-foreground">
                                Ringkasan PDO
                            </h2>
                            <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                {items.length} FI
                            </span>
                        </div>

                        <div className="mt-4 space-y-3">
                            <div className="rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3.5">
                                <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                    Total PDO (Total Inv)
                                </div>
                                <div className="mt-1 text-lg font-black text-foreground tabular-nums">
                                    {formatRupiah(totals.totalPdo)}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3.5">
                                <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                    Total Transfer (Jumlah Bayar)
                                </div>
                                <div className="mt-1 text-lg font-black text-sky-600 dark:text-sky-400 tabular-nums">
                                    {formatRupiah(totals.totalTransfer)}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                                <div className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                                    Total PDO Now
                                </div>
                                <div className="mt-1 text-xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                                    {formatRupiah(totals.totalPdoNow)}
                                </div>
                            </div>

                            <div className="flex items-start gap-2.5 rounded-2xl border border-sidebar-border/60 bg-muted/20 p-3.5 text-xs text-muted-foreground">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" />
                                <span>
                                    Posting Date diisi otomatis saat klik{' '}
                                    <strong className="text-foreground">
                                        Simpan
                                    </strong>{' '}
                                    (format dd.mm.yyyy).
                                </span>
                            </div>

                            <motion.div
                                whileHover={{
                                    scale: saving || items.length === 0 ? 1 : 1.02,
                                }}
                                whileTap={{
                                    scale: saving || items.length === 0 ? 1 : 0.97,
                                }}
                                className="pt-1"
                            >
                                <MenuAction
                                    action="create"
                                    type="button"
                                    onClick={save}
                                    disabled={saving || items.length === 0}
                                    className="h-11 w-full gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 hover:brightness-110 border-0 cursor-pointer disabled:opacity-50"
                                >
                                    {saving ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Save className="h-4 w-4" />
                                    )}
                                    {saving ? 'Menyimpan...' : 'Simpan PDO'}
                                </MenuAction>
                            </motion.div>
                        </div>
                    </motion.div>
                </div>

                {/* ── 3. Data PDO Table Bento Card ──────────────────────────── */}
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: 0.45,
                        delay: 0.14,
                        ease: [0.16, 1, 0.3, 1],
                    }}
                    className="relative z-10 overflow-hidden rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-emerald-500/35 before:to-transparent"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sidebar-border/50 pb-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                <FileText className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold tracking-tight text-foreground">
                                    Daftar Item PDO
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Daftar Faktur Invoice yang akan disimpan ke dalam dokumen PDO
                                </p>
                            </div>
                        </div>
                        <span className="inline-flex items-center rounded-full border border-sidebar-border/60 bg-muted/40 px-3 py-1 text-xs font-bold text-foreground tabular-nums">
                            {items.length} Baris
                        </span>
                    </div>

                    <div className="mt-4 overflow-hidden rounded-2xl border border-sidebar-border/70 bg-background">
                        <div className="max-h-[60vh] overflow-auto">
                            <table className="w-full min-w-[1200px] text-sm">
                                <thead className="sticky top-0 z-10 bg-muted/90 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                    <tr className="border-b border-slate-300 dark:border-slate-700">
                                        <th className="px-3 py-3 text-left">No</th>
                                        <th className="px-3 py-3 text-left">
                                            No Doc FI
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            No Inv
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            Inv Date
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            Ref PO
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            Vendor
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Total Inv
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Jumlah Bayar
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            Tgl Bayar
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Last PDO
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            PDO Now
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Last End PDO
                                        </th>
                                        <th className="px-3 py-3 text-left">
                                            Remark
                                        </th>
                                        <th className="px-3 py-3 text-center">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={14}
                                                className="px-4 py-12 text-center"
                                            >
                                                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sidebar-border/60 bg-muted/40">
                                                        <Receipt className="h-6 w-6 opacity-50" />
                                                    </div>
                                                    <p className="text-sm font-semibold text-foreground">
                                                        Belum ada data PDO
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Klik tombol &quot;Cari FI&quot; di atas untuk menambahkan item.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                    <AnimatePresence initial={false}>
                                        {items.map((it, idx) => (
                                            <motion.tr
                                                key={`${it.no_fi}-${idx}`}
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, x: -16 }}
                                                transition={{ duration: 0.2 }}
                                                className="border-b border-slate-200 dark:border-slate-800 transition-colors hover:bg-emerald-500/5"
                                            >
                                                <td className="px-3 py-2.5 text-xs font-semibold text-muted-foreground tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <span className="inline-flex items-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                        {it.no_fi}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2.5 text-xs">
                                                    {it.no_inv || '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs text-muted-foreground tabular-nums">
                                                    {it.inv_date || '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs">
                                                    {it.ref_po || '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs font-semibold text-foreground">
                                                    {it.vendor || '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-xs font-medium tabular-nums">
                                                    {formatRupiah(
                                                        it.jumlah_inv,
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-xs font-medium text-sky-600 dark:text-sky-400 tabular-nums">
                                                    {formatRupiah(
                                                        it.jumlah_bayar,
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs text-muted-foreground tabular-nums">
                                                    {String(
                                                        it.tgl_bayar ?? '',
                                                    ).trim() === ''
                                                        ? '-'
                                                        : it.tgl_bayar}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                                                    {formatRupiah(it.last_pdo)}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                    {formatRupiah(it.pdo_now)}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums">
                                                    {formatRupiah(
                                                        it.lastend_pdo,
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                                                    {it.remark || '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                    <motion.button
                                                        type="button"
                                                        whileHover={{ scale: 1.08 }}
                                                        whileTap={{ scale: 0.92 }}
                                                        onClick={() =>
                                                            removeRow(idx)
                                                        }
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/15 hover:text-rose-600 cursor-pointer"
                                                        title="Hapus"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </motion.button>
                                                </td>
                                            </motion.tr>
                                        ))}
                                    </AnimatePresence>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </motion.div>

                <DataPickerModal
                    open={fiModalOpen}
                    onOpenChange={setFiModalOpen}
                    onPickRow={pickFiRow}
                />
            </div>
        </>
    );
}

PermintaanDanaOperasionalCreate.layout = (page) => {
    return <AppLayout children={page} breadcrumbs={breadcrumbs} />;
};
