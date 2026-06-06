'use client';

import { useState, useEffect } from 'react';

// 定義系統使用的 TypeScript 介面
interface BeverageItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  isAvailable: boolean;
}

interface OrderItem {
  itemId: string;
  name: string;
  price: number; // 單杯價格 (含配料加購)
  quantity: number;
  sugar: string;
  ice: string;
  toppings: string[];
}

interface Order {
  id: string;
  customerName: string;
  phone: string;
  items: OrderItem[];
  totalPrice: number;
  status: 'pending' | 'preparing' | 'completed' | 'cancelled';
  note?: string;
  createdAt: string;
}

export default function Home() {
  // 視角切換: 'customer' (顧客前台) | 'admin' (商家後台)
  const [view, setView] = useState<'customer' | 'admin'>('customer');

  // ==========================================
  // 前端資料狀態
  // ==========================================
  const [items, setItems] = useState<BeverageItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // 分類清單
  const categories = ['全部', '精選原茶', '醇香奶茶', '鮮乳拿鐵', '清爽特調'];
  
  // 顧客狀態
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');
  const [selectedItem, setSelectedItem] = useState<BeverageItem | null>(null);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false); // 控制手機端購物車側拉抽屜
  const [customerName, setCustomerName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<string | null>(null);
  
  // 訂單狀態查詢
  const [searchOrderId, setSearchOrderId] = useState<string>('');
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(null);
  const [searchError, setSearchError] = useState<string>('');

  // 客製化選項狀態
  const [customSugar, setCustomSugar] = useState<string>('半糖');
  const [customIce, setCustomIce] = useState<string>('微冰');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [customQuantity, setCustomQuantity] = useState<number>(1);

  // 商家狀態
  const [adminTab, setAdminTab] = useState<'orders' | 'menu' | 'stats'>('orders');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [isItemFormOpen, setIsItemFormOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<Partial<BeverageItem> | null>(null);

  // 定義客製化選項常數
  const iceOptions = ['去冰', '微冰', '少冰', '正常冰', '熱'];
  const sugarOptions = ['無糖', '微糖', '半糖', '少糖', '正常糖'];
  const toppingOptions = [
    { name: '珍珠', price: 10 },
    { name: '椰果', price: 10 },
    { name: '布丁', price: 15 },
  ];

  // 載入飲料菜單資料
  const fetchItems = async () => {
    try {
      const res = await fetch('/api/items');
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (error) {
      console.error('取得飲料品項時發生錯誤:', error);
    }
  };

  // 載入訂單資料
  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (error) {
      console.error('取得訂單時發生錯誤:', error);
    }
  };

  // 頁面初始化載入
  useEffect(() => {
    fetchItems();
    fetchOrders();
  }, []);

  // 商家後台每 6 秒自動重新抓取訂單狀態，以維持即時出餐動態
  useEffect(() => {
    if (view === 'admin') {
      const interval = setInterval(fetchOrders, 6000);
      return () => clearInterval(interval);
    }
  }, [view]);

  // 顧客端：加入購物車
  const handleAddToCart = () => {
    if (!selectedItem) return;

    // 計算這杯飲料包含加料的單價
    let toppingsPrice = 0;
    selectedToppings.forEach((tName) => {
      const topping = toppingOptions.find((to) => to.name === tName);
      if (topping) toppingsPrice += topping.price;
    });
    const finalPricePerCup = selectedItem.price + toppingsPrice;

    // 檢查購物車中是否有完全一樣客製化的相同飲料
    const existingIndex = cart.findIndex(
      (cartItem) =>
        cartItem.itemId === selectedItem.id &&
        cartItem.sugar === customSugar &&
        cartItem.ice === customIce &&
        JSON.stringify(cartItem.toppings.sort()) === JSON.stringify(selectedToppings.sort())
    );

    if (existingIndex > -1) {
      const newCart = [...cart];
      newCart[existingIndex].quantity += customQuantity;
      setCart(newCart);
    } else {
      const cartItem: OrderItem = {
        itemId: selectedItem.id,
        name: selectedItem.name,
        price: finalPricePerCup,
        quantity: customQuantity,
        sugar: customSugar,
        ice: customIce,
        toppings: selectedToppings,
      };
      setCart([...cart, cartItem]);
    }

    // 重設客製化狀態並關閉彈窗
    setSelectedItem(null);
    setCustomSugar('半糖');
    setCustomIce('微冰');
    setSelectedToppings([]);
    setCustomQuantity(1);
    setIsCartOpen(true); // 自動打開購物車
  };

  // 顧客端：變更購物車品項數量
  const updateCartQuantity = (index: number, delta: number) => {
    const newCart = [...cart];
    newCart[index].quantity += delta;
    if (newCart[index].quantity <= 0) {
      newCart.splice(index, 1);
    }
    setCart(newCart);
  };

  // 顧客端：送出訂單 (串接 POST /api/orders 寫入 JSON 儲存)
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!customerName.trim() || !phone.trim()) {
      alert('請填寫姓名與聯絡電話！');
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          items: cart,
          note,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setLastPlacedOrderId(data.order.id);
          // 重新取得最新訂單列表
          await fetchOrders();
          
          // 清空購物車與表單
          setCart([]);
          setCustomerName('');
          setPhone('');
          setNote('');
          setIsCartOpen(false);
        } else {
          alert(data.error || '提交訂單失敗！');
        }
      } else {
        const errorData = await res.json();
        alert(errorData.error || '下單失敗，請稍後再試！');
      }
    } catch (error) {
      console.error('下單錯誤:', error);
      alert('網路連線失敗，請檢查伺服器設定！');
    }
  };

  // 顧客端：快速查詢特定訂單狀態 (即時讀取後端資料庫)
  const handleSearchOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError('');
    setSearchedOrder(null);
    if (!searchOrderId.trim()) return;

    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data: Order[] = await res.json();
        setOrders(data); // 同步更新訂單陣列
        const found = data.find(
          (o) => o.id.toLowerCase() === searchOrderId.trim().toLowerCase()
        );

        if (found) {
          setSearchedOrder(found);
        } else {
          setSearchError('找不到該筆訂單編號，請重新確認！');
        }
      } else {
        setSearchError('讀取資料失敗，請稍後再試。');
      }
    } catch (error) {
      setSearchError('查詢失敗，請檢查網路連線。');
    }
  };

  // 商家端：更新訂單狀態 (串接 PATCH /api/orders 寫入 JSON)
  const handleUpdateOrderStatus = async (orderId: string, newStatus: any) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: newStatus }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          // 重新整理訂單列表
          await fetchOrders();
          
          // 同步更新搜尋結果的顯示
          if (searchedOrder && searchedOrder.id === orderId) {
            setSearchedOrder(data.order);
          }
        }
      } else {
        const err = await res.json();
        alert(err.error || '修改訂單狀態失敗');
      }
    } catch (error) {
      console.error('更新訂單狀態出錯:', error);
    }
  };

  // 新增或修改飲料品項 (不可修改)
  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem?.name || !editingItem?.category || editingItem?.price === undefined) {
      alert('請填寫必填欄位！');
      return;
    }

    if (editingItem.id) {
      // 編輯現有飲料：由於 route.ts 目前僅支援 GET 和 POST，我們在前端更新 State 作為展示
      setItems(
        items.map((item) =>
          item.id === editingItem.id ? (editingItem as BeverageItem) : item
        )
      );
      setIsItemFormOpen(false);
      setEditingItem(null);
    } else {
      // 新增飲料：呼叫 POST /api/items 寫入 JSON 資料庫 (不可修改)
      try {
        const res = await fetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editingItem),
        });

        if (res.ok) {
          await fetchItems();
          setIsItemFormOpen(false);
          setEditingItem(null);
        } else {
          const errorData = await res.json();
          alert(errorData.error || '新增品項失敗');
        }
      } catch (error) {
        console.error('新增飲料發生網路錯誤:', error);
        alert('網路連線失敗，請確認伺服器是否正常運行！');
      }
    }
  };

  // 商家端：刪除飲料品項 (前端 State 模擬刪除)
  const handleDeleteItem = (id: string) => {
    if (!confirm('確定要將此飲料從菜單上永久刪除嗎？')) return;
    setItems(items.filter((item) => item.id !== id));
  };

  // 商家端：快速切換上架狀態 (前端 State 模擬切換)
  const toggleItemAvailability = (id: string) => {
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, isAvailable: !item.isAvailable } : item
      )
    );
  };

  // 計算購物車總價與數量
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // 商家統計數據計算
  const completedOrders = orders.filter((o) => o.status === 'completed');
  const totalRevenue = completedOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  
  // 計算熱銷排行
  const drinkSalesMap: { [key: string]: number } = {};
  completedOrders.forEach((o) => {
    o.items.forEach((item) => {
      drinkSalesMap[item.name] = (drinkSalesMap[item.name] || 0) + item.quantity;
    });
  });
  const popularDrinks = Object.entries(drinkSalesMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="min-h-screen flex flex-col font-sans bg-[#FAF6F0] text-[#2C2520] transition-colors duration-300">
      
      {/* 頂部導覽列 Header */}
      <header className="sticky top-0 z-40 bg-[#FAF6F0]/90 backdrop-blur-md border-b border-[#EBE3D5] py-4 px-6 md:px-12 flex justify-between items-center shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-tea/10 flex items-center justify-center text-3xl shadow-inner select-none">
            🧋
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-tea">茗萃茶飲系統</h1>
            <p className="text-[10px] text-amber-accent font-semibold tracking-widest uppercase">Premium Beverage System</p>
          </div>
        </div>

        {/* 顧客/商家 視角切換器 */}
        <div className="flex items-center bg-[#EBE3D5]/60 p-1.5 rounded-full text-sm font-semibold shadow-xs">
          <button
            onClick={() => setView('customer')}
            className={`px-5 py-2 rounded-full transition-all duration-300 flex items-center gap-1.5 cursor-pointer ${
              view === 'customer'
                ? 'bg-tea text-white shadow-md shadow-tea/20'
                : 'text-foreground/70 hover:text-foreground'
            }`}
          >
            <span>🥤</span> 我要點餐
          </button>
          <button
            onClick={() => setView('admin')}
            className={`px-5 py-2 rounded-full transition-all duration-300 flex items-center gap-1.5 cursor-pointer ${
              view === 'admin'
                ? 'bg-tea text-white shadow-md shadow-tea/20'
                : 'text-foreground/70 hover:text-foreground'
            }`}
          >
            <span>💼</span> 商家後台
          </button>
        </div>
      </header>

      {/* 主要內容區 */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8">
        
        {/* =========================================================================
            顧客前台 view === 'customer'
            ========================================================================= */}
        {view === 'customer' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            
            {/* 左側菜單及搜尋區 (佔 3 欄) */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* 橫幅看板 Banner */}
              <div className="relative bg-gradient-to-r from-tea via-[#255e42] to-[#143524] text-white p-8 md:p-10 rounded-3xl shadow-lg overflow-hidden border border-white/10">
                <div className="relative z-10 max-w-lg space-y-3">
                  <span className="bg-amber-accent text-white text-[10px] tracking-widest font-extrabold px-3.5 py-1.5 rounded-full uppercase">
                    API &amp; JSON 儲存版
                  </span>
                  <h2 className="text-3xl md:text-4xl font-black tracking-wide leading-tight">初夏甘甜 • 沁涼上市</h2>
                  <p className="text-xs md:text-sm text-emerald-100/90 leading-relaxed font-light">
                    選單與新增飲料皆已對接 `/api/items`。顧客下單與修改訂單狀態也已對接 `/api/orders`，所有資料均永久保存至 `data/data.json` 檔案中！
                  </p>
                </div>
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                <div className="absolute right-8 bottom-0 text-9xl opacity-10 select-none pointer-events-none hidden md:block">🧋</div>
              </div>

              {/* 訂單快速狀態查詢 */}
              <div className="bg-white p-5 rounded-2xl border border-[#EBE3D5] shadow-xs">
                <h3 className="text-xs font-bold text-tea tracking-wider uppercase mb-3 flex items-center gap-2">
                  <span>🔎</span> 快速查詢訂單進度
                </h3>
                <form onSubmit={handleSearchOrder} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="請輸入訂單編號 (例如: ORD-1717631400000)"
                    value={searchOrderId}
                    onChange={(e) => setSearchOrderId(e.target.value)}
                    className="flex-1 px-4 py-3 border border-[#EBE3D5] rounded-xl text-sm bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white focus:ring-1 focus:ring-tea transition-all"
                  />
                  <button
                    type="submit"
                    className="px-6 py-3 bg-tea hover:bg-tea-hover text-white rounded-xl text-sm font-semibold transition-all duration-300 shadow-md shadow-tea/10 cursor-pointer"
                  >
                    搜尋
                  </button>
                </form>

                {searchError && (
                  <p className="text-xs text-red-500 mt-2.5 font-semibold flex items-center gap-1">
                    <span>⚠️</span> {searchError}
                  </p>
                )}

                {searchedOrder && (
                  <div className="mt-5 p-4 bg-[#FAF6F0] border border-[#EBE3D5] rounded-xl text-xs space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex justify-between items-center border-b border-[#EBE3D5] pb-2.5">
                      <span className="text-tea font-mono font-bold text-sm">{searchedOrder.id}</span>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wider ${
                        searchedOrder.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                        searchedOrder.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
                        searchedOrder.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                        'bg-zinc-200 text-zinc-800'
                      }`}>
                        {searchedOrder.status === 'pending' ? '待處理 (排隊中)' :
                         searchedOrder.status === 'preparing' ? '製作中' :
                         searchedOrder.status === 'completed' ? '已完成 (請取餐)' : '已取消'}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-foreground/80">
                      <p>訂購姓名：<span className="font-semibold text-foreground">{searchedOrder.customerName}</span></p>
                      <p>聯絡電話：<span className="font-semibold text-foreground">{searchedOrder.phone}</span></p>
                    </div>

                    <div className="border-t border-[#EBE3D5]/60 pt-2.5">
                      <span className="font-bold text-foreground">餐點內容：</span>
                      <ul className="list-disc pl-4 space-y-1 text-foreground/80 mt-1">
                        {searchedOrder.items.map((item, idx) => (
                          <li key={idx}>
                            <span className="font-semibold">{item.name}</span> x{item.quantity} 
                            <span className="text-foreground/50 text-[10px] ml-1">
                              ({item.sugar} / {item.ice}
                              {item.toppings.length > 0 && ` / 加料:${item.toppings.join(',')}`})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-[#EBE3D5]/60 pt-2.5 flex justify-between items-center font-bold text-sm">
                      <span className="text-foreground/60">實收金額：</span>
                      <span className="text-tea text-base">${searchedOrder.totalPrice}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 品項分類篩選列 */}
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-6 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-300 shadow-xs cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-tea text-white shadow-md shadow-tea/15 scale-105'
                        : 'bg-white text-foreground/70 border border-[#EBE3D5] hover:border-tea hover:text-tea'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* 飲料菜單列表 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {items && items.length > 0 ? (
                  items
                    .filter((item) => selectedCategory === '全部' || item.category === selectedCategory)
                    .map((item) => (
                      <div
                        key={item.id}
                        className={`bg-white rounded-2xl border border-[#EBE3D5] overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col ${
                          !item.isAvailable ? 'opacity-50' : ''
                        }`}
                      >
                        {/* 飲料圖片 Emoji */}
                        <div className="bg-[#FAF6F0] h-40 flex items-center justify-center text-7xl relative select-none">
                          {item.image}
                          {!item.isAvailable && (
                            <div className="absolute inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center">
                              <span className="bg-red-600 text-white text-xs font-black px-4 py-1.5 rounded-lg shadow-md tracking-wider">已售完</span>
                            </div>
                          )}
                          <span className="absolute top-3 right-3 bg-tea/10 text-tea text-[10px] font-black px-2.5 py-1 rounded-md">
                            {item.category}
                          </span>
                        </div>

                        {/* 飲料基本資訊 */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <h3 className="font-bold text-base text-foreground tracking-wide">{item.name}</h3>
                              <span className="text-tea font-black text-base">${item.price}</span>
                            </div>
                            <p className="text-xs text-foreground/60 leading-relaxed line-clamp-2 min-h-[36px]">{item.description}</p>
                          </div>

                          <button
                            onClick={() => {
                              if (item.isAvailable) {
                                setSelectedItem(item);
                              }
                            }}
                            disabled={!item.isAvailable}
                            className="w-full py-2.5 bg-[#FAF6F0] hover:bg-tea hover:text-white border border-[#EBE3D5] hover:border-transparent rounded-xl text-xs font-bold transition-all duration-300 flex items-center justify-center gap-1.5 text-tea cursor-pointer disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400"
                          >
                            <span>🛒</span> 選擇規格與加料
                          </button>
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="col-span-full text-center py-16 bg-white border border-[#EBE3D5] rounded-2xl text-foreground/50">
                    <p className="text-lg">🍃 菜單為空，請至商家後台新增飲料</p>
                  </div>
                )}
              </div>
            </div>

            {/* 右側桌機版購物車與結帳區 (佔 1 欄) */}
            <div className="hidden lg:block lg:col-span-1">
              <div className="bg-white rounded-3xl border border-[#EBE3D5] p-6 shadow-xs sticky top-28 space-y-6">
                <div className="flex justify-between items-center border-b border-[#FAF6F0] pb-4">
                  <h3 className="font-black text-base text-tea flex items-center gap-2">
                    <span>🛒</span> 購物車清單
                  </h3>
                  <span className="bg-amber-accent/15 text-amber-accent text-xs font-black px-3 py-1 rounded-full">
                    {cartItemCount} 杯
                  </span>
                </div>

                {/* 購物車品項列表 */}
                {cart.length === 0 ? (
                  <div className="py-16 text-center text-foreground/40 space-y-3">
                    <div className="text-5xl animate-bounce">🍵</div>
                    <p className="text-xs font-medium">購物車目前是空的，快去點杯好喝的飲料吧！</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1 no-scrollbar">
                    {cart.map((cartItem, idx) => (
                      <div key={idx} className="flex justify-between text-xs border-b border-[#FAF6F0] pb-3.5 last:border-0 last:pb-0 animate-in fade-in duration-200">
                        <div className="space-y-1.5 flex-1 pr-2">
                          <div className="font-bold text-foreground flex items-center justify-between">
                            <span className="tracking-wide">{cartItem.name}</span>
                            <span className="text-tea font-black">${cartItem.price * cartItem.quantity}</span>
                          </div>
                          <p className="text-[10px] text-foreground/50">
                            {cartItem.sugar} / {cartItem.ice}
                            {cartItem.toppings.length > 0 && ` (+${cartItem.toppings.join(',')})`}
                          </p>
                          <div className="flex items-center gap-2.5 mt-2">
                            <button
                              onClick={() => updateCartQuantity(idx, -1)}
                              className="w-5 h-5 flex items-center justify-center rounded-full bg-[#FAF6F0] border border-[#EBE3D5] hover:bg-tea hover:text-white text-xs font-bold transition-all cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-xs font-extrabold w-4 text-center">{cartItem.quantity}</span>
                            <button
                              onClick={() => updateCartQuantity(idx, 1)}
                              className="w-5 h-5 flex items-center justify-center rounded-full bg-[#FAF6F0] border border-[#EBE3D5] hover:bg-tea hover:text-white text-xs font-bold transition-all cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 訂單金額試算與送出表單 */}
                {cart.length > 0 && (
                  <div className="border-t border-[#FAF6F0] pt-4 space-y-5">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-bold text-foreground/60">商品總額：</span>
                      <span className="font-black text-tea text-2xl">${cartTotal}</span>
                    </div>

                    {/* 結帳聯絡表單 */}
                    <form onSubmit={handleSubmitOrder} className="space-y-3.5 pt-1">
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">訂購人姓名 *</label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="例如: 王小明"
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">聯絡電話 *</label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="例如: 0912345678"
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">外送備註 (選填)</label>
                        <textarea
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="例如: 珍珠多一點，去冰要小碎冰"
                          rows={2}
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white transition-all resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3.5 bg-amber-accent hover:bg-[#c27218] text-white font-extrabold rounded-xl text-xs tracking-wider transition-all duration-300 shadow-md shadow-amber-accent/20 cursor-pointer hover:shadow-lg hover:shadow-amber-accent/30"
                      >
                        確認送出訂單 🚀
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>

            {/* 手機版底部浮動購物車按鈕 */}
            {cart.length > 0 && (
              <div className="lg:hidden fixed bottom-6 right-6 z-40">
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="w-14 h-14 rounded-full bg-tea text-white flex items-center justify-center text-2xl shadow-xl shadow-tea/30 border border-white/20 active:scale-95 transition-transform cursor-pointer relative"
                >
                  🛒
                  <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center border-2 border-white">
                    {cartItemCount}
                  </span>
                </button>
              </div>
            )}

            {/* 手機版側拉購物車抽屜 (Drawer) */}
            {isCartOpen && (
              <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
                <div className="bg-white w-full max-w-sm h-full p-6 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-300">
                  <div className="space-y-6 flex-1 overflow-y-auto no-scrollbar">
                    <div className="flex justify-between items-center border-b border-[#FAF6F0] pb-4">
                      <h3 className="font-black text-base text-tea flex items-center gap-2">
                        <span>🛒</span> 購物車 ({cartItemCount} 杯)
                      </h3>
                      <button
                        onClick={() => setIsCartOpen(false)}
                        className="text-foreground/40 text-2xl cursor-pointer"
                      >
                        &times;
                      </button>
                    </div>

                    {/* 購物車列表 */}
                    <div className="space-y-4">
                      {cart.map((cartItem, idx) => (
                        <div key={idx} className="flex justify-between text-xs border-b border-[#FAF6F0] pb-3 last:border-0">
                          <div className="space-y-1.5 flex-1">
                            <div className="font-bold text-foreground flex items-center justify-between">
                              <span>{cartItem.name}</span>
                              <span className="text-tea font-black">${cartItem.price * cartItem.quantity}</span>
                            </div>
                            <p className="text-[10px] text-foreground/50">
                              {cartItem.sugar} / {cartItem.ice}
                              {cartItem.toppings.length > 0 && ` (+${cartItem.toppings.join(',')})`}
                            </p>
                            <div className="flex items-center gap-2.5 mt-2">
                              <button
                                onClick={() => updateCartQuantity(idx, -1)}
                                className="w-5 h-5 flex items-center justify-center rounded-full bg-[#FAF6F0] border border-[#EBE3D5] hover:bg-tea text-xs font-bold cursor-pointer"
                              >
                                -
                              </button>
                              <span className="text-xs font-extrabold w-4 text-center">{cartItem.quantity}</span>
                              <button
                                onClick={() => updateCartQuantity(idx, 1)}
                                className="w-5 h-5 flex items-center justify-center rounded-full bg-[#FAF6F0] border border-[#EBE3D5] hover:bg-tea text-xs font-bold cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#FAF6F0] pt-4 space-y-4">
                    <div className="flex justify-between items-center text-sm font-bold">
                      <span>商品總額：</span>
                      <span className="text-tea text-2xl">${cartTotal}</span>
                    </div>

                    <form onSubmit={handleSubmitOrder} className="space-y-3">
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="訂購人姓名"
                        className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white"
                      />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="聯絡電話"
                        className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white"
                      />
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="外送備註 (選填)"
                        rows={2}
                        className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white resize-none"
                      />
                      <button
                        type="submit"
                        className="w-full py-3.5 bg-amber-accent hover:bg-[#c27218] text-white font-extrabold rounded-xl text-xs tracking-wider transition-colors shadow-md cursor-pointer"
                      >
                        確認送出訂單 🚀
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* 飲料客製化規格選取彈窗 Modal */}
            {selectedItem && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-[#EBE3D5] animate-in fade-in zoom-in-95 duration-200">
                  
                  {/* 彈窗 Header */}
                  <div className="p-6 border-b border-[#FAF6F0] flex justify-between items-start">
                    <div className="flex gap-4 items-center">
                      <div className="w-16 h-16 rounded-2xl bg-[#FAF6F0] flex items-center justify-center text-4xl shadow-inner select-none">
                        {selectedItem.image}
                      </div>
                      <div>
                        <span className="text-[10px] bg-tea/15 text-tea px-2.5 py-1 rounded-md font-extrabold uppercase tracking-wide">{selectedItem.category}</span>
                        <h3 className="font-extrabold text-lg text-foreground mt-1 tracking-wide">{selectedItem.name}</h3>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedItem(null)}
                      className="text-foreground/30 hover:text-foreground text-2xl cursor-pointer transition-colors"
                    >
                      &times;
                    </button>
                  </div>

                  {/* 彈窗 Body */}
                  <div className="p-6 space-y-6">
                    
                    {/* 甜度選項 */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-foreground/80 flex items-center gap-1.5 tracking-wider">
                        🍬 選擇甜度 <span className="text-[10px] text-red-500 font-bold">(必選)</span>
                      </h4>
                      <div className="grid grid-cols-5 gap-2">
                        {sugarOptions.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => setCustomSugar(opt)}
                            className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              customSugar === opt
                                ? 'bg-tea border-transparent text-white shadow-md shadow-tea/15'
                                : 'bg-white border-[#EBE3D5] text-foreground/70 hover:border-tea hover:text-tea'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 冰量選項 */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-foreground/80 flex items-center gap-1.5 tracking-wider">
                        ❄️ 選擇冰量 <span className="text-[10px] text-red-500 font-bold">(必選)</span>
                      </h4>
                      <div className="grid grid-cols-5 gap-2">
                        {iceOptions.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => setCustomIce(opt)}
                            className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              customIce === opt
                                ? 'bg-tea border-transparent text-white shadow-md shadow-tea/15'
                                : 'bg-white border-[#EBE3D5] text-[#2C2520] hover:border-tea hover:text-tea'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 加料選項 */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-foreground/80 flex items-center gap-1.5 tracking-wider">
                        ➕ 配料加購 <span className="text-[10px] text-foreground/50 font-medium">(複選)</span>
                      </h4>
                      <div className="grid grid-cols-3 gap-3">
                        {toppingOptions.map((opt) => {
                          const isSelected = selectedToppings.includes(opt.name);
                          return (
                            <button
                              key={opt.name}
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedToppings(selectedToppings.filter((t) => t !== opt.name));
                                } else {
                                  setSelectedToppings([...selectedToppings, opt.name]);
                                }
                              }}
                              className={`py-3.5 rounded-2xl text-xs font-extrabold border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-accent/15 border-amber-accent text-amber-accent scale-[1.02]'
                                  : 'bg-white border-[#EBE3D5] text-foreground/70 hover:border-tea hover:text-tea'
                              }`}
                            >
                              <span>{opt.name}</span>
                              <span className="text-[9px] opacity-70 font-bold bg-[#FAF6F0] px-2 py-0.5 rounded-md border border-[#EBE3D5]">+${opt.price}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 數量調整 */}
                    <div className="flex justify-between items-center border-t border-[#FAF6F0] pt-5">
                      <span className="text-xs font-bold text-foreground/80 tracking-wider">購買杯數</span>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setCustomQuantity(Math.max(1, customQuantity - 1))}
                          className="w-8 h-8 rounded-lg border border-[#EBE3D5] flex items-center justify-center text-lg font-bold hover:bg-[#FAF6F0] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="text-base font-black w-6 text-center">{customQuantity}</span>
                        <button
                          onClick={() => setCustomQuantity(customQuantity + 1)}
                          className="w-8 h-8 rounded-lg border border-[#EBE3D5] flex items-center justify-center text-lg font-bold hover:bg-[#FAF6F0] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                  </div>

                  {/* 彈窗 Footer */}
                  <div className="p-6 border-t border-[#FAF6F0] bg-[#FAF6F0]/60 flex justify-between items-center rounded-b-3xl">
                    <div>
                      <p className="text-[9px] text-foreground/50 tracking-wider uppercase">合計金額</p>
                      <p className="text-3xl font-black text-tea">
                        $
                        {(selectedItem.price +
                          selectedToppings.reduce((sum, name) => {
                            const topping = toppingOptions.find((to) => to.name === name);
                            return sum + (topping ? topping.price : 0);
                          }, 0)) *
                          customQuantity}
                      </p>
                    </div>

                    <button
                      onClick={handleAddToCart}
                      className="px-8 py-3.5 bg-tea hover:bg-tea-hover text-white text-xs font-extrabold rounded-2xl shadow-lg shadow-tea/15 hover:shadow-xl hover:shadow-tea/25 transition-all duration-300 flex items-center gap-1.5 cursor-pointer"
                    >
                      📥 放入購物車
                    </button>
                  </div>

                </div>
              </div>
            )}

          </div>
        )}

        {/* =========================================================================
            商家後台 view === 'admin'
            ========================================================================= */}
        {view === 'admin' && (
          <div className="space-y-6">
            
            {/* 後台標題與頁籤 */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#EBE3D5] pb-4">
              <div>
                <h2 className="text-2xl font-black text-tea flex items-center gap-2">
                  <span>💼</span> 商家後台管理面板
                </h2>
                <p className="text-xs text-foreground/60 mt-1">即時檢視所有訂單、修改飲料菜單與銷售業績統計（前端暫存資料）</p>
              </div>

              {/* 後台分頁選單 */}
              <div className="flex bg-[#EBE3D5]/60 p-1.5 rounded-xl text-sm font-semibold self-stretch md:self-auto shadow-xs">
                <button
                  onClick={() => setAdminTab('orders')}
                  className={`flex-1 md:flex-none px-5 py-2.5 rounded-lg transition-all duration-300 cursor-pointer ${
                    adminTab === 'orders'
                      ? 'bg-tea text-white shadow-md shadow-tea/15'
                      : 'text-foreground/70 hover:text-foreground'
                  }`}
                >
                  📋 訂單管理
                </button>
                <button
                  onClick={() => setAdminTab('menu')}
                  className={`flex-1 md:flex-none px-5 py-2.5 rounded-lg transition-all duration-300 cursor-pointer ${
                    adminTab === 'menu'
                      ? 'bg-tea text-white shadow-md shadow-tea/15'
                      : 'text-foreground/70 hover:text-foreground'
                  }`}
                >
                  🍵 菜單管理
                </button>
                <button
                  onClick={() => setAdminTab('stats')}
                  className={`flex-1 md:flex-none px-5 py-2.5 rounded-lg transition-all duration-300 cursor-pointer ${
                    adminTab === 'stats'
                      ? 'bg-tea text-white shadow-md shadow-tea/15'
                      : 'text-foreground/70 hover:text-foreground'
                  }`}
                >
                  📊 銷售統計
                </button>
              </div>
            </div>

            {/* 後台分頁一：訂單管理 */}
            {adminTab === 'orders' && (
              <div className="space-y-5">
                
                {/* 訂單篩選列 */}
                <div className="flex gap-2 pb-2 overflow-x-auto no-scrollbar">
                  {[
                    { label: '全部訂單', val: 'all' },
                    { label: '🕒 待處理', val: 'pending' },
                    { label: '🛵 製作中', val: 'preparing' },
                    { label: '✅ 已完成', val: 'completed' },
                    { label: '❌ 已取消', val: 'cancelled' },
                  ].map((filter) => (
                    <button
                      key={filter.val}
                      onClick={() => setOrderStatusFilter(filter.val)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                        orderStatusFilter === filter.val
                          ? 'bg-tea text-white shadow-sm'
                          : 'bg-white border border-[#EBE3D5] text-foreground/70 hover:border-tea hover:text-tea'
                      }`}
                    >
                      {filter.label} ({
                        filter.val === 'all'
                          ? orders.length
                          : orders.filter((o) => o.status === filter.val).length
                      })
                    </button>
                  ))}
                </div>

                {/* 訂單清單 */}
                {orders.filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter).length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] py-20 text-center text-foreground/40">
                    <p className="text-lg">📭 目前沒有這個狀態的訂單</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {orders
                      .filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter)
                      .map((order) => (
                        <div
                          key={order.id}
                          className="bg-white rounded-2xl border border-[#EBE3D5] p-5 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow"
                        >
                          {/* 訂單 Header */}
                          <div className="flex justify-between items-start border-b border-[#FAF6F0] pb-3.5">
                            <div>
                              <span className="text-[10px] text-foreground/40 font-mono block tracking-wider">{order.id}</span>
                              <h4 className="font-extrabold text-base text-foreground mt-1">{order.customerName}</h4>
                              <p className="text-[11px] text-[#D98324] font-bold mt-0.5">{order.phone}</p>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wider ${
                              order.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                              order.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
                              order.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {order.status === 'pending' ? '待處理' :
                               order.status === 'preparing' ? '製作中' :
                               order.status === 'completed' ? '已完成' : '已取消'}
                            </span>
                          </div>

                          {/* 飲料清單 */}
                          <div className="flex-1 space-y-3 py-1 text-xs">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between items-start gap-2 border-b border-[#FAF6F0]/65 pb-2 last:border-0 last:pb-0">
                                <div className="space-y-0.5">
                                  <span className="font-bold text-foreground tracking-wide">{item.name}</span>
                                  <div className="text-foreground/50 text-[10px]">
                                    {item.sugar} / {item.ice}
                                    {item.toppings.length > 0 && ` (+${item.toppings.join(',')})`}
                                  </div>
                                </div>
                                <span className="font-mono text-foreground/60 font-bold bg-[#FAF6F0] px-2 py-0.5 rounded border border-[#EBE3D5]">x{item.quantity}</span>
                              </div>
                            ))}

                            {order.note && (
                              <div className="mt-3 p-3 bg-amber-accent-light/50 border border-[#EBE3D5] rounded-xl text-[10px] text-foreground/80 leading-relaxed italic">
                                💡 備註: {order.note}
                              </div>
                            )}
                          </div>

                          {/* 訂單金額與操作按鈕 */}
                          <div className="border-t border-[#FAF6F0] pt-4 flex justify-between items-center">
                            <div>
                              <span className="text-[10px] text-foreground/40 font-bold uppercase tracking-wider block">實收總額</span>
                              <p className="text-xl font-black text-tea">${order.totalPrice}</p>
                            </div>

                            {/* 狀態切換按鈕 */}
                            <div className="flex gap-1.5">
                              {order.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleUpdateOrderStatus(order.id, 'preparing')}
                                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-blue-500/10"
                                  >
                                    接單製作 👩‍🍳
                                  </button>
                                  <button
                                    onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                                    className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                                  >
                                    取消
                                  </button>
                                </>
                              )}
                              {order.status === 'preparing' && (
                                <>
                                  <button
                                    onClick={() => handleUpdateOrderStatus(order.id, 'completed')}
                                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-500/10"
                                  >
                                    完成出餐 🔔
                                  </button>
                                  <button
                                    onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                                    className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                                  >
                                    取消
                                  </button>
                                </>
                              )}
                              {order.status === 'completed' && (
                                <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                                  ✅ 交易已完成
                                </span>
                              )}
                              {order.status === 'cancelled' && (
                                <span className="text-[11px] text-red-500 font-bold flex items-center gap-1">
                                  ❌ 訂單已取消
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* 建立時間 */}
                          <p className="text-[9px] text-foreground/30 text-right font-mono">
                            下單時間: {new Date(order.createdAt).toLocaleString('zh-TW')}
                          </p>
                        </div>
                      ))}
                  </div>
                )}

              </div>
            )}

            {/* 後台分頁二：菜單管理 */}
            {adminTab === 'menu' && (
              <div className="space-y-4">
                
                {/* 新增品項按鈕 */}
                <div className="flex justify-between items-center">
                  <h3 className="text-base font-extrabold text-tea tracking-wide">目前販售品項 ({items.length} 項)</h3>
                  <button
                    onClick={() => {
                      setEditingItem({
                        name: '',
                        category: '精選原茶',
                        price: 30,
                        description: '',
                        image: '🥤',
                        isAvailable: true,
                      });
                      setIsItemFormOpen(true);
                    }}
                    className="px-5 py-2.5 bg-tea hover:bg-tea-hover text-white text-xs font-bold rounded-xl shadow-md shadow-tea/15 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    ➕ 新增飲料品項
                  </button>
                </div>

                {/* 菜單列表表格 */}
                <div className="bg-white rounded-2xl border border-[#EBE3D5] overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs md:text-sm">
                      <thead>
                        <tr className="bg-[#FAF6F0] border-b border-[#EBE3D5] text-foreground/60 font-bold">
                          <th className="p-4 w-20 text-center">圖片</th>
                          <th className="p-4">飲料名稱</th>
                          <th className="p-4">類別</th>
                          <th className="p-4">大杯價格</th>
                          <th className="p-4">狀態</th>
                          <th className="p-4 text-center">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FAF6F0] text-xs">
                        {items.map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF6F0]/30 transition-colors">
                            <td className="p-4 text-center text-4xl select-none">{item.image}</td>
                            <td className="p-4">
                              <p className="font-extrabold text-foreground tracking-wide text-sm">{item.name}</p>
                              <p className="text-xs text-foreground/45 mt-0.5 leading-relaxed line-clamp-1">{item.description}</p>
                            </td>
                            <td className="p-4">
                              <span className="px-3 py-1 rounded-full bg-[#EBE3D5]/50 text-foreground/80 text-[10px] font-black uppercase tracking-wider">
                                {item.category}
                              </span>
                            </td>
                            <td className="p-4 font-mono font-black text-tea text-sm">${item.price}</td>
                            <td className="p-4">
                              <button
                                onClick={() => toggleItemAvailability(item.id)}
                                className={`px-3 py-1.5 rounded-full text-[10px] font-black tracking-wider transition-all cursor-pointer ${
                                  item.isAvailable
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-red-100 text-red-800 hover:bg-red-200'
                                }`}
                              >
                                {item.isAvailable ? '供應中' : '已下架'}
                              </button>
                            </td>
                            <td className="p-4 text-center">
                              <div className="flex justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingItem(item);
                                    setIsItemFormOpen(true);
                                  }}
                                  className="px-3 py-1.5 bg-[#FAF6F0] hover:bg-tea hover:text-white border border-[#EBE3D5] text-foreground/75 text-xs font-bold rounded-lg transition-all cursor-pointer"
                                >
                                  編輯
                                </button>
                                <button
                                  onClick={() => handleDeleteItem(item.id)}
                                  className="px-3 py-1.5 bg-red-50 hover:bg-red-600 hover:text-white text-red-600 text-xs font-bold rounded-lg transition-all cursor-pointer"
                                >
                                  刪除
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* 後台分頁三：數據統計 */}
            {adminTab === 'stats' && (
              <div className="space-y-6">
                
                {/* 數據小卡 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] p-6 shadow-xs flex flex-col justify-between relative overflow-hidden">
                    <span className="text-[10px] font-black tracking-widest text-foreground/40 uppercase">📊 累積訂單數 (已完成)</span>
                    <p className="text-4xl font-black text-tea mt-3">{completedOrders.length} 筆</p>
                    <p className="text-[10px] text-foreground/45 mt-2 font-medium">總收單量 (含未完成): {orders.length} 筆</p>
                    <div className="absolute -right-2 -bottom-2 text-7xl opacity-5 select-none pointer-events-none">📋</div>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] p-6 shadow-xs flex flex-col justify-between relative overflow-hidden">
                    <span className="text-[10px] font-black tracking-widest text-foreground/40 uppercase">💰 今日營業總額 (已完成)</span>
                    <p className="text-4xl font-black text-[#D98324] mt-3">${totalRevenue}</p>
                    <p className="text-[10px] text-foreground/45 mt-2 font-medium">尚未計入製作中與待處理金額</p>
                    <div className="absolute -right-2 -bottom-2 text-7xl opacity-5 select-none pointer-events-none">🪙</div>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] p-6 shadow-xs flex flex-col justify-between relative overflow-hidden">
                    <span className="text-[10px] font-black tracking-widest text-foreground/40 uppercase">🥤 總銷售杯數 (已完成)</span>
                    <p className="text-4xl font-black text-tea mt-3">
                      {completedOrders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0)} 杯
                    </p>
                    <p className="text-[10px] text-foreground/45 mt-2 font-medium">累積客戶點購量排行</p>
                    <div className="absolute -right-2 -bottom-2 text-7xl opacity-5 select-none pointer-events-none">🥤</div>
                  </div>
                </div>

                {/* 熱銷排行與交易動態 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* 熱銷排行卡片 */}
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] p-6 shadow-xs space-y-4">
                    <h3 className="font-extrabold text-base tracking-wide text-tea border-b border-[#FAF6F0] pb-4">🔥 飲料熱銷排行榜</h3>
                    
                    {popularDrinks.length === 0 ? (
                      <p className="text-xs text-foreground/40 py-10 text-center font-medium">暫無銷售統計，請等訂單完成後再來檢視！</p>
                    ) : (
                      <div className="space-y-4">
                        {popularDrinks.map(([name, qty], idx) => (
                          <div key={name} className="flex justify-between items-center text-xs">
                            <div className="flex items-center gap-3">
                              <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-black shadow-xs ${
                                idx === 0 ? 'bg-amber-accent text-white' :
                                idx === 1 ? 'bg-zinc-400 text-white' :
                                idx === 2 ? 'bg-[#A67B5B] text-white' : 'bg-[#FAF6F0] text-foreground/60'
                              }`}>
                                {idx + 1}
                              </span>
                              <span className="font-bold text-foreground text-sm tracking-wide">{name}</span>
                            </div>
                            <span className="font-mono text-foreground/60 font-black bg-[#FAF6F0] px-3 py-1 rounded-lg border border-[#EBE3D5]">{qty} 杯</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 最近完成的訂單 */}
                  <div className="bg-white rounded-2xl border border-[#EBE3D5] p-6 shadow-xs space-y-4">
                    <h3 className="font-extrabold text-base tracking-wide text-tea border-b border-[#FAF6F0] pb-4">✅ 最近完成的交易</h3>
                    {completedOrders.length === 0 ? (
                      <p className="text-xs text-foreground/40 py-10 text-center font-medium">最近尚無交易記錄。</p>
                    ) : (
                      <div className="space-y-3.5 max-h-[240px] overflow-y-auto pr-1 no-scrollbar">
                        {completedOrders.slice(0, 5).map((o) => (
                          <div key={o.id} className="flex justify-between items-center text-xs border-b border-[#FAF6F0]/65 pb-3 last:border-0 last:pb-0 animate-in fade-in">
                            <div>
                              <p className="font-extrabold text-foreground tracking-wide">{o.customerName}</p>
                              <p className="text-[10px] text-foreground/40 font-mono tracking-wider">{o.id}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-black text-tea">${o.totalPrice}</p>
                              <p className="text-[9px] text-foreground/30 font-mono">
                                {new Date(o.createdAt).toLocaleTimeString('zh-TW')}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}

            {/* 新增/編輯飲料品項彈窗 Modal */}
            {isItemFormOpen && editingItem && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                <form
                  onSubmit={handleSaveItem}
                  className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#EBE3D5] space-y-5 animate-in fade-in zoom-in-95 duration-200"
                >
                  <h3 className="text-lg font-extrabold text-tea border-b border-[#FAF6F0] pb-3.5">
                    {editingItem.id ? '📝 編輯飲料品項' : '➕ 新增飲料品項'}
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">飲料名稱 *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.name || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                        placeholder="例如: 椰果鮮奶茶"
                        className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">類別 *</label>
                        <select
                          value={editingItem.category || '精選原茶'}
                          onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white font-semibold"
                        >
                          <option value="精選原茶">精選原茶</option>
                          <option value="醇香奶茶">醇香奶茶</option>
                          <option value="鮮乳拿鐵">鮮乳拿鐵</option>
                          <option value="清爽特調">清爽特調</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">大杯價格 (元) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={editingItem.price !== undefined ? editingItem.price : 30}
                          onChange={(e) => setEditingItem({ ...editingItem, price: Number(e.target.value) })}
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">代表 Emoji *</label>
                        <input
                          type="text"
                          required
                          value={editingItem.image || '🥤'}
                          onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value })}
                          placeholder="例如: 🧋, 🍵, 🥛"
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white text-center text-lg font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">供貨狀態</label>
                        <select
                          value={editingItem.isAvailable ? 'true' : 'false'}
                          onChange={(e) => setEditingItem({ ...editingItem, isAvailable: e.target.value === 'true' })}
                          className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white font-bold"
                        >
                          <option value="true">供應中</option>
                          <option value="false">已下架</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-foreground/60 uppercase tracking-widest mb-1.5">飲料簡介</label>
                      <textarea
                        value={editingItem.description || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                        placeholder="例如: 清香爽口、回甘無窮！"
                        rows={3}
                        className="w-full px-3.5 py-2.5 border border-[#EBE3D5] rounded-xl text-xs bg-[#FAF6F0]/50 focus:outline-none focus:border-tea focus:bg-white resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-[#FAF6F0]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsItemFormOpen(false);
                        setEditingItem(null);
                      }}
                      className="px-5 py-2.5 bg-[#FAF6F0] hover:bg-[#EBE3D5]/50 text-foreground/80 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 bg-tea hover:bg-tea-hover text-white text-xs font-extrabold rounded-xl transition-colors cursor-pointer shadow-md shadow-tea/10"
                    >
                      確認儲存
                    </button>
                  </div>
                </form>
              </div>
            )}

          </div>
        )}

      </main>

      {/* 底部 Footer */}
      <footer className="bg-white border-t border-[#EBE3D5] py-8 text-center text-xs text-foreground/45 mt-16 leading-relaxed">
        <p className="font-semibold tracking-wide">© 2026 茗萃茶飲點餐系統. All Rights Reserved. 學校期末專題報告發表使用</p>
        <p className="mt-1 font-bold text-tea/60 tracking-wider">Designed & Crafted with ❤️ by Coach Antigravity</p>
      </footer>

    </div>
  );
}
