import type { Order } from './operationsStore';

export const kitchenDay = (date: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(date));
  const value = (name: string) => parts.find(p => p.type === name)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
};

// Keep fractional minutes until the final average to avoid rounding each order.
export function kitchenPreparationMinutes(order: Order): number | null {
  if (!order.accepted || !order.ready || order.status === 'Cancelado') return null;
  const start = Date.parse(order.accepted);
  const end = Date.parse(order.ready);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? (end - start) / 60000 : null;
}

export function kitchenCompletedOrders(orders: Order[], day?: string) {
  return orders.filter(order => kitchenPreparationMinutes(order) !== null &&
    (!day || kitchenDay(order.ready!) === day));
}

export function kitchenAverageToday(orders: Order[], day: string) {
  const complete = kitchenCompletedOrders(orders, day);
  const minutes = complete.length ? complete.reduce((sum, order) => sum + kitchenPreparationMinutes(order)!, 0) / complete.length : null;
  return { minutes, count: complete.length };
}

export function kitchenAverageLabel(minutes: number | null) {
  return minutes === null ? 'Sin pedidos preparados' : minutes < 1 ? '<1 min' : `${Math.round(minutes)} min`;
}
