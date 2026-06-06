import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

// 定義資料模型的 TypeScript 介面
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

interface DataStore {
  items: BeverageItem[];
  orders: Order[];
}

// 取得 data/data.json 的絕對路徑
const dataFilePath = path.join(process.cwd(), 'data', 'data.json');

// 輔助函式：讀取 JSON 資料，若檔案不存在則自動建立預設資料結構
async function getOrInitializeData(): Promise<DataStore> {
  try {
    const fileContent = await fs.readFile(dataFilePath, 'utf-8');
    return JSON.parse(fileContent) as DataStore;
  } catch (error: any) {
    const defaultData: DataStore = {
      items: [
        {
          id: "item_1",
          name: "經典珍珠奶茶",
          category: "醇香奶茶",
          price: 60,
          description: "經典阿薩姆奶茶，搭配每日現煮的Q彈大珍珠。",
          image: "🧋",
          isAvailable: true
        },
        {
          id: "item_2",
          name: "四季春青茶",
          category: "精選原茶",
          price: 30,
          description: "茶湯金黃剔透，入口茶香甘甜，回甘順口。",
          image: "🍵",
          isAvailable: true
        },
        {
          id: "item_3",
          name: "茉香綠茶",
          category: "精選原茶",
          price: 30,
          description: "淡淡的茉莉花香，清爽消暑，解膩首選。",
          image: "🌱",
          isAvailable: true
        },
        {
          id: "item_4",
          name: "熟成紅茶",
          category: "精選原茶",
          price: 35,
          description: "帶有果香與木質調香氣的熟成紅茶，厚實溫潤。",
          image: "🍂",
          isAvailable: true
        },
        {
          id: "item_5",
          name: "紅茶拿鐵",
          category: "鮮乳拿鐵",
          price: 65,
          description: "熟成紅茶與小農鮮乳的完美融合，奶香濃郁。",
          image: "🥛",
          isAvailable: true
        },
        {
          id: "item_6",
          name: "翡翠檸檬綠",
          category: "清爽特調",
          price: 55,
          description: "新鮮檸檬汁與黃金比例綠茶的絕妙結合，清爽酸甜。",
          image: "🍋",
          isAvailable: true
        }
      ],
      orders: []
    };

    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    await fs.writeFile(dataFilePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    return defaultData;
  }
}

// 1. GET 方法：讀取 data.json 並回傳所有訂單 (依時間新到舊排序)
export async function GET() {
  try {
    const data = await getOrInitializeData();
    // 依據建立時間降序排序 (最新的在最前面)
    const sortedOrders = [...data.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return NextResponse.json(sortedOrders);
  } catch (error: any) {
    return NextResponse.json(
      { error: '讀取訂單失敗', message: error.message },
      { status: 500 }
    );
  }
}

// 2. POST 方法：提交新訂單並寫入 data.json
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customerName, phone, items, note } = body;

    // 基本校驗
    if (!customerName || !phone || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: '缺少必填欄位 (customerName, phone, items)' },
        { status: 400 }
      );
    }

    const data = await getOrInitializeData();

    // 重新計算總金額，以防前端金額竄改，並驗證每杯飲料價格與加價
    let calculatedTotalPrice = 0;
    const verifiedItems: OrderItem[] = [];

    for (const item of items) {
      const dbItem = data.items.find((i) => i.id === item.itemId);
      if (!dbItem) {
        return NextResponse.json(
          { error: `找不到此飲料品項 ID: ${item.itemId}` },
          { status: 404 }
        );
      }

      // 計算配料加價：珍珠 +10, 椰果 +10, 布丁 +15
      let toppingPrice = 0;
      if (item.toppings && Array.isArray(item.toppings)) {
        item.toppings.forEach((t: string) => {
          if (t === '布丁') {
            toppingPrice += 15;
          } else if (t === '珍珠' || t === '椰果') {
            toppingPrice += 10;
          }
        });
      }

      const singleCupPrice = dbItem.price + toppingPrice;
      calculatedTotalPrice += singleCupPrice * item.quantity;

      verifiedItems.push({
        itemId: item.itemId,
        name: dbItem.name,
        price: singleCupPrice,
        quantity: item.quantity,
        sugar: item.sugar || '半糖',
        ice: item.ice || '微冰',
        toppings: item.toppings || []
      });
    }

    // 建立新訂單物件
    const newOrder: Order = {
      id: `ORD-${Date.now()}`,
      customerName,
      phone,
      items: verifiedItems,
      totalPrice: calculatedTotalPrice,
      status: 'pending',
      note: note || '',
      createdAt: new Date().toISOString()
    };

    // 新增至 orders 陣列
    data.orders.push(newOrder);

    // 寫入 data.json
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    await fs.writeFile(dataFilePath, JSON.stringify(data, null, 2), 'utf-8');

    return NextResponse.json(
      { success: true, order: newOrder },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: '提交訂單失敗', message: error.message },
      { status: 500 }
    );
  }
}

// 3. PATCH 方法：修改某筆訂單狀態並存檔
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json(
        { error: '缺少訂單 ID 或狀態' },
        { status: 400 }
      );
    }

    const validStatuses = ['pending', 'preparing', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: '無效的訂單狀態' },
        { status: 400 }
      );
    }

    const data = await getOrInitializeData();
    const orderIndex = data.orders.findIndex((o) => o.id === id);

    if (orderIndex === -1) {
      return NextResponse.json(
        { error: '找不到該筆訂單' },
        { status: 404 }
      );
    }

    // 變更狀態
    data.orders[orderIndex].status = status;

    // 寫入檔案
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    await fs.writeFile(dataFilePath, JSON.stringify(data, null, 2), 'utf-8');

    return NextResponse.json({ success: true, order: data.orders[orderIndex] });
  } catch (error: any) {
    return NextResponse.json(
      { error: '修改訂單狀態失敗', message: error.message },
      { status: 500 }
    );
  }
}
