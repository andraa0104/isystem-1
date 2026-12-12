<?php

namespace App\Http\Controllers\Pembayaran;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Carbon\Carbon;

class PermintaanDanaOperasionalController
{
    private function resolveUnitPrefix(): string
    {
        $dbName = (string) DB::connection()->getDatabaseName();
        if (strtolower($dbName) === 'dbbbbs') {
            return 'B3S';
        }
        $prefix = strtoupper(preg_replace('/^db/i', '', $dbName));
        return $prefix !== '' ? $prefix : 'UNK';
    }

    private function fetchKasSaldos(): array
    {
        $kasTunai = 0.0;
        $bank1 = 0.0;
        $bank2 = 0.0;

        if (!Schema::hasTable('tb_kas')) {
            return [
                'kas_tunai' => 0.0,
                'bank1' => 0.0,
                'bank2' => 0.0,
                'kas_bank' => 0.0,
                'total_kas' => 0.0,
            ];
        }

        $rows = DB::select("
            SELECT t1.kode_voucher, t1.saldo
            FROM tb_kas t1
            INNER JOIN (
                SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(kode_voucher,'/',2),'/',-1) AS jenis,
                       MAX(CAST(SUBSTRING_INDEX(kode_voucher,'/',-1) AS UNSIGNED)) AS nomor
                FROM tb_kas
                GROUP BY jenis
            ) t2
              ON SUBSTRING_INDEX(SUBSTRING_INDEX(t1.kode_voucher,'/',2),'/',-1) = t2.jenis
             AND CAST(SUBSTRING_INDEX(t1.kode_voucher,'/',-1) AS UNSIGNED) = t2.nomor
            ORDER BY t2.jenis
        ");

        foreach ($rows as $row) {
            $voucher = (string) ($row->kode_voucher ?? '');
            $parts = explode('/', $voucher);
            $jenis = isset($parts[1]) ? strtoupper(trim($parts[1])) : '';
            $saldo = (float) ($row->saldo ?? 0);

            if ($jenis === 'CV') {
                $kasTunai = $saldo;
            } elseif ($jenis === 'BV') {
                $bank1 = $saldo;
            } elseif ($jenis === 'SC') {
                $bank2 = $saldo;
            }
        }

        return [
            'kas_tunai' => $kasTunai,
            'bank1' => $bank1,
            'bank2' => $bank2,
            'kas_bank' => $bank1 + $bank2,
            'total_kas' => $kasTunai + $bank1 + $bank2,
        ];
    }

    private function fetchCounterSaldos(bool $lock = false): array
    {
        $saldoPdo = 0.0;
        $saldoPdb = 0.0;
        $hasCounter = false;

        if (Schema::hasTable('tb_counter')) {
            $q = DB::table('tb_counter')
                ->whereIn('nama_tabel', ['saldo_pdo', 'saldo_pdb'])
                ->select(['nama_tabel', 'nomor_terakhir']);
            if ($lock) {
                $q->lockForUpdate();
            }
            $rows = $q->get();
            if ($rows->isNotEmpty()) {
                $hasCounter = true;
                foreach ($rows as $r) {
                    $name = strtolower((string) ($r->nama_tabel ?? ''));
                    if ($name === 'saldo_pdo') {
                        $saldoPdo = (float) ($r->nomor_terakhir ?? 0);
                    } elseif ($name === 'saldo_pdb') {
                        $saldoPdb = (float) ($r->nomor_terakhir ?? 0);
                    }
                }
            }
        }

        return [
            'saldo_pdo' => $saldoPdo,
            'saldo_pdb' => $saldoPdb,
            'has_counter' => $hasCounter,
        ];
    }

    public function index()
    {
        return Inertia::render('pembayaran/permintaan-dana-operasional/index');
    }

    public function create()
    {
        return Inertia::render('pembayaran/permintaan-dana-operasional/create');
    }

    public function rows(Request $request)
    {
        if (!Schema::hasTable('tb_kdpdo')) {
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

        $query = DB::table('tb_kdpdo');

        // Period Filtering
        $dateCol = DB::raw("STR_TO_DATE(posting_date, '%d.%m.%Y')");
        switch ($period) {
            case 'today':
                $query->whereRaw("STR_TO_DATE(posting_date, '%d.%m.%Y') = ?", [Carbon::today()->toDateString()]);
                break;
            case 'this_week':
                $query->whereBetween($dateCol, [Carbon::now()->startOfWeek(), Carbon::now()->endOfWeek()]);
                break;
            case 'this_month':
                $query->whereRaw("MONTH(STR_TO_DATE(posting_date, '%d.%m.%Y')) = ? AND YEAR(STR_TO_DATE(posting_date, '%d.%m.%Y')) = ?", [Carbon::now()->month, Carbon::now()->year]);
                break;
            case 'this_year':
                $query->whereRaw("YEAR(STR_TO_DATE(posting_date, '%d.%m.%Y')) = ?", [Carbon::now()->year]);
                break;
            case 'custom':
                if ($startDate && $endDate) {
                    $query->whereBetween($dateCol, [$startDate, $endDate]);
                }
                break;
            case 'all':
            default:
                break;
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('no_pdo', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $hasSisaPdo = Schema::hasColumn('tb_kdpdo', 'sisa_pdo');
        $query->select([
            'no_pdo',
            'posting_date',
            'kas_bank',
            'kas_tunai',
            'jumlah_pdo',
            'jumlah_ditransfer',
            $hasSisaPdo
                ? 'sisa_pdo'
                : DB::raw('(COALESCE(jumlah_pdo, 0) - COALESCE(jumlah_ditransfer, 0)) as sisa_pdo'),
        ])->orderByDesc('no_pdo');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function pdoRows(Request $request, string $noPdo)
    {
        if (!Schema::hasTable('tb_pdo')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_pdo')->whereRaw('TRIM(no_pdo) = ?', [trim($noPdo)]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('no_fi', 'like', '%' . $search . '%')
                    ->orWhere('ref_po', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $hasRemark = Schema::hasColumn('tb_pdo', 'remark');
        $query->select([
            'no_pdo',
            'posting_date',
            'no_fi',
            'inv_date',
            'ref_po',
            'vendor',
            'jumlah_inv',
            'jumlah_bayar',
            'tgl_bayar',
            'pdo_now',
            'lastend_pdo',
            $hasRemark ? 'remark' : DB::raw("'' as remark"),
        ])->orderByDesc('no_pdo');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function fiRows(Request $request)
    {
        if (!Schema::hasTable('tb_kdinvin')) {
            return response()->json(['rows' => [], 'total' => 0]);
        }

        $search = trim((string) $request->query('search', ''));
        $pageSizeRaw = $request->query('pageSize', 5);
        $pageRaw = $request->query('page', 1);

        $page = max(1, (int) $pageRaw);
        $pageSize = $pageSizeRaw === 'all' ? 'all' : max(1, (int) $pageSizeRaw);

        $query = DB::table('tb_kdinvin');

        // Sesuai VB6: tampilkan FI yang pembayarannya belum habis di-PDO (pembayaran > jumlah_pdo)
        if (Schema::hasColumn('tb_kdinvin', 'pembayaran') && (Schema::hasColumn('tb_kdinvin', 'jumlah_pdo') || Schema::hasColumn('tb_kdinvin', 'Jumlah_PDO'))) {
            $pdoCol = Schema::hasColumn('tb_kdinvin', 'jumlah_pdo') ? 'jumlah_pdo' : 'Jumlah_PDO';
            $query->whereRaw("COALESCE(pembayaran, 0) > COALESCE({$pdoCol}, 0)");
        }

        if ($search !== '') {
            // Search LIKE only for: no_doc, ref_po, nm_vdr
            $query->where(function ($q) use ($search) {
                $q->where('no_doc', 'like', '%' . $search . '%')
                    ->orWhere('ref_po', 'like', '%' . $search . '%')
                    ->orWhere('nm_vdr', 'like', '%' . $search . '%');
            });
        }

        $total = (clone $query)->count();

        $query->select([
            'no_doc',
            't_doc',
            'inv_d',
            'ref_po',
            'nm_vdr',
            'total',
            'pembayaran',
            'sisa_bayar',
            'tgl_bayar',
            'jurnal',
            'Jumlah_PDO',
        ])->orderByDesc('no_doc');

        if ($pageSize !== 'all') {
            $query->forPage($page, $pageSize);
        }

        return response()->json(['rows' => $query->get(), 'total' => $total]);
    }

    public function fiDetail(string $noDoc)
    {
        if (!Schema::hasTable('tb_kdinvin')) {
            return response()->json(['header' => null, 'last_pdo' => 0], 404);
        }

        $header = DB::table('tb_kdinvin')
            ->where('no_doc', $noDoc)
            ->first();

        if (!$header) {
            return response()->json(['header' => null, 'last_pdo' => 0], 404);
        }

        $lastPdo = 0;
        if (Schema::hasTable('tb_pdo')) {
            $lastQuery = DB::table('tb_pdo')->where('no_fi', $noDoc);
            if (Schema::hasColumn('tb_pdo', 'posting_date')) {
                $lastQuery->orderByDesc('posting_date');
            }
            if (Schema::hasColumn('tb_pdo', 'no_urut')) {
                $lastQuery->orderByDesc('no_urut');
            }
            $lastRow = $lastQuery->select(['lastend_pdo'])->first();
            if ($lastRow && isset($lastRow->lastend_pdo)) {
                $lastPdo = (float) $lastRow->lastend_pdo;
            }
        }

        return response()->json([
            'header' => $header,
            'last_pdo' => $lastPdo,
        ]);
    }

    public function store(Request $request)
    {
        if (!Schema::hasTable('tb_pdo')) {
            return redirect()->back()->with('error', 'Tabel tb_pdo tidak ditemukan.');
        }
        if (!Schema::hasTable('tb_kdinvin')) {
            return redirect()->back()->with('error', 'Tabel tb_kdinvin tidak ditemukan.');
        }

        $payload = $request->validate([
            'ket' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.no_fi' => ['required', 'string'],
            'items.*.no_inv' => ['nullable', 'string'],
            'items.*.inv_date' => ['nullable', 'string'],
            'items.*.ref_po' => ['nullable', 'string'],
            'items.*.vendor' => ['nullable', 'string'],
            'items.*.jumlah_inv' => ['nullable', 'numeric'],
            'items.*.jumlah_bayar' => ['nullable', 'numeric'],
            'items.*.tgl_bayar' => ['nullable', 'string'],
            'items.*.last_pdo' => ['nullable', 'numeric'],
            'items.*.pdo_now' => ['required', 'numeric'],
            'items.*.lastend_pdo' => ['nullable', 'numeric'],
            'items.*.remark' => ['nullable', 'string'],
        ]);

        try {
            $result = DB::transaction(function () use ($payload) {
                $prefix = $this->resolveUnitPrefix();
                $postingDate = now()->format('d.m.Y');

                $counters = $this->fetchCounterSaldos(true);
                if (Schema::hasTable('tb_counter') && ! $counters['has_counter']) {
                    throw new \RuntimeException('Data saldo tidak ditemukan!');
                }

                $kas = $this->fetchKasSaldos();
                $totalPdoNow = 0.0;
                foreach ($payload['items'] as $it) {
                    $pdoNow = (float) $it['pdo_now'];
                    if ($pdoNow < 0) {
                        throw new \RuntimeException('PDO Now tidak boleh minus.');
                    }
                    $totalPdoNow += $pdoNow;
                }

                // Validasi VB6: SaldoPDO + SaldoPDB + TotalPDO + TotalKas <= 600.000.000
                $kasPdo = $counters['saldo_pdo'] + $counters['saldo_pdb'] + $totalPdoNow + $kas['total_kas'];
                if ($kasPdo > 600000000) {
                    throw new \RuntimeException('Limit, batalkan sesuai kebutuhan !');
                }

                $hasKdpdo = Schema::hasTable('tb_kdpdo');
                $hasKdpdoId = $hasKdpdo && Schema::hasColumn('tb_kdpdo', 'id');

                if ($hasKdpdo && $hasKdpdoId) {
                    $kdpdoInsert = [
                        'no_pdo' => '',
                        'posting_date' => $postingDate,
                    ];
                    if (Schema::hasColumn('tb_kdpdo', 'kas_bank')) {
                        $kdpdoInsert['kas_bank'] = $kas['kas_bank'];
                    }
                    if (Schema::hasColumn('tb_kdpdo', 'kas_tunai')) {
                        $kdpdoInsert['kas_tunai'] = $kas['kas_tunai'];
                    }
                    if (Schema::hasColumn('tb_kdpdo', 'jumlah_pdo')) {
                        $kdpdoInsert['jumlah_pdo'] = $totalPdoNow;
                    }
                    if (Schema::hasColumn('tb_kdpdo', 'jumlah_ditransfer')) {
                        $kdpdoInsert['jumlah_ditransfer'] = 0;
                    }
                    if (Schema::hasColumn('tb_kdpdo', 'ket')) {
                        $kdpdoInsert['ket'] = (string) ($payload['ket'] ?? '');
                    }
                    if (Schema::hasColumn('tb_kdpdo', 'sisa_pdo')) {
                        $kdpdoInsert['sisa_pdo'] = $totalPdoNow;
                    }

                    $insertedId = DB::table('tb_kdpdo')->insertGetId($kdpdoInsert);
                    $noPdo = $prefix . '.PDO-' . str_pad((string) $insertedId, 7, '0', STR_PAD_LEFT);

                    DB::table('tb_kdpdo')
                        ->where('id', $insertedId)
                        ->update(['no_pdo' => $noPdo]);
                } else {
                    $codePrefix = $prefix . '.PDO-';
                    $last = DB::table('tb_pdo')
                        ->select('no_pdo')
                        ->where('no_pdo', 'like', $codePrefix . '%')
                        ->orderByDesc('no_pdo')
                        ->limit(1)
                        ->lockForUpdate()
                        ->first();

                    $lastNum = 0;
                    $padWidth = 7;
                    if ($last && isset($last->no_pdo)) {
                        $str = (string) $last->no_pdo;
                        $pos = strrpos($str, '-');
                        $numStr = $pos === false ? '' : trim(substr($str, $pos + 1));
                        if ($numStr !== '' && ctype_digit($numStr)) {
                            $padWidth = strlen($numStr);
                            $lastNum = (int) $numStr;
                        }
                    }
                    $noPdo = $codePrefix . str_pad((string) ($lastNum + 1), $padWidth, '0', STR_PAD_LEFT);

                    if ($hasKdpdo) {
                        $kdpdoInsert = [
                            'no_pdo' => $noPdo,
                            'posting_date' => $postingDate,
                        ];
                        if (Schema::hasColumn('tb_kdpdo', 'kas_bank')) {
                            $kdpdoInsert['kas_bank'] = $kas['kas_bank'];
                        }
                        if (Schema::hasColumn('tb_kdpdo', 'kas_tunai')) {
                            $kdpdoInsert['kas_tunai'] = $kas['kas_tunai'];
                        }
                        if (Schema::hasColumn('tb_kdpdo', 'jumlah_pdo')) {
                            $kdpdoInsert['jumlah_pdo'] = $totalPdoNow;
                        }
                        if (Schema::hasColumn('tb_kdpdo', 'jumlah_ditransfer')) {
                            $kdpdoInsert['jumlah_ditransfer'] = 0;
                        }
                        if (Schema::hasColumn('tb_kdpdo', 'ket')) {
                            $kdpdoInsert['ket'] = (string) ($payload['ket'] ?? '');
                        }
                        if (Schema::hasColumn('tb_kdpdo', 'sisa_pdo')) {
                            $kdpdoInsert['sisa_pdo'] = $totalPdoNow;
                        }
                        DB::table('tb_kdpdo')->updateOrInsert(['no_pdo' => $noPdo], $kdpdoInsert);
                    }
                }

                $hasNoUrut = Schema::hasColumn('tb_pdo', 'no_urut');
                $hasNoFi = Schema::hasColumn('tb_pdo', 'no_fi');
                $hasNoInv = Schema::hasColumn('tb_pdo', 'no_inv');
                $hasInvDate = Schema::hasColumn('tb_pdo', 'inv_date');
                $hasRefPo = Schema::hasColumn('tb_pdo', 'ref_po');
                $hasVendor = Schema::hasColumn('tb_pdo', 'vendor');
                $hasJumlahInv = Schema::hasColumn('tb_pdo', 'jumlah_inv');
                $hasJumlahBayar = Schema::hasColumn('tb_pdo', 'jumlah_bayar');
                $hasTglBayar = Schema::hasColumn('tb_pdo', 'tgl_bayar');
                $hasLastPdo = Schema::hasColumn('tb_pdo', 'last_pdo');
                $hasPdoNow = Schema::hasColumn('tb_pdo', 'pdo_now');
                $hasLastEnd = Schema::hasColumn('tb_pdo', 'lastend_pdo');
                $hasRemark = Schema::hasColumn('tb_pdo', 'remark');

                $rows = [];
                foreach ($payload['items'] as $idx => $it) {
                    $pdoNow = (float) $it['pdo_now'];
                    $jumlahInv = (float) ($it['jumlah_inv'] ?? 0);
                    $jumlahBayar = (float) ($it['jumlah_bayar'] ?? 0);

                    $tglBayarRaw = trim((string) ($it['tgl_bayar'] ?? ''));
                    if ($tglBayarRaw !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $tglBayarRaw) === 1) {
                        $parts = explode('-', $tglBayarRaw);
                        $tglBayarRaw = $parts[2] . '.' . $parts[1] . '.' . $parts[0];
                    }

                    $lastPdo = (float) ($it['last_pdo'] ?? 0);
                    // Sesuai VB6 HitungPDO: LastEndPDO = LastPDO + PDONow
                    $lastEnd = array_key_exists('lastend_pdo', $it) && $it['lastend_pdo'] !== null
                        ? (float) $it['lastend_pdo']
                        : ($lastPdo + $pdoNow);

                    $row = [
                        'no_pdo' => $noPdo,
                        'posting_date' => $postingDate,
                    ];

                    if ($hasNoUrut) $row['no_urut'] = $idx + 1;
                    if ($hasNoFi) $row['no_fi'] = trim((string) $it['no_fi']);
                    if ($hasNoInv) $row['no_inv'] = (string) ($it['no_inv'] ?? '');
                    if ($hasInvDate) $row['inv_date'] = (string) ($it['inv_date'] ?? '');
                    if ($hasRefPo) $row['ref_po'] = (string) ($it['ref_po'] ?? '');
                    if ($hasVendor) $row['vendor'] = (string) ($it['vendor'] ?? '');
                    if ($hasJumlahInv) $row['jumlah_inv'] = $jumlahInv;
                    if ($hasJumlahBayar) $row['jumlah_bayar'] = $jumlahBayar;
                    if ($hasTglBayar) $row['tgl_bayar'] = $tglBayarRaw;
                    if ($hasLastPdo) $row['last_pdo'] = $lastPdo;
                    if ($hasPdoNow) $row['pdo_now'] = $pdoNow;
                    if ($hasLastEnd) $row['lastend_pdo'] = $lastEnd;
                    if ($hasRemark) $row['remark'] = (string) ($it['remark'] ?? '');

                    $rows[] = $row;
                }

                DB::table('tb_pdo')->insert($rows);

                // Update jumlah_pdo di tb_kdinvin: jumlah_pdo = jumlah_pdo + pdo_now
                $pdoCol = Schema::hasColumn('tb_kdinvin', 'jumlah_pdo')
                    ? 'jumlah_pdo'
                    : (Schema::hasColumn('tb_kdinvin', 'Jumlah_PDO') ? 'Jumlah_PDO' : null);

                if ($pdoCol !== null) {
                    foreach ($rows as $row) {
                        if (!isset($row['no_fi']) || !isset($row['pdo_now'])) {
                            continue;
                        }
                        DB::table('tb_kdinvin')
                            ->where('no_doc', (string) $row['no_fi'])
                            ->update([
                                $pdoCol => DB::raw("COALESCE({$pdoCol}, 0) + " . (float) $row['pdo_now']),
                            ]);
                    }
                }

                // Update tb_counter untuk saldo_pdo sesuai VB6
                if ($counters['has_counter']) {
                    $nominalPdo = (int) round($totalPdoNow);
                    $saldoPdoInt = (int) round($counters['saldo_pdo']);
                    DB::table('tb_counter')
                        ->where('nama_tabel', 'saldo_pdo')
                        ->where('nomor_terakhir', $saldoPdoInt)
                        ->update([
                            'nomor_terakhir' => DB::raw('nomor_terakhir + ' . $nominalPdo),
                        ]);
                }

                return ['no_pdo' => $noPdo];
            });

            return redirect()->route('pembayaran.permintaan-dana-operasional.index')
                ->with('success', 'Alhamdulillah, PDO Tersimpan: ' . $result['no_pdo']);
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function print(string $noPdo)
    {
        if (!Schema::hasTable('tb_pdo')) {
            abort(404);
        }

        $database = request()->session()->get('tenant.database')
            ?? request()->cookie('tenant_database');
        $lookupKey = is_string($database) ? strtolower($database) : '';
        $lookupKey = preg_replace('/[^a-z0-9]/', '', $lookupKey ?? '');
        if ($lookupKey === '') {
            $lookupKey = 'dbsja';
        }
        $companyConfig = $lookupKey
            ? config("tenants.companies.$lookupKey", [])
            : [];
        $fallbackName = $lookupKey
            ? config("tenants.labels.$lookupKey", $lookupKey)
            : config('app.name');

        $company = [
            'name' => $companyConfig['name'] ?? $fallbackName,
            'address' => $companyConfig['address'] ?? '',
            'phone' => $companyConfig['phone'] ?? '',
            'kota' => $companyConfig['kota'] ?? '',
            'email' => $companyConfig['email'] ?? '',
        ];

        $query = DB::table('tb_pdo')->where('no_pdo', $noPdo);
        if (Schema::hasColumn('tb_pdo', 'no_urut')) {
            $query->orderBy('no_urut');
        } else {
            $query->orderBy('no_inv')->orderBy('inv_date');
        }

        $details = $query->get();
        $header = $details->first();

        if (!$header) {
            abort(404);
        }

        if (Schema::hasTable('tb_kdpdo')) {
            $kdpdoHeader = DB::table('tb_kdpdo')
                ->where('no_pdo', $noPdo)
                ->first();

            if ($kdpdoHeader) {
                $headerArray = (array) $header;
                $kdpdoArray = (array) $kdpdoHeader;

                if (array_key_exists('kas_bank', $kdpdoArray)) {
                    $headerArray['kas_bank'] = $kdpdoArray['kas_bank'];
                }
                if (array_key_exists('kas_tunai', $kdpdoArray)) {
                    $headerArray['kas_tunai'] = $kdpdoArray['kas_tunai'];
                }
                if (array_key_exists('posting_date', $kdpdoArray)) {
                    $headerArray['posting_date'] = $kdpdoArray['posting_date'];
                }

                $header = (object) $headerArray;
            }
        }

        $totals = [
            'jumlah_inv' => (int) $details->sum(function ($row) {
                return (float) ($row->jumlah_inv ?? 0);
            }),
            'jumlah_bayar' => (int) $details->sum(function ($row) {
                return (float) ($row->jumlah_bayar ?? 0);
            }),
            'pdo_now' => (int) $details->sum(function ($row) {
                return (float) ($row->pdo_now ?? 0);
            }),
            'lastend_pdo' => (int) $details->sum(function ($row) {
                return (float) ($row->lastend_pdo ?? 0);
            }),
        ];

        $printDate = Carbon::now()
            ->locale('id')
            ->translatedFormat('d F Y');

        return Inertia::render('pembayaran/permintaan-dana-operasional/print', [
            'header' => $header,
            'details' => $details,
            'totals' => $totals,
            'company' => $company,
            'printDate' => $printDate,
        ]);
    }
}
