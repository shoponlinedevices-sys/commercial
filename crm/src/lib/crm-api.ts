const API_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:4000';

export type GatewayOrder = {
  id: string | number;
  userId: string | number;
  totalAmount: string | number;
  status: string;
  createdAt: string;
  updatedAt: string;
  orderLines?: Array<{ productId: string | number; quantity: number; unitPrice: string | number }>;
};

export type ChatConversation = {
  id: string;
  userId: string | null;
  customerName: string;
  lastMessage: string | null;
  lastMessageSenderType?: 'customer' | 'admin' | null;
  unreadCount: number;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderType: 'customer' | 'admin';
  senderName: string;
  content: string;
  createdAt: string;
};

export type GatewayProduct = {
  id: number;
  name: string;
  price: number | string;
  oldPrice?: number | string;
  description?: string;
  image?: string;
  sku?: string;
  unit?: string;
  moq?: string;
  badge?: string;
  category?: number | string;
};

export type Supplier = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxCode: string | null;
  note: string | null;
  status: number;
  createdAt: string;
  updatedAt: string;
};

export type ProductCost = {
  id: string;
  productId: number;
  productName: string;
  sku?: string;
  salePrice: number;
  supplierId: number | null;
  supplierName: string | null;
  importPrice: number;
  quantity: number;
  shippingFee: number;
  otherFee: number;
  totalGoods: number;
  totalFees: number;
  totalValue: number;
  unitCost: number;
  expectedProfit: number;
  profitMarginPercent: number | null;
  importDate: string;
  note: string | null;
  createdAt: string;
};

export type UserProfile = {
  id: number;
  username: string;
  email?: string;
  full_name?: string;
  phone?: string;
  role?: string;
};

export type FeatureSetting = {
  id: string;
  featureKey: string;
  featureName: string;
  isEnabled: boolean;
};

export type InventorySummary = {
  totalProducts: number;
  totalOnHand: number;
  lowStockItems: number;
  outOfStockItems: number;
  inventoryValue: number;
  hasCostData: boolean;
};

export type InventoryItem = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  category: string;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
  unitPrice: number;
  quantityAvailable: number;
  status: 'Còn hàng' | 'Sắp hết hàng' | 'Hết hàng';
  updatedAt: string;
};

export type HistoryLog = {
  id: string | number;
  action: string;
  entityType: string;
  entityId: string;
  source: string;
  createdBy: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type ViewEntityType = 'category' | 'brand' | 'product';

export type ViewEvent = {
  viewEventId: string;
  entityType: ViewEntityType;
  entityId: string;
  entityName: string;
  visitorId: string;
  sessionId: string;
  userId: string;
  pageUrl: string;
  referrerUrl: string;
  source: string;
  viewedAt: string;
};

export type ViewEventFilters = {
  entityType?: ViewEntityType | '';
  entityId?: string;
  entitySearch?: string;
  from?: string;
  to?: string;
  visitorId?: string;
  sessionId?: string;
  userId?: string;
  page?: number;
  limit?: number;
};

export type ViewEventStats = {
  totalViews: string;
  uniqueVisitors: string;
  topEntities: Array<{
    entityType: ViewEntityType;
    entityId: string;
    entityName: string;
    views: string;
    uniqueVisitors: string;
  }>;
  dailyViews: Array<{ date: string; views: string }>;
};

export type HourlyPresenceSample = {
  hour: number;
  activeVisitors: number;
};

export type PresenceSource = {
  source: string;
  activeVisitors: number;
};

export type HourlyPresenceRangeSample = HourlyPresenceSample & {
  date: string;
};

async function request<T>(endpoint: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (response.status === 401 && token && endpoint !== '/auth/refresh') {
    const refreshToken = localStorage.getItem('crm_refresh_token');
    if (refreshToken) {
      const refreshResponse = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (refreshResponse.ok) {
        const refreshed = await refreshResponse.json() as { access_token: string };
        localStorage.setItem('crm_access_token', refreshed.access_token);
        return request<T>(endpoint, options, refreshed.access_token);
      }
    }
    localStorage.removeItem('crm_access_token');
    localStorage.removeItem('crm_refresh_token');
    localStorage.removeItem('crm_user');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || 'Không thể kết nối đến gateway');
  return data as T;
}

export const crmApi = {
  login(username: string, password: string) {
    return request<{ access_token: string; refresh_token: string; user: { id: number; username: string; email?: string; role?: string } }>('/auth/login', {
      method: 'POST', body: JSON.stringify({ username, password }),
    });
  },
  getChatConversations(token: string) {
    return request<ChatConversation[]>('/chat/conversations', {}, token);
  },
  getChatMessages(token: string, conversationId: string) {
    return request<ChatMessage[]>(`/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {}, token);
  },
  markChatConversationRead(token: string, conversationId: string, lastReadMessageId: string) {
    return request<{ success: boolean }>(`/chat/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: 'POST', body: JSON.stringify({ lastReadMessageId }),
    }, token);
  },
  sendChatMessage(token: string, conversationId: string, content: string) {
    return request<ChatMessage>(`/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST', body: JSON.stringify({ content }),
    }, token);
  },
  getCustomerTyping(token: string, conversationId: string) {
    return request<{ isTyping: boolean }>(`/chat/conversations/${encodeURIComponent(conversationId)}/typing`, {}, token);
  },
  setAdminTyping(token: string, conversationId: string, isTyping: boolean) {
    return request<{ success: boolean }>(`/chat/conversations/${encodeURIComponent(conversationId)}/typing`, {
      method: 'POST', body: JSON.stringify({ isTyping }),
    }, token);
  },
  getOrders(token: string, filters?: { from?: string; to?: string; statuses?: string[] }) {
    const params = new URLSearchParams();
    if (filters?.from) params.set('from', filters.from);
    if (filters?.to) params.set('to', filters.to);
    filters?.statuses?.forEach((status) => params.append('status', status));
    const query = params.toString();
    return request<GatewayOrder[]>(`/orders${query ? `?${query}` : ''}`, {}, token);
  },
  getProducts(token: string) { return request<{ products: GatewayProduct[]; total: number }>('/products', {}, token); },
  getSuppliers(token: string, filters?: { search?: string; status?: number; page?: number; limit?: number }) {
    const params = new URLSearchParams();
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value));
    });
    return request<{ items: Supplier[]; total: number; page: number; limit: number }>(`/suppliers?${params}`, {}, token);
  },
  getSupplier(token: string, id: number) { return request<Supplier>(`/suppliers/${id}`, {}, token); },
  createSupplier(token: string, data: Omit<Supplier, 'id' | 'status' | 'createdAt' | 'updatedAt'>) {
    return request<Supplier>('/suppliers', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  updateSupplier(token: string, id: number, data: Partial<Pick<Supplier, 'name' | 'phone' | 'email' | 'address' | 'taxCode' | 'note'>>) {
    return request<Supplier>(`/suppliers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token);
  },
  setSupplierStatus(token: string, id: number, status: number) {
    return request<Supplier>(`/suppliers/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token);
  },
  getProductCostSummary(token: string) {
    return request<{ totalImports: number; totalValue: number; productsWithCost: number }>('/product-costs/summary', {}, token);
  },
  getProductCosts(token: string, filters?: { productId?: number; supplierId?: number; search?: string; from?: string; to?: string; page?: number; limit?: number }) {
    const params = new URLSearchParams();
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value));
    });
    return request<{ items: ProductCost[]; total: number; page: number; limit: number }>(`/product-costs?${params}`, {}, token);
  },
  getProductCost(token: string, id: string) { return request<ProductCost>(`/product-costs/${encodeURIComponent(id)}`, {}, token); },
  getProductCostHistory(token: string, productId: number, page = 1, limit = 20) {
    return request<{ items: ProductCost[]; total: number; page: number; limit: number }>(`/product-costs/product/${productId}?page=${page}&limit=${limit}`, {}, token);
  },
  getLatestProductCost(token: string, productId: number) {
    return request<{ item: ProductCost | null }>(`/product-costs/product/${productId}/latest`, {}, token);
  },
  createProductCost(token: string, data: { productId: number; supplierId?: number | null; importPrice: number; quantity: number; shippingFee: number; otherFee: number; importDate: string; note?: string }) {
    return request<ProductCost>('/product-costs', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  updateProductCost(token: string, id: string, data: { productId: number; supplierId?: number | null; importPrice: number; quantity: number; shippingFee: number; otherFee: number; importDate: string; note?: string }) {
    return request<ProductCost>(`/product-costs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }, token);
  },
  getInventorySummary(token: string) { return request<InventorySummary>('/inventory/summary', {}, token); },
  getInventory(token: string, filters?: { page?: number; limit?: number; search?: string; category?: string; status?: string }) {
    const params = new URLSearchParams();
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.limit) params.set('limit', String(filters.limit));
    if (filters?.search) params.set('search', filters.search);
    if (filters?.category) params.set('category', filters.category);
    if (filters?.status) params.set('status', filters.status);
    const query = params.toString();
    return request<{ items: InventoryItem[]; total: number; page: number; limit: number }>(`/inventory${query ? `?${query}` : ''}`, {}, token);
  },
  importInventory(token: string, data: { productId: number; quantity: number; unitCost?: number; reference?: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/import', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  adjustInventory(token: string, data: { productId: number; quantityAfter: number; reason: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/adjustments', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  reserveInventory(token: string, data: { productId: number; quantity: number; referenceType?: string; referenceId?: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/reserve', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  releaseInventory(token: string, data: { productId: number; quantity: number; referenceType?: string; referenceId?: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/release', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  saleInventory(token: string, data: { productId: number; quantity: number; referenceType?: string; referenceId?: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/sale', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  returnInventory(token: string, data: { productId: number; quantity: number; referenceType?: string; referenceId?: string; note?: string; createdBy?: number }) {
    return request<{ item: InventoryItem; transaction: { id: number; productId: number; quantity: number; transactionType: string; referenceId?: string } }>('/inventory/return', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  createProduct(data: Omit<GatewayProduct, 'id'>, token: string) {
    return request<{ product: GatewayProduct }>('/products', { method: 'POST', body: JSON.stringify(data) }, token);
  },
  getProfile(userId: number, token: string) { return request<UserProfile>(`/user-profile/${userId}`, {}, token); },
  updateProfile(userId: number, data: Partial<UserProfile>, token: string) {
    return request<UserProfile>(`/user-profile/${userId}`, { method: 'PUT', body: JSON.stringify(data) }, token);
  },
  getFeatureSettings(token: string) { return request<FeatureSetting[]>('/feature-settings', {}, token); },
  updateFeatureSetting(featureKey: string, isEnabled: boolean, token: string) {
    return request<FeatureSetting>(`/feature-settings/${featureKey}`, { method: 'PUT', body: JSON.stringify({ isEnabled }) }, token);
  },
  getHistoryLogs(token: string) { return request<HistoryLog[]>('/history-logs?limit=500', {}, token); },
  getViewEvents(filters: ViewEventFilters, token: string) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value));
    });
    return request<{ items: ViewEvent[]; total: string; page: number; limit: number }>(`/view-events?${params}`, {}, token);
  },
  getOnlinePresence(token: string) {
    return request<{ activeVisitors: number; sources: PresenceSource[] }>('/view-events/presence/online', {}, token);
  },
  getHourlyPresence(token: string, date: string) {
    const params = new URLSearchParams({ date });
    return request<{ date: string; samples: HourlyPresenceSample[] }>(`/view-events/presence/hourly?${params}`, {}, token);
  },
  getHourlyPresenceRange(token: string, from: string, to: string) {
    const params = new URLSearchParams({ from, to });
    return request<{ from: string; to: string; samples: HourlyPresenceRangeSample[] }>(`/view-events/presence/hourly/range?${params}`, {}, token);
  },
  async getViewEventStats(filters: Pick<ViewEventFilters, 'entityType' | 'from' | 'to'>, token: string) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value));
    });
    const stats = await request<Partial<ViewEventStats>>(`/view-events/stats?${params}`, {}, token);
    return {
      totalViews: stats.totalViews ?? '0',
      uniqueVisitors: stats.uniqueVisitors ?? '0',
      topEntities: stats.topEntities ?? [],
      dailyViews: stats.dailyViews ?? [],
    };
  },
  createOrder(userId: number, productId: number, totalAmount: number, quantity: number, unitPrice: number, token: string) {
    return request<GatewayOrder>('/orders', {
      method: 'POST',
      body: JSON.stringify({ userId, totalAmount, orderLines: [{ productId, quantity, unitPrice }] }),
    }, token);
  },
  updateStatus(id: string, status: string, token: string) {
    return request<GatewayOrder>(`/orders/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }, token);
  },
};
