import { ActionIconButton } from '@/components/action-icon-button';
import { PlainTableStateRows } from '@/components/data-states/TableStateRows';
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
import { Skeleton } from '@/components/ui/skeleton';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import {
    Calendar,
    ChevronLeft,
    ChevronRight,
    Eye,
    Filter,
    Loader2,
    Plus,
    ReceiptText,
    Search,
    X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

const breadcrumbs = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Pembayaran', href: '/pembayaran/payment-cost' },
    { title: 'Payment Cost', href: '/pembayaran/payment-cost' },
];

const formatRupiah = (value) => {
    if (value === null || value === undefined || value === '') return '';
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n)}`;
};

export default function PaymentCostIndex() {
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);

    const [filter, setFilter] = useState('belum'); // belum | sudah | all
    const [period, setPeriod] = useState('today'); // today | week | month | year | range | all
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [pageSize, setPageSize] = useState(5);
    const [page, setPage] = useState(1);

    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [detailRows, setDetailRows] = useState([]);
    const [detailSummary, setDetailSummary] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [selectedKode, setSelectedKode] = useState('');

    // Detail filters
    const [detailSearch, setDetailSearch] = useState('');
    const [detailDebouncedSearch, setDetailDebouncedSearch] = useState('');
    const [detailPageSize, setDetailPageSize] = useState(5);
    const [detailPage, setDetailPage] = useState(1);
    const [detailTotal, setDetailTotal] = useState(0);

    useEffect(() => {
        const t = setTimeout(() => setDetailDebouncedSearch(detailSearch), 400);
        return () => clearTimeout(t);
    }, [detailSearch]);

    useEffect(() => {
        setDetailPage(1);
    }, [detailDebouncedSearch, detailPageSize]);

    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 400);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, pageSize, filter, period, startDate, endDate]);

    const fetchRows = async (opts = {}) => {
        const nextSearch = opts.search ?? debouncedSearch;
        const nextPage = opts.page ?? page;
        const nextPageSize = opts.pageSize ?? pageSize;
        const nextFilter = opts.filter ?? filter;

        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('filter', nextFilter);
            params.set('period', period);
            params.set('startDate', startDate);
            params.set('endDate', endDate);
            params.set('search', nextSearch);
            params.set('page', String(nextPage));
            params.set(
                'pageSize',
                nextPageSize === 'all' ? 'all' : String(nextPageSize),
            );
            const res = await fetch(
                `/pembayaran/payment-cost/rows?${params.toString()}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            const data = await res.json();
            setRows(Array.isArray(data?.rows) ? data.rows : []);
            setTotal(Number(data?.total ?? 0));
        } catch {
            setRows([]);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetail = (kode) => {
        setSelectedKode(kode);
        setIsDetailOpen(true);
        setDetailPage(1);
        setDetailSearch('');
    };

    const fetchDetailRows = async () => {
        if (!isDetailOpen || !selectedKode) return;

        setDetailLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('kode_bayar', selectedKode);
            params.set('search', detailDebouncedSearch);
            params.set('page', String(detailPage));
            params.set(
                'pageSize',
                detailPageSize === 'all' ? 'all' : String(detailPageSize),
            );

            const res = await fetch(
                `/pembayaran/payment-cost/details?${params.toString()}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            const data = await res.json();
            setDetailRows(Array.isArray(data?.rows) ? data.rows : []);
            setDetailTotal(Number(data?.total ?? 0));
            setDetailSummary(data?.summary);
        } catch (err) {
            console.error(err);
        } finally {
            setDetailLoading(false);
        }
    };

    useEffect(() => {
        fetchDetailRows();
    }, [
        isDetailOpen,
        selectedKode,
        detailDebouncedSearch,
        detailPageSize,
        detailPage,
    ]);

    const detailTotalPages = useMemo(() => {
        if (detailPageSize === 'all') return 1;
        const size = Number(detailPageSize) || 5;
        return Math.max(1, Math.ceil(detailTotal / size));
    }, [detailPageSize, detailTotal]);

    useEffect(() => {
        fetchRows();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch, pageSize, page, filter, period, startDate, endDate]);

    const totalPages = useMemo(() => {
        if (pageSize === 'all') return 1;
        const size = Number(pageSize) || 5;
        return Math.max(1, Math.ceil(total / size));
    }, [pageSize, total]);

    return (
        <>
            <Head title="Payment Cost" />

            <div className="relative min-w-0 flex-1 space-y-6 p-4 sm:p-6 lg:p-8 overflow-x-clip bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.04)_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.05)_1px,transparent_0)] [background-size:24px_24px]">
                {/* Ambient Soft Aurora Orbs */}
                <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    aria-hidden="true"
                >
                    <div className="absolute -top-28 -left-20 h-[440px] w-[440px] rounded-full bg-emerald-500/10 blur-[120px]" />
                    <div className="absolute top-1/4 -right-24 h-[400px] w-[400px] rounded-full bg-cyan-500/10 blur-[120px]" />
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
                            <ReceiptText className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                        </motion.div>

                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Pembayaran • Payment Cost
                                </span>
                                <span className="text-muted-foreground/40">•</span>
                                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                                    {new Intl.NumberFormat('id-ID').format(total)} dokumen
                                </span>
                            </div>
                            <h1 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                                Daftar{' '}
                                <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 bg-clip-text text-transparent">
                                    Payment Cost
                                </span>
                            </h1>
                            <p className="text-xs text-muted-foreground">
                                Kelola pembayaran biaya kirim pembelian (BKP), penjualan (BKJ), dan biaya operasional lainnya.
                            </p>
                        </div>
                    </div>

                    <motion.div
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        className="shrink-0"
                    >
                        <MenuAction
                            action="create"
                            asChild
                            className="h-10 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-5 text-xs font-bold text-white shadow-lg shadow-emerald-500/25 hover:brightness-110 border-0"
                        >
                            <Link
                                href="/pembayaran/payment-cost/create"
                                className="inline-flex items-center gap-2"
                            >
                                <Plus className="h-4 w-4" />
                                Add Payment
                            </Link>
                        </MenuAction>
                    </motion.div>
                </motion.div>

                {/* ── 2. Main Table & Filter Bento Card ─────────────────────── */}
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: 0.45,
                        delay: 0.06,
                        ease: [0.16, 1, 0.3, 1],
                    }}
                    className="relative z-10 overflow-hidden rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-emerald-500/35 before:to-transparent"
                >
                    {/* Filter Ribbon */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                                <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                                <Select value={period} onValueChange={setPeriod}>
                                    <SelectTrigger className="h-9 w-36 rounded-xl border-sidebar-border/70 bg-background text-xs font-bold">
                                        <SelectValue placeholder="Pilih Periode" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="today">Hari Ini</SelectItem>
                                        <SelectItem value="week">Minggu Ini</SelectItem>
                                        <SelectItem value="month">Bulan Ini</SelectItem>
                                        <SelectItem value="year">Tahun Ini</SelectItem>
                                        <SelectItem value="range">
                                            Range Tanggal
                                        </SelectItem>
                                        <SelectItem value="all">Semua Data</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {period === 'range' && (
                                <div className="flex items-center gap-2">
                                    <Input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) =>
                                            setStartDate(e.target.value)
                                        }
                                        className="h-9 w-36 rounded-xl border-sidebar-border/70 bg-background text-xs"
                                    />
                                    <span className="text-xs text-muted-foreground">
                                        s/d
                                    </span>
                                    <Input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="h-9 w-36 rounded-xl border-sidebar-border/70 bg-background text-xs"
                                    />
                                </div>
                            )}

                            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                                <Filter className="h-3.5 w-3.5 text-teal-500" />
                                <Select value={filter} onValueChange={setFilter}>
                                    <SelectTrigger className="h-9 w-44 rounded-xl border-sidebar-border/70 bg-background text-xs font-bold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="belum">
                                            Belum Pembukuan
                                        </SelectItem>
                                        <SelectItem value="sudah">
                                            Sudah Pembukuan
                                        </SelectItem>
                                        <SelectItem value="belum_pdb">
                                            Belum Masuk PDB
                                        </SelectItem>
                                        <SelectItem value="all">
                                            Semua Data
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <Select
                                value={String(pageSize)}
                                onValueChange={(val) =>
                                    setPageSize(val === 'all' ? 'all' : Number(val))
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

                        <div className="relative w-full sm:w-64">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari Kode Bayar..."
                                className="h-9 rounded-xl border-sidebar-border/70 bg-background pl-9 pr-8 text-xs"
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
                    </div>

                    {/* Table */}
                    <div className="relative mt-4 overflow-hidden rounded-2xl border border-sidebar-border/70 bg-background">
                        {loading && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/65 backdrop-blur-xs">
                                <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/25 bg-card px-4 py-2.5 text-xs font-bold text-foreground shadow-lg">
                                    <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
                                    Memuat data...
                                </div>
                            </div>
                        )}
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-left text-sm">
                                <thead className="bg-muted/90 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                    <tr className="border-b border-slate-300 dark:border-slate-700">
                                        <th className="px-4 py-3">Kode Bayar</th>
                                        <th className="px-4 py-3">Posting Date</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Bayar</th>
                                        <th className="px-4 py-3 text-right">Sisa</th>
                                        <th className="px-4 py-3 text-center">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <PlainTableStateRows
                                        columns={6}
                                        loading={loading}
                                        isEmpty={!loading && rows.length === 0}
                                        emptyTitle="Tidak ada data."
                                    />
                                    {rows.map((r, idx) => (
                                        <motion.tr
                                            key={`${r?.Kode_Bayar ?? idx}-${idx}`}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            transition={{
                                                duration: 0.18,
                                                delay: Math.min(idx * 0.02, 0.2),
                                            }}
                                            className="border-b border-slate-200 dark:border-slate-800 transition-colors hover:bg-emerald-500/5"
                                        >
                                            <td className="px-4 py-2.5">
                                                <span className="inline-flex items-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                    {r?.Kode_Bayar}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                                                {r?.Tgl_Posting}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums">
                                                {formatRupiah(r?.Total)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                {formatRupiah(r?.Bayar)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                                {formatRupiah(r?.Sisa)}
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <ActionIconButton
                                                    label="View Detail"
                                                    onClick={() =>
                                                        handleViewDetail(r?.Kode_Bayar)
                                                    }
                                                    className="h-7 w-7 rounded-lg p-0 text-sky-600 hover:bg-sky-500/15 hover:text-sky-700 dark:text-sky-400"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </ActionIconButton>
                                            </td>
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination */}
                    <div className="mt-4 flex flex-col items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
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
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                </motion.div>
            </div>

            <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
                <DialogContent className="max-h-[90vh] !w-[95vw] !max-w-none overflow-y-auto rounded-3xl border border-sidebar-border/70 bg-card p-5 shadow-2xl sm:max-w-none sm:p-6">
                    <DialogHeader className="border-b border-sidebar-border/50 pb-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <ReceiptText className="h-5 w-5" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black tracking-tight">
                                    Detail Payment Cost — {selectedKode}
                                </DialogTitle>
                                <p className="text-xs text-muted-foreground">
                                    Rincian baris pembayaran pada dokumen terpilih
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sidebar-border/60 bg-muted/25 p-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <span className="font-semibold">Tampilkan</span>
                            <Select
                                value={String(detailPageSize)}
                                onValueChange={(val) =>
                                    setDetailPageSize(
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
                        <div className="relative w-full sm:w-80">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={detailSearch}
                                onChange={(e) => setDetailSearch(e.target.value)}
                                placeholder="Cari Keterangan atau Penanggung..."
                                className="h-9 rounded-xl border-sidebar-border/70 bg-background pl-9 text-xs"
                            />
                        </div>
                    </div>

                    <div className="mt-4 overflow-hidden rounded-2xl border border-sidebar-border/70 bg-background">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-muted/90 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                    <tr className="border-b border-slate-300 dark:border-slate-700">
                                        <th className="px-3 py-3">Tgl Bayar</th>
                                        <th className="px-3 py-3">Keterangan</th>
                                        <th className="px-3 py-3">Penanggung</th>
                                        <th className="px-3 py-3 text-right">
                                            Total
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Bayar
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Sisa
                                        </th>
                                        <th className="px-3 py-3">Akun</th>
                                        <th className="px-3 py-3">No Doc</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <PlainTableStateRows
                                        columns={8}
                                        loading={detailLoading}
                                        isEmpty={
                                            !detailLoading &&
                                            detailRows.length === 0
                                        }
                                        emptyTitle="Tidak ada detail."
                                    />
                                    {detailRows.map((d, index) => (
                                        <tr
                                            key={index}
                                            className="border-b border-slate-200 dark:border-slate-800 transition-colors hover:bg-emerald-500/5"
                                        >
                                            <td className="px-3 py-2.5 text-xs whitespace-nowrap tabular-nums">
                                                {d.Tgl_Bayar}
                                            </td>
                                            <td className="px-3 py-2.5 text-xs font-medium">
                                                {d.Keterangan}
                                            </td>
                                            <td className="px-3 py-2.5 text-xs">
                                                {d.Penanggung}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums">
                                                {formatRupiah(d.Total)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                {formatRupiah(d.Bayar)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                                {formatRupiah(d.Sisa)}
                                            </td>
                                            <td className="px-3 py-2.5 text-xs">
                                                <span className="inline-flex items-center rounded-md border border-sidebar-border/60 bg-muted/40 px-2 py-0.5 text-[11px] font-bold">
                                                    {d.beban_akun}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-xs font-medium">
                                                {d.noduk_beban}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-muted/50 font-bold">
                                    <tr>
                                        <td
                                            colSpan={3}
                                            className="px-3 py-3 text-right text-xs"
                                        >
                                            Summary Total:
                                        </td>
                                        <td className="px-3 py-3 text-right text-xs tabular-nums">
                                            {detailLoading ? (
                                                <Skeleton className="ml-auto h-4 w-20" />
                                            ) : (
                                                formatRupiah(detailSummary?.total)
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-right text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                                            {detailLoading ? (
                                                <Skeleton className="ml-auto h-4 w-20" />
                                            ) : (
                                                formatRupiah(detailSummary?.bayar)
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-right text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                                            {detailLoading ? (
                                                <Skeleton className="ml-auto h-4 w-20" />
                                            ) : (
                                                formatRupiah(detailSummary?.sisa)
                                            )}
                                        </td>
                                        <td colSpan={2}></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    <div className="mt-4 flex flex-col items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
                        <span className="font-medium">
                            Total detail:{' '}
                            <strong className="text-foreground">
                                {new Intl.NumberFormat('id-ID').format(detailTotal)}
                            </strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 rounded-xl px-2.5 text-xs font-bold"
                                disabled={detailPage === 1 || detailLoading}
                                onClick={() =>
                                    setDetailPage((p) => Math.max(1, p - 1))
                                }
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                                Sebelumnya
                            </Button>
                            <span className="rounded-xl border border-sidebar-border/60 bg-muted/40 px-3 py-1.5 text-xs font-bold text-foreground tabular-nums">
                                {detailPage} / {detailTotalPages}
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 rounded-xl px-2.5 text-xs font-bold"
                                disabled={
                                    detailPage >= detailTotalPages ||
                                    detailLoading
                                }
                                onClick={() =>
                                    setDetailPage((p) =>
                                        Math.min(detailTotalPages, p + 1),
                                    )
                                }
                            >
                                Berikutnya
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

PaymentCostIndex.layout = (page) => {
    return <AppLayout children={page} breadcrumbs={breadcrumbs} />;
};
