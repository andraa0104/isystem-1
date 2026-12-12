import { MenuAction } from '@/components/menu-action';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
    Calendar,
    ChevronLeft,
    ChevronRight,
    FileText,
    Loader2,
    Plus,
    ReceiptText,
    RotateCcw,
    Save,
    Search,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.06, delayChildren: 0.04 },
    },
};

const itemVariants = {
    hidden: { opacity: 0, y: 14 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
    },
};

const breadcrumbs = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Pembayaran', href: '/pembayaran/payment-cost' },
    { title: 'Payment Cost', href: '/pembayaran/payment-cost' },
    { title: 'Add Payment', href: '/pembayaran/payment-cost/create' },
];

const todayISO = () => new Date().toISOString().slice(0, 10);

const formatRupiah = (value) => {
    if (value === null || value === undefined || value === '') return '';
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n)}`;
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

function toastSuccess(message) {
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: message,
        showConfirmButton: false,
        timer: 2500,
        timerProgressBar: true,
    });
}

function DataPickerModal({
    open,
    onOpenChange,
    title,
    columns,
    fetchUrl,
    searchPlaceholder,
    onPickRow,
}) {
    const [loading, setLoading] = useState(false);
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [pageSize, setPageSize] = useState(5);
    const [page, setPage] = useState(1);

    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 400);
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
            const res = await fetch(`${fetchUrl}?${params.toString()}`, {
                headers: { Accept: 'application/json' },
            });
            const data = await res.json();
            setRows(Array.isArray(data?.rows) ? data.rows : []);
            setTotal(Number(data?.total ?? 0));
        } catch (e) {
            setRows([]);
            setTotal(0);
            toastError('Gagal memuat data.');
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
            <DialogContent className="max-w-[96vw] overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl sm:max-w-5xl dark:border-slate-800 dark:bg-slate-900">
                <DialogHeader className="border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/70">
                    <DialogTitle className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                <Search className="h-4 w-4" />
                            </span>
                            <span className="text-base font-semibold">
                                {title}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => onOpenChange(false)}
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </DialogTitle>
                </DialogHeader>

                <div className="p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="relative w-full md:max-w-md">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="h-10 rounded-xl border-slate-200 bg-slate-50 pl-10 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-400"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                Tampil
                            </span>
                            <Select
                                value={String(pageSize)}
                                onValueChange={(val) =>
                                    setPageSize(
                                        val === 'all' ? 'all' : Number(val),
                                    )
                                }
                            >
                                <SelectTrigger className="h-10 w-24 rounded-xl border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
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

                    <div className="relative mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/40">
                        {loading && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/75 dark:bg-slate-950/75">
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                    <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400" />
                                    Memuat data...
                                </div>
                            </div>
                        )}
                        <div className="max-h-[60vh] overflow-auto">
                            <table className="min-w-full text-left text-sm">
                                <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-900 dark:text-slate-400">
                                    <tr>
                                        {columns.map((c) => (
                                            <th
                                                key={c.key}
                                                className="border-b border-slate-200 px-4 py-3 dark:border-slate-800"
                                            >
                                                {c.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                    {rows.length === 0 && !loading && (
                                        <tr>
                                            <td
                                                colSpan={columns.length}
                                                className="px-4 py-10 text-center text-slate-500 dark:text-slate-400"
                                            >
                                                Tidak ada data ditemukan.
                                            </td>
                                        </tr>
                                    )}
                                    {rows.map((r, idx) => (
                                        <tr
                                            key={idx}
                                            className="cursor-pointer transition-colors hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30"
                                            onClick={() => {
                                                onPickRow(r);
                                                onOpenChange(false);
                                            }}
                                        >
                                            {columns.map((c) => (
                                                <td
                                                    key={c.key}
                                                    className="px-4 py-3 text-slate-700 dark:text-slate-200"
                                                >
                                                    {c.render
                                                        ? c.render(r)
                                                        : r?.[c.key]}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="mt-4 flex flex-col items-start justify-between gap-3 text-xs text-slate-500 sm:flex-row sm:items-center dark:text-slate-400">
                        <span>
                            Total data:{' '}
                            <strong className="font-semibold text-slate-900 tabular-nums dark:text-white">
                                {new Intl.NumberFormat('id-ID').format(total)}
                            </strong>
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                                disabled={page === 1 || loading}
                                onClick={() =>
                                    setPage((p) => Math.max(1, p - 1))
                                }
                            >
                                <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                                Sebelumnya
                            </Button>
                            <span className="px-2 font-medium text-slate-700 tabular-nums dark:text-slate-300">
                                {page} / {totalPages}
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                                disabled={page >= totalPages || loading}
                                onClick={() =>
                                    setPage((p) => Math.min(totalPages, p + 1))
                                }
                            >
                                Berikutnya
                                <ChevronRight className="ml-1 h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function PaymentCostCreate() {
    const [mode, setMode] = useState('bkp'); // bkp | bkj | other
    const [modalOpen, setModalOpen] = useState(false);

    const [tglBayar, setTglBayar] = useState(todayISO());
    const [keterangan, setKeterangan] = useState('');

    const [penanggung, setPenanggung] = useState('');
    const [jumlahBiaya, setJumlahBiaya] = useState('');
    const [alokasiBiaya, setAlokasiBiaya] = useState('2101AK');
    const [bebanNoDok, setBebanNoDok] = useState('');

    // Payment status fields
    const [tagihan, setTagihan] = useState('');
    const [terakhirBayar, setTerakhirBayar] = useState('');
    const [sisaBayar, setSisaBayar] = useState('');

    const [items, setItems] = useState([]);

    const sisaBayarSekarang = useMemo(() => {
        const sisa = Number(sisaBayar);
        const bayar = Number(jumlahBiaya);
        if (!Number.isFinite(sisa) || !Number.isFinite(bayar)) return '';
        return String(sisa - bayar);
    }, [sisaBayar, jumlahBiaya]);

    useEffect(() => {
        // Reset defaults per mode
        if (mode === 'bkp') {
            setAlokasiBiaya('2101AK');
            setBebanNoDok('');
        } else if (mode === 'bkj') {
            setAlokasiBiaya('2101AK');
            setBebanNoDok('');
        } else {
            setAlokasiBiaya('51XXAD');
            setBebanNoDok('BIAYA');
        }
        setKeterangan('');
        setPenanggung('');
        setJumlahBiaya('');
        setTagihan('');
        setTerakhirBayar('');
        setSisaBayar('');
    }, [mode]);

    const modalConfig = useMemo(() => {
        if (mode === 'bkp') {
            return {
                title: 'Pilih BKP (Biaya Kirim Pembelian)',
                fetchUrl: '/pembayaran/payment-cost/bkp-rows',
                searchPlaceholder: 'Cari No BKP, Vendor Ekspedisi, No Inv...',
                columns: [
                    { key: 'no_bkp', label: 'No BKP' },
                    { key: 'tanggal', label: 'Tanggal' },
                    { key: 'Vendor_Ekspedisi', label: 'Vendor Ekspedisi' },
                    { key: 'no_inv', label: 'No Invoice' },
                    {
                        key: 'Total_Biaya',
                        label: 'Total Biaya',
                        render: (r) => formatRupiah(r?.Total_Biaya),
                    },
                ],
                onPickRow: (r) => {
                    const no = r?.no_bkp || '';
                    const trxKas = String(r?.trx_kas ?? '');
                    const alokasi = trxKas.trim() === '' ? '5123AD' : '2101AK';
                    setBebanNoDok(no);
                    setJumlahBiaya('');
                    setKeterangan(`BAYAR BIAYA ANGKUT PEMBELIAN NO. ${no}`);
                    setAlokasiBiaya(alokasi);
                    setTagihan(String(r?.Total_Biaya ?? ''));
                    setTerakhirBayar(String(r?.pembayaran ?? ''));
                    setSisaBayar(String(r?.sisa ?? ''));
                },
            };
        }
        if (mode === 'bkj') {
            return {
                title: 'Pilih BKJ (Biaya Kirim Penjualan)',
                fetchUrl: '/pembayaran/payment-cost/bkj-rows',
                searchPlaceholder: 'Cari No BKJ, Vendor Ekspedisi, No Inv...',
                columns: [
                    { key: 'no_bkj', label: 'No BKJ' },
                    { key: 'tanggal', label: 'Tanggal' },
                    { key: 'nama_vendor', label: 'Vendor Ekspedisi' },
                    { key: 'no_inv', label: 'No Invoice' },
                    {
                        key: 'jumlah_inv',
                        label: 'Biaya Kirim',
                        render: (r) => formatRupiah(r?.jumlah_inv),
                    },
                ],
                onPickRow: (r) => {
                    const no = r?.no_bkj || '';
                    const jurnal = String(r?.jurnal ?? '');
                    const alokasi = jurnal.trim() === '' ? '5124AD' : '2101AK';
                    setBebanNoDok(no);
                    setJumlahBiaya('');
                    setKeterangan(`BAYAR BIAYA ANGKUT PENJUALAN NO. ${no}`);
                    setAlokasiBiaya(alokasi);
                    setTagihan(String(r?.jumlah_inv ?? ''));
                    setTerakhirBayar(String(r?.jumlah_bayar ?? ''));
                    setSisaBayar(String(r?.sisa ?? ''));
                },
            };
        }
        return {
            title: 'Input Biaya Lainnya',
            fetchUrl: '',
            searchPlaceholder: '',
            columns: [],
            onPickRow: () => {},
        };
    }, [mode]);

    const canOpenModal = mode !== 'other';

    const handleMasuk = () => {
        if (!keterangan.trim()) return toastWarn('Keterangan wajib diisi.');
        if (!penanggung.trim())
            return toastWarn('Penanggung jawab wajib diisi.');
        const amt = Number(jumlahBiaya);
        if (!Number.isFinite(amt) || amt <= 0)
            return toastWarn('Jumlah biaya wajib diisi.');
        if (!alokasiBiaya.trim())
            return toastWarn('Perkiraan alokasi biaya wajib diisi.');
        if ((mode === 'bkp' || mode === 'bkj') && !bebanNoDok.trim()) {
            return toastWarn('Beban No. Dokumen wajib dipilih dari data.');
        }

        const bill = Number(tagihan);
        const lastPaid = Number(terakhirBayar);
        const remaining = Number(sisaBayar);
        const remainingNow = Number(sisaBayarSekarang);
        if (mode !== 'other') {
            if (!Number.isFinite(bill))
                return toastWarn('Bill Amount wajib terisi.');
            if (!Number.isFinite(lastPaid))
                return toastWarn('Last Paid wajib terisi.');
            if (!Number.isFinite(remaining))
                return toastWarn('Remaining wajib terisi.');
            if (!Number.isFinite(remainingNow))
                return toastWarn('Remaining Now wajib terisi.');
            if (remainingNow < 0)
                return toastWarn(
                    'Remaining Now tidak boleh minus. Jumlah biaya melebihi sisa bayar.',
                );
        }

        setItems((prev) => [
            ...prev,
            {
                no: prev.length + 1,
                keterangan: keterangan.trim(),
                penanggung: penanggung.trim(),
                jumlah: amt,
                alokasi: alokasiBiaya.trim(),
                dok: bebanNoDok.trim(),
                tagihan: Number.isFinite(bill) ? bill : null,
                sisaBayarSekarang: Number.isFinite(remainingNow)
                    ? remainingNow
                    : null,
            },
        ]);

        // clear input line, keep global fields (tgl bayar)
        setKeterangan('');
        setPenanggung('');
        setJumlahBiaya('');
        if (mode === 'other') {
            setBebanNoDok('BIAYA');
            setAlokasiBiaya('51XXAD');
        } else {
            setBebanNoDok('');
        }
        setTagihan('');
        setTerakhirBayar('');
        setSisaBayar('');
        toastSuccess('Masuk ke daftar.');
    };

    const handleBatal = () => {
        setKeterangan('');
        setPenanggung('');
        setJumlahBiaya('');
        if (mode === 'other') {
            setBebanNoDok('BIAYA');
            setAlokasiBiaya('51XXAD');
        } else {
            setBebanNoDok('');
        }
        setTagihan('');
        setTerakhirBayar('');
        setSisaBayar('');
    };

    const handleDeleteItem = (no) => {
        setItems((prev) =>
            prev
                .filter((it) => it.no !== no)
                .map((it, idx) => ({ ...it, no: idx + 1 })),
        );
    };

    const handleSimpan = () => {
        if (items.length === 0) {
            toastWarn('Daftar pembayaran masih kosong.');
            return;
        }

        router.post(
            '/pembayaran/payment-cost',
            {
                tgl_bayar: tglBayar,
                items: items.map((it) => ({
                    keterangan: it.keterangan,
                    penanggung: it.penanggung,
                    jumlah: it.jumlah,
                    alokasi: it.alokasi,
                    dok: it.dok,
                    tagihan: it.tagihan,
                    sisaBayarSekarang: it.sisaBayarSekarang,
                })),
            },
            {
                preserveScroll: true,
            },
        );
    };

    const totalDaftar = useMemo(
        () => items.reduce((acc, it) => acc + (Number(it.jumlah) || 0), 0),
        [items],
    );

    const modeOptions = [
        {
            id: 'bkp',
            label: 'BKP',
            desc: 'Biaya Kirim Pembelian',
        },
        {
            id: 'bkj',
            label: 'BKJ',
            desc: 'Biaya Kirim Penjualan',
        },
        {
            id: 'other',
            label: 'Lainnya',
            desc: 'Biaya Operasional Lainnya',
        },
    ];

    return (
        <>
            <Head title="Tambah Payment Cost" />
            <div className="relative min-h-[calc(100vh-4rem)] w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
                {/* Ambient background (Win7-safe hex/rgba) */}
                <div
                    className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-20"
                    style={{
                        backgroundImage:
                            'radial-gradient(#94a3b8 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                    }}
                />
                <div
                    className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-25 blur-3xl dark:opacity-15"
                    style={{ background: '#10b981' }}
                />
                <div
                    className="pointer-events-none absolute top-40 -left-24 h-72 w-72 rounded-full opacity-20 blur-3xl dark:opacity-15"
                    style={{ background: '#0ea5e9' }}
                />

                <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="relative z-10 flex w-full flex-col gap-3 p-2 sm:p-3"
                >
                    {/* Hero Header */}
                    <motion.div
                        variants={itemVariants}
                        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
                    >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-start gap-3.5">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                                    <ReceiptText className="h-6 w-6" />
                                </div>
                                <div>
                                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-700 uppercase dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                                        Pembayaran • Payment Cost
                                    </div>
                                    <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                                        Form Payment Cost
                                    </h1>
                                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                                        Input pembayaran biaya kirim pembelian
                                        (BKP), penjualan (BKJ), & biaya lainnya.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-slate-950">
                                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                        Total Daftar ({items.length} item)
                                    </div>
                                    <div className="text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                                        {formatRupiah(totalDaftar) || 'Rp 0'}
                                    </div>
                                </div>

                                <Link
                                    href="/pembayaran/payment-cost"
                                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Kembali
                                </Link>
                            </div>
                        </div>
                    </motion.div>

                    {/* Mode Selector */}
                    <motion.div
                        variants={itemVariants}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <div className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Jenis Pembayaran
                                </div>
                                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                                    {mode === 'bkp' &&
                                        'BKP (Biaya Kirim Pembelian)'}
                                    {mode === 'bkj' &&
                                        'BKJ (Biaya Kirim Penjualan)'}
                                    {mode === 'other' && 'Biaya Lainnya'}
                                </div>
                            </div>

                            <div className="inline-grid w-full grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:w-auto dark:border-slate-800 dark:bg-slate-950">
                                {modeOptions.map((opt) => {
                                    const active = mode === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setMode(opt.id)}
                                            className={`relative rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                                                active
                                                    ? 'text-white'
                                                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                            }`}
                                        >
                                            {active && (
                                                <motion.span
                                                    layoutId="pcModePill"
                                                    transition={{
                                                        type: 'spring',
                                                        stiffness: 420,
                                                        damping: 32,
                                                    }}
                                                    className="absolute inset-0 rounded-lg bg-emerald-600 shadow-sm"
                                                />
                                            )}
                                            <span className="relative z-10">
                                                {opt.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </motion.div>

                    {/* Input Bento Grid */}
                    <motion.div
                        variants={itemVariants}
                        className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]"
                    >
                        {/* Left Card: Informasi Dokumen */}
                        <Card className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                                <div className="flex items-center gap-2.5">
                                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                                        <FileText className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                            Informasi Dokumen
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">
                                            Isi tanggal bayar dan keterangan
                                            pembayaran.
                                        </div>
                                    </div>
                                </div>

                                {mode !== 'other' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setModalOpen(true)}
                                        disabled={!canOpenModal}
                                        className="h-9 rounded-xl bg-emerald-600 px-3.5 text-white shadow-sm hover:bg-emerald-700"
                                    >
                                        <Search className="mr-2 h-4 w-4" />
                                        Cari Data{' '}
                                        {mode === 'bkp' ? 'BKP' : 'BKJ'}
                                    </Button>
                                )}
                            </div>

                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                                <div>
                                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                        Tgl. Bayar
                                    </label>
                                    <Input
                                        type="date"
                                        value={tglBayar}
                                        onChange={(e) =>
                                            setTglBayar(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="mt-4">
                                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    Keterangan
                                </label>
                                <Textarea
                                    value={keterangan}
                                    onChange={(e) =>
                                        setKeterangan(e.target.value)
                                    }
                                    rows={6}
                                    placeholder="Masukkan keterangan pembayaran..."
                                    className="rounded-xl border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                />
                            </div>
                        </Card>

                        {/* Right Card: Rincian Pembayaran */}
                        <Card className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
                                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                    <Wallet className="h-4 w-4" />
                                </span>
                                <div>
                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                        Rincian Pembayaran
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                        Penanggung, jumlah biaya, dan alokasi
                                        pembukuan.
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 grid gap-3.5">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Penanggung Jawab
                                    </label>
                                    <Input
                                        value={penanggung}
                                        onChange={(e) =>
                                            setPenanggung(e.target.value)
                                        }
                                        placeholder="Nama penanggung..."
                                        className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    />
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Bill Amount
                                        </label>
                                        <Input
                                            value={formatRupiah(tagihan)}
                                            onChange={(e) =>
                                                setTagihan(
                                                    e.target.value.replace(
                                                        /[^0-9]/g,
                                                        '',
                                                    ),
                                                )
                                            }
                                            placeholder="Rp 0"
                                            inputMode="numeric"
                                            readOnly={mode === 'other'}
                                            className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                        />
                                        <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                            {formatRupiah(tagihan) || 'Rp 0'}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Last Paid
                                        </label>
                                        <Input
                                            value={formatRupiah(terakhirBayar)}
                                            placeholder="Rp 0"
                                            readOnly
                                            className="h-10 rounded-xl border-slate-200 bg-slate-100 text-slate-600 tabular-nums dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
                                        />
                                        <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                            {formatRupiah(terakhirBayar) ||
                                                'Rp 0'}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Remaining
                                        </label>
                                        <Input
                                            value={formatRupiah(sisaBayar)}
                                            placeholder="Rp 0"
                                            readOnly
                                            className="h-10 rounded-xl border-slate-200 bg-slate-100 text-slate-600 tabular-nums dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
                                        />
                                        <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                            {formatRupiah(sisaBayar) || 'Rp 0'}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Remaining Now
                                        </label>
                                        <Input
                                            value={formatRupiah(
                                                sisaBayarSekarang,
                                            )}
                                            placeholder="Rp 0"
                                            readOnly
                                            className={`h-10 rounded-xl border tabular-nums ${
                                                Number(sisaBayarSekarang) < 0
                                                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400'
                                            }`}
                                        />
                                        <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                            {formatRupiah(sisaBayarSekarang) ||
                                                'Rp 0'}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Jumlah Biaya
                                    </label>
                                    <Input
                                        value={jumlahBiaya}
                                        onChange={(e) =>
                                            setJumlahBiaya(e.target.value)
                                        }
                                        placeholder="0"
                                        inputMode="numeric"
                                        className="h-10 rounded-xl border-emerald-200 bg-emerald-50/40 font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white dark:border-emerald-800/70 dark:bg-emerald-950/20 dark:text-white"
                                    />
                                    <div className="mt-1 text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                        {formatRupiah(jumlahBiaya) || 'Rp 0'}
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Perkiraan Alokasi Biaya
                                        </label>
                                        <Input
                                            value={alokasiBiaya}
                                            onChange={(e) =>
                                                setAlokasiBiaya(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Beban No. Dokumen
                                        </label>
                                        <Input
                                            value={bebanNoDok}
                                            onChange={(e) =>
                                                setBebanNoDok(e.target.value)
                                            }
                                            placeholder={
                                                mode === 'other'
                                                    ? 'BIAYA'
                                                    : 'Pilih dari data...'
                                            }
                                            readOnly={mode !== 'other'}
                                            className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                        />
                                    </div>
                                </div>
                            </div>
                        </Card>
                    </motion.div>

                    {/* Items table */}
                    <motion.div variants={itemVariants}>
                        <Card className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                        Daftar Pembayaran
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                        Baris yang akan disimpan ke Payment Cost
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleBatal}
                                        className="h-9 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                    >
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                        Reset Form
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={handleMasuk}
                                        className="h-9 rounded-xl bg-sky-600 text-white shadow-sm hover:bg-sky-700"
                                    >
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Masuk ke Daftar
                                    </Button>
                                    <MenuAction
                                        action="create"
                                        type="button"
                                        onClick={handleSimpan}
                                        className="h-9 rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                                    >
                                        <Save className="mr-1.5 h-4 w-4" />
                                        Simpan
                                    </MenuAction>
                                </div>
                            </div>

                            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                <table className="min-w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-950/70 dark:text-slate-400">
                                        <tr>
                                            <th className="w-14 border-b border-slate-200 px-3 py-3 dark:border-slate-800">
                                                No.
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 dark:border-slate-800">
                                                Keterangan
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 dark:border-slate-800">
                                                Penanggung
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 text-right dark:border-slate-800">
                                                Jumlah Biaya
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 text-right dark:border-slate-800">
                                                Bill Amount
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 text-right dark:border-slate-800">
                                                Remaining Now
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 dark:border-slate-800">
                                                Alokasi Biaya
                                            </th>
                                            <th className="border-b border-slate-200 px-3 py-3 dark:border-slate-800">
                                                Dokumen Beban
                                            </th>
                                            <th className="w-16 border-b border-slate-200 px-3 py-3 text-center dark:border-slate-800">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                        {items.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={9}
                                                    className="px-4 py-10 text-center text-slate-500 dark:text-slate-400"
                                                >
                                                    Belum ada data di daftar
                                                    pembayaran.
                                                </td>
                                            </tr>
                                        )}
                                        <AnimatePresence initial={false}>
                                            {items.map((it) => (
                                                <motion.tr
                                                    key={it.no}
                                                    initial={{
                                                        opacity: 0,
                                                        y: 6,
                                                    }}
                                                    animate={{
                                                        opacity: 1,
                                                        y: 0,
                                                    }}
                                                    exit={{
                                                        opacity: 0,
                                                        x: -12,
                                                    }}
                                                    transition={{
                                                        duration: 0.2,
                                                    }}
                                                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                                >
                                                    <td className="px-3 py-3 font-medium text-slate-600 tabular-nums dark:text-slate-300">
                                                        {it.no}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-900 dark:text-slate-100">
                                                        {it.keterangan}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-700 dark:text-slate-300">
                                                        {it.penanggung}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                                        {formatRupiah(
                                                            it.jumlah,
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right text-slate-700 tabular-nums dark:text-slate-300">
                                                        {formatRupiah(
                                                            it.tagihan,
                                                        ) || '-'}
                                                    </td>
                                                    <td className="px-3 py-3 text-right text-slate-700 tabular-nums dark:text-slate-300">
                                                        {formatRupiah(
                                                            it.sisaBayarSekarang,
                                                        ) || '-'}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                            {it.alokasi}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 font-medium text-slate-700 dark:text-slate-300">
                                                        {it.dok}
                                                    </td>
                                                    <td className="px-3 py-3 text-center">
                                                        <button
                                                            type="button"
                                                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                                            onClick={() =>
                                                                handleDeleteItem(
                                                                    it.no,
                                                                )
                                                            }
                                                            title="Hapus"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </td>
                                                </motion.tr>
                                            ))}
                                        </AnimatePresence>
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    </motion.div>

                    {canOpenModal && (
                        <DataPickerModal
                            open={modalOpen}
                            onOpenChange={setModalOpen}
                            title={modalConfig.title}
                            fetchUrl={modalConfig.fetchUrl}
                            searchPlaceholder={modalConfig.searchPlaceholder}
                            columns={modalConfig.columns}
                            onPickRow={modalConfig.onPickRow}
                        />
                    )}
                </motion.div>
            </div>
        </>
    );
}

PaymentCostCreate.layout = (page) => {
    return <AppLayout children={page} breadcrumbs={breadcrumbs} />;
};
