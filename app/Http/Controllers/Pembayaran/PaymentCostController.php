<?php

namespace App\Http\Controllers\Pembayaran;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class PaymentCostController
{
    public function index()
    {
        return Inertia::render('pembayaran/payment-cost/index');
    }

    public function create()
    {
        return Inertia::render('pembayaran/payment-cost/create');
    }

    public function store(Request $request)
    {
        if (!Schema::hasTable('tb_bayar')) {
            return redirect()->back()->with('error', 'Tabel tb_bayar tidak ditemukan.');
        }

        $payload = $request->validate([
            'tgl_bayar' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.keterangan' => ['required', 'string'],
            'items.*.penanggung' => ['required', 'string'],
            'items.*.jumlah' => ['required', 'numeric'],
            'items.*.alokasi' => ['required', 'string'],
            'items.*.dok' => ['required', 'string'],
            'items.*.tagihan' => ['nullable', 'numeric'],
            'items.*.sisaBayarSekarang' => ['nullable', 'numeric'],
        ]);

        try {
            $result = DB::transaction(function () use ($payload) {
                // Prefix from tenant DB name: dbbbbs -> B3S, dbsja -> SJA (Left(UnitUsaha, 3))
                $dbName = (string) DB::connection()->getDatabaseName();
                if (strtolower($dbName) === 'dbbbbs') {
                    $prefix = 'B3S';
                } else {
                    $prefix = strtoupper(substr(preg_replace('/^db/i', '', $dbName), 0, 3));
                    if ($prefix === '') {
                        $prefix = 'UNK';
                    }
                }

                $codePrefix = $prefix . '/PC/';
                $last = DB::table('tb_bayar')
                    ->select('Kode_Bayar')
                    ->where('Kode_Bayar', 'like', $codePrefix . '%')
                    ->orderByDesc('Kode_Bayar')
                    ->limit(1)
                    ->lockForUpdate()
                    ->first();

                $lastNum = 0;
                $padWidth = 8;
                if ($last && isset($last->Kode_Bayar)) {
                    $parts = explode('/', (string) $last->Kode_Bayar);
                    $numStr = trim((string) end($parts));
                    if ($numStr === '' || !ctype_digit($numStr)) {
                        throw new \RuntimeException('Format Kode_Bayar terakhir tidak valid: ' . (string) $last->Kode_Bayar);
                    }
                    $padWidth = max(8, strlen($numStr));
                    $lastNum = (int) $numStr;
                }
                $nextNum = $lastNum + 1;
                $kodeBayar = $codePrefix . str_pad((string) $nextNum, $padWidth, '0', STR_PAD_LEFT);

                $tglBayar = (string) $payload['tgl_bayar']; // Y-m-d
                $tglPosting = now()->toDateString(); // Y-m-d

                // Sesuai VB6 cmdSimpan_Click:
                // Total = jumlah biaya, Bayar = 0, Sisa = jumlah biaya, Status = 'T'
                $rows = [];
                foreach ($payload['items'] as $idx => $it) {
                    $jumlah = (int) round((float) $it['jumlah']);
                    $rows[] = [
                        'Kode_Bayar' => $kodeBayar,
                        'No' => $idx + 1,
                        'Tgl_Bayar' => $tglBayar,
                        'Tgl_Posting' => $tglPosting,
                        'Keterangan' => (string) $it['keterangan'],
                        'Penanggung' => (string) $it['penanggung'],
                        'Total' => $jumlah,
                        'Bayar' => 0,
                        'Sisa' => $jumlah,
                        'beban_akun' => (string) $it['alokasi'],
                        'noduk_beban' => (string) $it['dok'],
                        'Status' => 'T',
                    ];
                }

                DB::table('tb_bayar')->insert($rows);

                // Sesuai VB6: increment pembayaran/jumlah_bayar & kurangi sisa pada BKP/BKJ
                foreach ($payload['items'] as $it) {
                    $dok = trim((string) $it['dok']);
                    $jumlah = (int) round((float) $it['jumlah']);
                    if ($dok === '' || $jumlah <= 0) {
                        continue;
                    }

                    if (Schema::hasTable('tb_biayakirimbeli')) {
                        DB::table('tb_biayakirimbeli')
                            ->where('no_bkp', $dok)
                            ->update([
                                'pembayaran' => DB::raw('COALESCE(pembayaran, 0) + ' . $jumlah),
                                'sisa' => DB::raw('COALESCE(sisa, 0) - ' . $jumlah),
                            ]);
                    }

                    if (Schema::hasTable('tb_biayakirimjual')) {
                        DB::table('tb_biayakirimjual')
                            ->where('no_bkj', $dok)
                            ->update([
                                'jumlah_bayar' => DB::raw('COALESCE(jumlah_bayar, 0) + ' . $jumlah),
                                'sisa' => DB::raw('COALESCE(sisa, 0) - ' . $jumlah),
                            ]);
                    }
                }

                return ['kode_bayar' => $kodeBayar];
            });

            return redirect()->route('pembayaran.payment-cost.index')
                ->with('success', 'Data Tersimpan: ' . $result['kode_bayar']);
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function bkpRows(Request $request)
    {
        if (!Schema::hasTable('tb_biayakirimbeli')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_biayakirimbeli');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('no_bkp', 'like', '%' . $search . '%')
                    ->orWhere('Vendor_Ekspedisi', 'like', '%' . $search . '%')
                    ->orWhere('no_inv', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $query->select([
            'no_bkp',
            'tanggal',
            'Vendor_Ekspedisi',
            'no_inv',
            'Total_Biaya',
            'pembayaran',
            'sisa',
            'trx_kas',
        ])->orderByDesc('no_bkp');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function bkjRows(Request $request)
    {
        if (!Schema::hasTable('tb_biayakirimjual')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_biayakirimjual');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('no_bkj', 'like', '%' . $search . '%')
                    ->orWhere('nama_vendor', 'like', '%' . $search . '%')
                    ->orWhere('no_inv', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $query->select([
            'no_bkj',
            'tanggal',
            'nama_vendor',
            'no_inv',
            'jumlah_inv',
            'jumlah_bayar',
            'sisa',
            'jurnal',
        ])->orderByDesc('no_bkj');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function rows(Request $request)
    {
        if (!Schema::hasTable('tb_bayar')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $filter = (string) $request->query('filter', 'belum');
        $period = (string) $request->query('period', 'today');
        $startDate = (string) $request->query('startDate');
        $endDate = (string) $request->query('endDate');
        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_bayar');

        // Sesuai VB6 cmbKategoriStatus_Click:
        // belum = sisa > 0 | sudah = sisa = 0 | belum_pdb = sisa = 0 and status = 'T' | all = sisa >= 0
        if ($filter === 'belum') {
            $query->where('Sisa', '>', 0);
        } elseif ($filter === 'sudah') {
            $query->where('Sisa', '=', 0);
        } elseif ($filter === 'belum_pdb') {
            $query->where('Sisa', '=', 0)->where('Status', 'T');
        } else {
            $query->where('Sisa', '>=', 0);
        }

        if ($period === 'today') {
            $query->whereDate('Tgl_Posting', now()->toDateString());
        } elseif ($period === 'week') {
            $query->whereBetween('Tgl_Posting', [now()->startOfWeek()->toDateString(), now()->endOfWeek()->toDateString()]);
        } elseif ($period === 'month') {
            $query->whereBetween('Tgl_Posting', [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()]);
        } elseif ($period === 'year') {
            $query->whereYear('Tgl_Posting', now()->year);
        } elseif ($period === 'range' && $startDate && $endDate) {
            $query->whereBetween('Tgl_Posting', [$startDate, $endDate]);
        }

        if ($search !== '') {
            $query->where('Kode_Bayar', 'like', '%' . $search . '%');
        }

        // Count distinct Kode_Bayar
        $total = DB::table(DB::raw("({$query->select('Kode_Bayar')->groupBy('Kode_Bayar')->toSql()}) as sub"))
            ->mergeBindings($query)
            ->count();

        $query->select([
            'Kode_Bayar',
            DB::raw('MIN(Tgl_Posting) as Tgl_Posting'),
            DB::raw('SUM(Total) as Total'),
            DB::raw('SUM(Bayar) as Bayar'),
            DB::raw('SUM(Sisa) as Sisa'),
        ])->groupBy('Kode_Bayar')->orderByDesc('Kode_Bayar');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function details(Request $request)
    {
        $kodeBayar = (string) $request->query('kode_bayar');
        if ($kodeBayar === '') {
            return response()->json(['rows' => [], 'total' => 0, 'summary' => null]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_bayar')->where('Kode_Bayar', $kodeBayar);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('Keterangan', 'like', '%' . $search . '%')
                    ->orWhere('Penanggung', 'like', '%' . $search . '%');
            });
        }

        // Summary should be based on filtered set
        $summary = [
            'total' => (clone $query)->sum('Total'),
            'bayar' => (clone $query)->sum('Bayar'),
            'sisa' => (clone $query)->sum('Sisa'),
        ];

        $total = (clone $query)->count();

        $query->orderBy('No');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json([
            'rows' => $query->get(),
            'total' => $total,
            'summary' => $summary,
        ]);
    }
}
