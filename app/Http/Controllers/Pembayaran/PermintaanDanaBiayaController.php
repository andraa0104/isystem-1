<?php

namespace App\Http\Controllers\Pembayaran;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class PermintaanDanaBiayaController
{
    private function tenantCompany(Request $request): array
    {
        $tenantDb = (string) ($request->cookie('tenant_database') ?? $request->session()->get('tenant.database', ''));
        if ($tenantDb === '') return [];
        return (array) config("tenants.companies.$tenantDb", []);
    }

    private function tenantPrefix(Request $request): string
    {
        $tenantDb = (string) ($request->cookie('tenant_database') ?? $request->session()->get('tenant.database', ''));
        if ($tenantDb === '') return 'SJA';
        if (strtolower($tenantDb) === 'dbbbbs') {
            return 'B3S';
        }
        // dbsja -> SJA, dbstg -> STG, etc.
        $trimmed = strtoupper(preg_replace('/^DB/i', '', $tenantDb));
        return $trimmed !== '' ? $trimmed : 'SJA';
    }

    private function fetchKasSaldoByCode(string $code): float
    {
        if (!Schema::hasTable('tb_kas')) {
            return 0.0;
        }

        $maxVoucher = DB::table('tb_kas')
            ->whereRaw('MID(Kode_Voucher, 5, 2) = ?', [$code])
            ->max('Kode_Voucher');

        if (! $maxVoucher) {
            return 0.0;
        }

        $row = DB::table('tb_kas')
            ->where('kode_voucher', $maxVoucher)
            ->select('saldo')
            ->first();

        return (float) ($row->saldo ?? 0);
    }

    private function fetchLimitSaldos(bool $lockCounter = false): array
    {
        $saldoCV = $this->fetchKasSaldoByCode('CV');
        $saldoBV = $this->fetchKasSaldoByCode('BV');
        $saldoSC = $this->fetchKasSaldoByCode('SC');

        $saldoPDO = 0.0;
        $saldoPDB = 0.0;
        $hasCounter = false;

        if (Schema::hasTable('tb_counter')) {
            $counterQuery = DB::table('tb_counter')
                ->whereIn('nama_tabel', ['saldo_pdo', 'saldo_pdb'])
                ->select(['nama_tabel', 'nomor_terakhir']);

            if ($lockCounter) {
                $counterQuery->lockForUpdate();
            }

            $counters = $counterQuery->get();
            if ($counters->isNotEmpty()) {
                $hasCounter = true;
                foreach ($counters as $c) {
                    $name = strtolower((string) ($c->nama_tabel ?? ''));
                    if ($name === 'saldo_pdo') {
                        $saldoPDO = (float) ($c->nomor_terakhir ?? 0);
                    } elseif ($name === 'saldo_pdb') {
                        $saldoPDB = (float) ($c->nomor_terakhir ?? 0);
                    }
                }
            }
        }

        return [
            'saldo_cv' => $saldoCV,
            'saldo_bv' => $saldoBV,
            'saldo_sc' => $saldoSC,
            'saldo_pdo' => $saldoPDO,
            'saldo_pdb' => $saldoPDB,
            'has_counter' => $hasCounter,
        ];
    }

    public function index()
    {
        return Inertia::render('pembayaran/permintaan-dana-biaya/index');
    }

    public function create()
    {
        return Inertia::render('pembayaran/permintaan-dana-biaya/create');
    }

    public function payCostRows(Request $request)
    {
        if (!Schema::hasTable('tb_bayar')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $base = DB::table('tb_bayar');

        if (Schema::hasColumn('tb_bayar', 'status') || Schema::hasColumn('tb_bayar', 'Status')) {
            $base->where('status', 'T');
        }
        if (Schema::hasColumn('tb_bayar', 'sisa') || Schema::hasColumn('tb_bayar', 'Sisa')) {
            $base->where('sisa', 0);
        }

        if ($search !== '') {
            $base->where(function ($q) use ($search) {
                $q->where('Kode_Bayar', 'like', '%' . $search . '%')
                    ->orWhere('Keterangan', 'like', '%' . $search . '%')
                    ->orWhere('Penanggung', 'like', '%' . $search . '%');
            });
        }

        // Use group-by for mysql only_full_group_by compatibility.
        $grouped = (clone $base)
            ->selectRaw('TRIM(Kode_Bayar) as kode_bayar')
            ->selectRaw('MAX(Tgl_Bayar) as tgl_bayar')
            ->selectRaw('MAX(Tgl_Posting) as tgl_posting')
            ->selectRaw('MAX(Penanggung) as penanggung')
            ->selectRaw('MAX(Keterangan) as keterangan')
            ->selectRaw('COALESCE(SUM(Total),0) as sum_total')
            ->selectRaw('COALESCE(SUM(Bayar),0) as sum_bayar')
            ->selectRaw('COALESCE(SUM(Sisa),0) as sum_sisa')
            ->groupBy(DB::raw('TRIM(Kode_Bayar)'));

        $total = DB::query()
            ->fromSub($grouped, 't')
            ->count();

        $paged = DB::query()
            ->fromSub($grouped, 't')
            ->orderByDesc('kode_bayar');

        if ($pageSize !== 'all') {
            $paged->forPage($page, $pageSize);
        }

        return response()->json([
            'rows' => $paged->get(),
            'total' => $total,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'tgl_buat' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.kode_bayar' => ['required', 'string'],
            'items.*.keterangan' => ['nullable', 'string'],
            'items.*.jumlah' => ['required', 'numeric', 'min:0.01'],
            'items.*.bayar' => ['nullable', 'numeric', 'min:0'],
            'items.*.sisa' => ['nullable', 'numeric', 'min:0'],
        ]);

        if (!Schema::hasTable('tb_kdpdb') || !Schema::hasTable('tb_pdb')) {
            return redirect()->back()->with('error', 'Tabel PDB belum tersedia di database.');
        }

        $prefix = $this->tenantPrefix($request);
        $tglBuat = Carbon::parse($validated['tgl_buat'])->toDateString();
        $tglPosting = Carbon::now()->toDateString();

        $items = collect($validated['items'])->values();
        $totalJumlah = $items->sum(function ($row) {
            return (float) $row['jumlah'];
        });
        $totalBayar = $items->sum(function ($row) {
            return (float) ($row['bayar'] ?? 0);
        });
        $totalSisa = $items->sum(function ($row) {
            return (float) ($row['sisa'] ?? 0);
        });

        $hasTbPdbKeterangan = Schema::hasColumn('tb_pdb', 'Keterangan') || Schema::hasColumn('tb_pdb', 'keterangan');
        $hasTbPdbBayar = Schema::hasColumn('tb_pdb', 'Bayar') || Schema::hasColumn('tb_pdb', 'bayar');
        $hasTbPdbSisa = Schema::hasColumn('tb_pdb', 'Sisa') || Schema::hasColumn('tb_pdb', 'sisa');
        $hasVb6HeaderSchema = Schema::hasColumn('tb_kdpdb', 'Total_PDBNow') && Schema::hasColumn('tb_kdpdb', 'id');

        $limitError = null;

        DB::transaction(function () use (
            $prefix,
            $tglBuat,
            $tglPosting,
            $items,
            $totalJumlah,
            $totalBayar,
            $totalSisa,
            $hasTbPdbKeterangan,
            $hasTbPdbBayar,
            $hasTbPdbSisa,
            $hasVb6HeaderSchema,
            &$limitError
        ) {
            $saldos = $this->fetchLimitSaldos(true);

            if (Schema::hasTable('tb_counter') && ! $saldos['has_counter']) {
                $limitError = 'Data saldo tidak ditemukan!';
                return;
            }

            $allSaldo = $saldos['saldo_cv']
                + $saldos['saldo_bv']
                + $saldos['saldo_sc']
                + $saldos['saldo_pdo']
                + $saldos['saldo_pdb']
                + $totalJumlah;

            if ($allSaldo >= 600000001) {
                $limitError = 'Transaksi Illegal, Melebihi LIMIT';
                return;
            }

            if ($hasVb6HeaderSchema) {
                $insertedId = DB::table('tb_kdpdb')->insertGetId([
                    'No_PDB' => '',
                    'Tgl_Buat' => $tglBuat,
                    'Tgl_Posting' => $tglPosting,
                    'Kas_bank1' => $saldos['saldo_bv'],
                    'Kas_Bank2' => $saldos['saldo_sc'],
                    'Kas_Tunai' => $saldos['saldo_cv'],
                    'Saldo_PDO' => $saldos['saldo_pdo'],
                    'Saldo_PDB' => $saldos['saldo_pdb'],
                    'Total_PDBNow' => $totalJumlah,
                ]);

                $noPdb = $prefix . '.PDB-' . str_pad((string) $insertedId, 7, '0', STR_PAD_LEFT);

                DB::table('tb_kdpdb')
                    ->where('id', $insertedId)
                    ->update(['No_PDB' => $noPdb]);
            } else {
                $last = DB::table('tb_kdpdb')
                    ->selectRaw('TRIM(No_PDB) as no_pdb')
                    ->where('No_PDB', 'like', $prefix . '.PDB-%')
                    ->orderByDesc('No_PDB')
                    ->lockForUpdate()
                    ->first();

                $lastNumber = 0;
                if ($last && isset($last->no_pdb) && preg_match('/[-\\/](\\d+)$/', (string) $last->no_pdb, $m)) {
                    $lastNumber = (int) $m[1];
                }

                $noPdb = $prefix . '.PDB-' . str_pad((string) ($lastNumber + 1), 7, '0', STR_PAD_LEFT);

                DB::table('tb_kdpdb')->insert([
                    'No_PDB' => $noPdb,
                    'Tgl_Buat' => $tglBuat,
                    'Tgl_Posting' => $tglPosting,
                    'Kas_Bank' => $saldos['saldo_bv'],
                    'Kas_Tunai' => $saldos['saldo_cv'],
                    'Total' => $totalJumlah,
                    'Transfer' => $totalBayar,
                    'Sisa' => $totalSisa,
                ]);
            }

            $detailRows = $items->map(function ($row, $idx) use ($noPdb, $hasTbPdbKeterangan, $hasTbPdbBayar, $hasTbPdbSisa) {
                $kodeBayar = trim((string) $row['kode_bayar']);

                if (Schema::hasTable('tb_bayar')) {
                    DB::table('tb_bayar')
                        ->whereRaw('TRIM(Kode_Bayar) = ?', [$kodeBayar])
                        ->where('status', 'T')
                        ->where('sisa', 0)
                        ->update(['status' => 'Y']);
                }

                $data = [
                    'No_PDB' => $noPdb,
                    'Kode_Bayar' => $kodeBayar,
                    'No' => $idx + 1,
                    'Jumlah' => (float) $row['jumlah'],
                ];

                if ($hasTbPdbKeterangan) {
                    $data['Keterangan'] = (string) ($row['keterangan'] ?? '');
                }
                if ($hasTbPdbBayar && isset($row['bayar'])) {
                    $data['Bayar'] = (float) $row['bayar'];
                }
                if ($hasTbPdbSisa && isset($row['sisa'])) {
                    $data['Sisa'] = (float) $row['sisa'];
                }

                return $data;
            })->all();

            DB::table('tb_pdb')->insert($detailRows);

            if ($saldos['has_counter']) {
                $nominalPdb = (int) round($totalJumlah);
                $saldoPdbInt = (int) round($saldos['saldo_pdb']);
                DB::table('tb_counter')
                    ->where('nama_tabel', 'saldo_pdb')
                    ->where('nomor_terakhir', $saldoPdbInt)
                    ->update([
                        'nomor_terakhir' => DB::raw('nomor_terakhir + ' . $nominalPdb),
                    ]);
            }
        });

        if ($limitError !== null) {
            return redirect()->back()->with('error', $limitError);
        }

        return redirect('/pembayaran/permintaan-dana-biaya')
            ->with('success', 'Alhamdulillah, Input PDB Berhasil');
    }

    public function rows(Request $request)
    {
        if (!Schema::hasTable('tb_kdpdb')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);
        $period = $request->query('period', 'today');
        $startDate = $request->query('startDate');
        $endDate = $request->query('endDate');

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_kdpdb');

        // Period Filtering
        switch ($period) {
            case 'today':
                $query->whereDate('Tgl_Buat', Carbon::today());
                break;
            case 'this_week':
                $query->whereBetween('Tgl_Buat', [Carbon::now()->startOfWeek(), Carbon::now()->endOfWeek()]);
                break;
            case 'this_month':
                $query->whereMonth('Tgl_Buat', Carbon::now()->month)
                    ->whereYear('Tgl_Buat', Carbon::now()->year);
                break;
            case 'this_year':
                $query->whereYear('Tgl_Buat', Carbon::now()->year);
                break;
            case 'custom':
                if ($startDate && $endDate) {
                    $query->whereBetween('Tgl_Buat', [$startDate, $endDate]);
                }
                break;
            case 'all':
            default:
                break;
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('No_PDB', 'like', '%' . $search . '%')
                    ->orWhere('no_pdb', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $hasVb6Cols = Schema::hasColumn('tb_kdpdb', 'Total_PDBNow');
        $selectCols = [
            DB::raw('No_PDB as no_pdb'),
            DB::raw('Tgl_Buat as tgl_buat'),
            DB::raw('Tgl_Posting as tgl_posting'),
            DB::raw('Kas_Tunai as kas_tunai'),
        ];

        if ($hasVb6Cols) {
            $selectCols[] = DB::raw('Kas_bank1 as kas_bank');
            $selectCols[] = DB::raw('Kas_bank1 as kas_bank1');
            $selectCols[] = DB::raw('Kas_Bank2 as kas_bank2');
            $selectCols[] = DB::raw('Saldo_PDO as saldo_pdo');
            $selectCols[] = DB::raw('Saldo_PDB as saldo_pdb');
            $selectCols[] = DB::raw('Total_PDBNow as total');
            $selectCols[] = DB::raw('0 as transfer');
            $selectCols[] = DB::raw('Total_PDBNow as sisa');
        } else {
            $selectCols[] = DB::raw('Kas_Bank as kas_bank');
            $selectCols[] = DB::raw('Total as total');
            $selectCols[] = DB::raw('Transfer as transfer');
            $selectCols[] = DB::raw('Sisa as sisa');
        }

        $query->select($selectCols)->orderByDesc('no_pdb');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function detailRows(Request $request)
    {
        if (!Schema::hasTable('tb_pdb')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $noPdb = trim((string) $request->query('no_pdb', ''));
        if ($noPdb === '') {
            return response()->json(['message' => 'Parameter no_pdb wajib diisi.'], 422);
        }

        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_pdb')->whereRaw('TRIM(No_PDB) = ?', [$noPdb]);

        $total = (clone $query)->count();

        $hasKeterangan = Schema::hasColumn('tb_pdb', 'Keterangan') || Schema::hasColumn('tb_pdb', 'keterangan');
        $query->select([
            DB::raw('No_PDB as no_pdb'),
            DB::raw('Kode_Bayar as kode_bayar'),
            DB::raw('No as no'),
            $hasKeterangan ? DB::raw('Keterangan as keterangan') : DB::raw("'' as keterangan"),
            DB::raw('Jumlah as jumlah'),
        ])->orderBy('no');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function bayarDetail(Request $request)
    {
        if (!Schema::hasTable('tb_bayar')) {
            return response()->json(['rows' => []], 404);
        }

        $kodeBayar = trim((string) $request->query('kode_bayar', ''));
        if ($kodeBayar === '') {
            return response()->json(['message' => 'Parameter kode_bayar wajib diisi.'], 422);
        }

        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $where = function ($q) use ($kodeBayar) {
            $q->whereRaw('TRIM(Kode_Bayar) = ?', [$kodeBayar]);
        };

        $total = DB::table('tb_bayar')->where($where)->count();

        $sums = DB::table('tb_bayar')
            ->where($where)
            ->selectRaw(
                'COALESCE(SUM(Total),0) as sum_total, COALESCE(SUM(Bayar),0) as sum_bayar, COALESCE(SUM(Sisa),0) as sum_sisa'
            )
            ->first();

        $rowsQuery = DB::table('tb_bayar')
            ->where($where)
            ->select([
                'Kode_Bayar',
                'No',
                'Tgl_Bayar',
                'Tgl_Posting',
                'Keterangan',
                'Penanggung',
                'Total',
                'Bayar',
                'Sisa',
                'beban_akun',
                'noduk_beban',
            ])
            ->orderBy('No');

        if ($pageSize !== 'all') {
            $rowsQuery->forPage($page, $pageSize);
        }

        $rows = $rowsQuery->get();

        return response()->json([
            'rows' => $rows,
            'total' => $total,
            'sums' => [
                'total' => (float) ($sums->sum_total ?? 0),
                'bayar' => (float) ($sums->sum_bayar ?? 0),
                'sisa' => (float) ($sums->sum_sisa ?? 0),
            ],
        ]);
    }

    public function print(Request $request)
    {
        $company = $this->tenantCompany($request);

        if (!Schema::hasTable('tb_kdpdb') || !Schema::hasTable('tb_pdb')) {
            return Inertia::render('pembayaran/permintaan-dana-biaya/print', [
                'header' => null,
                'details' => [],
                'totals' => [],
                'company' => $company,
                'printDate' => Carbon::now()->locale('id')->translatedFormat('d F Y'),
            ]);
        }

        $noPdb = trim((string) $request->query('no_pdb', ''));
        if ($noPdb === '') {
            return redirect()->back()->with('error', 'Parameter no_pdb wajib diisi.');
        }

        $hasVb6Cols = Schema::hasColumn('tb_kdpdb', 'Total_PDBNow');
        $headerSelect = [
            DB::raw('No_PDB as no_pdb'),
            DB::raw('Tgl_Buat as tgl_buat'),
            DB::raw('Tgl_Posting as tgl_posting'),
            DB::raw('Kas_Tunai as kas_tunai'),
        ];
        if ($hasVb6Cols) {
            $headerSelect[] = DB::raw('Kas_bank1 as kas_bank');
            $headerSelect[] = DB::raw('Kas_bank1 as kas_bank1');
            $headerSelect[] = DB::raw('Kas_Bank2 as kas_bank2');
            $headerSelect[] = DB::raw('Saldo_PDO as saldo_pdo');
            $headerSelect[] = DB::raw('Saldo_PDB as saldo_pdb');
            $headerSelect[] = DB::raw('Total_PDBNow as total_pdb_now');
        } else {
            $headerSelect[] = DB::raw('Kas_Bank as kas_bank');
        }

        $header = DB::table('tb_kdpdb')
            ->select($headerSelect)
            ->whereRaw('TRIM(No_PDB) = ?', [$noPdb])
            ->first();
        $hasPdbKeterangan = Schema::hasColumn('tb_pdb', 'Keterangan') || Schema::hasColumn('tb_pdb', 'keterangan');
        $details = DB::table('tb_pdb')
            ->whereRaw('TRIM(No_PDB) = ?', [$noPdb])
            ->select([
                DB::raw('No as no'),
                DB::raw('Kode_Bayar as kode_bayar'),
                $hasPdbKeterangan ? DB::raw('Keterangan as keterangan') : DB::raw("'' as keterangan"),
                DB::raw('Jumlah as jumlah'),
            ])
            ->orderBy('no')
            ->get();

        $totals = [
            'jumlah' => $details->sum('jumlah'),
        ];

        return Inertia::render('pembayaran/permintaan-dana-biaya/print', [
            'header' => $header,
            'details' => $details,
            'totals' => $totals,
            'company' => $company,
            'printDate' => Carbon::now()->locale('id')->translatedFormat('d F Y'),
        ]);
    }
}
