'use client'

import React, { useState, useEffect } from 'react'
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Package,
  Check,
  X,
  Image as ImageIcon,
  Tag,
  DollarSign,
  AlertTriangle,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../context/ToastContext'
import api from '../services/api'

export function ProductsPage() {
  const toast = useToast()
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  // Pagination
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<any | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    price: '',
    unit: 'kg',
    description: '',
    imageUrl: '',
    stockQty: '10',
    lowStockThreshold: '5',
    isAvailable: true,
  })

  // Delete Confirm State
  const [deleteProductId, setDeleteProductId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Quick Category Add modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories')
      if (res.data.success) {
        setCategories(res.data.data)
      }
    } catch {
      // ignore
    }
  }

  const fetchProducts = async () => {
    try {
      setIsLoading(true)
      const params: any = { page, limit: 12 }
      if (selectedCategory !== 'ALL') params.categoryId = selectedCategory
      if (searchQuery.trim()) params.search = searchQuery.trim()

      const res = await api.get('/products', { params })
      if (res.data.success) {
        setProducts(res.data.data.products)
        setPagination(res.data.data.pagination)
      }
    } catch {
      toast.error('Failed to load products.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  useEffect(() => {
    fetchProducts()
  }, [selectedCategory, page])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchProducts()
  }

  const handleOpenAddModal = () => {
    setEditingProduct(null)
    setFormData({
      name: '',
      categoryId: categories[0]?.id || '',
      price: '',
      unit: 'kg',
      description: '',
      imageUrl: '/categories/poultry.jpg',
      stockQty: '15',
      lowStockThreshold: '5',
      isAvailable: true,
    })
    setIsModalOpen(true)
  }

  const handleOpenEditModal = (product: any) => {
    setEditingProduct(product)
    setFormData({
      name: product.name,
      categoryId: product.categoryId,
      price: product.price.toString(),
      unit: product.unit,
      description: product.description || '',
      imageUrl: product.imageUrl || '',
      stockQty: product.stockQty.toString(),
      lowStockThreshold: product.lowStockThreshold.toString(),
      isAvailable: product.isAvailable,
    })
    setIsModalOpen(true)
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.categoryId || !formData.price || !formData.unit) {
      toast.error('Please fill in required fields (Name, Category, Price, Unit).')
      return
    }

    try {
      setIsSubmitting(true)
      const payload = {
        name: formData.name,
        categoryId: formData.categoryId,
        price: parseFloat(formData.price),
        unit: formData.unit,
        description: formData.description,
        imageUrl: formData.imageUrl || '/categories/poultry.jpg',
        stockQty: parseInt(formData.stockQty) || 0,
        lowStockThreshold: parseInt(formData.lowStockThreshold) || 5,
        isAvailable: formData.isAvailable,
      }

      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload)
        toast.success(`"${formData.name}" updated successfully.`)
      } else {
        await api.post('/products', payload)
        toast.success(`"${formData.name}" added to menu catalog.`)
      }

      setIsModalOpen(false)
      fetchProducts()
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save product.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleAvailability = async (productId: string) => {
    try {
      const res = await api.patch(`/products/${productId}/toggle`)
      if (res.data.success) {
        toast.info(
          res.data.data.isAvailable ? 'Product marked available.' : 'Product hidden from marketplace.'
        )
        fetchProducts()
      }
    } catch (err: any) {
      toast.error('Failed to toggle availability.')
    }
  }

  const handleDeleteProduct = async () => {
    if (!deleteProductId) return
    try {
      setIsSubmitting(true)
      const res = await api.delete(`/products/${deleteProductId}`)
      if (res.data.success) {
        toast.success('Product deleted from inventory catalog.')
        setDeleteProductId(null)
        fetchProducts()
      }
    } catch (err: any) {
      toast.error('Failed to delete product.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return
    try {
      const res = await api.post('/categories', { name: newCatName.trim() })
      if (res.data.success) {
        toast.success(`Category "${newCatName}" created.`)
        setNewCatName('')
        setIsCatModalOpen(false)
        fetchCategories()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create category.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Menu & Products
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Manage your cuts, seafood catches, inventory levels, and customer availability
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCatModalOpen(true)}
            className="px-3 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
          >
            <Tag className="w-3.5 h-3.5" />
            New Category
          </button>
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filter and Category Pills */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name or cut..."
              className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </form>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 scrollbar-none">
            <button
              onClick={() => {
                setSelectedCategory('ALL')
                setPage(1)
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 ${
                selectedCategory === 'ALL'
                  ? 'bg-pink-100 text-[#D70F64] dark:bg-pink-950/60 dark:text-pink-300'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedCategory(c.id)
                  setPage(1)
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 ${
                  selectedCategory === c.id
                    ? 'bg-pink-100 text-[#D70F64] dark:bg-pink-950/60 dark:text-pink-300'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="p-16 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D70F64] border-t-transparent animate-spin mx-auto mb-2" />
          <p className="text-xs text-gray-400">Loading catalog...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="p-16 text-center bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Package className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No products found</h4>
          <p className="text-xs text-gray-400 mt-1">
            Try adjusting your search query or add a new farm product to this category.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="mt-4 px-4 py-2 bg-[#D70F64] text-white text-xs font-bold rounded-xl"
          >
            Add New Product
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((p) => (
            <div
              key={p.id}
              className={`bg-white dark:bg-gray-800 rounded-2xl border ${
                p.isAvailable
                  ? 'border-gray-100 dark:border-gray-700'
                  : 'border-dashed border-gray-300 dark:border-gray-600 opacity-75'
              } shadow-sm hover:shadow-md transition overflow-hidden flex flex-col justify-between`}
            >
              {/* Product Image & Badges */}
              <div className="relative h-44 bg-gray-100 dark:bg-gray-700">
                <img
                  src={p.imageUrl || '/categories/poultry.jpg'}
                  alt={p.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <Badge variant={p.isAvailable ? 'IN_STOCK' : 'OUT_OF_STOCK'}>
                    {p.isAvailable ? 'Live on Store' : 'Unavailable'}
                  </Badge>
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 dark:bg-gray-900/90 text-gray-800 dark:text-gray-200 shadow-sm backdrop-blur-sm">
                    {p.categoryName}
                  </span>
                </div>
              </div>

              {/* Product Info */}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">
                      {p.name}
                    </h3>
                  </div>

                  <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                    {p.description || 'Fresh quality butchered locally at our farm facility.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-base font-black text-[#D70F64]">
                        ${p.price.toFixed(2)}
                      </span>
                      <span className="text-[11px] text-gray-400 ml-1">/ {p.unit}</span>
                    </div>

                    <span
                      className={`text-xs font-bold ${
                        p.stockQty <= p.lowStockThreshold
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      Stock: {p.stockQty} {p.unit}
                    </span>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-gray-50 dark:border-gray-750">
                    <button
                      onClick={() => handleToggleAvailability(p.id)}
                      className={`text-[11px] font-bold px-2 py-1 rounded-lg transition ${
                        p.isAvailable
                          ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100'
                          : 'text-gray-500 bg-gray-100 hover:bg-gray-200'
                      }`}
                    >
                      {p.isAvailable ? 'Visible' : 'Hidden'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditModal(p)}
                        className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
                        title="Edit Details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteProductId(p.id)}
                        className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                        title="Delete Product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <p className="text-xs text-gray-500">
            Showing Page {page} of {pagination.totalPages} ({pagination.total} total items)
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 text-xs font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page === pagination.totalPages}
              className="px-3 py-1.5 text-xs font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProduct ? 'Edit Product Item' : 'Add New Farm Product'}
        description="Provide specifications, pricing, inventory threshold, and category classification."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Free-Range Chicken Breast"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Category *
              </label>
              <select
                required
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Price (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="12.50"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Unit *
              </label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                <option value="kg">kg (Kilogram)</option>
                <option value="g">g (Grams)</option>
                <option value="pack">pack</option>
                <option value="portion">portion</option>
                <option value="dozen">dozen</option>
                <option value="piece">piece</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Stock Quantity
              </label>
              <input
                type="number"
                min="0"
                value={formData.stockQty}
                onChange={(e) => setFormData({ ...formData, stockQty: e.target.value })}
                placeholder="20"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Low Stock Threshold
              </label>
              <input
                type="number"
                min="1"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Image Preset / URL
              </label>
              <select
                value={formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                <option value="/categories/poultry.jpg">Poultry / Chicken / Duck</option>
                <option value="/categories/red-meat.jpg">Red Meat / Beef / Pork</option>
                <option value="/categories/seafood.jpg">Fresh Seafood / Prawns</option>
                <option value="/categories/fish.jpg">Fresh Fish / Salmon</option>
                <option value="/categories/squid.png">Cleaned Squid</option>
                <option value="/products/salmon-fillet-portions.png">Salmon Fillet Portions</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Freshly prepped and vacuum sealed..."
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isAvailableCheck"
              checked={formData.isAvailable}
              onChange={(e) => setFormData({ ...formData, isAvailable: e.target.checked })}
              className="accent-[#D70F64] w-4 h-4"
            />
            <label htmlFor="isAvailableCheck" className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Make instantly available for customers to order
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] rounded-xl transition shadow-md shadow-pink-500/20"
            >
              {isSubmitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteProductId)}
        onClose={() => setDeleteProductId(null)}
        onConfirm={handleDeleteProduct}
        title="Delete Product"
        message="Are you sure you want to remove this product from your farm catalog? This action cannot be undone."
        confirmText="Delete Product"
        isDestructive={true}
        isLoading={isSubmitting}
      />

      {/* Create Category Modal */}
      <Modal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title="Create New Category"
        maxWidth="sm"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Free-Range Poultry, Artisan Smoked Meats"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsCatModalOpen(false)}
              className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-[#D70F64] rounded-xl hover:bg-[#BF0E58]"
            >
              Save Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
