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

interface DataStore {
  items: BeverageItem[];
  orders: any[];
}

// 取得 data/data.json 的絕對路徑
const dataFilePath = path.join(process.cwd(), 'data', 'data.json');

// 輔助函式：讀取 JSON 資料，若檔案或資料夾不存在則自動建立並填入預設值
async function getOrInitializeData(): Promise<DataStore> {
  try {
    const fileContent = await fs.readFile(dataFilePath, 'utf-8');
    return JSON.parse(fileContent) as DataStore;
  } catch (error: any) {
    // 預設的飲料品項菜單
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

    // 確保 data/ 資料夾存在
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    // 寫入預設資料至 data.json，縮排 2 格以利閱讀
    await fs.writeFile(dataFilePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    return defaultData;
  }
}

// 1. GET 方法：讀取 data.json 並回傳所有飲料品項
export async function GET() {
  try {
    const data = await getOrInitializeData();
    return NextResponse.json(data.items);
  } catch (error: any) {
    return NextResponse.json(
      { error: '讀取資料庫失敗', message: error.message },
      { status: 500 }
    );
  }
}

// 2. POST 方法：接收新飲料並寫入 data.json
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, category, price, description, image } = body;

    // 校驗必填欄位
    if (!name || !category || price === undefined) {
      return NextResponse.json(
        { error: '缺少必填欄位 (name, category, price)' },
        { status: 400 }
      );
    }

    // 讀取現有的 JSON 資料庫
    const data = await getOrInitializeData();

    // 建立新飲料品項物件
    const newItem: BeverageItem = {
      id: `item_${Date.now()}`,
      name,
      category,
      price: Number(price),
      description: description || '',
      image: image || '🥤',
      isAvailable: true
    };

    // 將新飲料加入 items 陣列中
    data.items.push(newItem);

    // 確保 data/ 資料夾存在，並重新寫入 data.json
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    await fs.writeFile(dataFilePath, JSON.stringify(data, null, 2), 'utf-8');

    // 回傳成功狀態與新增的品項資料
    return NextResponse.json(
      { success: true, item: newItem },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: '寫入資料庫失敗', message: error.message },
      { status: 500 }
    );
  }
}
