# DONTi — app móvil

iOS app (Expo / React Native) for **DONTi** ("Don't forget your life"): track sales on credit, partial payments and collections
for a clothing business. Backend: `fiados-api` (Spring Boot).

> **Status: demo.** All data is in-memory sample data (`src/data/demo.ts`), generated relative to
> today so the demo always shows overdue, due-today and upcoming customers. Backend connection and
> push notifications come later.

## Run it on your iPhone (no Mac needed)

1. Install **Expo Go** from the App Store.
2. In this folder:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone camera. Phone and computer must be on the same Wi-Fi
   (otherwise use `npx expo start --tunnel`).

Changes in the code reload on the phone instantly.

## Structure

```
src/
  app/                    Expo Router screens (every file is a route)
    (tabs)/               Clientas (index, opens first), Agenda, Inicio, Ventas, Compras
    ajustes.tsx           Settings (gear on Inicio: iOS shows 5 tabs max)
    clienta/[id].tsx      Customer detail
    abono/[saleId].tsx    Register payment (iOS form sheet)
    nueva-venta.tsx       New sale (modal); can pick garments from trips
    nuevo-pedido.tsx      Order a customer asked to bring (form sheet)
    nueva-compra.tsx      New purchase in USD (modal); equal garments are one item with a quantity
  components/             UI building blocks
  domain/                 Pure logic: dates, money (integer cents), sale balance rules
  data/                   Demo data + in-memory store (to be replaced by API calls)
  theme.ts                Design tokens
```

`domain/sales.ts → computeSale()` mirrors `CreditSale.recalculate()` in the backend, so the app's
preview ("nuevo saldo", "próximo abono") matches what the server will compute.

**Quincena:** the app offers `SEMI_MONTHLY` (15th and last day of the month, when salaried
customers get paid) instead of "every 14 days". The backend's `PaymentFrequency` must add it
before connecting.

**Compras:** one account, no per-store breakdown. *Total cobrado* = every payment received;
*total de compras* = garments bought (USD × exchange rate; trip costs like gas are deliberately
left out); *ganancia real* is earned as customers pay: each sale line earns
`(price − cost) × share of the sale already paid` (`domain/trips.ts → computeTrip()`).
Equal garments are one `StockItem` with a `quantity`; sale lines with `stockItemId` take pieces
from it. The backend doesn't have purchases yet.

**Agenda:** quick notes taken in a hurry (name with suggestions of existing customers, optional
total, free text). "Pasar a clientes" opens Nueva venta pre-filled (`agendaId`); saving the sale
marks the entry as moved (pink dot, "Pasado de agenda a clienta", also on the customer page) and
turns its text into a customer note. Moved entries stay in the agenda.

**Pedidos y notas:** in each customer's page (no own tab, by her choice). An order is what a
customer asked her to bring; "Ya se lo entregué" opens Nueva venta pre-filled and links the order
to that sale (`Order.saleId`), so it leaves the pending list. Notes are free text.

**Light/dark:** follows the phone's setting. Colors come from `useColors()` and screen styles
from `makeStyles((colors) => …)` in `theme.ts`; never hard-code a hex value in a screen.

## Checks

```bash
npm run typecheck
npm run lint
```

CI (`.github/workflows/ci.yml`) runs both on every pull request and on `main`; lint warnings fail it.

## Connecting to the server

Sign in / create account on the first screen, or "Ver la app con datos de ejemplo" for the demo
(every feature, nothing saved). With an account, data comes from `fiados-api`:

```bash
# .env.local (gitignored). On a phone use the computer's LAN IP, not localhost.
EXPO_PUBLIC_API_URL=http://192.168.1.50:8080
```

- `src/api/client.ts`: access token in memory, refresh token in the Keychain (`expo-secure-store`),
  one refresh at a time (two parallel refreshes look like token theft to the server).
- `src/data/serverStore.tsx`: loads everything once, waits for the server on every action.
  Payments send a `requestId` created when the payment sheet opens, so a retry never doubles one.
- The paid version hides Compras and pedidos/notas (`features` in the store); the demo shows them.
- For the web preview the server needs `CORS_ALLOWED_ORIGINS=http://localhost:8082`.

## App Store release

```bash
eas build -p ios --profile production   # App Store build, build number bumps itself
eas submit -p ios --profile production  # uploads the latest build to App Store Connect
```

- `preview` (internal, registered iPhones only) and `production` (App Store) both point at the
  Render API.
- `docs/` is served by GitHub Pages: `index.html` is the support URL and `privacidad.html` the
  privacy policy URL that App Store Connect asks for.
- Apple's reviewer can use "Ver la app con datos de ejemplo" or a review account given in the
  review notes (never commit its password).
