import fs from 'fs/promises';
import path from 'path';
import { DataStore } from '../types';

const dataFilePath = path.join(process.cwd(), 'data', 'data.json');

export async function readData(): Promise<DataStore> {
  try {
    const fileContent = await fs.readFile(dataFilePath, 'utf-8');
    return JSON.parse(fileContent) as DataStore;
  } catch (error: any) {
    // 如果檔案不存在，則建立包含預設值的好看資料結構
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
          description: "熟成紅茶與小農鮮乳的完美融合，奶香濃意。",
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
    
    // 確保資料夾存在
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    await fs.writeFile(dataFilePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    return defaultData;
  }
}

export async function writeData(data: DataStore): Promise<void> {
  await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
  await fs.writeFile(dataFilePath, JSON.stringify(data, null, 2), 'utf-8');
}
