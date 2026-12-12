export const dashboardCards = [
    {
        key: 'quotation',
        title: 'Jumlah Quotation',
    },
    {
        key: 'saldo',
        title: 'Kas & Bank Liquid',
    },
    {
        key: 'receivable_payable',
        title: 'Piutang Pelanggan & Hutang Supplier',
    },
    {
        key: 'stock_summary',
        title: 'Ringkasan Stok',
    },
    {
        key: 'delivery',
        title: 'Sisa Delivery',
    },
    {
        key: 'sales_hpp',
        title: 'Ringkasan Penjualan',
    },
    {
        key: 'user_note',
        title: 'Catatan User',
    },
];

export const dashboardCardKeys = dashboardCards.map((card) => card.key);
