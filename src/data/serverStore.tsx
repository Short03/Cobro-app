import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { request } from '@/api/client';
import { errorMessage } from '@/api/errors';
import {
  agendaFrom, customerFrom, paymentsFrom, saleFrom, toPesos, voidedPaymentsFrom,
  type AgendaDto, type CustomerDto, type MeDto, type PaymentDto, type SaleDto,
} from '@/api/mappers';
import { Button, useText } from '@/components/ui';
import type { AgendaEntry } from '@/domain/agenda';
import { today as getToday } from '@/domain/dates';
import { computeSale, type Customer, type Payment, type Sale } from '@/domain/sales';
import { makeStyles, space, useColors } from '@/theme';

import { StoreContext, type StoreValue } from './store';

interface Data {
  account: { email: string; businessName: string };
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
  voidedPayments: Payment[];
  agenda: AgendaEntry[];
}

async function fetchAll(): Promise<Data> {
  const [me, customers, sales, payments, agenda] = await Promise.all([
    request<MeDto>('GET', '/api/me'),
    request<CustomerDto[]>('GET', '/api/customers'),
    request<SaleDto[]>('GET', '/api/sales'),
    request<PaymentDto[]>('GET', '/api/payments'),
    request<AgendaDto[]>('GET', '/api/agenda'),
  ]);
  return {
    account: { email: me.email, businessName: me.businessName },
    customers: customers.map(customerFrom),
    sales: sales.map(saleFrom),
    payments: paymentsFrom(payments),
    voidedPayments: voidedPaymentsFrom(payments),
    agenda: agenda.map(agendaFrom),
  };
}

const notAvailable = () => Promise.reject(new Error('Not part of this version'));

/**
 * Real data from fiados-api. Loads everything once (a seller has tens of customers), then each
 * action waits for the server and applies its answer locally: nothing is shown as saved until
 * the server saved it, which matters with money.
 */
export function ServerStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const today = getToday();

  const load = useCallback(async () => {
    setData(await fetchAll());
    setLoadError(null);
  }, []);

  const firstLoad = useCallback(() => {
    setLoadError(null);
    load().catch(setLoadError);
  }, [load]);

  useEffect(() => {
    fetchAll().then(setData, setLoadError);
  }, []);

  const value = useMemo<StoreValue | null>(() => {
    if (!data) return null;
    const byId = new Map(data.customers.map((c) => [c.id, c]));
    const sales = data.sales
      .filter((sale) => byId.has(sale.customerId))
      .map((sale) => ({ sale, customer: byId.get(sale.customerId)!, state: computeSale(sale, data.payments, today) }));

    return {
      mode: 'server',
      features: { purchases: false, orders: false },
      account: data.account,
      today,
      customers: data.customers,
      payments: data.payments,
      voidedPayments: data.voidedPayments,
      sales,
      agenda: data.agenda,
      orders: [],
      notes: [],
      trips: [],
      available: [],
      refresh: load,

      addPayment: async (saleId, amount, method, requestId) => {
        const result = await request<{ payment: PaymentDto }>('POST', `/api/sales/${saleId}/payments`,
          { requestId, amount: toPesos(amount), method });
        const [payment] = paymentsFrom([result.payment]);
        // A repeated requestId returns the same payment: don't count it twice.
        setData((d) => d && (d.payments.some((p) => p.id === payment.id) ? d : { ...d, payments: [...d.payments, payment] }));
      },

      voidPayment: async (paymentId) => {
        const result = await request<{ payment: PaymentDto }>('POST', `/api/payments/${paymentId}/void`);
        const [voided] = voidedPaymentsFrom([result.payment]);
        setData((d) => d && {
          ...d,
          payments: d.payments.filter((p) => p.id !== paymentId),
          voidedPayments: d.voidedPayments.some((p) => p.id === paymentId) ? d.voidedPayments : [...d.voidedPayments, voided],
        });
      },

      updateCustomer: async (customerId, changes) => {
        const updated = customerFrom(await request<CustomerDto>('PUT', `/api/customers/${customerId}`, {
          fullName: changes.name.trim(), phone: changes.phone, notes: changes.notes,
        }));
        setData((d) => d && { ...d, customers: d.customers.map((c) => (c.id === customerId ? updated : c)) });
      },

      deleteCustomer: async (customerId) => {
        await request<void>('DELETE', `/api/customers/${customerId}`);
        setData((d) => {
          if (!d) return d;
          const gone = new Set(d.sales.filter((s) => s.customerId === customerId).map((s) => s.id));
          return {
            ...d,
            customers: d.customers.filter((c) => c.id !== customerId),
            sales: d.sales.filter((s) => !gone.has(s.id)),
            payments: d.payments.filter((p) => !gone.has(p.saleId)),
            voidedPayments: d.voidedPayments.filter((p) => !gone.has(p.saleId)),
            // The server keeps her agenda entries with no customer (ON DELETE SET NULL).
            agenda: d.agenda.map((a) => (a.customerId === customerId ? { ...a, customerId: null } : a)),
          };
        });
      },

      deleteSale: async (saleId) => {
        await request<void>('DELETE', `/api/sales/${saleId}`);
        setData((d) => d && {
          ...d,
          sales: d.sales.filter((s) => s.id !== saleId),
          voidedPayments: d.voidedPayments.filter((p) => p.saleId !== saleId),
        });
      },

      deleteAgenda: async (entryId) => {
        await request<void>('DELETE', `/api/agenda/${entryId}`);
        setData((d) => d && { ...d, agenda: d.agenda.filter((a) => a.id !== entryId) });
      },

      addSale: async (input) => {
        let customerId: string;
        if ('id' in input.customer) {
          customerId = input.customer.id;
        } else {
          const created = customerFrom(await request<CustomerDto>('POST', '/api/customers', { fullName: input.customer.name.trim() }));
          customerId = created.id;
          // Kept even if the sale fails below, so a retry doesn't create her twice.
          setData((d) => d && { ...d, customers: [...d.customers, created] });
        }
        const sale = saleFrom(await request<SaleDto>('POST', '/api/sales', {
          customerId,
          agendaEntryId: input.agendaId,
          installmentAmount: toPesos(input.installment),
          frequency: input.frequency,
          firstDueDate: input.firstDueDate,
          items: input.items.map((i) => ({ garment: i.garment, size: i.size, color: i.color, unitPrice: toPesos(i.unitPrice), quantity: i.quantity })),
        }));
        setData((d) => d && {
          ...d,
          sales: [...d.sales, sale],
          agenda: d.agenda.map((a) => (a.id === input.agendaId ? { ...a, customerId, movedAt: today } : a)),
        });
      },

      addAgenda: async (entry) => {
        const created = agendaFrom(await request<AgendaDto>('POST', '/api/agenda', {
          name: entry.name, customerId: entry.customerId, text: entry.text,
          totalAmount: entry.total === null ? null : toPesos(entry.total),
        }));
        setData((d) => d && { ...d, agenda: [created, ...d.agenda] });
      },

      addTrip: notAvailable,
      addOrder: notAvailable,
      removeOrder: notAvailable,
      addNote: notAvailable,
      removeNote: notAvailable,
    };
  }, [data, today, load]);

  if (!value) return <Loading error={loadError} onRetry={firstLoad} />;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function Loading({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const styles = useStyles();
  const text = useText();
  const colors = useColors();
  return (
    <View style={styles.center}>
      {error ? (
        <>
          <Text style={[text.body, { textAlign: 'center' }]}>{errorMessage(error)}</Text>
          <Button label="Reintentar" icon="reset" onPress={onRetry} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={text.small}>Cargando tus clientas…</Text>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: colors.background },
}));
