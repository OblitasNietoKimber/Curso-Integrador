import assert from 'node:assert/strict';
import test from 'node:test';
import { kitchenAverageToday, kitchenAverageLabel, kitchenCompletedOrders, kitchenDay } from '../src/services/kitchenMetrics.ts';

const order = (accepted, ready, extra = {}) => ({ status: 'Listo', accepted, ready, ...extra });

test('promedio diario usa la fecha de listo en Lima, también si empezó el día anterior', () => {
  const orders = [
    order('2026-12-04T14:00:00Z', '2026-12-04T14:04:00Z'),
    order('2026-12-05T04:58:00Z', '2026-12-05T05:04:00Z'), // Ya es 5 de diciembre en Lima.
    order('2026-12-04T04:58:00Z', '2026-12-04T05:04:00Z'), // Cruza medianoche en Lima.
    order('2026-12-03T14:00:00Z', '2026-12-03T22:00:00Z'), // Histórico de ocho horas.
  ];
  assert.deepEqual(kitchenAverageToday(orders, '2026-12-04'), { minutes: 5, count: 2 });
  assert.equal(kitchenDay('2026-12-05T04:59:00Z'), '2026-12-04');
  assert.equal(kitchenCompletedOrders(orders).length, 4);
});

test('no confunde datos ausentes, fechas inválidas ni cancelaciones con tiempos de cero', () => {
  const orders = [
    order(undefined, '2026-12-04T14:04:00Z'),
    order('fecha inválida', '2026-12-04T14:04:00Z'),
    order('2026-12-04T14:05:00Z', '2026-12-04T14:04:00Z'),
    order('2026-12-04T14:00:00Z', '2026-12-04T14:04:00Z', { status: 'Cancelado' }),
    order('2026-12-04T14:00:00Z', undefined),
  ];
  assert.deepEqual(kitchenAverageToday(orders, '2026-12-04'), { minutes: null, count: 0 });
  assert.equal(kitchenAverageLabel(null), 'Sin pedidos preparados');
});

test('calcula antes de redondear y muestra menos de un minuto sin un falso cero', () => {
  const orders = [order('2026-12-04T14:00:00Z', '2026-12-04T14:00:20Z')];
  assert.equal(kitchenAverageToday(orders, '2026-12-04').minutes, 1 / 3);
  assert.equal(kitchenAverageLabel(1 / 3), '<1 min');
  assert.equal(kitchenAverageLabel(4.6), '5 min');
});
