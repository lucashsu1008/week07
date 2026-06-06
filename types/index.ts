export interface BeverageItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  isAvailable: boolean;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number; // 單杯原價 + 加料金額
  quantity: number;
  sugar: string;
  ice: string;
  toppings: string[];
}

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  items: OrderItem[];
  totalPrice: number;
  status: 'pending' | 'preparing' | 'completed' | 'cancelled';
  note?: string;
  createdAt: string;
}

export interface DataStore {
  items: BeverageItem[];
  orders: Order[];
}
