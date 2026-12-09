import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Scan, 
  Tag, 
  Barcode, 
  Sparkles, 
  Package, 
  RotateCcw,
  AlertCircle,
  X
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const Products = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId, currencySymbol, refreshSharedData } = useInventory();

  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  
  // Scan simulator state
  const [scannerInput, setScannerInput] = useState('');
  const [scannedProduct, setScannedProduct] = useState(null);
  const [scanType, setScanType] = useState('barcode'); // 'barcode' or 'rfid'

  const [form, setForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    rfid_tag: '',
    category: 'Electronics',
    description: '',
    cost_price: 0,
    sale_price: 0,
    reorder_level: 10
  });

  const fetchProducts = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/products?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setProducts(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching products:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProducts();
  }, [tenantId]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setForm({
      name: '',
      sku: '',
      barcode: '',
      rfid_tag: '',
      category: 'Electronics',
      description: '',
      cost_price: 0,
      sale_price: 0,
      reorder_level: 10
    });
    setShowModal(true);
  };

  const handleOpenEdit = (product) => {
    setEditingItem(product);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      rfid_tag: product.rfid_tag || '',
      category: product.category || 'Electronics',
      description: product.description || '',
      cost_price: Number(product.cost_price) || 0,
      sale_price: Number(product.sale_price) || 0,
      reorder_level: Number(product.reorder_level) || 10
    });
    setShowModal(true);
  };

  const generateCodes = () => {
    const uniqueVal = Date.now().toString().slice(-6);
    const mockBarcode = form.barcode || `89010312${uniqueVal}`;
    const mockRfid = form.rfid_tag || `RFID-${form.sku.toUpperCase() || 'PROD'}-${uniqueVal}`;
    setForm(prev => ({
      ...prev,
      barcode: mockBarcode,
      rfid_tag: mockRfid
    }));
    toast.success(_t("Generated mock Barcode and RFID Tag!"));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.sku) {
      toast.error(_t("Product Name and SKU are required."));
      return;
    }

    const url = `${apiBaseUrl}/inventory/products`;
    const payload = { ...form, tenant_id: tenantId };
    if (editingItem) payload.id = editingItem.id;

    fetch(url, {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowModal(false);
          fetchProducts();
          refreshSharedData();
        } else {
          toast.error(data.error || "Failed to save product.");
        }
      })
      .catch(err => {
        console.error("Error saving product:", err);
        toast.error(_t("Network error."));
      });
  };

  const handleDelete = (id) => {
    if (!confirm("Are you sure you want to delete this product?")) return;

    fetch(`${apiBaseUrl}/inventory/products?id=${id}&tenant_id=${tenantId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchProducts();
          refreshSharedData();
        } else {
          toast.error(data.error || "Delete failed.");
        }
      })
      .catch(err => {
        console.error("Error deleting product:", err);
        toast.error(_t("Network error."));
      });
  };

  const handleSimulateScan = (e) => {
    e.preventDefault();
    if (!scannerInput.trim()) return;

    const queryParam = scanType === 'barcode' ? `barcode=${scannerInput}` : `rfid=${scannerInput}`;
    fetch(`${apiBaseUrl}/inventory/products?${queryParam}&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setScannedProduct(data.data);
          toast.success(`Success! Scanned product: ${data.data.name}`);
        } else {
          setScannedProduct(null);
          toast.error(data.error || `No product found matching this ${scanType}.`);
        }
      })
      .catch(err => {
        console.error("Error scanning item:", err);
        toast.error(_t("Scanning failed."));
      });
  };

  const handlePreloadScan = (code, type) => {
    setScanType(type);
    setScannerInput(code);
    toast.info(`Preloaded ${type} code: ${code}. Click "Trigger Scan" below.`);
  };

  const filteredProducts = products.filter(p => {
    const term = searchTerm.toLowerCase();
    return (
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      (p.barcode && p.barcode.includes(term)) ||
      (p.rfid_tag && p.rfid_tag.toLowerCase().includes(term)) ||
      p.category.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Product Catalog & SKU Registry")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Manage your master items, pricing, reorder thresholds, EAN-13 barcodes, and RFID tags.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchProducts}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            size="sm" 
            onClick={handleOpenAdd}
            className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Add Product")}</span>
          </Button>
        </div>
      </div>

      {/* Simulator Tools Panel: Barcode/RFID mock scanners */}
      <Card className="border border-cyan-200/80 bg-cyan-50/30 dark:border-cyan-900/40 dark:bg-cyan-950/10 shadow-sm">
        <CardContent className="p-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Scan className="h-4.5 w-4.5 text-cyan-600 dark:text-cyan-400" />
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Barcode & RFID Reader Simulator")}
                </h3>
              </div>
              <p className="text-xs text-neutral-500 leading-relaxed">
                {_t("Test hardware scanner compatibility. Click any product's barcode or RFID tag in the table below to load it here, or enter a code to trigger simulated scanning.")}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {products.slice(0, 3).map((p, idx) => (
                  <div key={idx} className="flex gap-1">
                    {p.barcode && (
                      <button 
                        type="button"
                        onClick={() => handlePreloadScan(p.barcode, 'barcode')}
                        className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 transition-colors"
                      >
                        <Barcode className="h-3 w-3 text-neutral-500" />
                        <span>{p.barcode}</span>
                      </button>
                    )}
                    {p.rfid_tag && (
                      <button 
                        type="button"
                        onClick={() => handlePreloadScan(p.rfid_tag, 'rfid')}
                        className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 transition-colors"
                      >
                        <Tag className="h-3 w-3 text-neutral-500" />
                        <span>{p.rfid_tag}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <form onSubmit={handleSimulateScan} className="space-y-2.5">
                <div className="flex items-center gap-4 text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input 
                      type="radio" 
                      name="scanType" 
                      checked={scanType === 'barcode'} 
                      onChange={() => setScanType('barcode')} 
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span>{_t("Barcode Reader")}</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input 
                      type="radio" 
                      name="scanType" 
                      checked={scanType === 'rfid'} 
                      onChange={() => setScanType('rfid')} 
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span>{_t("RFID Reader")}</span>
                  </label>
                </div>
                
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder={scanType === 'barcode' ? _t("Enter Barcode (e.g. 8901031200112)") : _t("Enter RFID tag (e.g. RFID-KB-001)")}
                    value={scannerInput}
                    onChange={e => setScannerInput(e.target.value)}
                    className="h-8.5 text-xs bg-white dark:bg-neutral-900"
                  />
                  <Button 
                    type="submit" 
                    size="sm" 
                    className="h-8.5 px-3 text-xs bg-cyan-600 hover:bg-cyan-700 text-white shrink-0"
                  >
                    {_t("Trigger Scan")}
                  </Button>
                </div>
              </form>

              {scannedProduct && (
                <div className="p-3 rounded-lg border border-cyan-200 dark:border-cyan-800 bg-white dark:bg-neutral-900 flex justify-between items-center shadow-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-cyan-600 tracking-wider">
                      {_t("Detected Product")}
                    </span>
                    <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {scannedProduct.name}
                    </h4>
                    <span className="text-[11px] text-neutral-500 font-mono">
                      {_t("SKU:")} {scannedProduct.sku} {_t("| Cost:")} {currencySymbol}{scannedProduct.cost_price} {_t("| In Stock:")} {scannedProduct.total_stock}
                    </span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setScannedProduct(null)} 
                    className="h-6 w-6 p-0 text-neutral-400 hover:text-neutral-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product List Card */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
        <CardHeader className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              type="text"
              placeholder={_t("Search products by SKU, name, barcode, RFID...")}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
          <span className="text-xs text-neutral-500 font-medium">
            {_t("Showing")} {filteredProducts.length} {_t("of")} {products.length} {_t("products")}
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{_t("SKU / Product")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Category")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Cost Price")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Sale Price")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Barcode")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("RFID Tag")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Reorder Lvl")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Total Stock")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("Loading product catalog...")}
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("No matching products found in the catalog.")}
                    </td>
                  </tr>
                ) : filteredProducts.map(p => {
                  const stock = Number(p.total_stock) || 0;
                  const limit = Number(p.reorder_level) || 0;
                  const isLow = stock <= limit;

                  return (
                    <tr key={p.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-neutral-400 font-mono">
                          {_t("SKU:")} {p.sku}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant="outline" className="text-[11px] font-normal border-neutral-200 dark:border-neutral-800">
                          {p.category}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 font-medium">
                        {currencySymbol}{Number(p.cost_price).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{Number(p.sale_price).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px]">
                        {p.barcode ? (
                          <button 
                            type="button"
                            onClick={() => handlePreloadScan(p.barcode, 'barcode')}
                            className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 hover:underline"
                            title={_t("Load into scanner simulator")}
                          >
                            <Barcode className="h-3 w-3 text-neutral-400" />
                            <span>{p.barcode}</span>
                          </button>
                        ) : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px]">
                        {p.rfid_tag ? (
                          <button 
                            type="button"
                            onClick={() => handlePreloadScan(p.rfid_tag, 'rfid')}
                            className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 hover:underline"
                            title={_t("Load into scanner simulator")}
                          >
                            <Tag className="h-3 w-3 text-neutral-400" />
                            <span>{p.rfid_tag}</span>
                          </button>
                        ) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-center font-medium">
                        {p.reorder_level}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <Badge 
                          variant="outline" 
                          className={`text-[11px] font-semibold border ${
                            isLow 
                              ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400' 
                              : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
                          {stock} {_t("items")}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleOpenEdit(p)} 
                            className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            title={_t("Edit Product")}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleDelete(p.id)} 
                            className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50"
                            title={_t("Delete Product")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Modal for adding/editing product */}
      {showModal && (
        <Dialog open={showModal} onOpenChange={setShowModal}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {editingItem ? _t("Edit Product SKU") : _t("Register New Product")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Configure item identifiers, pricing margins, barcodes, and inventory thresholds.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Product SKU *")}
                  </label>
                  <Input 
                    value={form.sku} 
                    onChange={e => setForm({ ...form, sku: e.target.value })} 
                    required 
                    placeholder={_t("e.g. KB-WRLS-01")} 
                    className="h-8.5 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Category")}
                  </label>
                  <select 
                    value={form.category} 
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  >
                    <option value="Electronics">{_t("Electronics")}</option>
                    <option value="Furniture">{_t("Furniture")}</option>
                    <option value="Stationery">{_t("Stationery")}</option>
                    <option value="Hardware">{_t("Hardware")}</option>
                    <option value="General">{_t("General")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Product Name *")}
                </label>
                <Input 
                  value={form.name} 
                  onChange={e => setForm({ ...form, name: e.target.value })} 
                  required 
                  placeholder={_t("e.g. Wireless Mechanical Keyboard")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Description")}
                </label>
                <textarea 
                  value={form.description} 
                  onChange={e => setForm({ ...form, description: e.target.value })} 
                  placeholder={_t("Enter brief product details...")} 
                  className="w-full min-h-[56px] text-xs p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Cost Price (")}{currencySymbol}) *
                  </label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={form.cost_price} 
                    onChange={e => setForm({ ...form, cost_price: e.target.value })} 
                    required 
                    className="h-8.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Sale Price (")}{currencySymbol}) *
                  </label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={form.sale_price} 
                    onChange={e => setForm({ ...form, sale_price: e.target.value })} 
                    required 
                    className="h-8.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Reorder Threshold *")}
                  </label>
                  <Input 
                    type="number" 
                    value={form.reorder_level} 
                    onChange={e => setForm({ ...form, reorder_level: e.target.value })} 
                    required 
                    className="h-8.5 text-xs"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg border border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 text-xs">
                    <Tag className="h-3.5 w-3.5 text-cyan-600" />
                    {_t("Barcode & RFID Identification")}
                  </span>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={generateCodes}
                    className="h-6 px-2 text-[11px] gap-1 text-cyan-700 hover:text-cyan-800"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{_t("Auto-Generate")}</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 block">
                      {_t("Barcode (EAN-13)")}
                    </label>
                    <Input 
                      value={form.barcode} 
                      onChange={e => setForm({ ...form, barcode: e.target.value })} 
                      placeholder="8901031200..." 
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 block">
                      {_t("RFID Tag")}
                    </label>
                    <Input 
                      value={form.rfid_tag} 
                      onChange={e => setForm({ ...form, rfid_tag: e.target.value })} 
                      placeholder={_t("RFID-KB-00...")} 
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
            
            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {editingItem ? _t("Update Product") : _t("Create Product")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}
    </div>
  );
};

export default Products;