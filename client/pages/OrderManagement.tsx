import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Package, Search, Filter, Download, Eye, Truck, CheckCircle,
  Clock, XCircle, RefreshCw, FileText, TrendingUp, DollarSign,
  Calendar, MapPin, Phone, Mail, ArrowRight
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

interface Order {
  id: string;
  order_id: string;
  provider_id: string;
  provider_name: string;
  items: any;
  billing: any;
  fulfillment: any;
  quote: any;
  payment: any;
  state: string;
  total_amount: number;
  created_at: string;
  updated_at: string;
}

export default function OrderManagement() {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [dateRange, setDateRange] = useState('all');

  useEffect(() => {
    fetchOrders();
  }, [userId]);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/orders', {
        headers: { 'X-User-Id': userId || 'anonymous' }
      });
      if (response.ok) {
        const data = await response.json();
        setOrders(data.orders || []);
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      toast.error('Failed to fetch orders');
    } finally {
      setIsLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous'
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (response.ok) {
        toast.success(t('orders.details.statusUpdated'));
        fetchOrders();
        setSelectedOrder(null);
      }
    } catch (error) {
      toast.error('Failed to update order status');
    }
  };

  const getStatusIcon = (state: string) => {
    switch (state) {
      case 'Accepted': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'In-progress': return <Truck className="h-4 w-4 text-blue-500" />;
      case 'Delivered': return <Package className="h-4 w-4 text-emerald-600" />;
      case 'Cancelled': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'Created': return <Clock className="h-4 w-4 text-yellow-500" />;
      default: return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (state: string) => {
    switch (state) {
      case 'Accepted': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'In-progress': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Delivered': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400';
      case 'Cancelled': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      case 'Created': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400';
    }
  };

  const parseJSON = (data: any) => {
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch {
        return data;
      }
    }
    return data;
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.order_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.provider_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.state === statusFilter;

    // Date filtering
    if (dateRange !== 'all') {
      const orderDate = new Date(order.created_at);
      const now = new Date();
      const daysDiff = Math.floor((now.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24));

      if (dateRange === '7days' && daysDiff > 7) return false;
      if (dateRange === '30days' && daysDiff > 30) return false;
      if (dateRange === '90days' && daysDiff > 90) return false;
    }

    return matchesSearch && matchesStatus;
  });

  const totalRevenue = orders.reduce((sum, o) => sum + (parseFloat(String(o.total_amount)) || 0), 0);
  const avgOrderValue = orders.length > 0 ? totalRevenue / orders.length : 0;

  const exportOrders = () => {
    const csv = [
      ['Order ID', 'Provider', 'Status', 'Amount', 'Items', 'Date'].join(','),
      ...filteredOrders.map(o => {
        const items = parseJSON(o.items);
        return [
          o.order_id,
          o.provider_name || 'Provider',
          o.state,
          `₹${o.total_amount}`,
          items?.length || 0,
          new Date(o.created_at).toLocaleDateString()
        ].join(',');
      })
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-export-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Orders exported to CSV');
  };

  const generatePDFReport = () => {
    // Generate a simple text-based report
    const report = `
ONDC ORDER REPORT
Generated: ${new Date().toLocaleString()}
=====================================

SUMMARY
-------
Total Orders: ${orders.length}
Total Revenue: ₹${totalRevenue.toLocaleString()}
Average Order Value: ₹${avgOrderValue.toFixed(2)}

ORDER STATUS BREAKDOWN
----------------------
Created: ${orders.filter(o => o.state === 'Created').length}
Accepted: ${orders.filter(o => o.state === 'Accepted').length}
In Progress: ${orders.filter(o => o.state === 'In-progress').length}
Delivered: ${orders.filter(o => o.state === 'Delivered').length}
Cancelled: ${orders.filter(o => o.state === 'Cancelled').length}

ORDER DETAILS
-------------
${filteredOrders.map(o => `
Order: ${o.order_id}
Status: ${o.state}
Amount: ₹${o.total_amount}
Date: ${new Date(o.created_at).toLocaleString()}
---`).join('\n')}
    `;

    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `order-report-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Order report generated');
  };

  return (
    <div className="container mx-auto py-6 page-enter">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Package className="h-7 w-7 text-blue-600" />
            {t('orders.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">
            {t('orders.subtitle')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchOrders} className="transition-smooth hover-lift">
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('orders.refresh')}
          </Button>
          <Button variant="outline" onClick={generatePDFReport} className="transition-smooth hover-lift">
            <FileText className="h-4 w-4 mr-2" />
            {t('orders.report')}
          </Button>
          <Button onClick={exportOrders} className="btn-primary">
            <Download className="h-4 w-4 mr-2" />
            {t('orders.export')}
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card className="card-elevated hover-lift">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t('orders.stat.total')}</p>
                <p className="text-2xl font-bold text-blue-600">{orders.length}</p>
              </div>
              <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-elevated hover-lift">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t('orders.stat.revenue')}</p>
                <p className="text-2xl font-bold text-green-600">₹{totalRevenue.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-elevated hover-lift">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t('orders.stat.avg')}</p>
                <p className="text-2xl font-bold text-purple-600">₹{avgOrderValue.toFixed(0)}</p>
              </div>
              <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-full">
                <TrendingUp className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-elevated hover-lift">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t('orders.stat.pending')}</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {orders.filter(o => ['Created', 'Accepted', 'In-progress'].includes(o.state)).length}
                </p>
              </div>
              <div className="p-3 bg-yellow-100 dark:bg-yellow-900/30 rounded-full">
                <Clock className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mb-4 card-elevated">
        <CardContent className="py-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={t('orders.search')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 input-modern"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder={t('orders.filter.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('orders.filter.status')}</SelectItem>
                <SelectItem value="Created">Created</SelectItem>
                <SelectItem value="Accepted">Accepted</SelectItem>
                <SelectItem value="In-progress">In Progress</SelectItem>
                <SelectItem value="Delivered">Delivered</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-40">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue placeholder={t('orders.filter.date')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('orders.filter.date')}</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="90days">Last 90 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card className="card-elevated">
        <CardHeader className="py-4 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" />
            {t('nav.orders')} ({filteredOrders.length})
          </CardTitle>
          <CardDescription>
            Click on an order to view details and manage status
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-12">
              <RefreshCw className="h-8 w-8 mx-auto mb-3 animate-spin text-blue-500" />
              <p className="text-gray-500">Loading orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500 font-medium">{t('orders.noOrders')}</p>
              <p className="text-gray-400 text-sm mt-1">{t('orders.generateHint')}</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => navigate('/api-testing')}
              >
                {t('orders.goToApi')}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-modern">
                <thead>
                  <tr>
                    <th>{t('orders.table.id')}</th>
                    <th>{t('orders.table.provider')}</th>
                    <th>{t('orders.table.items')}</th>
                    <th>{t('orders.table.amount')}</th>
                    <th>{t('orders.table.status')}</th>
                    <th>{t('orders.table.date')}</th>
                    <th>{t('orders.table.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const items = parseJSON(order.items);
                    return (
                      <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors">
                        <td className="font-mono text-xs">
                          {order.order_id?.substring(0, 25)}...
                        </td>
                        <td className="font-medium">{order.provider_name || 'Provider'}</td>
                        <td>
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 dark:bg-gray-800">
                            {items?.length || 0} {t('orders.table.items')}
                          </span>
                        </td>
                        <td className="font-semibold text-green-600">
                          ₹{parseFloat(String(order.total_amount))?.toLocaleString() || '0'}
                        </td>
                        <td>
                          <Badge className={`${getStatusColor(order.state)} inline-flex items-center gap-1`}>
                            {getStatusIcon(order.state)}
                            <span>{order.state}</span>
                          </Badge>
                        </td>
                        <td className="text-xs text-gray-500">
                          {new Date(order.created_at).toLocaleDateString()}
                          <br />
                          <span className="text-gray-400">
                            {new Date(order.created_at).toLocaleTimeString()}
                          </span>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedOrder(order)}
                            className="hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
          <Card className="w-full max-w-3xl max-h-[85vh] overflow-hidden card-elevated animate-scale-in">
            <CardHeader className="flex flex-row items-center justify-between border-b py-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-600" />
                  {t('orders.details.title')}
                </CardTitle>
                <CardDescription className="mt-1 font-mono text-xs">
                  {selectedOrder.order_id}
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(null)}>
                ✕
              </Button>
            </CardHeader>
            <CardContent className="overflow-y-auto max-h-[calc(85vh-120px)] p-6">
              <div className="space-y-6">
                {/* Status and Amount */}
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div>
                    <p className="text-sm text-gray-500">Status</p>
                    <Badge className={`${getStatusColor(selectedOrder.state)} mt-1`}>
                      {getStatusIcon(selectedOrder.state)}
                      <span className="ml-1">{selectedOrder.state}</span>
                    </Badge>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Total Amount</p>
                    <p className="text-2xl font-bold text-green-600">
                      ₹{parseFloat(String(selectedOrder.total_amount))?.toLocaleString() || '0'}
                    </p>
                  </div>
                </div>

                {/* Provider Info */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Provider</h4>
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="font-medium">{selectedOrder.provider_name || 'Provider'}</p>
                    <p className="text-xs text-gray-500 font-mono">{selectedOrder.provider_id}</p>
                  </div>
                </div>

                {/* Items */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Items</h4>
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 max-h-40 overflow-auto">
                    <pre className="text-xs font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                      {JSON.stringify(parseJSON(selectedOrder.items), null, 2)}
                    </pre>
                  </div>
                </div>

                {/* Billing */}
                {selectedOrder.billing && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                      <Mail className="h-4 w-4" /> Billing Information
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      {(() => {
                        const billing = parseJSON(selectedOrder.billing);
                        return (
                          <>
                            <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded">
                              <p className="text-xs text-gray-500">Name</p>
                              <p className="font-medium">{billing?.name || 'N/A'}</p>
                            </div>
                            <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded">
                              <p className="text-xs text-gray-500">Email</p>
                              <p className="font-medium">{billing?.email || 'N/A'}</p>
                            </div>
                            <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded">
                              <p className="text-xs text-gray-500">Phone</p>
                              <p className="font-medium">{billing?.phone || 'N/A'}</p>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Quote Breakdown */}
                {selectedOrder.quote && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Quote Breakdown</h4>
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 max-h-40 overflow-auto">
                      <pre className="text-xs font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                        {JSON.stringify(parseJSON(selectedOrder.quote), null, 2)}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Update Status */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{t('orders.details.updateStatus')}</h4>
                  <div className="flex gap-2 flex-wrap">
                    {['Accepted', 'In-progress', 'Delivered', 'Cancelled'].map(status => (
                      <Button
                        key={status}
                        size="sm"
                        variant={selectedOrder.state === status ? 'default' : 'outline'}
                        onClick={() => updateOrderStatus(selectedOrder.id, status)}
                        disabled={selectedOrder.state === status}
                        className="transition-smooth"
                      >
                        {status}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Timestamps */}
                <div className="flex justify-between text-xs text-gray-500 pt-4 border-t">
                  <span>Created: {new Date(selectedOrder.created_at).toLocaleString()}</span>
                  <span>Updated: {new Date(selectedOrder.updated_at).toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
